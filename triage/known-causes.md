# Known causes

One entry per recurring failure. "Memory" names the file with the full account, under
`/home/hestergong/.claude/projects/-home-hestergong-Desktop-repos/memory/`.

## "A POST request to the Comply Advantage searches API failed"

- **Where:** `completeApplication` on dev or stage.
- **Cause:** the sanctions screening call failed. It uses only the contact's name and the company name, so it has nothing to do with profession or survey JSON changes. Usually transient on the provider's side.
- **Quick check:** rerun the purchase once after a few minutes, and look in `ActionLog` for other `completeApplication` calls in the same window: when all of them fail, it is the provider. Do not use the public `checkSanctions` query as a smoke test: checked 2026-12-01 on dev and stage, it answers "Cannot return null for non-nullable field Query.checkSanctions" in 0.1 s without calling the provider (no resolver is registered for it), whether or not screening works.
- **Class:** environment.
- **Memory:** `reference_complyadvantage_error.md`

## "Error sending TnC e-signature", then a blank page

- **Where:** quote page, "Send for e-Signature" (foxcom-forms).
- **Cause:** a backend failure behind a generic frontend error. Most often version-controller's `getVersionFromQuote` finds no `PolicyVersion` for the quote, or no workflow version covers today's date.
- **Quick check:** look for a `PolicyVersion` with `data.quoteObjectId` equal to the quote; expect none when this is the cause.
- **Class:** environment or product bug upstream of the test; never the test.
- **Memory:** `reference_tnc_esign_version_chain.md`

## Every spec fails at its first email wait

- **Signature:** "T&C link email was not found after 20 tries", or no "Welcome to Foxden Payment Portal" email, across specs and environments at once.
- **Cause:** the shared Mailtrap account's monthly limit is spent; the app did send the mail.
- **Quick check:** an SMTP send to the sandbox answers `535 5.7.0 The email limit is reached`. Deleting messages does not help.
- **Class:** environment. Fall back to the Gmail reader until the account owner resets it.
- **Memory:** `reference_mailtrap_inbox_cap.md`

## Cypress: selfserve `/terms` sits on the loading screen for about 60 seconds

- **Where:** foxden-e2e-testing, any step soon after a fresh selfserve page load (OTP, DocuSign).
- **Cause:** Auth0 silent authentication cannot complete under Cypress and only gives up at its 60 second timeout. Real browsers are not affected.
- **Quick check:** the step passes with a 90 second timeout (180 for the DocuSign step).
- **Class:** test code. No intercept can fix it.
- **Memory:** `project_selfserve_otp_cypress_stall.md`

## `cypress run` dies with "cachedDataRejected" or "bad option: --no-sandbox"

- **Where:** running Cypress from Claude's shell.
- **Cause:** the shell exports `ELECTRON_RUN_AS_NODE=1`.
- **Quick check:** `unset ELECTRON_RUN_AS_NODE` and run again.
- **Class:** test setup.
- **Memory:** `reference_cypress_cli_from_claude_shell.md`

## `yarn: command not found`, or a pre-commit hook fails to find node

- **Where:** any repo, from Claude's shell.
- **Cause:** node is not on the PATH by default.
- **Quick check:** `export PATH=~/.nvm/versions/node/v22.17.0/bin:$PATH`.
- **Class:** test setup.
- **Memory:** `reference_backend_jest_env.md`

## Jest: "Instance Exited before being ready"

- **Where:** foxcom-forms-backend and foxcom-payment-backend unit tests.
- **Cause:** the in-memory Mongo version is not pinned when Jest is started directly. `yarn test` and CI pin it (checked on `release-6.13.0`, 2026-12-01); `npx jest <files>` does not.
- **Quick check:** `MONGOMS_VERSION=8.0.26 npx jest <files> --coverage=false`.
- **Class:** test setup.
- **Memory:** `reference_backend_jest_env.md`

## A profession "cannot get a quote" and goes to the broker flow

