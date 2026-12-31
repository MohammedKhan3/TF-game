# Terraform curriculum and simulator fidelity spec

Ground truth: **Terraform CLI 1.17.3** (linux_amd64, SHA256 verified). Real output is in `tests/golden/<case>/expected.txt`; re-capture with
`node tools/capture-golden.mjs`. Where `terraform_data` cannot produce a message, the text comes from the v1.17.3 source or binary and is marked **[source]**.
Language facts were checked against developer.hashicorp.com; links are at the end.

Contents: 1. Chapter plan · 2. Concepts · 3. Reference facts · 4. Simulator fidelity spec · 5. Sources

---

## 1. Chapter plan

Every concept climbs the same ladder. The world asks the question first; the word for it comes later.

- **Discover**: the player sees an effect with no explanation.
- **Investigate**: they read real files, state or output to find the cause.
- **Experiment**: a safe place to change something and see the plan.
- **Understand**: they predict a plan correctly before running it.
- **Apply**: they solve a problem that has several valid solutions.
- **Master**: later, unprompted, they use it together with other concepts.

| Ch | Concepts | Discover | Investigate | Experiment | Understand | Apply | Master |
|---|---|---|---|---|---|---|---|
| 1 | IaC, resources, init, plan, apply | A ruined bridge has a block of text that describes it | Read `main.tf`; `plan` refuses until `init` has run | Change `length`, plan again, watch the hologram change | Predict that a second apply changes nothing | Build a bridge that really spans the gap | Ch 8: write a resource from an empty file |
| 2 | Providers, data sources, validate | A block type nobody here can make: its provider is absent | `required_providers`, lock file; an old tower exists but is in no state | Break a reference and compare `validate` with `plan` | Tell "I manage this" from "I only read this" | Anchor a new object to one read by a data source | Ch 6: a data source whose read waits until apply |
| 3 | Variables, outputs, locals | The same number is typed in five places, one wrong | Find which source supplied a value | Set one variable three ways and see who wins | Predict the winner; say why a local cannot be set from outside | Reuse one configuration at two sites; open a door with an output | Ch 7: variables and outputs as a module's interface |
| 4 | count, for_each | A row of lamps from one block | `state list` shows `[0]`, `["north"]` | Remove the middle lamp under each and compare plans | Predict which lamps go dark | Remove one lamp without disturbing the others | Ch 5/7: address instances in state and in modules |
| 5 | State, drift, remote state, locking | Something moved and the code did not | `state list`, `state show`, `plan -refresh-only` | Move an object by hand, then plan | Choose: restore the config's version, or accept the new one | Two operators, one state: wait for a live lock, release a dead one | Ch 8: diagnose drift without a hint |
| 6 | Dependencies, destroy | A tower is raised before its foundation and fails | Look for a missing reference; read the order of the apply log | Add a reference, then `depends_on`; make a cycle | Predict create order, then reversed destroy order | Dismantle one structure and leave its neighbours | Ch 8: recover from a partial apply |
| 7 | Modules | Three identical towers, one source directory | Module addresses in state; "Module not installed" | Change an input of one call | Predict which towers a change inside the module touches | Extract a module; keep the objects with `moved` | Ch 8: compose modules through outputs |
| 8 | Synthesis | The whole region is broken | Player picks the tools | Free | Player explains the plan by acting on it safely | Rebuild with modules, `for_each`, remote state | No new concept is introduced here |

---

## 2. Concepts

"Evidence" is behaviour the game can check in world, state or command history. Never check the player's text.
Journal texts are 70 words or fewer.

### 2.1 Infrastructure as Code (ch 1)
**Truth.** Infrastructure is described in files that can be read, reviewed, versioned and re-run. Terraform's language is declarative: you describe the end result, and Terraform works out the steps.
**Avoid.** "The file is a script that runs top to bottom": block order and file names do not matter; all `.tf` files in a directory are one module. "Editing the file changes the world": only apply does.
**Safe analogy.** A blueprint that the builders compare with the building. **Unsafe.** A spell or recipe (implies ordered steps and instant effect).
**Evidence.** Edits, then plans before expecting an effect; reorders blocks or splits files without fear.
**Journal.** *The world is written down. A configuration describes what should exist, not the steps to make it. Order in the file does not matter. Because it is text, it can be reviewed, shared and used again.*
```hcl
resource "aws_s3_bucket" "archive" {
  bucket = "lost-archive-example"
}
```

### 2.2 Providers (ch 2)
**Truth.** A provider is a plugin that teaches Terraform a set of resource types and data sources and talks to that platform's API. `required_providers` says which ones and which versions; a `provider` block configures one.
**Avoid.** "Providers are part of Terraform": they are separate downloads (`terraform_data` is the built-in exception). "A `provider` block installs it": `init` does. "Provider means cloud": many are not (`random`, `tls`).
**Safe analogy.** A translator, or a guild that knows one craft. **Unsafe.** A shop or a power source; a provider holds none of your objects.
**Evidence.** Adds the requirement, runs `init` without being told, then uses the new type.
**Journal.** *Terraform alone cannot shape stone or light. Each provider is a plugin that knows one platform and the things it can make. I state which providers I need; init fetches them and records the exact versions.*
```hcl
terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = "eu-west-1"
}
```

