// What Terraform 1.17.3 has beyond this simulator. A name listed here is reported as "not supported in this simulator",
// never as unknown, so that nobody leaves with a false idea of the real tool.
// Sources: `terraform metadata functions -json`, commands.go, internal/command/arguments and internal/configs of v1.17.3.
import { err } from './diag.js'

const w = s => s.trim().split(/\s+/)

export const REAL_FUNCTIONS = w(`abs abspath alltrue anytrue base64decode base64encode base64gzip base64sha256 base64sha512 basename bcrypt can ceil
  chomp chunklist cidrhost cidrnetmask cidrsubnet cidrsubnets coalesce coalescelist compact concat contains convert csvdecode dirname distinct element
  endswith ephemeralasnull file filebase64 filebase64sha256 filebase64sha512 fileexists filemd5 fileset filesha1 filesha256 filesha512 flatten floor
  format formatdate formatlist indent index issensitive join jsondecode jsonencode keys length log lookup lower matchkeys max md5 merge min nonsensitive
  one parseint pathexpand plantimestamp pow range regex regexall replace reverse rsadecrypt sensitive setintersection setproduct setsubtract setunion
  sha1 sha256 sha512 signum slice sort split startswith strcontains strrev substr sum templatefile templatestring textdecodebase64 textencodebase64
  timeadd timecmp timestamp title tobool tolist tomap tonumber toset tostring transpose trim trimprefix trimspace trimsuffix try upper urlencode uuid
  uuidv5 values yamldecode yamlencode zipmap`)

/** Command -> subcommands. */
export const REAL_COMMANDS = {
  apply: [], console: [], destroy: [], env: ['list', 'select', 'new', 'delete'], fmt: [], 'force-unlock': [], get: [], graph: [], import: [], init: [],
  login: [], logout: [], metadata: ['functions'], modules: [], output: [], plan: [], providers: ['lock', 'mirror', 'schema'], push: [], query: [],
  refresh: [], show: [], stacks: [], state: ['identities', 'list', 'migrate', 'mv', 'pull', 'push', 'replace-provider', 'rm', 'show'], taint: [], test: [],
  untaint: [], validate: [], version: [], workspace: ['list', 'new', 'select', 'show', 'delete'],
}

const OPERATION = 'allow-deferral backup destroy invoke lock lock-timeout minimal-refresh parallelism refresh refresh-only replace state state-out target var var-file compact-warnings input json policies'
const STATE = 'state lock lock-timeout backup ignore-remote-version var var-file'
/** Options of each command, without the leading dash. */
export const REAL_FLAGS = Object.fromEntries(Object.entries({
  init: 'backend backend-config cloud compact-warnings enable-pluggable-state-storage-experiment force-copy from-module get ignore-remote-version input json lock lock-timeout lockfile migrate-state plugin-dir reconfigure state-provider-lock-file target test-directory upgrade var var-file',
  validate: 'json no-tests query test-directory var var-file',
  plan: `${OPERATION} detailed-exitcode generate-config-out out`,
  apply: `${OPERATION} auto-approve`,
  destroy: `${OPERATION} auto-approve`,
  refresh: OPERATION,
  output: 'json raw state var var-file',
  show: 'json var var-file',
  fmt: 'check diff list recursive write',
  import: 'allow-deferral compact-warnings config ignore-remote-version input lock lock-timeout backup state state-out parallelism target var var-file',
  'force-unlock': 'force',
  console: 'compact-warnings input plan scope state target var var-file',
  graph: 'draw-cycles format module-depth plan type verbose var var-file',
  providers: 'test-directory var var-file',
  taint: `allow-missing state-out ${STATE}`,
  untaint: `allow-missing state-out ${STATE}`,
  version: 'json',
  'state list': 'id state',
  'state show': 'json state var var-file',
  'state mv': `backup-out dry-run state-out ${STATE}`,
  'state rm': `dry-run ${STATE}`,
  'state pull': 'var var-file',
}).map(([k, v]) => [k, w(v)]))

/** Block types and arguments of the language that exist only in the real tool, by the block that contains them ('' = top level). */
export const REAL_BLOCKS = {
  '': ['ephemeral', 'action', 'removed'],
  terraform: ['cloud', 'state_store', 'provider_meta'],
  resource: ['provisioner', 'connection', 'dynamic'],
  data: ['dynamic'],
  provider: ['dynamic'],
  check: ['data'],
  lifecycle: ['action_trigger'],
  output: ['postcondition'],
}
export const REAL_ARGUMENTS = {
  terraform: ['experiments', 'language'],
  variable: ['ephemeral', 'deprecated', 'const'],
  output: ['ephemeral', 'deprecated', 'type'],
  module: ['ignore_nested_deprecations'],
  import: ['identity', 'provider', 'for_each'],
}

/** Namespaces and names of providers that many people meet first. Used only to say that they are real. */
const KNOWN_PROVIDERS = new Set(w(`hashicorp/aws hashicorp/azurerm hashicorp/azuread hashicorp/google hashicorp/google-beta hashicorp/kubernetes hashicorp/helm
  hashicorp/random hashicorp/null hashicorp/local hashicorp/archive hashicorp/time hashicorp/tls hashicorp/http hashicorp/external hashicorp/dns
  hashicorp/cloudinit hashicorp/vault hashicorp/consul hashicorp/nomad hashicorp/tfe hashicorp/vsphere hashicorp/template integrations/github
  cloudflare/cloudflare digitalocean/digitalocean datadog/datadog oracle/oci aliyun/alicloud hetznercloud/hcloud linode/linode kreuzwerker/docker
  gitlabhq/gitlab grafana/grafana mongodb/mongodbatlas snowflake-labs/snowflake okta/okta pagerduty/pagerduty newrelic/newrelic azure/azapi
  opentelekomcloud/opentelekomcloud ovh/ovh scaleway/scaleway vultr/vultr terraform-provider-openstack/openstack bpg/proxmox telmate/proxmox`))
export const isKnownProvider = short => KNOWN_PROVIDERS.has(short.toLowerCase())

export const NOT_HERE = 'is not supported in this simulator'
export const notHere = (what, detail, range, extra) => err('Not supported in this simulator', `${what} ${NOT_HERE}.${detail ? ` ${detail}` : ''}`, range, extra)