- **Where:** all-profession quote runs, or a report that professions are missing from the eligible list.
- **Cause:** usually intended. `9999_*` codes are broker professions, and some `9219_*` codes are listed as ineligible on purpose (survey-json #598).
- **Quick check:** look for the code in the `ProfessionIneligible` trigger of the country's `biz_coverage` file, and in the master profession list.
- **Class:** not a bug, unless the code is in neither the eligible nor the ineligible list.
- **Memory:** `project_ncp5632_unrouted_professions.md`, `project_eo_lob_professions.md`

## A survey JSON edit has no effect on dev or stage

- **Cause:** survey JSONs are served from S3, so a repo edit does nothing until it is deployed. Locally, only forms-backend has an override.
- **Quick check:** compare the S3 copy's content with the repo file.
- **Class:** environment.
- **Memory:** `project_survey_json_s3.md`

## A question the customer never saw appears answered on the quote PDF

- **Cause:** a question inside a hidden panel keeps its `defaultValue`; SurveyJS does not treat a hidden panel's children as invisible, and the new-application flow does not strip them.
- **Quick check:** find the question's panel `visibleIf` and its `defaultValue` in the survey JSON.
- **Class:** product bug (known).
- **Memory:** `project_ecommerce_panel_substring.md`

## Installment charged and booked, but no installment marked paid

- **Cause:** the billing cycle was reset within 3 days of an installment that is already paid; the backend matches the invoice to that one and settles nothing (NCP-5620).
- **Quick check:** the policy has a paid installment dated within 3 days of the charge.
- **Still there in 6.13.0** (checked 2026-12-01): `selectInstallmentToSettle` picks the installment within 3 days of the invoice's period without looking at `isPaid`.
- **Class:** test procedure. Use another policy, or wait.
- **Memory:** `project_installment_e2e_automation.md`

## DocuSign rejects one tab's link as expired (`ttl_expired`) when Terms is open in two tabs

- **Where:** two opens of the Terms page for one application group, most often at the same instant. On stage with 6.13.0, 4 of 6 same-instant runs.
- **Cause:** DocuSign accepts one of two links to the same envelope. Since NCP-6076 (payment-backend #2366) the rejected tab goes back to Terms, gets a new link and reaches payment.
- **Quick check:** both tabs reach payment and both owner records are signed. A tab that lands on the quote page is the failure.
- **Class:** not a bug when the tab recovers; product bug when it lands on the quote page.
- **Source:** `release-tests` repo, `tnc/README.md` and `tnc/reports/2026-11-30-stage-6.13.0.md`

## A few T&C signing jobs stay pending or fail inside one short window

- **Where:** event-driven T&C on dev or stage: a purchase spec times out on the Terms page, or the nightly count shows `OperationTracker` tnc jobs that are `pending` or `failed`. First seen on dev, 2026-11-19, 10:05 to 10:20 UTC: 3 of 317 jobs (1 pending, 2 failed).
- **Cause:** the environment was unstable for some minutes. Seen so far: Mongo had no primary (`MongoServerSelectionError`, `ReplicaSetNoPrimary`), so the `glTnC` Lambda crashed at start; and the version controller answered with a non-JSON body ("Unexpected non-whitespace character after JSON at position 3"). `glTnC` and `eoTnC` run with `maximumRetryAttempts: 0` and no dead-letter queue (still so on `release-6.13.0`, checked 2026-12-04), so a Lambda that crashes at start publishes no failure and its job stays pending.
- **Quick check:** the jobs that did not complete all fall inside one window of a few minutes, and the same profession and state completed in other jobs before and after. Failures spread over the day, or one combination that always fails, are not this.
- **Since then:** a failed attempt is retried by the Terms page, up to 3 attempts (NCP-6035), and a timed-out job is recorded as failed (NCP-6034), both merged 2026-11-20. shared-lib 3.32.0 raised the Mongo server selection timeout from 6 to 15 seconds (NCP-6092). A job whose Lambda crashed at start is still only closed while the page is polling.
- **Class:** environment. The Lambda logs are in the AWS account that also holds production: Claude does not read them; ask Hester.
- **Source:** `helpers/standup/2026-11-20.md`

## A broker spec fails at the broker portal login

- **Where:** foxden-e2e-testing-playwright, any spec that uses the saved broker session (broker new business, endorsements, cancellations, ERP, renewal).
- **Cause:** the saved session in `.auth/broker-<env>.json` has expired.
- **Quick check:** `TEST_ENV=<env> yarn broker:auth` (a person signs in), then rerun.
- **Class:** test setup.

## Local: every purchase fails at payment, the backend rejects the Stripe webhook

- **Signature:** signature verification errors on the webhook in the local payment backend's output; or no webhook arrives at all.
- **Cause:** the local Stripe CLI listener is logged out, or it restarted with a new signing secret that the backend's local config does not have.
- **Quick check:** `stripe listen` is running and signed in for the account (US or CA), and its signing secret matches the local override.
- **Class:** test setup, local only.

## GL add-coverage endorsement: the email attaches E&O documents

- **Where:** `us-multi-lob-endorsement-gl-add-coverage.spec.ts`, the endorsement email.
- **Cause:** a known product issue outside T&C signing.
- **Quick check:** the signing itself completed (the job is `completed` and the owner is signed).
- **Class:** product bug (known); not a signing failure.
- **Source:** `release-tests` repo, `tnc/README.md`

## Release 6.13.0: PDF comparison reports "POLICY NUMBER:" lines on GL form pages

- **Where:** `tnc-compare-stage-release.spec.ts`, 6.13.0 documents against documents from before the release (28 of 154 on stage, 2026-11-30).
- **Cause:** 6.13.0 prints "POLICY NUMBER:" on some GL form pages. Believed to be MET-525. Status: Eric asked on 2026-12-01 to confirm it is intended; not confirmed yet.
- **Quick check:** the difference is only that line, on a GL form page; the T&C wording is the same.
- **Class:** not caused by our change. Other patterns seen in the same comparison and not T&C wording: a Texas GL + E&O page break moved (8), Florida street address without its number (4, stored that way in the Cypress run's data). Drop this entry once the next release is the baseline.
- **Source:** `release-tests` repo, `tnc/reports/2026-11-30-stage-6.13.0.md`

## Release 6.13.0: a purchase spec fails at the first date field on the forms page

- **Where:** any purchase or renewal spec on an environment with 6.13.0, run from test code older than the release.
- **Cause:** 6.13.0 has a new date picker ("Choose date" button) and renamed dropdowns on the forms page.
- **Quick check:** Playwright: `CustomerInfoPage.ts` and `canadaFlow.ts` on `hester-dev` handle both pickers. Cypress: the fix is e2e-testing #311 (MET-544); the branch under test must contain it.
- **Class:** test code.

