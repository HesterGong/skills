---
name: profession
description: Add, re-route, re-code or rename a profession on the Foxquilt stack (survey JSON, profession mapper copies, agent filter). Use when the user says /profession, or a ticket asks to add or modify a profession, change whether one is Foxden or broker, change its GL or EO eligibility, or fix its label.
---

# Profession changes

A profession change is a set of parallel edits across up to six repos under `reposDir`. Missing one list produces a profession that can be picked and then fails later. Work through the steps in order and finish with the report.

## Rules

- Local, dev and stage only. Never production, a prod URL or a prod database.
- Edit only source files. Never edit generated files or the files of an already published survey version.
- Commit when asked. Never push, open a PR, merge or approve without being asked in that turn.
- No carrier names or carrier codes in any new key or identifier (the profession code prefix is the one existing exception, see step 2).

## Settings

Read `~/.claude/profession.json` first:

```json
{
  "reposDir": "/path/to/the/folder/that/holds/the/work/repos",
  "masterListDir": "/path/to/the/folder/with/the/master/profession/list"
}
```

- `reposDir`: the folder whose sub-folders are the repos named below (`foxden-survey-json`, `foxcom-forms`, `foxcom-forms-backend`, `foxden-rating-quoting-backend`, `foxden-policy-document-backend`, `foxcom-payment-backend`).
- `masterListDir`: optional; the folder that holds the newest `FoxdenProfessionList` CSV from product and, for EO work, the class question map (`questionList/ClassQuestionMap.csv`). Without it, ask the user for the profession's row (ISO class, GL and EO routing, countries) instead of guessing.

If the file is missing, ask the user for `reposDir` in one message, write the file, and carry on. Never guess a folder.

## Background

Read when a step is unclear:

- `reference/how-profession-codes-work.md` in this folder: picker to market code to ISO class to rating.
- `reference/EO-local-e2e-runbook.md` in this folder: how to walk a profession through the flow on a local stack.
- `foxden-survey-json/CLAUDE.md`

The trigger positions quoted in older notes move as the files change. Find each list by what it sets (`MunichProduct`, `Broker`, `ProfessionIneligible`, the "Profession not eligible for quote" reason), never by index.

## 1. Pin down the request

Read the ticket (Jira through the Atlassian connector, read-only) and the profession's row in the master list (the newest `FoxdenProfessionList` CSV in `masterListDir`). Settle each of these before editing; ask the user for any the two sources leave open or disagree on:

- **Which case:** new Foxden profession, new broker profession, broker to Foxden (a re-code), Foxden to broker, a label change, or an EO eligibility change.
- **GL and EO, separately:** Foxden GL or broker GL; Foxden EO (the EO line of business), GL with the E&O endorsement, or broker EO. These three EO experiences are mutually exclusive. Broker is set per application, so "broker GL with Foxden EO" cannot be represented.
- **Country:** US, Canada or both. New Foxden EO professions are US-only; in Canada they route to broker.
- **External agents:** whether agent partners may sell it.
- **ISO class:** the master list's `ISO Class (GL)` value.

A label change needs one more check: confirm the new label is the same class. Two professions with similar names can be different ISO classes (Property Maintenance and Property Management were), and then the fix is a new code, not a rename.

## 2. Assign the code

Code format: `BusinessInformation_100_Profession_<prefix>_<seq>_WORLD_EN`. The system matches the whole code.

- Foxden: `9219_<5-digit ISO><2-digit sequence>`, the next free sequence for that ISO.
- Broker: `9999_<n>`, the next free number.
- Never create a `5415` code; that prefix is legacy.
- Search every repo for the candidate before using it.

The prefix is the existing convention for profession codes only. Any other new key or identifier stays free of carrier names and codes.

A re-code replaces the old code everywhere in current files. Files for already published versions are left alone (`yarn guard` enforces it).

## 3. Edit foxden-survey-json

Edit the current version in place unless the user asks for a new version; a new version also needs version-controller data.

| File | What to change |
|---|---|
| `CountryProfession` (current) | picker choice (value and label) and the selectability validator |
| `USA_biz_coverage`, `CA_biz_coverage` | hidden profession choices and validator |
| same | Foxden: add to every eligible-side list (`MunichProduct = true`, `Broker = false`, and the lists beside them that name the same neighbours) |
| same | broker: add to the `ProfessionIneligible` list. In the US, `9999` codes route by substring and need no entry; a `9219` code routed to broker needs one |
| same | broker with a `9219` code: also add to the "Profession not eligible for quote" reason list, or the application declines with no reason |
| `USA_biz_coverage` | Foxden EO: add to the EO card gate and remove from the E&O endorsement lists |
| `USA_EO` | Foxden EO: add the code to each question panel's gate, by the class's question list (`questionList/ClassQuestionMap.csv` in `masterListDir`) |
| `USA_GL`, `CA_GL` | only when the ISO class has work-activity gates; copy a neighbour of the same class |

The surest way to find every list is to pick an existing profession with the same routing and search for its code: the new code belongs everywhere that one appears.

`arrayContains` is a substring match. Check the new code does not contain, and is not contained in, a code used in a `visibleIf`.

## 4. Edit the profession mapper (Foxden professions)

One row per profession, the same row in all four tracked copies:

- `foxden-rating-quoting-backend/src/services/quoting/profession_mapper.csv`
- `foxcom-forms-backend/src/utils/config/profession_mapper.csv`
- `foxden-policy-document-backend/src/services/policyDocument/munich/tables/profession_mapper.csv`
- `foxcom-payment-backend/src/services/T&C/tables/profession_mapper.csv`

Keep CRLF line endings; the policy-document copy has no trailing newline. Fill both the US and Canada ISO columns. The mapper drives rating, not eligibility. A broker profession needs no row unless the master list gives it a class.

## 5. Edit the agent filter (foxcom-forms)

`foxcom-forms/src/utils/config/nonFoxdenProfessions.json` hides professions from external agents and matches on the **display label**.

- Not for agent partners: add the label with `remove: true`.
- Any label change: update the entry, or the profession's agent visibility silently flips.
- Renewal and endorsement links carry the broker code, so hiding a profession that existing agent policies use blocks their renewals. Say so when it applies.

## 6. Verify

- `foxden-survey-json`: `yarn test`, `yarn validate`, `yarn guard` (when node is not found, `source ~/.nvm/nvm.sh` first). The suite includes a test that every `9219` picker code is routed.
- Search all repos for the code: it appears in every list its neighbour appears in. For a re-code, the old code is gone from current files.
- The four mapper diffs are the same line.
- Local walk-through when the routing changed: pick the profession and confirm it reaches the expected flow (Foxden quote, EO card shown or not, broker page with a decline reason). `reference/EO-local-e2e-runbook.md` has the setup. Survey JSONs are served from S3 on dev and stage, so they show the change only after deploy.

## 7. Branches and PRs

One branch name across the repos touched. Ask which base (the release branch or master). Commit when asked; never push or open a PR without being asked in that turn. PR bodies name the ticket, list the sibling PRs, state deploy order once (survey JSON and mappers together), and carry no AI attribution.

## Report

A table: repo, file, what changed. Then the verification results, the questions still open for product, and anything deliberately left alone.