### 2.3 Resources (ch 1)
**Truth.** A `resource` block declares one object (or several, with `count`/`for_each`) that Terraform manages through its whole life: create, update, replace, destroy. Its address is `type.name`.
**Avoid.** "The name label is the object's real name": it is local to the module; renaming it plans a destroy and a create unless there is a `moved` block. "Deleting the block means Terraform forgets the object": it plans to destroy it. "Any change rebuilds it": the provider decides, per argument, between update in place and replacement.
**Safe analogy.** An entry in the blueprint, tied to one real object. **Unsafe.** The object itself.
**Evidence.** Reads `~` and `-/+` correctly: declines a plan that would replace something still needed.
**Journal.** *A resource block declares something Terraform must create and look after. Two labels give its address: the type, then my own name for it. Remove the block and Terraform plans to destroy the object. Some changes alter it in place; others must replace it.*
```hcl
resource "aws_instance" "beacon" {
  ami           = "ami-0123456789abcdef0"
  instance_type = "t3.micro"

  tags = {
    Name = "beacon"
  }
}
```

### 2.4 Data sources (ch 2)
**Truth.** A `data` block reads information about something that exists outside this configuration; it never creates, changes or destroys it. It is read during planning when possible, and during apply if it depends on values or changes that are still pending.
**Avoid.** "Data imports the object": it stays unmanaged. "A missing object gives an empty result": most providers return an error, which stops the plan. "It is a variable": it is a live query, repeated on each run.
**Safe analogy.** A spyglass or a survey. **Unsafe.** Picking up, claiming or taming the object.
**Evidence.** References `data.type.name.attr` instead of copying a value; the reading survives when the old object changes.
**Journal.** *Not everything here is mine. A data block looks something up and hands me its details, but never creates, changes or destroys it. Terraform looks again on every run, so my design follows what is really there.*
```hcl
data "aws_ami" "linux" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-x86_64"]
  }
}

resource "aws_instance" "beacon" {
  ami           = data.aws_ami.linux.id
  instance_type = "t3.micro"
}
```

### 2.5 Variables (ch 3)
**Truth.** Input variables are a module's parameters. For the root module, values come from several sources with a fixed precedence (section 3.1); without a value or a default, Terraform prompts, or fails with `-input=false`.
**Avoid.** "Variables vary during a run": each has one value per run. "`sensitive = true` encrypts it": it only hides the value in output; state still holds it. "Anyone can set a child module's variable with `-var`": only the calling `module` block sets it.
**Safe analogy.** Dials on the outside of a machine. **Unsafe.** A box whose contents change as you go.
**Evidence.** Meets two sites' needs without editing the resource; overrides a value from the right source.
**Journal.** *A variable is a setting that the user of a configuration supplies. It can have a type, a default and validation rules. A value on the command line beats one from a file, a file beats the environment, and the default comes last.*
```hcl
variable "instance_type" {
  type        = string
  description = "Size of the beacon server"
  default     = "t3.micro"

  validation {
    condition     = startswith(var.instance_type, "t3.")
    error_message = "Only t3 sizes are allowed here."
  }
}

resource "aws_instance" "beacon" {
  ami           = "ami-0123456789abcdef0"
  instance_type = var.instance_type
}
```

### 2.6 Outputs (ch 3)
**Truth.** An `output` exposes a value from a module: to the person or tool running Terraform (root module), or to the calling module (child module). Root outputs are stored in state and change only on apply.
**Avoid.** "Outputs print whatever is in the code now": `terraform output` reads state, so a new output needs an apply. "Child outputs show up at the root": they must be passed on. "`sensitive` hides it everywhere": `output NAME`, `-raw` and `-json` still show it.
**Safe analogy.** A window or gauge on the machine. **Unsafe.** A log message.
**Evidence.** Adds an output, applies, then uses the value elsewhere.
**Journal.** *An output is a value a module chooses to show. At the root I can read it after an apply; inside a module, only its outputs are visible to the caller. Output values are saved in the state.*
```hcl
output "beacon_ip" {
  description = "Public address of the beacon"
  value       = aws_instance.beacon.public_ip
}
```

### 2.7 Locals (ch 3)
**Truth.** A local value names an expression inside one module, so it is written once. It cannot be set from outside.
**Avoid.** "Locals are variables with defaults": nothing external can override them. "Declared in `local`": the block is `locals`, the reference is `local.name`. "Evaluated in order": they follow references, like everything else.
**Safe analogy.** A note in the margin, used in many places. **Unsafe.** A dial (that is a variable).
**Evidence.** Fixes a repeated value in one place; one edit changes several holograms.
**Journal.** *When the same idea appears in many places, I give it a name in a locals block and refer to it with local. One change then reaches every use. Unlike a variable, a local cannot be set from outside the module.*
```hcl
locals {
  common_tags = {
    Project = "lost-infrastructure"
    Owner   = "restorers"
  }
}

resource "aws_s3_bucket" "archive" {
  bucket = "lost-archive-example"
  tags   = local.common_tags
}
```

