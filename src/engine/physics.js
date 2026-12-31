// Player controller and collision. All units are world pixels and seconds; the step is fixed (see STEP).
import { approach, clamp, overlap } from './util.js'

export const STEP = 1 / 120
export const RUN = 210
const APEX = 106 // jump height (3.3 tiles)
const T_UP = 0.385
export const GRAVITY = (2 * APEX) / T_UP ** 2
export const JUMP_V = GRAVITY * T_UP
const FALL_MAX = 720
const COYOTE = 0.1
const BUFFER = 0.13
const STAND = 44
const CROUCH = 28
const CLIMB = 135
const CATCH_X = 9 // how far beside and below its feet the player still finds a `grab` ledge
const CATCH_Y = 22

/** Uniform bucket index over static rectangles. */
export class SolidIndex {
  constructor(size = 128) { this.size = size; this.map = new Map() }
  add(s) {
    for (let i = Math.floor(s.x / this.size); i <= Math.floor((s.x + s.w) / this.size); i++) {
      if (!this.map.has(i)) this.map.set(i, [])
      this.map.get(i).push(s)
    }
  }
  query(r, out) {
    for (let i = Math.floor((r.x - 4) / this.size); i <= Math.floor((r.x + r.w + 4) / this.size); i++) {
      const l = this.map.get(i)
      if (l) for (const s of l) if (!out.includes(s) && s.x < r.x + r.w + 4 && s.x + s.w > r.x - 4 && s.y < r.y + r.h + 24 && s.y + s.h > r.y - 24) out.push(s)
    }
    return out
  }
}

/**
 * Solid: {x, y, w, h, oneWay?, belt? (px/s), bounce? (px/s), surface?, vx?, vy?, dx?, dy?, owner?}
 * World passed to update(): {solids(rect) -> [solid], ladders, waters, winds: [rect...]}
 */
export class Player {
  constructor(x, y) {
    this.w = 20
    this.h = STAND
    this.x = x - 10
    this.y = y - STAND
    this.vx = 0
    this.vy = 0
    this.face = 1
    this.grounded = false
    this.ground = null
    this.mode = 'air' // ground | air | climb | swim
    this.coyote = 0
    this.buffer = 0
    this.crouching = false
    this.stepOffset = 0 // visual smoothing after an automatic step up
    this.landing = 0
    this.assist = false
    this.dropThrough = null
    this.left = null // the ledge the player walked off, until the next landing or jump
    this.airTime = 0
    this.events = []
    this.px = this.x
    this.py = this.y
    this.climbLock = 0
  }
  get cx() { return this.x + this.w / 2 }
  get feet() { return this.y + this.h }
  place(x, feet) { this.x = x - this.w / 2; this.h = STAND; this.crouching = false; this.y = feet - this.h; this.px = this.x; this.py = this.y; this.vx = this.vy = 0; this.mode = 'air'; this.ground = null; this.grounded = false; this.stepOffset = 0; this.left = null }

