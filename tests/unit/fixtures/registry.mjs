// A small provider for simulator tests. Not the game's provider: it only has to exercise every schema feature.
import { Backend, Cloud, Workspace } from '../../../src/tf/index.js'

const slate = {
  versions: ['1.0.0', '1.4.0', '2.0.0', '2.1.0'],
  configSchema: { region: { type: 'string', required: true }, token: { type: 'string', sensitive: true } },
  resources: {
    // length changes in place, material needs a new bridge
    slate_bridge: {
      idPrefix: 'brg',
      duration: 2,
      attrs: {
        length: { type: 'number', required: true, validate: v => (v < 1 ? 'length must be at least 1' : null) },
        material: { type: 'string', default: 'wood', forceNew: true },
        anchor: { type: 'string' },
        tags: { type: 'map(string)' },
      },
      failWhen: a => (a.material === 'glass' && a.length > 10 ? { summary: 'creating Slate Bridge: SpanTooLong', detail: 'A glass bridge cannot be longer than 10.' } : null),
      failDestroyWhen: a => (a.tags?.occupied ? 'deleting Slate Bridge: somebody is standing on it' : null),
    },
    slate_lamp: {
      idPrefix: 'lmp',
      attrs: {
        color: { type: 'string', default: 'amber' },
        power: { type: 'string' },
        lit: { type: 'bool', default: true },
      },
      failWhen: a => (a.color === 'void' ? 'creating Slate Lamp: InvalidColor: void is not a color' : null),
    },
    // signal is computed and changes with the frequency; region comes from the provider configuration
    slate_relay: {
      idPrefix: 'rly',
      attrs: {
        frequency: { type: 'number', required: true },
        secret: { type: 'string', sensitive: true },
        signal: { type: 'string', computed: true, recomputeOn: ['frequency'] },
        region: { type: 'string', computed: true },
      },
      compute: (a, ctx) => ({ signal: `sig-${a.frequency}-${ctx.hash(4)}`, region: ctx.config.region }),
    },
  },
  dataSources: {
    slate_beacon: {
      attrs: { name: { type: 'string', required: true }, height: { type: 'number', computed: true } },
      read(q, cloud) {
        const o = cloud.find('slate_beacon', a => a.name === q.name)
        if (!o) throw new Error(`no beacon named "${q.name}"`)
        return o.attrs
      },
    },
  },
}

export const registry = { 'slate-co/slate': slate }

export const HEADER = `terraform {
  required_providers {
    slate = {
      source  = "slate-co/slate"
      version = "~> 2.0"
    }
  }
}
provider "slate" {
  region = "north"
}
`

/** A workspace with the slate provider. `main` is appended to the provider header. */
export function workspace(main = '', opts = {}) {
  const { files, header = HEADER, ...rest } = opts
  return new Workspace({ files: { 'main.tf': header + main, ...files }, registry, cloud: new Cloud(), backends: new Map(), ...rest })
}
export const text = r => r.lines.map(l => l.text).join('\n')
/** Runs commands that must succeed; returns the last result. */
export function ok(ws, ...cmds) {
  let r
  for (const c of cmds) {
    r = ws.run(c)
    if (!r.ok || r.prompt) throw new Error(`${c} ${r.prompt ? 'prompted' : 'failed'}:\n${text(r)}`)
  }
  return r
}
/** Workspace that is initialised and applied. */
export function applied(main, opts) {
  const ws = workspace(main, opts)
  ok(ws, 'terraform init', 'terraform apply -auto-approve')
  return ws
}
export const edit = (ws, main, header = HEADER) => ws.setFile('main.tf', header + main)
/** "address:action" for everything a plan would touch. */
export const acts = r => r.plan.actions.filter(a => a.action !== 'no-op').map(a => `${a.address}:${a.action}`)
export const attrsOf = (ws, addr) => {
  for (const r of ws.state.resources) {
    for (const i of r.instances) {
      const key = i.index_key === undefined ? '' : `[${JSON.stringify(i.index_key)}]`
      if (`${r.module ? `${r.module}.` : ''}${r.mode === 'data' ? 'data.' : ''}${r.type}.${r.name}${key}` === addr) return i.attributes
    }
  }
  return undefined
}
export const lock = (over = {}) => ({ ID: '11111111-2222-3333-4444-555555555555', Path: 'vault/slate.tfstate', Operation: 'OperationTypeApply', Who: 'wren@relay-7', Version: '1.17.3', Created: '2031-03-02 04:11:09.5 +0000 UTC', Info: '', ...over })
export { Backend, Cloud, Workspace }
