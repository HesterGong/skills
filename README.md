# skills

Personal Claude Code skills. Each folder holds one skill as a `SKILL.md`.

| Skill | Command | What it does |
|---|---|---|
| `meet` | `/meet prep`, `/meet live`, `/meet view`, `/meet end`, `/meet debrief` | Code Q&A support for Google Meet calls. `live` follows the call's captions through [meet-capture](https://github.com/HesterGong/meet-capture) and answers questions from the codebase as they are asked; `view` opens the live captions page; `end` stops the capture. |
| `standup` | `/standup` | Records the day's work into standup notes and produces the spoken version. |

## Install

Copy a skill's folder into `~/.claude/skills/`:

```bash
cp -r meet ~/.claude/skills/
cp -r standup ~/.claude/skills/
```

Claude Code runs the copies under `~/.claude/skills/`, so an edit there needs copying back here, and the other way round.

The skills contain paths specific to one machine (`/home/hestergong/...`); change them before using the skills elsewhere.