  update(dt, ctl, world) {
    this.px = this.x
    this.py = this.y
    this.events.length = 0
    // Riders move with their platform before their own motion.
    const g = this.ground
    if (g && (g.dx || g.dy) && this.grounded) {
      this.moveX(g.dx ?? 0, world, g)
      this.y += g.dy ?? 0
    }
    const solids = this.near(world)
    this.unstick(solids)

    const wish = (ctl.right ? 1 : 0) - (ctl.left ? 1 : 0)
    const water = world.waters?.find(w => overlap(this, w) && this.y + this.h * 0.55 > w.y)
    const wind = world.winds?.find(w => overlap(this, w))
    const ladder = this.ladderAt(world, ctl)
    this.climbLock = Math.max(0, this.climbLock - dt)
    if (ctl.jumpPressed) this.buffer = BUFFER
    else this.buffer = Math.max(0, this.buffer - dt)
    this.coyote = this.grounded ? COYOTE * (this.assist ? 1.8 : 1) : Math.max(0, this.coyote - dt)
    this.landing = Math.max(0, this.landing - dt)

    if (this.mode === 'climb') { if (this.climb(dt, ctl, wish, ladder, world)) return }
    else if (ladder && !this.climbLock && (ctl.up || (ctl.down && (this.grounded ? ladder.y + ladder.h > this.feet + 8 : true)))) {
      if (!(ctl.up && this.grounded && ladder.y + 6 >= this.feet)) {
        this.mode = 'climb'
        this.left = null
        this.setCrouch(false, world)
        if (ctl.down && this.grounded) this.y += 6
        this.vx = this.vy = 0
        this.grounded = false
        this.ground = null
        this.events.push({ type: 'grab' })
        return
      }
    }

    // Crouch
    this.setCrouch(ctl.down && this.grounded && !water, world)
    if (wish) this.face = wish
    const top = (this.crouching ? 80 : RUN) * (water ? 0.62 : 1)
    const accel = this.grounded ? (wish && Math.sign(wish) !== Math.sign(this.vx) && this.vx ? 3400 : 2100) : water ? 700 : 1500
    const fric = this.grounded ? 2300 : water ? 260 : 700
    this.vx = wish ? approach(this.vx, wish * top, accel * dt) : approach(this.vx, 0, fric * dt)

    // Vertical forces
    let grav = GRAVITY
    if (this.vy > 0) grav *= 1.14
    else if (!ctl.jump && this.vy < -120 && !this.launched) grav *= 2.6 // short hop
    if (this.assist) grav *= 0.86
    if (this.vy >= 0) this.launched = false
    if (water) {
      const depth = clamp((this.feet - water.y) / this.h, 0, 1)
      this.vy += (grav - GRAVITY * 1.12 * depth * depth * 1.25) * dt
      this.vy *= Math.exp(-3.2 * dt)
      if (ctl.up || ctl.jump) this.vy = approach(this.vy, -120, 900 * dt)
      if (ctl.down) this.vy = approach(this.vy, 130, 700 * dt)
      if (this.buffer && depth < 0.95) { this.jump(0.86); this.events.push({ type: 'splash' }) }
      if (this.mode !== 'swim') this.events.push({ type: 'splash', big: this.vy > 200 })
    } else this.vy += grav * dt
    if (wind) { this.vx = clamp(this.vx + (wind.vx ?? 0) * dt, -420, 420); this.vy = clamp(this.vy + (wind.vy ?? 0) * dt, -330, FALL_MAX) }
    this.vy = Math.min(this.vy, FALL_MAX)

    if (this.buffer && this.coyote && !water) {
      if (ctl.down && this.ground?.oneWay) { this.dropThrough = this.ground; this.dropT = 0.22; this.buffer = 0; this.grounded = false } else this.jump(1)
    }
    if (this.dropT > 0) { this.dropT -= dt; if (this.dropT <= 0) this.dropThrough = null }

    const belt = this.grounded && this.ground?.belt ? this.ground.belt : 0
    const wasAir = !this.grounded
    const fallV = this.vy
    const before = this.x
    this.moveX((this.vx + belt) * dt, world)
    this.blocked = wish && Math.abs(this.x - before) < 0.01
    this.letGo = ctl.down
    this.moveY(this.vy * dt, world)
    this.airTime = this.grounded ? 0 : this.airTime + dt
    this.mode = water ? 'swim' : this.grounded ? 'ground' : 'air'
    if (this.grounded && wasAir && fallV > 60) {
      this.landing = clamp(fallV / 700, 0.08, 0.3)
      this.events.push({ type: 'land', v: fallV, surface: this.ground?.surface })
    }
    if (this.grounded && this.ground?.bounce) {
      this.vy = -this.ground.bounce
      this.launched = true
      this.grounded = false
      this.coyote = 0
      this.events.push({ type: 'bounce', solid: this.ground })
      this.ground = null
    }
    this.stepOffset = approach(this.stepOffset, 0, dt * (60 + Math.abs(this.stepOffset) * 14))
  }

  jump(k) {
    this.vy = -JUMP_V * k * (this.assist ? 1.06 : 1)
    if (this.ground?.dy < 0) this.vy += this.ground.dy / STEP * 0.5
    this.buffer = 0
    this.coyote = 0
    this.grounded = false
    this.ground = null
    this.left = null
    this.launched = false
    this.setCrouchFlag = false
    this.events.push({ type: 'jump' })
  }
  setCrouch(on, world) {
    if (on === this.crouching) return
    if (on) { this.y += STAND - CROUCH; this.h = CROUCH; this.crouching = true; return }
    const r = { x: this.x, y: this.y - (STAND - CROUCH), w: this.w, h: STAND }
    if (world.solids(r).some(s => !s.oneWay && overlap(r, s))) return
    this.y = r.y
    this.h = STAND
    this.crouching = false
  }
  ladderAt(world) { return world.ladders?.find(l => this.cx > l.x - 2 && this.cx < l.x + l.w + 2 && this.feet > l.y - 1 && this.y + 8 < l.y + l.h) }
  climb(dt, ctl, wish, ladder, world) {
    if (!ladder) { this.mode = 'air'; return false }
    if (this.buffer) { this.mode = 'air'; this.climbLock = 0.25; this.jump(wish ? 0.8 : 0.55); this.vx = wish * RUN * 0.8; return true }
    const dir = (ctl.down ? 1 : 0) - (ctl.up ? 1 : 0)
    this.vy = dir * CLIMB
    this.vx = 0
    this.x += clamp(ladder.x + ladder.w / 2 - this.cx, -140 * dt, 140 * dt)
    if (wish) { this.face = wish; if (!dir) { this.mode = 'air'; this.climbLock = 0.2; this.vx = wish * 110; return true } }
    const solids = this.near(world)
    const dy = this.vy * dt
    const next = { x: this.x, y: this.y + dy, w: this.w, h: this.h }
    if (dir > 0) {
      const floor = solids.find(s => overlap(next, s) && this.feet <= s.y + 1 && !(s.oneWay && ladder.y + ladder.h > s.y + 12))
      if (floor) { this.y = floor.y - this.h; this.mode = 'ground'; this.grounded = true; this.ground = floor; this.vy = 0; return true }
    } else if (dir < 0 && solids.some(s => !s.oneWay && overlap(next, s) && !overlap(this, s))) { this.vy = 0; return true }
    this.y += dy
    if (dir < 0 && this.feet <= ladder.y) { // step off at the top, or hold on when there is no floor
      this.y = ladder.y - this.h
      this.vy = 0
      this.moveY(1, world)
      if (this.grounded) { this.mode = 'ground'; this.climbLock = 0.15 } else { this.y = ladder.y - this.h; if (wish) { this.mode = 'air'; this.climbLock = 0.2; this.vx = wish * 110 } }
    }
    this.climbPhase = (this.climbPhase ?? 0) + Math.abs(dy)
    return true
  }
  near(world) { return world.solids(this) }

