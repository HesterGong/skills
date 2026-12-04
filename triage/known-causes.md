# Known causes

One entry per recurring failure that can still occur on dev or stage. Each entry stands on its own: the signature, where it shows, the cause, a quick check, the class, and the detail needed to explain it.

Add an entry through a pull request. Delete an entry once its fix is on dev.

## Classes

Every entry has exactly one class, written as below. A case where the same signature means something else goes in the entry's **Not this when** line, not in the class.

| Class | Meaning | Who acts |
|---|---|---|
| environment | A dependency or the deploy state of dev or stage: a provider, a quota, a missing version, a database with no primary. | Whoever owns that dependency; the test is rerun later. |
| test setup | The machine, the shell, a saved session or the data the test starts from. | The person running the test. |
| test code | The test asserts the wrong thing, waits too short or does not know a new page. | The test's author: fix, rerun. |
| product bug (known) | The product is wrong, and it is already known. | Nobody new; name the ticket when there is one. |
| expected behaviour | It looks like a failure and is intended. | Nobody. |
| not caused by our change | A difference that exists without the change under test. | Nobody; it is left out of the result. |

## Index

Last review: 2026-12-04 on `release-6.13.0`.

| # | Signature | Class |
|---|---|---|
| 1 | "A POST request to the Comply Advantage searches API failed" | environment |
| 2 | "Error sending TnC e-signature", then a blank page | environment |
| 3 | Every spec fails at its first email wait | environment |
| 4 | Cypress: selfserve `/terms` sits on the loading screen for about 60 seconds | test code |
| 5 | `cypress run` dies with "cachedDataRejected" or "bad option: --no-sandbox" | test setup |
| 6 | `yarn: command not found`, or a pre-commit hook fails to find node | test setup |
| 7 | Jest: "Instance Exited before being ready" | test setup |
| 8 | A profession "cannot get a quote" and goes to the broker flow | expected behaviour |
| 9 | A survey JSON edit has no effect on dev or stage | environment |
| 10 | A question the customer never saw appears answered on the quote PDF | product bug (known) |
| 11 | Installment charged and booked, but no installment marked paid | test setup |
| 12 | A few T&C signing jobs stay pending or fail inside one short window | environment |
| 13 | A broker spec fails at the broker portal login | test setup |
| 14 | Local: every purchase fails at payment, the backend rejects the Stripe webhook | test setup |
| 15 | GL add-coverage endorsement: the email attaches E&O documents | product bug (known) |
| 16 | Release 6.13.0: PDF comparison reports "POLICY NUMBER:" lines on GL form pages | not caused by our change |
| 17 | Release 6.13.0: a purchase spec fails at the first date field on the forms page | test code |

# Entries

## "A POST request to the Comply Advantage searches API failed"

- **Where:** `completeApplication` on dev or stage.
- **Cause:** the sanctions screening call failed. It uses only the contact's name and the company name, so it has nothing to do with profession or survey JSON changes. Usually transient on the provider's side.
- **Quick check:** count `completeApplication` calls (`ActionLog`, fields `actionName` and `startTime`) and `Application_Completed` events (`AuditEvents`, fields `eventType` and `timestamp`; both time fields are dates) for the window of the failure, with `scripts/mongo-read.js` (`node scripts/mongo-read.js dev count ActionLog '{"actionName":"completeApplication","startTime":{"$gte":{"$hoursAgo":24}}}'` and `... count AuditEvents '{"eventType":"Application_Completed","timestamp":{"$gte":{"$hoursAgo":24}}}'`). No window or environment given: use the last 24 hours and the last 7 days, on dev and on stage, and say that this was assumed. `ActionLog` does not record whether a call failed, so the difference is the number of calls that did not complete. Many calls and few events: the provider is failing now. Equal counts: screening works there now and no call failed in that window (dev, 2026-12-04: 2036 and 2036 in 24 hours), so the failure was at another time, on another environment, or on a local backend; ask for the environment, the time and the spec. With a spec or an application known, rerun the purchase once after a few minutes.
- **Class:** environment
- **Not this when:** it happens on a local backend only: then look first at the provider key in the local backend's config (test setup).
- **Detail:** thrown in foxcom-forms-backend `src/context/complyAdvantage/API.ts` when the provider's `POST /searches` answers 400 or above. The handler does not log the status or the body, so the service logs do not say why. Why the count comparison is sound (read on `release-6.13.0`, 2026-12-04): the `ActionLog` row is written for every response, with or without errors (`src/utils/apollo/loggingPlugin.ts`, `willSendResponse`), and the `Application_Completed` event only after `completeApplication` returns.
- **Recheck:** none possible: a provider outage can return at any time. Keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: cannot be checked (provider side). Dev that day: 2036 calls, 2036 completed.