### 2.8 Init (ch 1)
**Truth.** `terraform init` prepares a working directory: it configures the backend, installs child modules, installs providers, and records provider versions in `.terraform.lock.hcl`. It creates no infrastructure and is safe to repeat.
**Avoid.** "Run it before every plan": only when first used, or when backend, modules or providers change. "It starts or resets the project": it deletes neither configuration nor state. "It checks everything": it does refuse unparseable and some invalid configuration, but `validate` is the check.
**Safe analogy.** Setting up camp and unpacking tools. **Unsafe.** Creating the world.
**Evidence.** Re-runs `init` after adding a module or provider, prompted only by Terraform's own error.
**Journal.** *Before work begins, init makes the directory ready: it installs the providers I name, the makers of these parts, and any modules; it connects the place where state is kept and writes the lock file of versions. It builds nothing. I run it again when any of those change.*
```hcl
# A complete file: which provider it needs, and one thing to make.
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

resource "random_pet" "name" {
  length = 2
}
```

### 2.9 Validate (ch 2)
**Truth.** `terraform validate` checks syntax and internal consistency: references, argument names, types. It does not contact remote services or look at state.
**Avoid.** "Valid means it will work": quotas, name clashes and wrong IDs appear at plan or apply. "It needs no init": it needs installed providers and modules. "It evaluates my values": an input variable's value is unknown to it, so a bad `-var` passes validate.
**Safe analogy.** Proofreading. **Unsafe.** A guarantee or a rehearsal (that is plan).
**Evidence.** Uses `validate` to locate an error, then still plans before applying.
**Journal.** *Validate proofreads my configuration: braces, argument names, types and references. It never looks at the real world, so a valid configuration can still fail. It finds a mistake quickly; the plan shows me what would happen.*
```hcl
resource "random_pet" "name" {
  length    = 2
  separator = "-"
}

output "name" {
  value = random_pet.name.id
}
```

### 2.10 Plan (ch 1)
**Truth.** `terraform plan` refreshes its view of the managed objects, compares them with the configuration, and shows the actions that would make them match. It changes nothing real. A plan saved with `-out` is exactly what `apply` runs.
**Avoid.** "Plan compares the file with the previous file": it compares configuration with state refreshed from reality. "Apply always does what the last plan showed": only for a saved plan; otherwise `apply` plans again. "A good plan cannot fail": apply still can.
**Safe analogy.** A hologram of what would change. **Unsafe.** A prophecy.
**Evidence.** Plans before applying; backs out of a plan with an unwanted destroy.
**Journal.** *A plan shows what would change before anything does. Plus creates, tilde updates in place, minus destroys, and minus with plus replaces. Values marked known after apply do not exist yet. Read the last line, and always look for destroys.*
```hcl
# Shows "+ create" on the first plan and "No changes" after apply.
resource "random_id" "suffix" {
  byte_length = 4
}
```

### 2.11 Apply (ch 1)
**Truth.** `terraform apply` makes a plan, asks for approval (only `yes` counts), performs the actions in dependency order and records the results in state.
**Avoid.** "It is all or nothing": if one action fails, completed ones stay and are in state; there is no rollback. "Applying twice makes two": a second apply finds no changes. "`y` is enough": it cancels.
**Safe analogy.** Builders carrying out an approved plan. **Unsafe.** Undoable magic; undo means changing the configuration and applying again.
**Evidence.** After a partial failure, fixes the cause and applies again instead of starting over.
**Journal.** *Apply carries out a plan once I answer yes. It works through dependencies, side by side where it can, and writes each result into the state. If something fails, finished work remains. I fix the cause and apply again; only what is missing is done.*
```hcl
resource "random_id" "suffix" {
  byte_length = 4
}

resource "aws_s3_bucket" "archive" {
  bucket = "lost-archive-${random_id.suffix.hex}"
}
```

### 2.12 State (ch 5)
**Truth.** State maps each resource address to a real object and stores its last known attributes. Terraform uses it to know what it manages and to compute differences.
**Avoid.** "State is a cache I can delete": without it Terraform plans to create everything again, and the old objects are orphaned. "State is the desired state": that is the configuration. "`state rm` destroys": it only forgets. "Safe to commit": it can contain secrets in plain text.
**Safe analogy.** A ledger linking names to real things. **Unsafe.** A save game or backup: restoring it does not restore the world.
**Evidence.** Uses `state list`/`state show` to find which object an address means.
**Journal.** *State is Terraform's ledger. For each address it records which real object belongs to it and what was last known about it. Lose the ledger and Terraform no longer knows what it manages. It may hold secrets in plain text, so guard it.*
```hcl
# After a rename, "moved" updates the ledger; the server is not rebuilt.
resource "aws_instance" "lighthouse" {
  ami           = "ami-0123456789abcdef0"
  instance_type = "t3.micro"
}

moved {
  from = aws_instance.beacon
  to   = aws_instance.lighthouse
}
```