  moveX(dx, world, ignore) {
    if (!dx) return
    const next = { x: this.x + dx, y: this.y, w: this.w, h: this.h }
    for (const s of world.solids(next)) {
      if (s.oneWay || s === ignore || !overlap(next, s) || overlap(this, s)) continue
      const rise = this.feet - s.y
      if (rise > 0 && rise <= 17 && (this.grounded || this.vy >= 0)) {
        const up = { x: next.x, y: s.y - this.h, w: this.w, h: this.h }
        if (!world.solids(up).some(o => !o.oneWay && o !== s && overlap(up, o))) { this.stepOffset += this.y - up.y; this.y = up.y; next.y = up.y; continue }
      }
      next.x = dx > 0 ? s.x - this.w : s.x + s.w
      if (!s.belt) this.vx = 0
    }
    this.x = next.x
  }
  moveY(dy, world) {
    const next = { x: this.x, y: this.y + dy, w: this.w, h: this.h + (this.grounded && dy >= 0 ? 0.5 : 0) }
    let hit = null
    const wasGround = this.grounded
    this.grounded = false
    for (const s of world.solids(next)) {
      if (s === this.dropThrough) continue
      if (!overlap(next, s)) continue
      if (s.oneWay) {
        const rel = s.dy ?? 0
        if (dy < 0 || this.feet > s.y + 3 + Math.max(0, -rel) * 2) continue
      } else if (overlap(this, s)) continue
      if (dy >= 0) { if (!hit || s.y < hit.y) hit = s } else { next.y = s.y + s.h; this.vy = 0; this.events.push({ type: 'bonk' }) }
    }
    if (hit) { this.y = hit.y - this.h; this.vy = 0; this.grounded = true; this.ground = hit; this.left = null; return }
    if (wasGround && this.ground) this.left = { solid: this.ground, y: this.ground.y }
    if (dy >= 0 && !this.letGo && this.catch(world)) return
    this.y = dy < 0 ? next.y : this.y + dy
    // Glue to descending steps and lifts so that walking down stairs stays grounded.
    if (wasGround && dy >= 0 && this.vy < 90) {
      const probe = { x: this.x, y: this.y, w: this.w, h: this.h + 17 }
      let g = null
      for (const s of world.solids(probe)) if (s !== this.dropThrough && overlap(probe, s) && s.y >= this.feet - 2 && (!g || s.y < g.y)) g = s
      if (g) { this.stepOffset += this.y - (g.y - this.h); this.y = g.y - this.h; this.vy = 0; this.grounded = true; this.ground = g; return }
    }
    this.ground = null
  }
  /** Ledges marked `grab` forgive a jump that is a hand's breadth too low or too short: the player pulls up onto them. Nobody is pulled back onto one they just walked off. */
  catch(world) {
    const reach = { x: this.x - CATCH_X, y: this.y, w: this.w + CATCH_X * 2, h: this.h + 2 }
    const s = world.solids(reach).find(q => q.grab && q !== this.dropThrough && !(this.left && (q === this.left.solid || Math.abs(q.y - this.left.y) < 2)) && overlap(reach, q) && this.feet - q.y > 0 && this.feet - q.y <= CATCH_Y)
    if (!s) return false
    this.stepOffset += this.feet - s.y
    this.y = s.y - this.h
    this.x = clamp(this.x, s.x - this.w + 6, s.x + s.w - 6)
    this.vy = 0; this.vx *= 0.4
    this.grounded = true
    this.ground = s
    this.events.push({ type: 'grab' })
    return true
  }
  /** Pushes the player out of a solid that appeared around them (applied structures, moving platforms). */
  unstick(solids) {
    for (const s of solids) {
      if (s.oneWay || !overlap(this, s)) continue
      const up = this.feet - s.y
      const left = this.x + this.w - s.x
      const right = s.x + s.w - this.x
      const down = s.y + s.h - this.y
      const m = Math.min(up, left, right, down)
      if (m === up || up < 40) { this.y -= up; this.vy = Math.min(this.vy, 0) } else if (m === left) this.x -= left
      else if (m === right) this.x += right
      else { this.y += down; this.vy = Math.max(this.vy, 0) }
    }
  }
}
