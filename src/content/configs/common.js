// Shared text blocks and the runner for a chapter's past.
export const REACH = `    reach = {
      source  = "farrow/reach"
      version = "~> 2.0"
    }
`
export const SIGNAL = `    signal = {
      source  = "vane/signal"
      version = "~> 1.2"
    }
`
export const needs = (...makers) => `terraform {
  required_providers {
${makers.join('')}  }
}
`
/** Runs commands that belong to the past. They must work, or the chapter is broken. */
export function past(ws, ...commands) {
  for (const c of commands) {
    const r = ws.run(c)
    if (!r.ok || r.prompt) throw new Error(`history: "${c}" ${r.prompt ? 'prompted' : 'failed'}\n${r.lines.map(l => l.text).join('\n')}`)
  }
}
export const INIT = 'terraform init'
export const APPLY = 'terraform apply -auto-approve'
