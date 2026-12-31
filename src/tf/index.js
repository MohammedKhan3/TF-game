// Public entry point of the Terraform simulator. See ARCHITECTURE.md, "Simulator contract".
export { Workspace } from './cli.js'
export { splitArgs, splitLine } from './shell.js'
export { Cloud, Backend, backendKey, parseAddress, configAddr } from './store.js'
export { parseHCL, parseExpr } from './parser.js'
export { highlight, fmt } from './highlight.js'
export { TF_VERSION } from './config.js'
export { functionNames } from './functions.js'
