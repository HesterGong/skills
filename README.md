# skills

Personal Claude Code skills. Each folder holds one skill as a `SKILL.md`.

| Skill | Command | What it does |
|---|---|---|
| `meet` | `/meet prep`, `/meet live`, `/meet view`, `/meet end`, `/meet debrief` | Code Q&A support for Google Meet calls. `live` follows the call's captions through [meet-capture](https://github.com/HesterGong/meet-capture) and answers questions from the codebase as they are asked; `view` opens the live captions page; `end` stops the capture. |
| `standup` | `/standup` | Records the day's work into standup notes and produces the spoken version. Reads ticket status from Jira through the Atlassian connector (read-only). |
| `triage` | `/triage <error or failing test>` | Checks an error or failing e2e test against `known-causes.md`, investigates when nothing matches, and records new recurring causes. |
| `profession` | `/profession` | Checklist for adding, re-routing, re-coding or renaming a profession across the survey JSON, the mapper copies and the agent filter. |
| `release-tests` | `/release-tests`, `/release-tests <stream>`, `/release-tests all` | Lists the per-release tests (T&C signing, Optional ERP, renewal, installment, load), runs one stream, or with `all` every stream each release needs, on dev or stage, and records a report per run in the [release-tests](https://github.com/HesterGong/release-tests) repo. |

## Install

Copy a skill's folder into `~/.claude/skills/`:

```bash
cp -r meet ~/.claude/skills/
cp -r standup ~/.claude/skills/
```

Claude Code runs the copies under `~/.claude/skills/`, so an edit there needs copying back here, and the other way round.

`triage` appends to its own `known-causes.md`, so link it instead of copying (`ln -s "$PWD/triage" ~/.claude/skills/triage`); `profession` and `release-tests` are linked the same way.

`standup` has no machine-specific paths: it reads `~/.claude/standup.json` (repos folder, notes folder, `autoPush`) and asks for the two folders on its first run. The other skills still contain paths specific to one machine (`/home/hestergong/...`); change them before using those elsewhere.
