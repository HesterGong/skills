---
name: triage
description: Triage an error message, failing e2e test or "is this a bug?" report on the Foxquilt stack. Use when the user says /triage, pastes an error or a failing test, or asks why a run on local, dev or stage failed. Checks the known-causes list first, then investigates, then records a new cause.
---

# Triage

Input: an error string, a failing test's output, a screenshot, or a ticket key. Goal: say what failed, why, whose problem it is, and what to do next, in that order.

Environments: local, dev and stage only. Never query production, a prod URL or the `foxquilt-prod` AWS profile, even to compare.

## 1. Match against known causes

Read `known-causes.md` in this folder and compare the input with each signature. Many failures here look like a bug in the change under test and are an environment or test problem.

- On a match, do not stop at the label: run that entry's quick check and report its result. A match with a failing check is not a match.
- The entry's memory file (under `/home/hestergong/.claude/projects/-home-hestergong-Desktop-repos/memory/`) has the detail; read it before explaining the cause.

### Entries for issues that are fixed

The list holds only causes that can still occur on dev.

- When the user says an issue is fixed, or the investigation finds the fix, check that the fix is deployed on dev (merged and released there, or for test code, committed). If it is, delete the entry. The memory file keeps the history.
- Fixed but not yet on dev (merged and undeployed, or an uncommitted test fix): keep the entry and add `Status: fixed <date>, <PR or commit>, not yet on dev`. Delete it once it is.
- A match on an entry with a Status line is a lead, not an answer: run the quick check before blaming it.
- Before trusting an old entry, check it is still true when that is cheap (a `git grep` on master for the fix).

### A failure from a release test

When the failing test is one of the release tests (the `release-tests` skill, or a run of a script in the [HesterGong/release-tests](https://github.com/HesterGong/release-tests) repo), read that stream's `README.md` in the repo's local clone before investigating: its "Things to know" section lists behaviour that looks like a failure and is expected. Treat a match there like a match in `known-causes.md`. The class and cause from this triage go into that run's report in `<stream>/reports/`.

## 2. Investigate when nothing matches

Work from evidence, cheapest first:

1. The failure's own artifacts: Playwright `test-results/**/error-context.md`, screenshots and trace; Cypress screenshots and video; the GraphQL request and response when logged.
2. Which service answered. Find the resolver or handler for the failing operation in `/home/hestergong/Desktop/repos` and read it; a frontend error boundary usually hides a backend error.
3. The data. Read the dev or stage Mongo documents the code reads (the e2e repos' `.env` holds the URLs). Compare with a run that passed.
4. What changed: `git log` on the failing path in the service's repo, and the ticket if one is named (Jira through the Atlassian connector, read-only).
5. Whether it reproduces: rerun once. A failure that passes on rerun is still reported, as intermittent, with what differed.

Dev lambdas and their logs are not in the default AWS account, so prefer Mongo, Mailtrap and the suite's own output over CloudWatch. In Mongo, `AuditEvents` says what happened; `ActionLog` has one row per GraphQL action with `actionName`, `startTime` and `elapsedTime` in seconds, so use it for "was it slow" and "did it time out" (API Gateway cuts a call at 29 seconds).

## 3. Classify

State one of:

- **Product bug**: the change or the release is wrong. Name the file and line, and the ticket if one exists.
- **Environment**: a dependency or deploy state (third-party API, mail quota, missing grant, stale S3 JSON). Name who can fix it.
- **Test code**: the test asserted the wrong thing or raced. Fix it, rerun, and report the rerun's result.
- **Not caused by our change**: a difference that exists without it. Say so and drop it from the result.
- **Unknown**: say what was ruled out and what would settle it. Never guess a cause to close the question.

## 4. Record a new cause

When the cause is new and likely to recur, add an entry to `known-causes.md` (signature, cause, quick check, class) and save the detail as a `reference` memory. One-off causes are not recorded. Tell the user the file changed; it is committed only when they ask.

## Report

Lead with the class and the cause in one sentence. Then the evidence (ids, the response, the document), then the next step and who takes it. Keep run logs out of the reply; give the path.
