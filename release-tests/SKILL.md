---
name: release-tests
description: The per-release tests on the Foxquilt stack (T&C signing, Optional ERP, renewal, installment, load). Use when the user says /release-tests, "release tests", "run the release tests", "release test renewal" (or another stream name), "what do we test for a release", or asks to list, run or record release test results on dev or stage. After each run it records a report and writes or updates the release's results doc for the team. Modes - list, <stream> (run only that one), all (every stream each release needs), record, doc, status.
---

# Release tests

Four jobs: **list** the tests, **run** them, **record** the results, and write the **results doc** for the team. Where things are comes from the settings below: the guides and run scripts in `guidesDir` (one folder per stream), the reports in `reportsDir`, the test code in `playwrightRepo` (branch `playwrightBranch`) and `cypressRepo` (the Cypress renewal scenarios). Each stream's `README.md` is the source of truth for its cases, checks and commands: read it before running that stream, and update it when a stream changes.

## Rules

- Dev and stage only. Never production, a prod URL, a prod database or the `foxquilt-prod` AWS profile, and never the AWS account that holds production.
- Never print a connection string, password or token, and never `source` an `.env` file into the shell: the test code loads it.
- A login (broker portal, Stripe dashboard) is done by the person at the browser. Do not work around one.
- Commit only when asked. Never push, merge or approve without being asked in that turn.

## Settings

Nothing about where the tests, scripts and reports live is fixed in this skill. Read `~/.claude/release-tests.json` first:

```json
{
  "playwrightRepo": "/path/to/foxden-e2e-testing-playwright",
  "playwrightBranch": "<branch that has the release tests>",
  "cypressRepo": "/path/to/foxden-e2e-testing",
  "cypressBranch": "<branch that has the renewal scenarios>",
  "guidesDir": "/path/to/the/release-tests/clone",
  "reportsDir": "/path/to/the/release-tests/clone",
  "runLogDir": "~/.local/share/tnc-release-run"
}
```

| Setting | What it is | When it is left out |
|---|---|---|
| `playwrightRepo` | The clone of the Playwright e2e repo that has the release tests. | `<reposDir>/foxden-e2e-testing-playwright` |
| `playwrightBranch` | The branch of it that has the release tests. | ask the user; never assume a branch |
| `cypressRepo` | The clone of the Cypress e2e repo (renewal scenarios). | `<reposDir>/foxden-e2e-testing` |
| `cypressBranch` | The branch of it that has the renewal scenarios. | ask the user; never assume a branch |
| `guidesDir` | The folder with one sub-folder per stream, each holding its `README.md` and its run script (`<stream>/run.sh`). | `releaseTestsDir` |
| `reportsDir` | Where reports are read and written: `<reportsDir>/<stream>/reports/`. Also holds `results-docs.md`. | `guidesDir` |
| `runLogDir` | Where a run's logs and `summary.txt` go. | `~/.local/share/tnc-release-run` |

Older settings files have `reposDir` and `releaseTestsDir` only; they still work through the defaults above.

The guides, scripts and reports can be one repo or several, and the tests can be on any branch: each person's file says where theirs are. When the tests move to the branch the team runs, or the guides and scripts move into the e2e repo, only this file changes.

- A folder that a setting names does not exist: say which one and stop. Do not clone a private repo with someone else's access, and do not fall back to another folder.
- The run scripts find the Playwright repo at `$HOME/Desktop/repos/foxden-e2e-testing-playwright` unless `E2E_REPO` is set: always start them with `E2E_REPO=<playwrightRepo>`.
- Before a run, the repos must be on `playwrightBranch` and `cypressBranch`. On another branch: say so and ask; never switch a branch that has uncommitted changes.

If the file is missing, ask the user for the folders in one message, write the file, and carry on. Never guess a folder.

What a person needs before a first run, and the skill cannot give: access to the guides and reports, the two e2e repos with their `.env` filled in for dev and stage, a broker portal login, and a Stripe dashboard login for the US and the CA account.

