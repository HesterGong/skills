# skills

Claude Code skills for the daily work of the Foxden tech team: release tests, failure triage, profession changes, meetings and standup. Each folder holds one skill as a `SKILL.md`. A skill is a set of written instructions that Claude Code follows when you type its command.

| Skill | Command | What it does |
|---|---|---|
| `meet` | `/meet prep`, `/meet live`, `/meet record`, "catch me up", `/meet view`, `/meet end`, `/meet debrief` | Code Q&A support for Google Meet calls. `record` captures a call's captions; "catch me up" summarises what was said since you last asked; `live` also answers questions from the codebase as they are asked; `debrief` writes the notes and action items. Needs [meet-capture](https://github.com/HesterGong/meet-capture) (Chrome extension and local receiver) installed on the same machine. |
| `standup` | `/standup` | Records the day's work into standup notes and produces the spoken version. Reads ticket status from Jira through the Atlassian connector (read-only). |
| `triage` | `/triage <error or failing test>`, `/triage review <release>` | Checks an error or failing e2e test against `known-causes.md`, investigates when nothing matches, and records new recurring causes. `review` rechecks every known cause against a release and proposes to delete the ones that are fixed; `release-tests` runs it before each release's tests. |
| `profession` | `/profession` | Checklist for adding, re-routing, re-coding or renaming a profession across the survey JSON, the mapper copies and the agent filter. |
| `release-tests` | `/release-tests`, `/release-tests <stream>`, `/release-tests all` | Lists the per-release tests (T&C signing, Optional ERP, renewal, installment, load), runs one stream, or with `all` every stream each release needs, on dev or stage, records a report per run in the [release-tests](https://github.com/HesterGong/release-tests) repo, and writes or updates one results doc (Claude Doc) per release for the team. |

## Install

Clone this repo, then link the skills you want into `~/.claude/skills/`, from the root of the clone:

```bash
mkdir -p ~/.claude/skills
ln -s "$PWD/standup" ~/.claude/skills/standup
ln -s "$PWD/triage" ~/.claude/skills/triage
ln -s "$PWD/meet" ~/.claude/skills/meet
```

Link, do not copy: a `git pull` then updates the skills, and what a skill adds to its own files (`triage/known-causes.md`, `meet/corrections.md`) lands in your clone, ready for a pull request.

Then type the command in Claude Code, for example `/standup`. On its first run a skill asks for the folders it needs and saves them in a settings file on your machine.

`standup`, `triage` and `meet` have no machine-specific paths: each reads a small settings file on your own machine (see below). The other skills (`profession`, `release-tests`) still contain paths specific to one machine (`/home/hestergong/...`); change them before using those elsewhere.

## standup settings

`standup` has no machine-specific paths. It reads its settings from `~/.claude/standup.json`, a file on your own machine that is not part of this repo:

```json
{
  "reposDir": "/path/to/the/folder/that/holds/your/work/repos",
  "notesDir": "/path/to/the/folder/for/your/standup/notes",
  "autoPush": false
}
```

| Setting | Meaning |
|---|---|
| `reposDir` | The folder whose sub-folders are the git repos you work in. The skill reads today's commits and pull requests from them. |
| `notesDir` | Where the standup files go, one `YYYY-MM-DD.md` per standup. It does not have to be in a git repo. |
| `autoPush` | `false` (default): the skill only writes the file. `true`: it also commits and pushes each changed standup file without asking, so turn it on only when `notesDir` is in a repo of your own. |

You do not have to create the file by hand: on the first `/standup` the skill asks for the two folders and writes it, with `autoPush` off.

What it needs:

- `gh`, signed in, for pull requests.
- `git config user.email` set to the address on your commits: the skill uses it to find your work.
- The Atlassian connector, for ticket status. Without it the skill carries on and says Jira was skipped.

## triage settings

`triage` reads `~/.claude/triage.json`, a file on your own machine that is not part of this repo:

```json
{
  "reposDir": "/path/to/the/folder/that/holds/your/work/repos",
  "releaseTestsDir": "/path/to/your/release-tests/clone"
}
```

| Setting | Meaning |
|---|---|
| `reposDir` | The folder whose sub-folders are the service and e2e repos. The skill reads the failing resolver or handler from them. |
| `releaseTestsDir` | Optional. The local clone of the release-tests repo. Leave it out when you do not run the release tests. |

On the first `/triage` without the file, the skill asks for `reposDir` and writes it.

What it needs:

- The e2e repos cloned under `reposDir`, with their `.env` filled in for dev or stage: the skill reads Mongo through them.
- The Atlassian connector, for a ticket named in the failure. Without it the skill carries on and says so.

What it never does: read production (URLs, databases, or the AWS account that holds it), print a secret, push, merge or change a ticket. These rules are in the skill itself.

### The known-causes list

`triage/known-causes.md` is the shared part: one entry per failure that keeps coming back, each with a signature, a quick check and a class (environment, test code, test setup, product bug). Link the skill instead of copying it, so that new entries land in your clone:

```bash
ln -s "$PWD/triage" ~/.claude/skills/triage
```

Add an entry through a pull request. Delete an entry once its fix is on dev: `/triage review <release>` finds those, using each entry's **Recheck** line.

## meet settings

`meet` needs [meet-capture](https://github.com/HesterGong/meet-capture) on the same machine: clone it, load its Chrome extension and start its receiver as its README says. Then link the skill (see Install) and run `/meet`.

The skill reads `~/.claude/meet.json`, a file on your own machine that is not part of this repo. On the first `/meet` without it, the skill asks for the folders and writes it.

```json
{
  "captureDir": "/path/to/your/meet-capture/clone",
  "notesDir": "/path/to/the/folder/for/your/meeting/notes",
  "reposDir": "/path/to/the/folder/that/holds/your/work/repos",
  "catchupLanguage": "English"
}
```

| Setting | Meaning |
|---|---|
| `captureDir` | Where the meet-capture repo is cloned. The skill runs its `follow.py` and checks its receiver. |
| `notesDir` | Where the meeting notes are written, one file per call. |
| `reposDir` | Optional. The folder that holds your code repos. Without it the skill answers only from the captions and your notes. |
| `catchupLanguage` | The language of "catch me up" summaries. |

`meet/corrections.md` is the shared list of words Meet's captions get wrong (names, product terms). Add a line through a pull request when a new one keeps coming up.

Before using it in team calls, read "Before you use it in a team" in the meet-capture README: tell the people in the call, and do not capture calls with anyone outside the company without their agreement.