### 2.13 Drift (ch 5)
**Truth.** Drift is a difference between a real object and what Terraform last recorded, caused by a change made outside Terraform. A normal plan proposes returning managed arguments to the configuration; `-refresh-only` proposes updating state and leaves the object alone.
**Avoid.** "Terraform watches and repairs": nothing happens until someone runs it. "Terraform finds stray objects": it only refreshes what is in state. "Refresh-only keeps the change for good": if the configuration still disagrees, the next plan reverts it. "Plan always announces drift": see 4.4.
**Safe analogy.** Someone moved the furniture; the ledger and room disagree. **Unsafe.** Decay over time, or corruption.
**Evidence.** Chooses between applying the configuration and editing it to match, according to which version the world needs.
**Journal.** *Someone changed the world by hand, and it no longer matches the ledger. That is drift. Terraform notices only when I run it. I can apply to restore what the code says, or change the code to keep the new form.*
```hcl
# Changes to this tag made outside Terraform are deliberately left alone.
resource "aws_instance" "beacon" {
  ami           = "ami-0123456789abcdef0"
  instance_type = "t3.micro"

  lifecycle {
    ignore_changes = [tags["LastPatched"]]
  }
}
```

### 2.14 Remote state and locking (ch 5)
**Truth.** A backend decides where state lives. A remote backend lets a team share one state; if it supports locking, operations that could write state take a lock, so two runs cannot overwrite each other. `force-unlock` removes a lock left behind.
**Avoid.** "Remote state runs Terraform remotely": with most backends it runs on your machine. "The lock protects the infrastructure": it protects state; consoles still work. "All backends lock": S3 does so only with `use_lockfile = true` (`dynamodb_table` is deprecated). "`force-unlock` is the fix for a lock error": first make sure nobody is running.
**Safe analogy.** One shared ledger with a single pen. **Unsafe.** A password, or a padlock on the objects.
**Evidence.** Reads Who/Operation/Created; waits for a live holder, force-unlocks only a dead one.
**Journal.** *When several people share a world, its ledger must live where all can reach it. While one run holds the lock, others must wait. The lock tells me who took it and when. I force it open only when I am sure that run is dead.*
```hcl
terraform {
  backend "s3" {
    bucket       = "restorers-state-example"
    key          = "island/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
```

### 2.15 Dependencies (ch 6)
**Truth.** A reference from one block to another creates a dependency. Terraform builds a graph, creates dependencies first, destroys in reverse, and runs independent work in parallel (10 at a time by default). `depends_on` is for dependencies that no reference shows.
**Avoid.** "Order in the file sets the order of work." "Use `depends_on` everywhere to be safe": prefer references; it makes plans more cautious, for example delaying data reads. "A cycle can be forced": one edge must be removed.
**Safe analogy.** Foundation before tower; removal from the top. **Unsafe.** A numbered to-do list.
**Evidence.** Fixes ordering with a reference when a value is needed, and `depends_on` only when none is.
**Journal.** *When one block refers to another, Terraform knows which must come first. From these links it draws a graph: build along it, dismantle in reverse, and do unrelated work at the same time. Where no reference shows the need, depends_on states it.*
```hcl
resource "aws_vpc" "island" {
  cidr_block = "10.0.0.0/16"
}

resource "aws_subnet" "harbour" {
  vpc_id     = aws_vpc.island.id
  cidr_block = "10.0.1.0/24"
}
```

### 2.16 Destroy (ch 6)
**Truth.** `terraform destroy` (the same as `apply -destroy`) plans and, after approval, removes every object managed by this configuration's state, in reverse dependency order.
**Avoid.** "It deletes everything in the account": only what is in this state; data sources are untouched. "It is how to remove one thing": delete that block and apply. "It deletes the configuration": apply builds it again, with new objects and lost data.
**Safe analogy.** Taking down the scaffolding you put up. **Unsafe.** An explosion.
**Evidence.** Removes one object by editing configuration; checks the destroy count before `yes`.
**Journal.** *Destroy removes everything this state manages, starting with what depends on others. It asks first, and there is no undo. The code remains, so I can build again, but the new objects are not the old ones. To remove one thing, I delete its block and apply.*
```hcl
resource "aws_s3_bucket" "archive" {
  bucket = "lost-archive-example"

  lifecycle {
    prevent_destroy = true
  }
}
```

