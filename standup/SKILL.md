---
name: standup
description: Daily standup notes for Hester. Use when the user says /standup, "record today's work", "standup notes", or asks what to say at standup. Writes or updates helpers/standup/<standup date>.md and produces the spoken version.
---

# Standup

Notes live in `/home/hestergong/Desktop/helpers/standup/YYYY-MM-DD.md`, one file per standup, named for the **standup date** (the next weekday at 10:00 America/Toronto). Conventions are in `/home/hestergong/Desktop/helpers/CLAUDE.md`; read it first.

## Modes

Pick from the argument or the time of day:

- `record` (default after 14:00, or "record today's work"): write or extend the next standup's file with today's work.
- `prep` (default before 12:00, or just "standup"): read today's file and return the spoken version.

## record

1. Work out the standup date: next weekday after today (Friday → Monday). Open that file if it exists and update it in place; several `record` runs on the same day all land in the same file. Only create a file when none exists for that date.
2. Gather what happened today from sources, not memory:
   - this session's own work, if any;
   - `git log --since=midnight --author=hestergong` in each repo under `/home/hestergong/Desktop/repos` that has commits today, plus `git status --short` for uncommitted work worth mentioning;
   - `gh pr list --author @me --state all --limit 20` in those repos for PRs opened, updated or merged today, and `gh pr view` comments the user posted;
   - the previous standup file's "Today" list, to mark items done, moved or dropped;
   - Jira (see **Jira** below): the user's tickets updated today, and the status of every ticket a commit, branch or PR above names.
3. Add a one-sentence outcome per stream under **Done**, and the facts under **Reference**. Facts with ids: PR numbers, commit SHAs, environments, policy or group ids, UTC times for incidents. Note failures with their cause when known, and say "cause unknown" otherwise.
4. Fill **Today** with what the user said they will do next; ask in one line if nothing was said.
5. Fill **Follow-ups / asks** with items that need someone else, each with who and why.
6. Never invent outcomes. If a result is still pending (a run, CI, a review), write "pending" and what will settle it.

## prep

1. Read the file for today's standup date. If there is none, run `record` for yesterday's work first.
2. Fold in anything that finished since it was written: check the pending items against git, gh, Jira and any run logs the file names.
3. Return the spoken version in chat: three to six bullets, under a minute, in the order yesterday / today / blockers. No ids unless someone will need them; the file keeps those.
4. Offer to update the file's "Today" list after standup.

## Jira

Read through the Atlassian connector (`mcp__claude_ai_Atlassian_MCP__*`, site `foxquilt.atlassian.net`). It is connected read-only: never try to transition, comment on or edit a ticket.

- Today's tickets: `searchJiraIssuesUsingJql` with `assignee = currentUser() AND updated >= startOfDay() ORDER BY updated DESC`, fields `summary`, `status`.
- A ticket named in a commit, branch or PR: `getJiraIssue` for its status.
- Open work for **Today**, when the user has not said what is next: `assignee = currentUser() AND status in ("In Progress", "in PR", "Dev QA") ORDER BY updated DESC`.

Use it this way:

- Put each stream's ticket key and Jira status under **Reference**; the spoken sections name the work, not the key.
- Where Jira and GitHub disagree (PR merged but the ticket still "in PR", work started on a "To Do" ticket), add a line under **Today** asking the user to move the ticket. The user moves it; the connector cannot.
- A ticket updated today by someone else (a comment, a status change by QA) goes under **Follow-ups / asks** when it needs an answer.
- Connector missing or refused: carry on without Jira and say so in one line.

## Commit and push (every run that changes a file)

`/home/hestergong/Desktop/helpers` is a private git repo (`origin` = HesterGong/helpers, branch `main`). After `record` or `prep` writes or updates a standup file, commit and push it without asking; the user approved this as a standing rule on 2026-11-16, for standup files only.

```bash
cd /home/hestergong/Desktop/helpers && git add standup/*.md && git commit -m "standup: <standup date>" && git push origin main
```

- Stage only `standup/*.md`; leave every other change in the repo alone.
- Nothing to commit → skip silently. Push rejected (remote ahead) → `git pull --rebase origin main`, then push again; on a conflict stop and tell the user.
- The same applies to any edit of a standup file made outside this skill (a correction during other work): commit and push right after the edit.
- Say in one line that it was committed and pushed.

## File shape

```markdown
# Standup notes for <standup date> (work done <dates>)

## Done
## Today
## Follow-ups / asks
## Reference (not for reading out)
```

The first three sections are what the user reads out at standup, so write them to be spoken:

- Three to five bullets per section, one sentence each, plain words. Start each Done bullet with a bold stream name.
- Say the outcome, not the steps. No commit SHAs, UTC times, file paths or function names; a PR number only where someone is asked to act on it.
- Each ask starts with the person's name in bold and says what they should do and why.

Everything else goes under **Reference**: PR numbers with commits, times, counts, run details, mistakes, uncommitted work, pending checks. Steps 3 to 6 of `record` still apply; the ids land in Reference and the summary lands in the top sections.

Dates in names and headings are absolute. No secrets in the file.
