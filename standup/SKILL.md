---
name: standup
description: Daily standup notes. Use when the user says /standup, "record today's work", "standup notes", or asks what to say at standup. Writes or updates one notes file per standup date and produces the spoken version.
---

# Standup

One notes file per standup, named `YYYY-MM-DD.md` for the **standup date** (the next weekday at 10:00 America/Toronto), in the user's notes directory.

## Settings

Read `~/.claude/standup.json` first:

```json
{
  "reposDir": "/path/to/the/folder/that/holds/the/work/repos",
  "notesDir": "/path/to/the/folder/for/standup/notes",
  "autoPush": false
}
```

- `reposDir`: the folder whose sub-folders are the git repos the user works in.
- `notesDir`: where the standup files go. It does not have to be in a git repo.
- `autoPush`: when `true`, commit and push each changed standup file without asking (see **Commit and push**). Default `false`.

If the file is missing, ask the user for the two folders in one message, write the file with `autoPush: false`, and carry on. Never guess a folder.

## Modes

Pick from the argument or the time of day:

- `record` (default after 14:00, or "record today's work"): write or extend the next standup's file with today's work.
- `prep` (default before 12:00, or just "standup"): read today's file and return the spoken version.

## record

1. Work out the standup date: next weekday after today (Friday → Monday). Open that file if it exists and update it in place; several `record` runs on the same day all land in the same file. Only create a file when none exists for that date.
2. Gather what happened today from sources, not memory:
   - this session's own work, if any;
   - `git log --since=midnight --author="$(git config user.email)"` in each repo under `reposDir` that has commits today, plus `git status --short` for uncommitted work worth mentioning;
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

Read through the Atlassian connector (`mcp__claude_ai_Atlassian_MCP__*`, site `foxquilt.atlassian.net`). Read only: never transition, comment on or edit a ticket.

- Today's tickets: `searchJiraIssuesUsingJql` with `assignee = currentUser() AND updated >= startOfDay() ORDER BY updated DESC`, fields `summary`, `status`.
- A ticket named in a commit, branch or PR: `getJiraIssue` for its status.
- Open work for **Today**, when the user has not said what is next: `assignee = currentUser() AND status in ("In Progress", "in PR", "Dev QA") ORDER BY updated DESC`.

Use it this way:

- Put each stream's ticket key and Jira status under **Reference**; the spoken sections name the work, not the key.
- Where Jira and GitHub disagree (PR merged but the ticket still "in PR", work started on a "To Do" ticket), add a line under **Today** asking the user to move the ticket. The user moves it.
- A ticket updated today by someone else (a comment, a status change by QA) goes under **Follow-ups / asks** when it needs an answer.
- Connector missing or refused: carry on without Jira and say so in one line.

## Commit and push

Only when `autoPush` is `true` and `notesDir` is inside a git repo with a remote. Otherwise write the file and do nothing with git.

After `record` or `prep` writes or updates a standup file, commit and push it without asking, from the notes repo, to the branch it is on:

```bash
cd <notesDir> && git add -- *.md && git commit -m "standup: <standup date>" && git push
```

- Stage only the standup files in `notesDir`; leave every other change in that repo alone.
- Nothing to commit → skip silently. Push rejected (remote ahead) → `git pull --rebase`, then push again; on a conflict stop and tell the user.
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

## Rules

- Dates in names and headings are absolute.
- Unknown stays "unknown", with what would settle it.
- No secrets, tokens or passwords in the file.
- Local, dev and stage only: never read production data to fill the notes.