Arguments: `/release-tests [list | <stream> [dev|stage] | all [dev|stage] | record | doc | status]`. No argument means `list`.

- `all` runs every stream marked "Yes" under "Per release?" in the Streams table, and only those: today `erp`, `renewal` and `installment`, with `nightly` read the next morning. Streams marked for one release only (`tnc`, `load`) are left out of `all`; they run when named (`/release-tests all tnc`, or `/release-tests tnc`). The preflight line lists what `all` will run and what it leaves out.
- A stream name alone is the short form of run: `/release-tests renewal` runs only renewal, then records it. Several names run only those: `/release-tests renewal installment`.
- No environment given means stage. Say "on stage" in the preflight line before starting.
- A word after the stream narrows it when the README has that part: `/release-tests installment ca`, `/release-tests renewal docs`, `/release-tests tnc concurrency`. Run only the commands for that part; the report says which parts were not run.
- A name that is not in the Streams table: show the list and ask; never guess the nearest one.

## Streams

| Stream | Cases | How it runs | Time | Per release? |
|---|---|---|---|---|
| `tnc` | 31 + PDF comparison | `tnc/run.sh <env>` | about 2 h | 6.13.0 only for now; ask before running for another release |
| `erp` | 3 chains, eligibility, documents, wizard | `erp/run.sh <env>` | about 1 h | Yes |
| `renewal` | 7 Cypress scenarios + renewal policy document | Cypress command and `yarn renewal-docs:<env>` in `renewal/README.md` | about 1 h | Yes |
| `installment` | US and CA: back-compatibility pair, new business, renewal (8 cases) | `yarn installment:<env> --headed`, four runs, in `installment/README.md` | 5 to 9 min per run | Yes |
| `load` | 4 waves, 35 users in all | `load/run.sh <env>` | about 45 min | 6.13.0 only for now; ask first |
| `nightly` | Read-only count of the nightly run's signing jobs | Mongo pipelines in `tnc/manual.md` | minutes | Yes, the morning after a deploy |

The counts in this table are a summary. If a README disagrees, the README is right: fix the table.

## list

