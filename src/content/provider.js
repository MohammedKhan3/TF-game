// The two fictional providers of the Farrow Reach. Pure data plus small rules; no DOM.
//
// Everything a provider needs to know about the place is in the Cloud, seeded by configs/chNN.js:
//   reach_site   {name, span, elevation}   a surveyed place with sockets. If a cloud has no sites, sites are not checked.
//   reach_store  {timber, oil}             what a chapter can spend: 1 timber per bridge length, 1 oil per lamp brightness.
//   reach_shaft  {name, inflow}            a flooded shaft: a lift needs pumps whose total rate is at least the inflow.
//   reach_lake   {level}                   water behind the Weir.
// Release 1.4 builds where it is told. Release 2.x looks first (occupied sites, unknown sites, lookups).

const range = (what, lo, hi) => v => (v < lo || v > hi ? `expected ${what} to be in the range (${lo} - ${hi}), got ${v}` : null)
const whole = (what, lo, hi) => v => (Number.isInteger(v) ? range(what, lo, hi)(v) : `expected ${what} to be a whole number, got ${v}`)
const oneOf = (what, list) => v => (list.includes(v) ? null : `expected ${what} to be one of [${list.map(x => JSON.stringify(x)).join(' ')}], got ${v}`)
const S = { type: 'string', required: true }
const SITE = { ...S, forceNew: true }

const store = cloud => cloud.find('reach_store')?.attrs ?? {}
export const siteOf = (cloud, name) => cloud.find('reach_site', a => a.name === name)?.attrs
const total = (cloud, type, attr, exceptId) => cloud.list(type).reduce((n, o) => n + (o.id === exceptId ? 0 : o.attrs[attr] ?? 0), 0)
const NAMES = { reach_bridge: 'Bridge', reach_lamp: 'Lamp', reach_cistern: 'Cistern', reach_lift: 'Lift', reach_stair: 'Stair', reach_pump: 'Pump', reach_scaffold: 'Scaffold', reach_tower: 'Tower', reach_gate: 'Gate', reach_weir: 'Weir', reach_main: 'Main', reach_settlement: 'Settlement', signal_mast: 'Mast', signal_relay: 'Relay' }
const problem = (type, verb, code, detail) => ({ summary: `${verb} ${type.startsWith('reach') ? 'Reach' : 'Signal'} ${NAMES[type]}: ${code}`, detail })

/** Picks the installed release of a provider out of a lock file. */
export function lockedVersion(lockText, source) {
  const at = (lockText ?? '').indexOf(`/${source}"`)
  return at < 0 ? null : /version\s*=\s*"([^"]+)"/.exec(lockText.slice(at))?.[1] ?? null
}

/**
 * One registry per Workspace: rules depend on the installed release, which is read from that workspace's lock file.
 *   let ws; const registry = createRegistry(() => ws?.files['.terraform.lock.hcl']); ws = new Workspace({registry, ...})
 */