## "Error sending TnC e-signature", then a blank page

- **Where:** quote page, "Send for e-Signature" (foxcom-forms).
- **Cause:** a backend failure behind a generic frontend error. Most often version-controller's `getVersionFromQuote` finds no `PolicyVersion` for the quote, or no workflow version covers today's date.
- **Quick check:** look for a `PolicyVersion` with `data.quoteObjectId` equal to the quote; expect none when this is the cause.
- **Class:** environment
- **Not this when:** the error started with a release that changed quote creation or the version controller: then it is a product bug upstream. It is never the test.
- **Detail:** the chain is foxcom-forms `sendTnCESignature` → foxcom-payment-backend → foxden-version-controller `getVersionFromQuote`, which throws "No policy version found for quoteObjectId" (HTTP 200 with an `errors` array). The `PolicyVersion` for a quote is written when the quote is created, not at payment, so the fault is upstream of the click.
- **Recheck:** `git grep "No policy version found for quoteObjectId"` in foxden-version-controller on the release branch. Still thrown: keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: `getVersionFromQuoteResolver.ts` still throws it.

## Every spec fails at its first email wait

- **Signature:** "T&C link email was not found after 20 tries", or no "Welcome to Foxden Payment Portal" email, across specs and environments at once.
- **Cause:** the shared Mailtrap account's monthly limit is spent; the app did send the mail.
- **Quick check:** an SMTP send to the sandbox answers `535 5.7.0 The email limit is reached`. Deleting messages does not help.
- **Class:** environment
- **Detail:** the app's audit still shows `sendApplicationGroupEmail` with `emailSent: true`. Only the account owner can see the usage or reset it. First seen 2026-11-06, after a dev billing job sent several hundred reminder emails.
- **Recheck:** none possible: the limit is monthly and on the provider's side. Keep while the suites read mail from Mailtrap.
- **Checked:** 2026-12-04 on `release-6.13.0`: cannot be checked (provider side).

## Cypress: selfserve `/terms` sits on the loading screen for about 60 seconds

- **Where:** foxden-e2e-testing, any step soon after a fresh selfserve page load (OTP, DocuSign).
- **Cause:** Auth0 silent authentication cannot complete under Cypress and only gives up at its 60 second timeout. Real browsers are not affected.
- **Quick check:** the step passes with a 90 second timeout (180 for the DocuSign step).
- **Class:** test code
- **Detail:** foxcom-payment-frontend's `ApolloApp` waits for Auth0's `getTokenSilently()` before it renders. Under Cypress with `chromeWebSecurity: false` the reply from the hidden iframe arrives with the wrong origin and is ignored. The error is swallowed, so nothing shows in the test output. Each fresh page load with an empty token cache waits again.
- **Recheck:** in foxcom-payment-frontend on the release branch, read `src/auth/localAuth0CacheOptions.ts`. When it handles `window.Cypress` and that release is on dev, the stall is fixed: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: `localAuth0CacheOptions.ts` has no handling for Cypress.

