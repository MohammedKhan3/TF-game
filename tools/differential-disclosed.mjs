// Reasons for which a scenario may differ from the real CLI. Each is told to the player in src/content/differences.js.
export const DISCLOSED = {
  twice: 'the CLI prints some errors more than once (structural ones in `init`, sometimes in a second wording, stray labels everywhere)',
  first: 'only the first syntax error of a file is reported',
  help: 'help texts are shorter',
  near: 'where several command names are equally near, the CLI suggests one of them at random',
  order: 'undeclared variables are listed in the order of the file; the CLI has no fixed order',
  zero: 'dividing by zero is an error (the CLI produces an infinite number that it cannot show)',
  loop: 'a circle that goes through a module is listed with fewer steps',
  unsupported: 'the option or argument is refused as not supported in this simulator',
  crash: 'the real CLI crashes here; the simulator reports the mistake',
  source: 'a module source that needs a variable without a value: `plan` names the source, the CLI names the variable',
  wording: 'the same error, worded a little differently',
  second: 'the CLI adds a second, different error',
  digits: 'numbers have about 16 significant digits',
}