### 2.17 count and for_each (ch 4)
**Truth.** Both make several instances from one block. `count` identifies them by position (`x[0]`), `for_each` by the key of a map or set of strings (`x["north"]`). Removing a middle element shifts every later `count` index; with `for_each` only that key is affected.
**Avoid.** "They are loops that run in order": instances are independent. "`for_each` takes a list": use `toset()` or a map. "`count` is wrong": it suits identical copies and on/off (`count = var.enabled ? 1 : 0`). "Any key works": keys must be known at plan time.
**Safe analogy.** Numbered seats versus named seats. **Unsafe.** A machine stamping copies one after another.
**Evidence.** Removes one of many without touching the others; converts to `for_each` with the cost visible in the plan.
**Journal.** *One block can make many. With count they are numbered, so removing one from the middle changes the number of all that follow. With for_each each has a key, and removing one leaves the rest alone. It takes a map or a set of strings.*
```hcl
resource "aws_s3_bucket" "region" {
  for_each = toset(["north", "south", "harbour"])
  bucket   = "restorers-${each.key}-example"
}

resource "aws_instance" "sentry" {
  count         = 2
  ami           = "ami-0123456789abcdef0"
  instance_type = "t3.micro"
}
```

### 2.18 Modules (ch 7)
**Truth.** A module is a directory of `.tf` files. The one you run in is the root module; a `module` block calls another, passing variables in and reading outputs back.
**Avoid.** "A module is a special file type": every configuration is a module. "The caller can read anything inside": only outputs. "Moving a resource into a module is free": its address changes, so without `moved` it is destroyed and recreated. "The lock file pins modules": it covers providers only; pin registry modules with `version`.
**Safe analogy.** A machine with inputs and gauges, built from the same drawing each time. **Unsafe.** Copy and paste; copies do not follow the original.
**Evidence.** Calls one module several times with different inputs; keeps existing objects while extracting it.
**Journal.** *A module is a directory of configuration that can be used again. The caller sets its variables and sees only its outputs. Each call makes its own set of objects, with its own address. Change the module, and every call to it follows.*
```hcl
module "network" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 6.0"

  name = "island"
  cidr = "10.0.0.0/16"
}

output "vpc_id" {
  value = module.network.vpc_id
}
```

---

## 3. Reference facts

### 3.1 Root module variables, highest precedence first
1. `-var` and `-var-file`, in the order given (the last one wins)
2. `*.auto.tfvars` and `*.auto.tfvars.json`, in lexical order (the last file wins)
3. `terraform.tfvars.json`
4. `terraform.tfvars`
5. Environment variables `TF_VAR_name`
6. The variable's `default`

With none of these: interactive prompt, or an error with `-input=false`. Golden: `plan-variables` shows levels 1, 2, 4, 5 and 6 of this order; `variable-missing` shows both failures.
A value for an undeclared variable is a **warning** in a tfvars file, an **error** with `-var`, and silent as `TF_VAR_*`.

### 3.2 What `init` does
1. Backend: configure it, and offer to migrate state if it changed (`-migrate-state` or `-reconfigure`).
2. Modules: resolve local ones in place, download others to `.terraform/modules`.
3. Providers: choose versions that fit the constraints *and* the lock file, download them to `.terraform/providers`, check their hashes.
4. Lock file: create or update `.terraform.lock.hcl`. `-upgrade` ignores the locked versions and picks the newest that the constraints allow.

### 3.3 What to commit
| File | Commit? | Why |
|---|---|---|
| `*.tf` | Yes | The configuration |
| `.terraform.lock.hcl` | **Yes** | Everyone, and CI, gets the same provider versions with verified hashes; upgrades appear in review. Contains no secrets |
| `terraform.tfstate*` | **No** | May hold secrets in plain text; goes stale; Git has no locking, so two people would overwrite each other. Use a remote backend |
| `.terraform/` | No | Local downloads; `init` recreates it |
| `*.tfvars` | Depends | Fine for ordinary settings, never with secrets |
| Saved plans | No | Can contain sensitive values |

### 3.4 Similar things players confuse
| | Changes the world | Changes state |
|---|---|---|
| `plan` | No | No |
| `apply` | Yes | Yes |
| `apply -refresh-only` | No | Yes |
| `state rm`, `state mv` | No | Yes |
| Delete the block + `apply` | Yes (destroys) | Yes |
| `force-unlock` | No | No, only the lock |

---

## 4. Simulator fidelity spec

### 4.1 Layout rules
- Wrap prose at 78 columns. Never wrap plan bodies, source snippets or addresses.
- With colour **off**, errors have no box: blank line, `Error: Summary`, blank line, indented location, blank line, detail. With colour **on**, the same text sits in a box of `╷`, `│`, `╵`. The golden files have colour off; the game terminal is coloured, so draw the box, but compare tests without it.
- Location: `  on main.tf line 2, in resource "terraform_data" "lamp":` then `   2:   input = var.colour`. The line number is right-aligned to 4 columns.
- Values used by a failing expression follow the snippet: `    ├────────────────` then `    │ var.span is 4`. These lines stay even with colour off.
- Several errors are printed together. Do not stop at the first one, except for syntax errors.
- Warnings go after the plan and before the horizontal rule.

