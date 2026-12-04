---
name: triage
description: Triage an error message, failing e2e test or "is this a bug?" report on the Foxquilt stack. Use when the user says /triage, pastes an error or a failing test, or asks why a run on local, dev or stage failed. Checks the known-causes list first, then investigates, then records a new cause. `/triage review <release>` rechecks every known cause against a release.
---

# Triage

Input: an error string, a failing test's output, a screenshot, or a ticket key. Goal: say what failed, why, whose problem it is, and what to do next, in that order.

With `review <release>` as the argument, do only **Review the list** below.

## Rules

- Environments: local, dev and stage only. Never query production, a prod URL or the `foxquilt-prod` AWS profile, even to compare.
- The dev and stage Lambdas and their logs are in the AWS account that also holds production. Do not use that account. When only those logs can settle a question, say so and ask the user to read them.
- Never print a connection string, password or token, and never `source` an `.env` file into the shell: let the test code or a script load it.
- Read-only on Jira and GitHub: no ticket transitions or comments, no push, no merge, no approval.

## Settings

Read `~/.claude/triage.json` first:

```json
{
  "reposDir": "/path/to/the/folder/that/holds/the/work/repos",
  "guidesDir": "/path/to/the/release-tests/clone"
}
```

- `reposDir`: the folder whose sub-folders are the service and e2e repos (`foxcom-forms-backend`, `foxcom-payment-backend`, `foxden-e2e-testing-playwright` and so on).
- `guidesDir`: optional; the folder with the release test guides, one sub-folder per stream (the local clone of the release-tests repo). It is the same folder and the same name as in the `release-tests` skill's settings. Leave it out when the user does not run the release tests. A settings file that still calls it `releaseTestsDir` works: read that name when `guidesDir` is absent.
- `e2eRepo`: optional; the e2e repo whose `.env` has the dev and stage database settings. Left out: `<reposDir>/foxden-e2e-testing-playwright`.
- `mongoEnv`: optional; the names of the variables in that `.env`, when they differ from the default: `{"dev": ["MONGO_URL", "MONGO_DB"], "stage": ["STAGE_MONGO_URL", "STAGE_MONGO_DB"]}`.

If the file is missing, ask the user for `reposDir` in one message, write the file, and carry on. Never guess a folder.

## Reading the database

`scripts/mongo-read.js` in this folder is the one way to read Mongo for a triage. It is read-only, takes `dev` or `stage` and nothing else, loads the connection settings itself from the e2e repo's `.env`, and never prints them.

The script is at `scripts/mongo-read.js` under this skill's base directory, which Claude Code states at the top of the skill when it loads it (usually `~/.claude/skills/triage`). Run it from there, with `cd` and `source` in the same command as `node`:

```bash
cd <this skill's base directory> && source ~/.nvm/nvm.sh 2>/dev/null; node scripts/mongo-read.js dev keys ActionLog
node scripts/mongo-read.js dev count ActionLog '{"actionName":"completeApplication","startTime":{"$gte":{"$hoursAgo":24}}}'
node scripts/mongo-read.js stage find AuditEvents '{"eventType":"Application_Completed"}' 3 '{"eventType":1,"timestamp":1}'
```

- `keys` prints the field names and types of the newest document: use it before a query on a collection you do not know.
- In a filter, a time is `{"$hoursAgo": 24}` (7 days is 168) or `{"$date": "2026-12-04T10:00:00Z"}`, an id is `{"$oid": "..."}`.
- When `node` is not found, `source ~/.nvm/nvm.sh` first (a known cause).
- When the script says the `.env` or a variable is missing, tell the user which setting to add (`e2eRepo` or `mongoEnv`); do not look for the connection settings another way.
- A question the script cannot answer (an aggregation, a join): write a script beside it in the same style, read-only, printing no connection settings. Do not use `mongosh` with the URL on the command line.

## 1. Match against known causes

Read `known-causes.md` in this folder and compare the input with each signature. Many failures here look like a bug in the change under test and are an environment or test problem.

- On a match, do not stop at the label: run that entry's quick check and report its result. When the check contradicts the entry (it shows another cause), it is not a match: go on to section 2. When the check only fails to confirm it (nothing wrong is visible now), keep the entry's class, say "not confirmed", and do what the entry says for that case.
- The input gives no environment or time (a bare error string): run the check for dev and stage over the last 24 hours and 7 days, say that this was assumed, and ask for the environment, the time and the spec only if the check cannot settle it. Lead the report with the entry's class and say whether the check confirmed it.
- Each entry carries its own detail. Read the whole entry before explaining the cause.

### Entries for issues that are fixed

The list holds only causes that can still occur on dev.

- When the user says an issue is fixed, or the investigation finds the fix, check that the fix is deployed on dev (merged and released there, or for test code, committed). If it is, delete the entry. The git history of the file keeps the record.
- Fixed but not yet on dev (merged and undeployed, or an uncommitted test fix): keep the entry and add `Status: fixed <date>, <PR or commit>, not yet on dev`. Delete it once it is.
- A match on an entry with a Status line is a lead, not an answer: run the quick check before blaming it.
- Before trusting an old entry, check it is still true when that is cheap (a `git grep` on master for the fix).

