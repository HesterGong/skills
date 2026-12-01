---
name: release-tests
description: Hester's per-release tests on the Foxquilt stack (T&C signing, Optional ERP, renewal, installment, load). Use when the user says /release-tests, "release tests", "run the release tests", "release test renewal" (or another stream name), "what do we test for a release", or asks to list, run or record release test results on dev or stage. Modes - list, <stream> (run only that one), all (every stream each release needs), record, status.
---

# Release tests

Three jobs: **list** the tests, **run** them, **record** the results. The guides, run scripts and reports live in the GitHub repo [HesterGong/release-tests](https://github.com/HesterGong/release-tests) (one folder per stream). Work in its local clone: look for a `release-tests` folder next to the test repos, and clone the repo there if there is none. The test code lives in `foxden-e2e-testing-playwright` (branch `hester-dev`) and `foxden-e2e-testing` (Cypress renewal). Each stream's `README.md` is the source of truth for its cases, checks and commands: read it before running that stream, and update it when a stream changes.

Dev and stage only. Never production, a prod URL, a prod database or the `foxquilt-prod` AWS profile.

Arguments: `/release-tests [list | <stream> [dev|stage] | all [dev|stage] | record | status]`. No argument means `list`.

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

Print one table: stream, cases, time, per release or not, and the last run (newest file in `<stream>/reports/`, with its environment, release and pass count read from the report's Summary). Add the prerequisites that are missing right now, if cheap to check: `.auth/broker-<env>.json` and the Stripe session files in the test repo.

## run (`<stream>` or `all`)

Run only what was named. After the run ends, do **record** for it without being asked.

1. **Preflight**, and say the result before starting:
   - Which release is on the environment. Check that `release-<version>` branches exist and are deployed there; if that cannot be read, ask the user for the version.
   - The test repos are on the right branch, and what is uncommitted (it goes into the report header).
   - Sessions: `TEST_ENV=<env> yarn broker:auth`, `yarn stripe:auth` and `STRIPE_ACCOUNT=CA yarn stripe:auth` need a person at the browser. Ask the user to do them; do not work around a login.
   - For `installment` back-compatibility: the pair to bill is in the newest `installment/reports/` file.
2. **Start** the stream's script or command with `run_in_background`, from the `release-tests` repo. `unset ELECTRON_RUN_AS_NODE` before Cypress. Logs and `summary.txt` go to `~/.local/share/tnc-release-run/<time>-<env>[-stream]/`.
3. **Order for `all`**: `erp`, `renewal` and `installment` may run side by side in separate shells. `nightly` cannot run in the same session: after the others end, tell the user it is due the next morning and what command to give (`/release-tests nightly`). When `tnc` is named too, it goes first (its first test proves the event bus works; if it fails, stop and report). When `load` is named, it runs alone, last, when nothing else is using the environment.
4. **While it runs**: read `summary.txt`, not the full logs. Do not poll in a loop; the background task notifies when it ends.
5. **On a failure**: run the `triage` skill on it before anything else. Then:
   - Test code at fault: fix it, rerun that case, record the rerun's result as the result.
   - A difference our release did not cause: leave it out of the result.
   - Product bug, or cause unknown: report it to the user at once, with the ids. Never guess a cause, and never rerun until green without saying so.
6. Chains that make real transactions (`erp` chain, cancellations) run with no retries. Do not rerun them blindly: a second run stacks a second transaction.

## record

Write `<stream>/reports/<run date>-<env>-<release>.md` in the `release-tests` repo, one file per stream per run. Follow the newest report in that folder for shape:

1. Title and a header paragraph: what ran, environment, database name, test repo branch and commit, start time in UTC.
2. `## Summary`: one sentence with the totals, then a table of group, cases, passed.
3. One section per group with a row per case: result and the ids needed to find it again (policy numbers, job keys, Mongo ids, Stripe ids, UTC times).
4. Anything odd, even when it looks unrelated to the release, with what is known and what is not.
5. For `installment`: the new policy and its renewal, marked as next release's back-compatibility pair.

Rules:

- Only what was observed. A case that did not run is "not run", with the reason.
- Facts and ids, no narrative. No secrets, tokens or passwords.
- Tell the user which files were written. Commit only when asked; never push unless asked in that turn.
- A results page for the team (Claude Doc) is made only when the user asks for one.

## status

For a run in progress or just finished: read the newest `summary.txt` under `~/.local/share/tnc-release-run/` (and `installment-runs/` in the test repo) and answer in a few lines: what passed, what failed, what is still running, what is not started.

## Reply

Lead with the totals and anything that failed. Give paths to logs and reports; keep log text out of the reply.