### 4.2 Plan
```
Terraform used the selected providers to generate the following execution
plan. Resource actions are indicated with the following symbols:
  + create
  ~ update in-place
  - destroy
-/+ destroy and then create replacement
+/- create replacement and then destroy
 <= read (data resources)

Terraform will perform the following actions:

  # TYPE.NAME will be created
  + resource "TYPE" "NAME" {
      + id     = (known after apply)
      + length = 6
    }

Plan: 1 to add, 0 to change, 0 to destroy.
```
- List only the symbols in use, in the order above. Sort resources by address; align `=` within a block.
- Header comments: `will be created` · `will be updated in-place` · `will be destroyed` · `must be replaced` · `will be replaced, as requested` (`-replace`) · `is tainted, so must be replaced` **[source]** · `A has moved to B`.
- Reasons for a destroy, on a second comment line: `# (because T.N is not in configuration)` · `# (because index [2] is out of range for count)` · `# (because key ["birch"] is not in for_each map)` · `# (because resource does not use count)` · `# (because resource does not use for_each)` **[source]** · `# (because resource uses count or for_each)` **[source]** · `# (because module.x is not in configuration)` **[source]**.
- Changes: `~ input = "old" -> "new"`; deletions: `- input = "old" -> null`; unknowns: `(known after apply)`; redacted: `(sensitive value)`.
- Real providers add ` # forces replacement` to the argument that causes a replacement. `terraform_data` does not, so it is absent from the golden files; the simulator must print it for `forceNew` attributes **[source]**.
- Unchanged attributes are hidden: `# (2 unchanged attributes hidden)`, singular `attribute`. `id` is shown even when unchanged.
- A replacement counts as **1 to add and 1 to destroy**. A pure move counts as nothing, prints no symbol legend, and still prints `Plan: 0 to add, 0 to change, 0 to destroy.`
- Ends with a horizontal rule and `Note: You didn't use the -out option…`. `apply` prints neither.
- Data source deferred **[source]**: `# data.T.N will be read during apply`, then `# (config refers to values not yet known)` or `# (depends on a resource or a module with changes pending)`.
- Error while planning: either `Planning failed. Terraform encountered an error while generating this plan.` or, if some actions were planned, `Terraform planned the following actions, but then encountered a problem:` in place of the usual line.

No changes (exact):
```
No changes. Your infrastructure matches the configuration.

Terraform has compared your real infrastructure against your configuration
and found no differences, so no changes are needed.
```

### 4.3 Apply, destroy, state
| Situation | Text |
|---|---|
| Approval | `Do you want to perform these actions?` / `  Terraform will perform the actions described above.` / `  Only 'yes' will be accepted to approve.` / blank / `  Enter a value: ` |
| Destroy approval | `Do you really want to destroy all resources?` / `  Terraform will destroy all your managed infrastructure, as shown above.` / `  There is no undo. Only 'yes' will be accepted to confirm.` |
| Declined | `Apply cancelled.` exit 1; for destroy `Destroy cancelled.` **[source]** |
| Refresh | `ADDR: Refreshing state... [id=ID]` |
| Progress | `ADDR: Creating...` → `ADDR: Creation complete after 0s [id=ID]` |
| | `ADDR: Modifying... [id=ID]` → `ADDR: Modifications complete after 0s [id=ID]` |
| | `ADDR: Destroying... [id=ID]` → `ADDR: Destruction complete after 0s` (no id) |
| Data source **[source]** | `data.T.N: Reading...` → `data.T.N: Read complete after 0s [id=ID]` |
| Done | `Apply complete! Resources: 1 added, 0 changed, 0 destroyed.` / `Destroy complete! Resources: 1 destroyed.` |
| Outputs after apply | blank, `Outputs:`, blank, `name = value`, sorted by name |

- No approval prompt when there are no changes; `apply` still ends with `Apply complete! Resources: 0 added, 0 changed, 0 destroyed.`
- Output values print differently in the two places. In a **plan**, map keys are bare and aligned (`+ colour = "amber"`). In `output` and after **apply**, they are quoted and not aligned (`"colour" = "amber"`).
- `state list` sorts by address, root before modules. `state show` starts with `# ADDR:` and uses 4-space indentation.
- `state rm` prints `Removed ADDR` and `Successfully removed 1 resource instance(s).`

### 4.4 Drift
Drift was **not reproducible** with `terraform_data`, which has no remote object to change. Text is from the v1.17.3 source and its tests **[source]**.
```
Note: Objects have changed outside of Terraform

Terraform detected the following changes made outside of Terraform since the
last "terraform apply" which may have affected this plan:

  # bridge.main has changed
  ~ resource "bridge" "main" {
        id     = "brg-1"
      ~ length = 6 -> 4
    }


This is a refresh-only plan, so Terraform will not take any actions to undo
these. If you were expecting these changes then you can apply this plan to
record the updated values in the Terraform state without changing any remote
objects.
```
- An object that has vanished is `# ADDR has been deleted`, with symbol `-`.
- In a **normal** plan the last paragraph is instead: `Unless you have made equivalent changes to your configuration, or ignored the relevant attributes using ignore_changes, the following plan may include actions to undo or respond to these changes.` followed by a horizontal rule and the plan.
- **A normal plan shows this note only if a planned change or output refers to the drifted attribute from another block.** Otherwise the player sees just the correcting action: `~ length = 4 -> 6`, or `will be created` for a deleted object. If nothing needs changing, the plan says `No changes.` and does not mention the drift at all. `plan -refresh-only` always shows it, so that is the command to teach for looking at drift.
- Direction matters. In the note: recorded → real. In the planned actions: real → configuration.
- `apply -refresh-only` asks `Would you like to update the Terraform state to reflect these detected changes?` / `  Terraform will write these changes to the state without modifying any real infrastructure.` / `  There is no undo. Only 'yes' will be accepted to confirm.` and ends with `Apply complete! Resources: 0 added, 0 changed, 0 destroyed.`
- No drift: golden `refresh-only-no-drift`.