### A failure from a release test

Skip this when `guidesDir` is not set. When the failing test is one of the release tests (the `release-tests` skill, or a run of a script in the release-tests repo), read that stream's `README.md` under `guidesDir` before investigating: its "Things to know" section lists behaviour that looks like a failure and is expected. Treat a match there like a match in `known-causes.md`. The class and cause from this triage go into that run's report in `<stream>/reports/`.

## 2. Investigate when nothing matches

Work from evidence, cheapest first:

1. The failure's own artifacts: Playwright `test-results/**/error-context.md`, screenshots and trace; Cypress screenshots and video; the GraphQL request and response when logged.
2. Which service answered. Find the resolver or handler for the failing operation under `reposDir` and read it; a frontend error boundary usually hides a backend error.
3. The data. Read the dev or stage Mongo documents the code reads, with `scripts/mongo-read.js` in this folder (see **Reading the database**). Compare with a run that passed.
4. What changed: `git log` on the failing path in the service's repo, and the ticket if one is named (Jira through the Atlassian connector; without the connector, carry on and say so).
5. Whether it reproduces: rerun once. A failure that passes on rerun is still reported, as intermittent, with what differed.

Prefer Mongo, Mailtrap and the suite's own output over CloudWatch (see Rules). In Mongo, `AuditEvents` says what happened; `ActionLog` has one row per GraphQL action with `actionName`, `startTime` and `elapsedTime` in seconds, so use it for "was it slow" and "did it time out" (API Gateway cuts a call at 29 seconds).

## 3. Classify

State one of:

- **Product bug**: the change or the release is wrong. Name the file and line, and the ticket if one exists.
- **Environment**: a dependency or deploy state (third-party API, mail quota, missing grant, stale S3 JSON). Name who can fix it.
- **Test code**: the test asserted the wrong thing or raced. Fix it, rerun, and report the rerun's result.
- **Not caused by our change**: a difference that exists without it. Say so and drop it from the result.
- **Test setup**: the machine, the shell, a saved session or the data the test started from. Say what to set up, then rerun.
- **Expected behaviour**: it looks like a failure and is intended. Say where that is written down.
- **Unknown**: say what was ruled out and what would settle it. Never guess a cause to close the question.

In `known-causes.md` the **Class** line holds exactly one of the six class names from that file's "Classes" table, in those words, and nothing else. "Unknown" is never a class there: a cause that is not known is not a known cause.

## 4. Record a new cause

When the cause is new and likely to recur, add an entry to `known-causes.md`. One-off causes are not recorded. An entry has:

- a heading that is the signature someone would see (the error text, or the symptom);
- **Where**, **Cause**, **Quick check** (something a person can run in a minute, with the result that confirms it), **Class** (one name from the Classes table);
- **Not this when**, if the same signature can mean something else: the condition, and what it is then;
- **Detail** when the cause needs it: the file or function at fault, the ticket or PR, the date it was last checked;
- **Recheck**: how `review` finds out that the cause is gone (a file to read on the release branch, a command), or "none possible" with the reason;
- no names of people for an action (write the role: "the account owner"), no secrets, no ids of real customers.

Add the entry's row to the index table. Tell the user the file changed. The list is shared: the change is committed only when the user asks, and reaches the others through a pull request to the skills repo.

## Review the list (`review <release>`)

The list only grows unless someone goes through it. `review` goes through every entry once for a release. The `release-tests` skill calls it in its preflight; it can also be run alone: `/triage review 6.14.0`.

1. Work out the release branch (`release-<version>`) and fetch it in the repos the entries name (`git fetch`, nothing else: no checkout of a branch the user is not on; read files with `git show origin/release-<version>:<path>` or `git grep <text> origin/release-<version>`).
2. For each entry, do what its **Recheck** line says, and give one result:
   - **Still true**: the check shows the cause is still there.
   - **Gone**: the check shows the fix, and the fix is on dev (the release is deployed there, or for test code, committed on the branch the team runs). Propose to delete the entry.
   - **Fixed, not on dev yet**: add the `Status:` line (see "Entries for issues that are fixed").
   - **Cannot be checked**: the Recheck line says none is possible, or the check needs something not available (a login, the AWS account). Keep the entry and say why.
3. An entry without a Recheck line: write one if a cheap check exists, and say that it was added.
4. Never run a purchase, a test suite or anything that writes to an environment for a review. A check that would need one is "cannot be checked".
5. Reply with one table: entry, result, evidence in a few words (the file and what it shows). Then the list of proposed deletions.
6. Edit `known-causes.md`: replace each entry's **Checked** line with the date, the branch and the result in a few words, set the "Last review" line above the index, add Status lines, and keep the index table in step with the entries (number, signature, class). Deletions wait for the user's yes: the list is shared. Nothing is committed unless the user asks.

## Report

Lead with the class and the cause in one sentence. Then the evidence (ids, the response, the document), then the next step and who takes it. Keep run logs out of the reply; give the path.
