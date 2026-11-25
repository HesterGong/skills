# Known causes

One entry per recurring failure. "Memory" names the file with the full account, under
`/home/hestergong/.claude/projects/-home-hestergong-Desktop-repos/memory/`.

## "A POST request to the Comply Advantage searches API failed"

- **Where:** `completeApplication` on dev or stage.
- **Cause:** the sanctions screening call failed. It uses only the contact's name and the company name, so it has nothing to do with profession or survey JSON changes. Usually transient on the provider's side.
- **Quick check:** the `checkSanctions` query against the underwriting GraphQL endpoint; healthy returns `SANCTION_NOT_FOUND`.
- **Class:** environment.
- **Memory:** `reference_complyadvantage_error.md`

## "Error sending TnC e-signature", then a blank page

- **Where:** quote page, "Send for e-Signature" (foxcom-forms).
- **Cause:** a backend failure behind a generic frontend error. Most often version-controller's `getVersionFromQuote` finds no `PolicyVersion` for the quote, or no workflow version covers today's date.
- **Quick check:** look for a `PolicyVersion` with `data.quoteObjectId` equal to the quote; expect none when this is the cause.
- **Class:** environment or product bug upstream of the test; never the test.
- **Memory:** `reference_tnc_esign_version_chain.md`

## "Cancel policy failed" toast in the admin portal

- **Where:** cancellation wizard, agreement step, client-triggered cancellation with email signing.
- **Cause:** the rating-quoting private-graphql function could not send email through SES. Fixed on dev by rating-quoting #1078 (2026-11-05); a recurrence means the grant is missing again or on another environment.
- **Quick check:** the `AuditEvents` collection shows `rating-quoting.cancelPolicy` and nothing after it, and no "Policy Cancellation | Signature Required" email arrives.
- **Class:** environment.
- **Memory:** `reference_cancel_policy_failed_ses.md`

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
- **Cause:** the in-memory Mongo version is not pinned.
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

## Installment test: invoice charged, test says not Paid

- **Where:** foxden-e2e-testing-playwright, `installment-payment.spec.ts`.
- **Cause:** the Stripe dashboard put a "Check your connection" heading ahead of the invoice's; the invoice was paid. Fixed in `StripeDashboardPage.chargeDraftInvoice` on 2026-11-25.
- **Quick check:** the policy's `PolicyPaymentSchedule` has a new row created by `handleInstallmentPayment`.
- **Class:** test code.

## Installment charged and booked, but no installment marked paid

- **Cause:** the billing cycle was reset within 3 days of an installment that is already paid; the backend matches the invoice to that one and settles nothing (NCP-5620).
- **Quick check:** the policy has a paid installment dated within 3 days of the charge.
- **Class:** test procedure. Use another policy, or wait.
- **Memory:** `project_installment_e2e_automation.md`