### 4.5 Init
```
Initializing the backend...

Initializing modules...
- tower in modules/tower

Initializing provider plugins...
- Finding NS/NAME versions matching "~> 2.0"...
- Installing NS/NAME v2.1.0...
- Installed NS/NAME v2.1.0 (signed by HashiCorp)
```
- The provider lines are **[source]**. Without a constraint: `- Finding latest version of NS/NAME...`. On later runs: `- Reusing version 2.1.0 of NS/NAME from the dependency lock file` and `- Using previously-installed NS/NAME v2.1.0`. (Older releases said "Reusing previous version of NS/NAME".)
- `(signed by HashiCorp)` would be false for a fictional provider. Use `(self-signed, key ID …)` or leave the bracket out.
- First run adds **[source]**: `Terraform has created a lock file .terraform.lock.hcl to record the provider` / `selections it made above. Include this file in your version control repository` / `so that Terraform can guarantee to make the same selections by default when` / `you run "terraform init" in the future.`
- Then `Terraform has been successfully initialized!` and the two closing paragraphs (golden `init-local`).
- Remote backend: `Successfully configured the backend "http"! Terraform will automatically` / `use this backend unless the backend configuration changes.`

### 4.6 Locking
```
Error: Error acquiring the state lock

Error message: <text from the backend>
Lock Info:
  ID:        <uuid>
  Path:      <state path>
  Operation: OperationTypeApply
  Who:       player@slate
  Version:   1.17.3
  Created:   2026-01-01 00:00:00.000000000 +0000 UTC
  Info:      


Terraform acquires a state lock to protect the state from being written
by multiple users at the same time. Please resolve the issue above and try
again. For most commands, you can disable locking with the "-lock=false"
flag, but this is not recommended.
```
- `plan` takes the lock too. So does an `apply` waiting at its prompt, which is how the golden cases hold it. `state list`, `state show` and `output` do not.
- `force-unlock ID` prompts `Do you really want to force-unlock?`; success is `Terraform state has been successfully unlocked!` (golden `lock-remote`). It needs the lock ID.
- On **local** state it always fails: `Local state cannot be unlocked by another process`. A force-unlock puzzle therefore needs a remote backend.
- Wrong ID: whether it is rejected depends on the backend. S3 says **[source]** `lock ID '…' does not match the existing lock ID '…'` after `Failed to unlock state: `. Follow S3.

### 4.7 Diagnostics to support
| Summary | Golden case |
|---|---|
| `Reference to undeclared resource`, `… input variable` | `validate-undeclared-resource`, `-variable` |
| `Missing required argument`, `Unsupported argument`, `Unsupported attribute` | `validate-missing-argument`, `-unsupported-argument`, `-unsupported-attribute` |
| `Unclosed configuration block` | `validate-unclosed-brace` |
| `Duplicate resource "T" configuration` | `validate-duplicate-resource` |
| `Invalid for_each argument` (list; unknown keys) | `validate-foreach-list`, `foreach-unknown-keys` |
| `Cycle:`, `Self-referential block` | `validate-cycle` |
| `Missing resource instance key`, `Invalid combination of "count" and "for_each"` | `validate-count-and-foreach` |
| `Call to unknown function` | `validate-unknown-function` |
| `Module not installed` | `module-not-installed` |
| `No value for required variable`, `Invalid value for input variable`, `Invalid value for variable`, `Value for undeclared variable` | `variable-*` |
| `Backend initialization required, please run "terraform init"` | `init-remote-backend` |
| `Output refers to sensitive values` | `output-sensitive` |
| `Resource precondition failed` | `apply-partial-failure` |
| `Instance cannot be destroyed` | `prevent-destroy` |
| `Saved plan is stale` | `plan-out` |
| `Inconsistent dependency lock file` **[source]**: `  - provider ADDR: required by this configuration but no version is selected`, then `To make the initial dependency selections that will initialize the dependency lock file, run:` / `  terraform init` | none: needs an external provider |
| `Invalid resource type` **[source]**: `The provider NS/NAME does not support resource type "X".` | none: needs an external provider |

`Did you mean "x"?` appears for near misses in arguments, variables and functions. It replaces the "can be declared with…" sentence for variables.

