# EO — local e2e runbook (branch NCP-4928)

How to run and check the EO question flow on your machine. Two levels:
- **Fast (no server):** automated checks that the survey JSON + matrix are correct.
- **Full UI:** drive the actual flow in the browser against a local backend.

---

## 0. Prereqs
- `foxden-survey-json` on branch **`NCP-4928`** (this is the JSON under test).
- `foxcom-forms-backend` checked out (local backend, port **4002**).
- Node via nvm (`v18.20.8`) — the survey-core the checks use lives in
  `foxcom-forms-backend/node_modules`.

---

## 1. Fast checks (no server needed)
Run these after any change to the question CSVs, codes, or `USA_EO`:

```bash
cd helpers/underwriting/04-professions/questionList/generated

# (a) matrix is a faithful, non-stale derivation from source + matches live codes/gate
python3 verify_eo_matrix.py

# (b) deployed USA_EO renders each of the 71 professions' EXACT ClassQuestionMap set
~/.nvm/versions/node/v18.20.8/bin/node verify_usa_eo_render.js
```
Both should end in **ALL PASS** (exit 0). `verify_eo_matrix.py` regenerates `eo_matrix.json` logic from
the source spreadsheets and asserts equality — so if the CSVs change, re-run
`generate` (the build script) then this to keep the matrix honest.

If you edited the CSVs and the matrix is now stale, regenerate it first (see the build step that writes
`eo_matrix.json`), then re-run (a).

---

## 2. Point the local backend at the local JSONs
The backend normally reads survey JSONs from S3. This override serves them from your local
`foxden-survey-json/surveyJSONs` instead (so it uses your NCP-4928 edits). **These are local-only /
uncommitted test scaffolding** — don't commit them.

Already applied in `foxcom-forms-backend`:
- `src/utils/surveyjs/getSurveyJSON.ts` — when `isLocal && CUSTOM_SURVEY_JSON_DIR`, read each JSON from the
  local dir (falls back to S3 if a file isn't found).
- `src/utils/surveyjs/getFirstSurveyJSON.ts` — force the **latest local CountryProfession** so the entry
  picker matches (otherwise the version-controller/S3 pick a different version).
- `.env.localhost.local` (gitignored):
  ```
  CUSTOM_SURVEY_JSON_DIR=<reposDir>/foxden-survey-json/surveyJSONs
  ```

Then:
```bash
cd foxcom-forms-backend
yarn start            # serverless-offline, stage=local, port 4002
```
Restart after switching `foxden-survey-json` branches or editing a JSON. Start a **fresh application**
each run so the entry picker is re-served.

> To confirm it's serving local: the backend logs `Loading SurveyJSON from local override dir …`, and the
> stored `questionsPath` starts with `local:///…/surveyJSONs/…`.

---

## 3. Drive the flow
Point the customer frontend at the local backend (`http://localhost:4002/...`), then:
1. Customer Info → **Country = USA**, **State = Florida** (avoid NYC), effective date today.
2. Profession → type one from the test matrix (e.g. **Tax Preparation**, **IT Consultants**).
3. Business Info → revenue < $15M, 1 employee.
4. Coverage page → select **CGL** + **Professional Liability (E&O) — MOCK — EO LOB** (`EOMock`).
5. You land on the **EO questions page** (`USA_EO`).

**What to test:** follow **`EO-question-e2e-matrix.md`** (Parts A–E: routing, per-profession question
counts, follow-ups, mock decline by category, capture-only Q208).

**Inspect results:** the `ApplicationAnswers` doc for the app — check
`BusinessInformation_100_Profession_WORLD_EN` (the code), the `EO_Q*` answers,
`Coverage_Munich_201_9219_EOMock_US_EN.chooseCoverage`, and on a decline
`Munich_9219_QuoteFlag: false` + `Reason Flag`.

---

## 4. Quick GraphQL sanity (optional, no UI)
Hit the local backend directly to see the served entry JSON (and confirm Tax Preparation `4167719` is a
selectable choice):
```bash
curl -s http://localhost:4002/underwriting/2022-06-30/graphql \
  -H 'content-type: application/json' \
  -d '{"operationName":"getFirstJSON","variables":{"effectiveDate":"2026-07-20","transactionDate":"2026-07-20","timezone":"America/Toronto","transactionType":"New Business","country":"United States of America","provinceOrState":"Florida"},"query":"query getFirstJSON($effectiveDate:String,$transactionDate:String,$timezone:String,$transactionType:String!,$country:String,$provinceOrState:String){getFirstJSON(effectiveDate:$effectiveDate,transactionDate:$transactionDate,timezone:$timezone,transactionType:$transactionType,country:$country,provinceOrState:$provinceOrState){json}}"}' \
  | grep -c 9219_4167719   # >0 means Tax Preparation is in the served picker
```

---

## Notes
- EO is **USA-only** — Canada routes new/re-coded professions to broker; there's no EO page in CA.
- Decline is a **mock**: a single `Reason Flag` trigger sets `"Ineligible"` on any decline condition, pending the real decline-reason mechanism.
- Not served in `USA_EO` (correctly): broker/GL-endorsement questions (Q500–504, Q600, Q840–844) and the
  orphan Q710.