## `cypress run` dies with "cachedDataRejected" or "bad option: --no-sandbox"

- **Where:** running Cypress from the shell of Claude Code's VS Code extension.
- **Cause:** that shell exports `ELECTRON_RUN_AS_NODE=1`, so the Cypress binary runs as plain Node.
- **Quick check:** `unset ELECTRON_RUN_AS_NODE` and run again.
- **Class:** test setup
- **Recheck:** `echo $ELECTRON_RUN_AS_NODE` in Claude Code's shell. Empty: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: the variable was empty in the shell of this review. Proposed for deletion; waiting for a yes.

## `yarn: command not found`, or a pre-commit hook fails to find node

- **Where:** any repo, from Claude Code's shell, on a machine where node comes from nvm.
- **Cause:** the shell does not load nvm, so node is not on the PATH.
- **Quick check:** `source ~/.nvm/nvm.sh`, or put the node version's `bin` folder first on the PATH, then run again.
- **Class:** test setup
- **Recheck:** `which node` in a fresh Claude Code shell. Found: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: `which node` finds nothing in a fresh shell.

## Jest: "Instance Exited before being ready"

- **Where:** foxcom-forms-backend and foxcom-payment-backend unit tests.
- **Cause:** the in-memory Mongo version is not pinned when Jest is started directly. `yarn test` and CI pin it (checked on `release-6.13.0`, 2026-12-01); `npx jest <files>` does not.
- **Quick check:** `MONGOMS_VERSION=8.0.26 npx jest <files> --coverage=false`.
- **Class:** test setup
- **Detail:** foxcom-forms needs `CI=true yarn test --watchAll=false <file>`; plain `npx jest` there fails to parse TypeScript.
- **Recheck:** run `npx jest <one small test file>` in foxcom-forms-backend without the variable. It starts: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true by the config: the version is pinned only in the `test` script and in CI. Jest was not run for this review.

## A profession "cannot get a quote" and goes to the broker flow