export function createRegistry(lockText = () => null) {
  const old = () => (lockedVersion(lockText(), 'farrow/reach') ?? '2').startsWith('1.')

  /** Site rules shared by everything that stands somewhere. */
  const place = (type, attr = 'site', { shared = false } = {}) => (a, cloud, { prior } = {}) => {
    if (prior || old()) return null
    const sites = cloud.list('reach_site').map(o => o.attrs.name)
    const name = a[attr]
    if (sites.length && !sites.includes(name)) return problem(type, 'creating', 'SiteNotSurveyed', `There are no sockets at "${name}". Surveyed sites here: ${sites.sort().join(', ')}.`)
    const there = !shared && cloud.find(type, b => b[attr] === name)
    if (there) return problem(type, 'creating', 'SiteOccupied', `${there.id} already stands at "${name}". If this same run was removing it, run apply again; otherwise use a different site or import the existing object.`)
    return null
  }
  const first = (...rules) => (a, cloud, ctx) => { for (const r of rules) { const e = r(a, cloud, ctx); if (e) return e } return null }
  const budget = (type, attr, item, unit) => (a, cloud, { prior }) => {
    const have = store(cloud)[item]
    if (have === undefined) return null
    const used = total(cloud, type, attr, prior?.id)
    return used + a[attr] > have ? problem(type, prior ? 'updating' : 'creating', 'NotEnoughInStore', `This needs ${a[attr]} ${unit}. The store holds ${have} and ${used} ${used === 1 ? 'is' : 'are'} already in use. If this same run was giving some back, run apply again.`) : null
  }

  const resources = {
    reach_bridge: { idPrefix: 'brg', duration: 3, attrs: { site: SITE, length: { type: 'number', required: true, validate: whole('length', 1, 40) } }, failWhen: first(place('reach_bridge'), budget('reach_bridge', 'length', 'timber', 'lengths of timber')) },
    reach_lamp: { idPrefix: 'lmp', duration: 1, attrs: { site: SITE, brightness: { type: 'number', default: 3, validate: whole('brightness', 1, 10) } }, failWhen: first(place('reach_lamp'), budget('reach_lamp', 'brightness', 'oil', 'measures of oil')) },
    reach_cistern: { idPrefix: 'cis', duration: 4, attrs: { site: SITE, level: { type: 'number', required: true, validate: range('level', 0, 12) } }, failWhen: place('reach_cistern') },
    reach_stair: { idPrefix: 'str', duration: 2, attrs: { site: SITE, rise: { type: 'number', required: true, validate: whole('rise', 1, 12) } }, failWhen: place('reach_stair') },
    reach_main: { idPrefix: 'mn', duration: 3, attrs: { site: SITE, source_id: { type: 'string' } },
      failWhen: first(place('reach_main'), (a, cloud) => {
        if (!a.source_id) return null
        const weir = cloud.get(a.source_id)
        if (weir?.type !== 'reach_weir') return problem('reach_main', 'creating', 'SourceNotFound', `No weir has the id "${a.source_id}".`)
        const lake = cloud.find('reach_lake')?.attrs.level
        return lake !== undefined && weir.attrs.crest <= lake ? problem('reach_main', 'creating', 'LakeAboveCrest', `The lake stands at ${lake} and the crest of ${weir.id} at ${weir.attrs.crest}. The main would carry the lake, not the water supply.`) : null
      }) },
    reach_pump: { idPrefix: 'pmp', duration: 3, attrs: { shaft: SITE, rate: { type: 'number', default: 5, validate: range('rate', 1, 10) }, source_id: { type: 'string', required: true } },
      failWhen: first(place('reach_pump', 'shaft', { shared: true }), (a, cloud, { prior }) => (cloud.get(a.source_id)?.type === 'reach_main' ? null : problem('reach_pump', prior ? 'updating' : 'creating', 'MainNotFound', `A pump is driven by a water main. No main has the id "${a.source_id}".`))) },
    reach_lift: { idPrefix: 'lft', duration: 4, attrs: { shaft: SITE, height: { type: 'number', required: true, validate: whole('height', 1, 40) } },
      failWhen: first(place('reach_lift', 'shaft'), (a, cloud) => {
        const inflow = cloud.find('reach_shaft', s => s.name === a.shaft)?.attrs.inflow ?? 0
        const out = cloud.list('reach_pump').reduce((n, o) => n + (o.attrs.shaft === a.shaft ? o.attrs.rate : 0), 0)
        return out < inflow ? problem('reach_lift', 'creating', 'ShaftFlooded', `The shaft "${a.shaft}" is under water: ${inflow} flows in and ${out} is being pumped out.`) : null
      }) },
    reach_scaffold: { idPrefix: 'scf', duration: 1, attrs: { site: SITE, rests_on: { type: 'string' } },
      failWhen: first(place('reach_scaffold'), (a, cloud) => (a.rests_on && !cloud.has(a.rests_on) ? problem('reach_scaffold', 'creating', 'NothingToRestOn', `Nothing has the id "${a.rests_on}".`) : null)),
      failDestroyWhen: (a, cloud) => { const up = cloud.find('reach_scaffold', b => b.rests_on === a.id); return up ? problem('reach_scaffold', 'deleting', 'StillBearing', `${up.id} at "${up.attrs.site}" still rests on ${a.id}.`) : null } },
    reach_tower: { idPrefix: 'twr', duration: 5,
      attrs: { site: SITE, height: { type: 'number', required: true, validate: whole('height', 1, 30) }, mortar: { type: 'string', default: 'lime', validate: oneOf('mortar', ['lime', 'sand']) }, banner: { type: 'string', default: 'none' }, deck: { type: 'number', computed: true, recomputeOn: ['height', 'mortar'] } },
      failWhen: place('reach_tower'), compute: (a, { cloud }) => ({ deck: deckOf(a, cloud) }) },
    reach_gate: { idPrefix: 'gat', duration: 2, attrs: { site: SITE, from: { type: 'string' }, opens_to: { type: 'string' } },
      failWhen: first(place('reach_gate'), (a, cloud, { prior }) => {
        for (const k of ['from', 'opens_to']) if (a[k] && !cloud.has(a[k])) return problem('reach_gate', prior ? 'updating' : 'creating', 'NowhereToOpen', `${k}: nothing has the id "${a[k]}".`)
        return null
      }) },
    reach_weir: { idPrefix: 'wer', duration: 6, attrs: { site: SITE, crest: { type: 'number', required: true, validate: whole('crest', 1, 20) } }, failWhen: place('reach_weir') },
    reach_settlement: { idPrefix: 'stl', duration: 8, attrs: { name: S, site: SITE, households: { type: 'number' }, bearing: { type: 'number', computed: true } },
      failWhen: first(place('reach_settlement'), (a, cloud, { prior }) => (!old() && prior?.households && prior.households !== a.households ? problem('reach_settlement', 'updating', 'PeopleLiveHere', `${prior.households} households live in ${prior.name}. A settlement cannot be resized around them.`) : null)),
      failDestroyWhen: a => (!old() && a.households ? problem('reach_settlement', 'deleting', 'PeopleLiveHere', `${a.households} households live in ${a.name}. To leave it standing and only stop managing it, take it out of the book: terraform state rm ADDRESS.`) : null),
      compute: (a, { cloud }) => ({ bearing: siteOf(cloud, a.site)?.bearing ?? 0 }) },
    reach_caretaker: { idPrefix: 'crt', duration: 9, attrs: { coat: S, slate: S, purpose: S } },
  }

  const looked = (what, value, a) => { if (!a) throw Object.assign(new Error(`no ${what} matches "${value}"`), { detail: `The provider looked and found no ${what} called "${value}".` }); return a }
  const mustLook = what => { if (old()) throw Object.assign(new Error(`release 1.4 cannot look up a ${what}`), { detail: 'This release builds where it is told. It does not look first. Lookups were added in 2.0.0.' }) }
  const dataSources = {
    reach_site: { attrs: { name: S, span: { type: 'number', computed: true }, elevation: { type: 'number', computed: true } },
      read(q, cloud) { mustLook('site'); return looked('site', q.name, siteOf(cloud, q.name)) } },
    reach_settlement: { attrs: { name: S, site: { type: 'string', computed: true }, households: { type: 'number', computed: true }, bearing: { type: 'number', computed: true } },
      read(q, cloud) { mustLook('settlement'); return looked('settlement', q.name, cloud.find('reach_settlement', a => a.name === q.name)?.attrs) } },
  }

  const signal = {
    signal_mast: { idPrefix: 'mst', duration: 2, attrs: { site: SITE, tone: { type: 'string', required: true, validate: oneOf('tone', ['low', 'mid', 'high']) } }, failWhen: place('signal_mast') },
    signal_relay: { idPrefix: 'rly', duration: 3, attrs: { site: SITE, bearing: { type: 'number', required: true, validate: range('bearing', 0, 359) }, power: { type: 'number', default: 1, validate: whole('power', 1, 9) } }, failWhen: place('signal_relay') },
  }
  const signalData = {
    signal_beacon: { attrs: { region: S, bearing: { type: 'number', computed: true }, distance: { type: 'number', computed: true }, last_lit: { type: 'string', computed: true }, managed_by: { type: 'string', computed: true } },
      read: (q, cloud) => looked('beacon', q.region, cloud.find('signal_beacon', a => a.region === q.region)?.attrs) },
  }
  return {
    'farrow/reach': { version: '2.1.0', versions: ['1.4.0', '2.0.0', '2.1.0'], configSchema: {}, resources, dataSources },
    'vane/signal': { version: '1.3.0', versions: ['1.2.0', '1.3.0'], configSchema: {}, resources: signal, dataSources: signalData },
  }
}

/** Sand mortar cracks and lets the top sink by one. */
export const deckOf = (a, cloud) => (siteOf(cloud, a.site)?.elevation ?? 0) + a.height - (a.mortar === 'sand' ? 1 : 0)
export const registry = createRegistry()