### 4.8 Behaviour that must be simulated
1. Three separate things: configuration, state, and the real world (`Cloud`). Every plan refreshes from the world first.
2. All `.tf` files in a directory merge; block order has no effect.
3. Unknown values spread through expressions. `for_each` keys and `count` must be known at plan time.
4. Update in place or replacement is decided per attribute by the provider.
5. Create in dependency order, destroy in reverse; independent work in one wave. Replacement destroys first unless `create_before_destroy`.
6. A failed apply keeps completed work in state; blocked dependants are skipped, unrelated branches continue.
7. `count` shifts by index; `for_each` is stable by key.
8. Renaming is destroy + create, unless `moved` or `state mv`. Adding `count` moves `x` to `x[0]` automatically; changing `count` to `for_each` does **not**.
9. New modules, providers or a changed backend require `init` again.
10. Variable precedence as in 3.1, including the prompt.
11. Outputs are read from state, not from configuration.
12. Only the exact word `yes` approves.
13. A saved plan applies without a prompt and becomes stale once state changes.
14. `validate` ignores variable values and state. It also accepts a self-reference that `plan` rejects, and `init` rejects some invalid configurations before `validate` is reached.

### 4.9 Differences that are acceptable, if the player is told
Put these in an in-game "How this differs from real Terraform" page, reachable from the journal.

| Difference | What to say |
|---|---|
| Fictional providers and resource types | "The bridges and lamps are invented. The language and workflow are real." |
| No downloads or real signatures in `init` | "Nothing is downloaded here." |
| Apply is instant in the simulator, then animated; durations are invented | "Real operations can take minutes." |
| Creation order inside a wave is fixed | "Real Terraform may finish independent work in any order." |
| Only part of the language and functions is supported | Unsupported syntax must say **"not supported in this simulator"**. Never report it as a Terraform error |
| Lock file hashes are placeholders | "Hashes are illustrative." |
| Readable IDs such as `brg-1` | No notice needed |
| A checkpoint can reset the world | "Real infrastructure has no reset. Destroyed data is gone." This one matters most |
| Other operators are scripted | No notice needed |
| Numbers have about 16 digits; dividing by zero is an error | "Real Terraform calculates with far more digits." |
| Of several syntax errors in a file only the first is reported; errors that the real CLI repeats (structural ones in `init`, stray labels, two references to a nameless `var`) are printed once, also where `init` adds a second wording | Say so |
| Request numbers in S3 messages are invented; among equally close command names the real suggestion is random | Say so |
| The slate's shell knows only `terraform`, `ls`, `cat`, `cd`, `clear` and `help`, and of the environment `TF_VAR_name=value` (in front of a command, `export`, `unset`); no pipes, redirection or `$`. Other `TF_` settings are refused as unsupported | Say so |
| `for_each` in an import block and `-generate-config-out` are refused as unsupported | Say so |
| A circle through a module is listed with fewer steps; `depends_on = [self]`, on which the real CLI crashes, is an ordinary error; a module `source` that needs a variable without a value is reported at the source | Say so |
| Help texts and the `-json` records are shorter; `terraform console EXPR` is an addition | Say so |

The player reads these in `src/content/differences.js`. `node tools/differential.mjs` compares the simulator with the real CLI on about 1500 scenarios, among them the puzzles of every chapter rewritten with `terraform_data` and some 400 things that are wrong or easily mistyped, and fails on any difference that is not listed there as disclosed.

Not acceptable even with a notice: invented flags or commands, success without a real evaluation, `y` accepted as approval, rollback on failure, drift that repairs itself, destroy without a warning.

---

## 5. Sources
- Variables and precedence: https://developer.hashicorp.com/terraform/language/values/variables
- `init`: https://developer.hashicorp.com/terraform/cli/commands/init and https://developer.hashicorp.com/terraform/tutorials/cli/init
- Lock file: https://developer.hashicorp.com/terraform/language/files/dependency-lock
- Data sources: https://developer.hashicorp.com/terraform/language/data-sources
- `for_each`: https://developer.hashicorp.com/terraform/language/meta-arguments/for_each
- `moved`: https://developer.hashicorp.com/terraform/language/modules/develop/refactoring
- Sensitive data in state: https://developer.hashicorp.com/terraform/language/manage-sensitive-data
- S3 backend and locking: https://developer.hashicorp.com/terraform/language/backend/s3
- `force-unlock`: https://developer.hashicorp.com/terraform/cli/commands/force-unlock
- Drift: https://developer.hashicorp.com/terraform/tutorials/state/resource-drift and https://developer.hashicorp.com/terraform/tutorials/state/refresh
- **[source]** texts: https://github.com/hashicorp/terraform/tree/v1.17.3 (`internal/command/jsonformat/plan.go`, `internal/terraform/context_plan.go`, `internal/backend/local/backend_apply.go`, `internal/command/views/`)

The AWS and random snippets were checked for HCL syntax only, not against provider schemas, because no external provider may be installed here.