Print one table: stream, cases, time, per release or not, and the last run (the newest file in `<reportsDir>/<stream>/reports/` named `<date>-<env>-<release>.md`, with its environment, release and pass count read from the report's Summary). A report with a further suffix in its name (`...-6.13.0-payment-enhancements.md`) is an extra check for that release, not a run of the stream: name it in a line under the table. For `tnc`, a report's total may include the Optional ERP purchases, which the `erp` stream owns; say so when the count differs from the Cases column. Add the prerequisites that are missing right now, if cheap to check: `.auth/broker-<env>.json` and the Stripe session files in `playwrightRepo`.

## run (`<stream>` or `all`)

Run only what was named. After the run ends, do **record** for it, then **results doc**, without being asked.

1. **Preflight**, and say the result before starting:
   - Which release is on the environment. Check that `release-<version>` branches exist and are deployed there; if that cannot be read, ask the user for the version.
   - The test repos are on `playwrightBranch` and `cypressBranch`, and what is uncommitted (it goes into the report header).
   - Known causes: run the `triage` skill with `review <version>` once per release and environment, so that the list this run's failures are matched against is current. Skip it when it was already done for this release (the "Last review" line above the index in `known-causes.md` names this release). Report its table in two or three lines: how many entries are still true, which are proposed for deletion. Do not wait for the user's answer on the deletions before starting the run.
   - Sessions: `TEST_ENV=<env> yarn broker:auth`, `yarn stripe:auth` and `STRIPE_ACCOUNT=CA yarn stripe:auth` need a person at the browser. Ask the user to do them; do not work around a login.
   - For `installment` back-compatibility: the pair to bill is in the newest `installment/reports/` file.
2. **Start** the stream's script or command with `run_in_background`, from `guidesDir`, with `E2E_REPO=<playwrightRepo>`. `unset ELECTRON_RUN_AS_NODE` before Cypress. Logs and `summary.txt` go to `<runLogDir>/<time>-<env>[-stream]/`.
3. **Order for `all`**: `erp`, `renewal` and `installment` may run side by side in separate shells. `nightly` cannot run in the same session: after the others end, tell the user it is due the next morning and what command to give (`/release-tests nightly`). When `tnc` is named too, it goes first (its first test proves the event bus works; if it fails, stop and report). When `load` is named, it runs alone, last, when nothing else is using the environment.
4. **While it runs**: read `summary.txt`, not the full logs. Do not poll in a loop; the background task notifies when it ends.
5. **On a failure**: run the `triage` skill on it before anything else. Then:
   - Test code at fault: fix it, rerun that case, record the rerun's result as the result.
   - A difference our release did not cause: leave it out of the result.
   - Product bug, or cause unknown: report it to the user at once, with the ids. Never guess a cause, and never rerun until green without saying so.
6. Chains that make real transactions (`erp` chain, cancellations) run with no retries. Do not rerun them blindly: a second run stacks a second transaction.

## record

Write `<reportsDir>/<stream>/reports/<run date>-<env>-<release>.md`, one file per stream per run. Follow the newest report in that folder for shape:

1. Title and a header paragraph: what ran, environment, database name, test repo branch and commit, start time in UTC.
2. `## Summary`: one sentence with the totals, then one table of group, cases, passed, duration, with a total row that also gives the run's start and end in UTC.
3. `## Run facts`: the facts in **Run facts** below that the Summary table does not already hold.
4. One section per group with a row per case: result and the ids needed to find it again (policy numbers, job keys, Mongo ids, Stripe ids, UTC times).
5. Anything odd, even when it looks unrelated to the release, with what is known and what is not.
6. For `installment`: the new policy and its renewal, marked as next release's back-compatibility pair.

### Run facts

Every report carries these, so that one release can be compared with the next and the cost of a run is known. Take them from `summary.txt` and the logs in `runLogDir`, from the test output, and from the triage results; never from memory.

**A number appears once.** Cases, passed and duration live in the Summary table and nowhere else. The Run facts table holds only what that table cannot.

In the Summary table:

| Column | What to write | Where it comes from |
|---|---|---|
| Cases, Passed | Per group and in total | The test runner's totals |
| Duration | Per group, in minutes; in the total row, the time from the run's start to its end, with both times in UTC | The time stamps in `summary.txt` |

In the Run facts table, one row each, and only rows that have something to say:

| Fact | What to write | Where it comes from |
|---|---|---|
| Failed, skipped, not run | Each with its count and its reason. Leave the row out when all three are zero. | The test runner's totals |
| Reruns | How many cases were run more than once, and the triage class of each | The log and the triage results |
| Failures by class | A count for each class that occurred | The triage results |
| Waiting | Time the run stood still for a login, a manual step or a rerun: the run's duration minus the sum of the groups' durations, when the groups ran one after another | `summary.txt` |
| Slowest cases | The three slowest, with their times | The test runner's per-test times |
| Steps done by a person | Each login or manual step | The log and the session |
| Left on the environment | How many policies, renewals, cancellations and Stripe customers this run created | The report's own case rows |
| Against the last run | The previous report's duration and passed count, and the difference | The previous file in `<reportsDir>/<stream>/reports/` |

- A fact that was not measured is written "not recorded", once, in one sentence under the table that lists all of them. Never a row per missing fact, and never an estimate without the word "about" and its basis.
- For `tnc` and `load` add the signing job times: median, 95th percentile and slowest, in seconds, and how many jobs.
- A rerun that passed counts as passed in the Summary table and is still counted under Reruns.

Rules:

- Only what was observed. A case that did not run is "not run", with the reason.
- Facts and ids, no narrative. No secrets, tokens or passwords.
- Tell the user which files were written. Commit only when asked; never push unless asked in that turn.

## results doc (`doc`)

One Claude Doc per release and environment, for the team: every release test done on this release, all streams in one doc, and what the result was. It is not one doc per stream. It is written after every run, once **record** is done, and `/release-tests doc` writes or updates it from the reports without running anything.

The model for the shape and the tone is the 6.13.0 doc: [Release 6.13.0 on stage: test results](https://claude.ai/artifact/SS1SXjcdMNgeoGtv39kQCG). Read it once before writing a new one. It has every part asked for below: the summary by stream, the run facts (with "not recorded" where that release did not measure something), one section per stream, the nightly check, the other checks for the release, and where the details are. T&C signing takes more room in it than in a usual release, because event-driven signing was that release's main change.

**One doc per release, updated, never a second one.**

1. Look in `<reportsDir>/results-docs.md` for a row with this release and environment. A row there: update that doc. No row: create the doc, then add the row (release, environment, date, link). Add the same link as a "Results doc" line in the header of each stream report it covers.
2. A stream that ran later (another stream the same day, a rerun, `nightly` the next morning) goes into the same doc: add or replace its section, then correct the Summary sentence and table so the totals match.
3. The source is the reports in `<reportsDir>/<stream>/reports/` for this release and environment, nothing else. Every number in the doc is a number from a report.

**Shape.**

- Title: `Release <version> on <env>: test results`. Under it, the date of the run and the author.
- `## Summary`: first, one sentence with the answer: how many cases, how many passed, which release, which environment, which day. Then one table, the only place for these numbers: stream, cases, passed, started, ended, duration, with a row for every stream the release needs (also the ones not run yet, marked so) and a total row whose duration is the time from the first start to the last end. Under it, one or two sentences: whether the streams ran side by side (then the total is not the sum of the rows), and which facts were not recorded. Reruns, failures by class, steps done by a person and what the runs left on the environment go there only when they have something to say. Then at most four bullets for what the table cannot say (documents compared, jobs counted, a known difference). Then, in one sentence each, anything skipped or not run and why.
- One `##` section per stream that ran, in the order `tnc`, `erp`, `renewal`, `installment`, `load`, `nightly`. Each starts with one sentence that gives its result, then a table with a row per case (case, what it checks, result), then what was not run and why.
- A fix that the release claims (a ticket): say in the section what was checked for it and what could only be covered by unit tests.
- A failure or an odd result gets its own short `###` section: what was seen, the class from `triage`, what is known, what is not, who has to act.
- A stream that the release needs and that has not run yet: a section with one line, "Not run yet", and when it is due (for `nightly`, the next morning). The doc is complete only when every stream marked "Yes" under "Per release?" has a result; until then the Summary sentence says which streams are still to come.
- Release-specific checks that are not a stream (a ticket verified by hand or by a one-off test, such as a payment or HubSpot check) go in a last section, `## Other checks for this release`, with the same rules.

**Writing.** The readers are developers, QA and the product manager; many read it in a second language.

- Lead each section with the result. Plain words, short sentences, one fact per sentence.
- A number is written once. The stream sections do not repeat the counts and times of the Summary table; they give the cases.
- Policy numbers and ticket keys where a reader may want to look one up. Job keys, Mongo ids, Stripe ids and UTC timestamps stay in the reports; the doc says the reports hold them.
- Say what was not checked as plainly as what was. "Passed" means it ran and was observed to pass.
- No test-code failures that were fixed and rerun, and no differences the release did not cause, except as one line under "known differences" when a reader would otherwise ask.
- No secrets, no customer data, no connection strings.

**How.** Use the Claude Docs connector: create the doc with its title and one pending block per section, then fill each section. The doc starts private; give the user the link in the reply and let the user share it. Connector missing or refused: say so in one line, and leave the reports as the result. Never publish the results anywhere else.

## status

For a run in progress or just finished: read the newest `summary.txt` under `runLogDir` (and `installment-runs/` in `playwrightRepo`) and answer in a few lines: what passed, what failed, what is still running, what is not started.

## Reply

Lead with the totals and anything that failed. Give paths to logs and reports and the link to the results doc; keep log text out of the reply.
