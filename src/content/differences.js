// The journal page "How this differs from real Terraform" (TERRAFORM_CURRICULUM.md 4.9). Everything the player should not
// carry over to a real terminal belongs here; the last entries are the differences allowed by tools/differential-scenarios.mjs.
export const DIFFERENCES = [
  { title: 'No reset out there', body: 'A checkpoint here can put the world back. Real infrastructure has no reset. What is destroyed is gone, with its data, unless someone kept a backup.' },
  { title: 'Real things cost money', body: 'Outside, most resources belong to an account. They need credentials, which must never be written into a configuration, and many are paid for until they are destroyed.' },
  { title: 'The makers are invented', body: 'The bridges, the lamps and their providers exist only in the Reach. The language, the commands and the way of working are real.' },
  { title: 'No connection', body: 'Nothing is downloaded and nothing outside this game can change. Providers such as hashicorp/aws are real, but the slate cannot reach them.' },
  { title: 'Lock file and signatures', body: 'The lock file has the right shape, but its hashes, and the signing keys that init names, are illustrative.' },
  { title: 'Time', body: 'The slate decides at once and the world follows. The durations it prints are invented. Real operations can take minutes, sometimes more.' },
  { title: 'Order', body: 'Independent work happens here in the same order every time. Real Terraform may start and finish it in any order.' },
  { title: 'Part of the language', body: 'Some things are missing: provisioners, dynamic and ephemeral blocks, removed blocks, remote modules and many functions. The slate then says "not supported in this simulator". That is its limit, not your mistake.' },
  { title: 'Part of the commands', body: 'Commands such as workspace, test and login, and some options, are real but not available here. Help texts are shorter, and so are the records of validate -json and show -json.' },
  { title: 'A small shell', body: 'The slate understands &&, ||, ; and # comments, as a shell does. It has no pipes, redirection or other programs.' },
  { title: 'Console shortcut', body: 'Here "terraform console 1 + 2" answers at once. The real console only takes expressions at its own prompt.' },
  { title: 'Numbers', body: 'Numbers here have about 16 digits; 1 / 3 shows far more in real Terraform. Dividing by zero is an error here; real Terraform makes an infinite number that it then cannot show.' },
  { title: 'Errors', body: 'If a file has several syntax errors, the slate reports the first one. Real Terraform may list more, and its init prints some errors twice. A few messages about regular expressions are worded differently.' },
  { title: 'Warnings with -auto-approve', body: 'Real Terraform prints the warnings of the plan after the work is done. The slate prints them before.' },
  { title: 'After -target', body: 'Real Terraform also warns "Applied changes may be incomplete", because -target leaves the rest unchecked. The slate does not, but the advice stands: run a plan without -target afterwards.' },
  { title: 'destroy -target', body: 'After it the slate lists the outputs; real Terraform does not. The slate also refreshes only the targets and what depends on them.' },
]
