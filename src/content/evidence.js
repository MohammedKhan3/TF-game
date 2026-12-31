// What counts as understanding (GAME_DESIGN.md 5.3). Judged from commands, plans and state only, never from what was typed.
// Each concept has up to three rules (ev, m, ctx) -> bool: discovered, applied, mastered. `m` remembers facts between commands and
// is saved with the profile. Chapters add or replace rules with defineEvidence(). A rule that is missing can never be met.
// ev: {cmd, sub, ok, cancelled, declined, summaries, plan, steps, before: [address], after: [address], started: [address], edited, chapter, ws, puzzle, hintTier}
export const EVIDENCE = {}
export function defineEvidence(concept, rules) { EVIDENCE[concept] = { ...EVIDENCE[concept], ...rules } }

const acts = ev => (ev.plan?.actions ?? []).map(a => a.action)
const changes = ev => !!ev.plan && ev.ok && acts(ev).some(a => a !== 'no-op' && a !== 'read')
const refused = /lock file|not installed|initiali[sz]|Missing required provider/i
const later = (ev, n) => Number(ev.chapter.slice(2)) >= n

/** Keeps the facts that rules need across commands. Called after the rules have seen the event. */
export function remember(ev, m) {
  if (ev.sub === 'plan' && ev.ok) { const sig = JSON.stringify(ev.plan?.actions.map(a => [a.address, a.action, a.after]) ?? []); if (!(m.plans ??= []).includes(sig)) m.plans.push(sig); m.plans = m.plans.slice(-6); if (ev.plan && acts(ev).some(a => a === 'delete' || a === 'replace')) m.red = true }
  if (ev.sub === 'init') { if (ev.ok) m.inited = true }
  else if (!ev.ok && ev.summaries.some(s => refused.test(s))) m.refused = true
  if (ev.sub === 'validate') { if (!ev.ok) m.validateFailed = true; else if (m.validateFailed) m.validateMended = true }
  if (ev.steps?.length) { m.plans = []; m.red = false; m.partial = !ev.ok }
}

defineEvidence('iac', { discovered: changes, applied: (ev, m) => ev.sub === 'plan' && ev.edited && changes(ev) && (m.plans?.length ?? 0) > 0 })
defineEvidence('resources', { discovered: ev => ev.sub === 'page' || changes(ev), applied: ev => ev.ok && !!ev.steps?.some(s => s.action === 'create' && !ev.started.includes(s.address)) })
defineEvidence('init', { discovered: (ev, m) => ev.sub === 'init' || ev.summaries.some(s => refused.test(s)), applied: (ev, m) => ev.sub === 'init' && ev.ok && !m.refused })
defineEvidence('validate', { discovered: ev => ev.sub === 'validate', applied: (ev, m) => ev.sub === 'plan' && ev.ok && !!m.validateMended, mastered: (ev, m) => ev.sub === 'validate' && !ev.ok && later(ev, 5) && !m.plans?.length })
defineEvidence('plan', { discovered: changes, applied: (ev, m) => ev.sub === 'plan' && ev.ok && (m.plans?.length ?? 0) >= 1 && !m.plans.includes(JSON.stringify(ev.plan?.actions.map(a => [a.address, a.action, a.after]) ?? [])), mastered: (ev, m) => later(ev, 4) && ev.ok && !!m.red && changes(ev) && !acts(ev).some(a => a === 'delete' || a === 'replace') })
defineEvidence('apply', { discovered: ev => !!ev.steps?.length, applied: (ev, m) => ev.ok && !!ev.steps?.length && !!m.partial && ev.sub === 'apply' })
defineEvidence('state', { discovered: ev => ev.sub === 'state' && ev.ok })
defineEvidence('outputs', { discovered: ev => ev.sub === 'output' && ev.ok })
defineEvidence('destroy', { discovered: ev => acts(ev).some(a => a === 'delete' || a === 'replace') })
defineEvidence('drift', { discovered: ev => (ev.plan?.drift?.length ?? 0) > 0 })
