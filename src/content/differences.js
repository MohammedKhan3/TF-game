// The journal page "How this differs from real Terraform" (TERRAFORM_CURRICULUM.md 4.9). Everything the player should not
// carry over to a real terminal belongs here; the last entries are the differences allowed by tools/differential-scenarios.mjs.
export const DIFFERENCES = [
  { title: 'No reset out there', body: 'A checkpoint here can put the world back. Real infrastructure has no reset. What is destroyed is gone, with its data, unless someone kept a backup.' },
  { title: 'Real things cost money', body: 'Outside, most resources belong to an account. They need credentials, which must never be written into a configuration, and many are paid for until they are destroyed.' },
  { title: 'The makers are invented', body: 'The bridges, the lamps and their providers exist only in the Reach. The language, the commands and the way of working are real.' },
  { title: 'No connection', body: 'Nothing is downloaded and nothing outside this game can change. Providers such as hashicorp/aws are real, but the slate cannot reach them.' },
  { title: 'Lock file and signatures', body: 'The lock file has the right shape, but its hashes are illustrative. So are the signing keys that init names, and the request numbers in messages about remote state.' },
  { title: 'Time', body: 'The slate decides at once and the world follows. The durations it prints are invented. Real operations can take minutes, sometimes more.' },
  { title: 'Order', body: 'Independent work happens here in the same order every time. Real Terraform may start and finish it in any order.' },
  { title: 'Part of the language', body: 'Some things are missing: provisioners, dynamic and ephemeral blocks, removed blocks, for_each in an import block, remote modules and many functions. The slate then says "not supported in this simulator". That is its limit, not your mistake.' },
  { title: 'Kinds of files', body: 'Real Terraform also reads JSON files (.tf.json, .tfvars.json) and merges override files. The slate refuses override files and JSON value files, and does not read .tf.json at all.' },
  { title: 'Part of the commands', body: 'Commands such as workspace, test and login, and some options, such as the one that writes configuration for an import, are real but not available here. Help texts are shorter, and so are the records of validate -json and show -json.' },
  { title: 'A small shell', body: 'Commands can be chained with &&, || and ;, as in a real shell. TF_VAR_name=value works in front of a command, and with export and unset. Besides terraform the slate knows only ls, cat, cd, clear and help. There are no pipes, no redirection, no $ and no other programs.' },
  { title: 'Console shortcut', body: 'Here "terraform console 1 + 2" answers at once. The real console only takes expressions at its own prompt.' },
  { title: 'Numbers', body: 'Numbers here have about 16 digits; 1 / 3 shows far more in real Terraform. Dividing by zero is an error here; real Terraform makes an infinite number that it then cannot show.' },
  { title: 'Errors', body: 'If a file has several syntax errors, the slate reports the first one. Some real commands print the same error twice or three times. Where several names are equally close, the suggestion varies. A few messages about regular expressions are worded differently.' },
  { title: 'Fewer words', body: 'Where real Terraform adds a second, different error to one mistake, the slate may show only the first. A few messages, such as an index past the end of a module or an unanswered init -migrate-state, are worded a little differently.' },
  { title: 'Rare mistakes', body: 'Real Terraform lists more steps of a circle that goes through a module, and it crashes on depends_on = [self], where the slate reports an error.' },
]