- **Where:** all-profession quote runs, or a report that professions are missing from the eligible list.
- **Cause:** usually intended. `9999_*` codes are broker professions, and some `9219_*` codes are listed as ineligible on purpose (survey-json #598).
- **Quick check:** look for the code in the `ProfessionIneligible` trigger of the country's `biz_coverage` file, and in the master profession list.
- **Class:** expected behaviour
- **Not this when:** the code is in neither the eligible nor the ineligible list: then it is a product bug.
- **Detail:** eight coaching, training, tutoring and assistant professions have been broker on purpose since NCP-5247 (survey-json #598). NCP-5632 reported them as missing; the one real gap, Sports Photographers, was fixed in survey-json #613, which also added a test that every `9219_*` picker code is routed.
- **Recheck:** the `ProfessionIneligible` trigger in the country's `biz_coverage` file in foxden-survey-json still lists professions. It does: keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: both `biz_coverage` files have the `ProfessionIneligible` triggers.

## A survey JSON edit has no effect on dev or stage

- **Cause:** survey JSONs are served from S3, so a repo edit does nothing until it is deployed. Locally, only forms-backend has an override.
- **Quick check:** compare the S3 copy's content with the repo file.
- **Class:** environment
- **Detail:** the backends read the bucket named by `SURVEYJSON_S3_BUCKETNAME` (foxcom-forms-backend `src/utils/surveyjs/getFirstJsonFileName.ts` and `getSurveyJSON.ts`, and the same in rating-quoting). Frontend code edits do hot-reload; the JSON does not.
- **Recheck:** foxcom-forms-backend still reads `SURVEYJSON_S3_BUCKETNAME` under `src/utils/surveyjs/`. It does: keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: the bucket is read in `src/utils/surveyjs/getFirstJsonFileName.ts`.

## A question the customer never saw appears answered on the quote PDF

- **Cause:** a question inside a hidden panel keeps its `defaultValue`; SurveyJS does not treat a hidden panel's children as invisible, and the new-application flow does not strip them.
- **Quick check:** find the question's panel `visibleIf` and its `defaultValue` in the survey JSON.
- **Class:** product bug (known)
- **Detail:** first seen with the Canada `eCommerce` panel ("Are 100% of your sales generated online?") on a photographer's quote. In foxcom-forms the resume flow strips these answers with `isInsideHiddenConditionalPanel`; the new-application flow (`Commercial.tsx`) only sets `clearInvisibleValues`, which relies on `question.isVisible`.
- **Recheck:** in foxcom-forms on the release branch, `Commercial.tsx` strips hidden-panel answers (it calls `isInsideHiddenConditionalPanel`, or the like). It does, and the release is on dev: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: `src/pages/Commercial/Commercial.tsx` only sets `clearInvisibleValues`.

## Installment charged and booked, but no installment marked paid

- **Cause:** the billing cycle was reset within 3 days of an installment that is already paid; the backend matches the invoice to that one and settles nothing (NCP-5620).
- **Quick check:** the policy has a paid installment dated within 3 days of the charge.
- **Still there in 6.13.0** (checked 2026-12-01): `selectInstallmentToSettle` picks the installment within 3 days of the invoice's period without looking at `isPaid`.
- **Class:** test setup
- **Not this when:** the policy has no paid installment within 3 days of the charge: then it is not this. The product behaviour behind it is known (NCP-5620).
- **Recheck:** `selectInstallmentToSettle` on the release branch. When it skips installments with `isPaid` true, and the release is on dev: delete. Update the "Still there in" line either way.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: the period match in `selectInstallmentToSettle` does not look at `isPaid`.

## A few T&C signing jobs stay pending or fail inside one short window

- **Where:** event-driven T&C on dev or stage: a purchase spec times out on the Terms page, or the nightly count shows `OperationTracker` tnc jobs that are `pending` or `failed`. First seen on dev, 2026-11-19, 10:04 to 10:21 UTC: 3 of the day's 329 jobs (1 pending, 2 failed). The count made that morning, before the day was over, was 3 of 317.
- **Cause:** the environment was unstable for some minutes. Seen so far: Mongo had no primary (`MongoServerSelectionError`, `ReplicaSetNoPrimary`), so the `glTnC` Lambda crashed at start; and the version controller answered with a non-JSON body ("Unexpected non-whitespace character after JSON at position 3"). `glTnC` and `eoTnC` run with `maximumRetryAttempts: 0` and no dead-letter queue (still so on `release-6.13.0`, checked 2026-12-04), so a Lambda that crashes at start publishes no failure and its job stays pending.
- **Quick check:** the jobs that did not complete all fall inside one window of a few minutes, and other jobs completed inside that same window and before and after it. Read `OperationTracker` with `scripts/mongo-read.js` (fields `operation` = `tnc`, `status` = `completed`, `failed` or `pending`, `createdAt` a date): list the jobs of that day whose status is not `completed` with their `createdAt`, then count the completed jobs in the window they span and in the whole day. Dev, 2026-11-19: the 3 jobs were created between 10:04 and 10:21 UTC, 72 jobs completed between 10:00 and 10:25, 329 jobs that day. Failures spread over the day, or one combination that always fails, are not this.
- **Since then:** a failed attempt is retried by the Terms page, up to 3 attempts (NCP-6035), and a timed-out job is recorded as failed (NCP-6034), both merged 2026-11-20. shared-lib 3.32.0 raised the Mongo server selection timeout from 6 to 15 seconds (NCP-6092). A job whose Lambda crashed at start is still only closed while the page is polling.
- **Class:** environment
- **Recheck:** `maximumRetryAttempts` for `glTnC` and `eoTnC` in foxcom-payment-backend `serverless.yml` on the release branch. Still 0 and no dead-letter queue: keep, and update the "checked" date. Retries or a queue added, and on dev: rewrite the entry for what is left.
- **Checked:** 2026-12-04 on `release-6.13.0`: still true: `maximumRetryAttempts: 0` for `glTnC` and `eoTnC`, no dead-letter queue.

## A broker spec fails at the broker portal login

- **Where:** foxden-e2e-testing-playwright, any spec that uses the saved broker session (broker new business, endorsements, cancellations, ERP, renewal).
- **Cause:** the saved session in `.auth/broker-<env>.json` has expired.
- **Quick check:** `TEST_ENV=<env> yarn broker:auth` (a person signs in), then rerun.
- **Class:** test setup
- **Recheck:** none needed: sessions always expire. Keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: cannot be checked: sessions always expire.

## Local: every purchase fails at payment, the backend rejects the Stripe webhook

- **Signature:** signature verification errors on the webhook in the local payment backend's output; or no webhook arrives at all.
- **Cause:** the local Stripe CLI listener is logged out, or it restarted with a new signing secret that the backend's local config does not have.
- **Quick check:** `stripe listen` is running and signed in for the account (US or CA), and its signing secret matches the local override.
- **Class:** test setup
- **Recheck:** none needed: local setup. Keep.
- **Checked:** 2026-12-04 on `release-6.13.0`: cannot be checked: local setup.

## GL add-coverage endorsement: the email attaches E&O documents

- **Where:** `us-multi-lob-endorsement-gl-add-coverage.spec.ts`, the endorsement email.
- **Cause:** a known product issue outside T&C signing.
- **Quick check:** the signing itself completed (the job is `completed` and the owner is signed).
- **Class:** product bug (known)
- **Not this when:** the signing job is not `completed` or the owner is not signed: then it is a signing failure.
- **Source:** `release-tests` repo, `tnc/README.md`
- **Recheck:** cannot be checked from the code alone. Run the spec's email check on dev, or ask whether the issue has a ticket that is closed. Not checked: keep and say so.
- **Checked:** 2026-12-04 on `release-6.13.0`: not checked: it needs a run of the spec.

## Release 6.13.0: PDF comparison reports "POLICY NUMBER:" lines on GL form pages

- **Where:** `tnc-compare-stage-release.spec.ts`, 6.13.0 documents against documents from before the release (28 of 154 on stage, 2026-11-30).
- **Cause:** 6.13.0 prints "POLICY NUMBER:" on some GL form pages. Believed to be MET-525. Status: Eric asked on 2026-12-01 to confirm it is intended; not confirmed yet.
- **Quick check:** the difference is only that line, on a GL form page; the T&C wording is the same.
- **Class:** not caused by our change
- **Source:** `release-tests` repo, `tnc/reports/2026-11-30-stage-6.13.0.md`
- **Recheck:** this entry is for one release. The release under test is later than 6.13.0 and the comparison baseline is 6.13.0 or later: delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: keep: 6.13.0 is still the release under test.

## Release 6.13.0: a purchase spec fails at the first date field on the forms page

- **Where:** any purchase or renewal spec on an environment with 6.13.0, run from test code older than the release.
- **Cause:** 6.13.0 has a new date picker ("Choose date" button) and renamed dropdowns on the forms page.
- **Quick check:** Playwright: `CustomerInfoPage.ts` and `canadaFlow.ts` in foxden-e2e-testing-playwright (branch `hester-dev`) handle both pickers. Cypress: the fix is e2e-testing #311 (MET-544); the branch under test must contain it.
- **Class:** test code
- **Recheck:** this entry is for one release. Every environment has 6.13.0 or later, and the test code that handles the new picker is on the branch the team runs (Playwright), and e2e-testing #311 is merged (Cypress): delete.
- **Checked:** 2026-12-04 on `release-6.13.0`: keep: e2e-testing #311 was merged to master on 2026-11-30 (Cypress); the Playwright handling is on `hester-dev` only.
