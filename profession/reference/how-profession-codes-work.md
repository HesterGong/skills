# How the profession code system works

Reference for adding new professions (PM to hand off a list). Traces the flow from
survey picker → market code → ISO → rating.

## The two JSONs (both in `foxden-survey-json/surveyJSONs/`)

|                | "First / survey-json"                                | "Second json"                                          |
| -------------- | ---------------------------------------------------- | ------------------------------------------------------ |
| File           | `foxden-survey-CountryProfession_*.json`             | main survey, e.g. `foxden-survey_US-Other_*`, `USA_GL`, `USA_EO` |
| Variable name  | `BusinessInformation_100_PrimaryProfession_WORLD_EN` | `BusinessInformation_100_Profession_WORLD_EN`          |
| Type           | `searchselect` (single, searchable) → **primary**    | `checkbox` (multi-select) → **all** professions        |
| # choices      | 738                                                  | 734                                                    |

Both hold the **same choice list**, just a different question `name` and widget — this is
what Sharon meant by "both jsons have it, just different variable name." Each choice:

```json
{ "value": "BusinessInformation_100_Profession_9219_1820001_WORLD_EN",  // the "market code"
  "text":  "Yoga Instructors" }                                          // what the user sees
```

> Note: survey JSONs are served from S3 at runtime — repo edits need a deploy to take effect.

## Decoding the "market code" (the `value`)

`BusinessInformation_100_Profession_` **`9219`** `_` **`1820001`** `_WORLD_EN`

- **`9219`** = fixed domain prefix for **GL** professions.
  (E&O / consulting professions use prefix **`5415`** instead, e.g. `5415_01` = "Advertising/Media/Marketing Consultants".)
- **`1820001`** = the **US-ISO code (18200)** + a **2-digit sequence (01)**. The ISO code is
  literally embedded in the market code:
  - Yoga `…9219_`**`1820001`** → ISO **18200**, seq 01
  - Locksmiths `…9219_`**`1491301`** → ISO **14913**, seq 01
  - Gardener `…9219_`**`9705001`** → ISO **97050**, seq 01

Multiple professions can share one ISO (seq 01, 02, 03…) — e.g. Locksmiths / Lockout
Technicians / Key Makers are all ISO 14913.

## The mapper: `profession_mapper.csv`

Where market code → rating happens. Columns:

```
index, profession, Underwriting Naming (=market code), Canada-ISO, US-ISO,
Secondary classification, Contractor vs Non-contractors, AI, ISO Classification, Payment Plan Option
```

Example row (Yoga):

```
1, Yoga Instructor, BusinessInformation_100_Profession_9219_1820001_WORLD_EN,
   18200F, 18200, Movement Teacher, Non-contractor, , Spas or Personal Enhancement Facilities, 1-2-6-9
```

The **same CSV is duplicated** across several backends:

- `foxden-rating-quoting-backend/src/services/quoting/GL/profession_mapper.csv`
- `foxcom-forms-backend/src/utils/config/profession_mapper.csv`
- `foxden-policy-document-backend/src/services/policyDocument/munich/tables/profession_mapper.csv`
- `foxcom-payment-backend/src/services/T&C/tables/profession_mapper.csv`

It currently holds **only ~460 rows, all `9219` (GL)** — the `5415` E&O professions appear in
the picker but are **not in the mapper**. This is why "we might not turn on the E&O
professions yet" for July.

**Rating flow** (`foxden-rating-quoting-backend/src/services/quoting/GL/isoHelper.ts`):
selected market codes → look up `Underwriting Naming` → read `US-ISO` / `Canada-ISO` → build
an ISO→percentage map → drives the rate.

## Secondary professions

`foxcom-forms/src/pages/Commercial/CommercialSurvey/SecondaryProfessionsMapper.ts`
(frontend, hardcoded) is keyed by **US-ISO code** (e.g. `14913`, `97050`) → the list of
secondary professions offered once a primary in that ISO class is picked.

## ⚠️ Three different "E&O / EO" things — don't conflate them

"E&O"/"EO" shows up in three unrelated places:

1. **`Coverage_Munich_201_9219_E&O_*`** — an E&O coverage **line-item *inside* the Munich GL
   policy** (prefix `9219`). Not a separate product — just an endorsement on the GL policy.
2. **`5415` professions (Beazley)** — legacy consulting/professional professions in the
   CountryProfession picker (e.g. `5415_01` "Advertising/Media/Marketing Consultants"), tagged
   to Beazley via `Beazley_5415_QuoteFlag`. **`5415` is an OLD / legacy ISO.** Picker-only
   today (no mapper rows → not rateable).
3. **The new EO Line of Business** (`foxden-survey_USA_EO_v1.0.0.json`) — the real forthcoming
   standalone EO product. Currently **alive only on dev/local** and **mocked as a copy of GL**
   (all Munich `9219`, zero Beazley/`5415`; only the page name differs — `EOQuestions_201`).
   Its EO coverage is currently faked with Munich `9219` "EOMock" fields.

**Key fact (confirmed 2026-06-25 / 2026-07-03): the new EO LOB will NOT use `5415`.**
Business will assign a **brand-new ISO** for it (TBD). So:
- Do **not** assume EO == `5415` when the new EO professions arrive — `5415` is a separate,
  older thing (legacy Beazley consulting).
- **Wait for the business-assigned ISO** before coding the new EO professions. When it lands,
  the `USA_EO` JSON's GL-mock content gets replaced with the real product.

## Adding a new profession — what to touch

1. **Survey JSONs** — add the `{value, text}` choice in each relevant JSON (CountryProfession
   *and* the main survey). Remember S3 deploy.
2. **profession_mapper.csv** — add the row (market code, ISO codes, contractor flag, ISO
   classification, payment plan) in **every** backend copy, or rating won't recognize it.
3. **SecondaryProfessionsMapper.ts** — only if it's a secondary profession under some primary ISO.
4. **Decide the market code**: GL → `9219_<US-ISO><seq>`. For the **new EO LOB**, use the
   **business-assigned ISO (TBD) — NOT `5415`** (`5415` is legacy Beazley consulting).

### Key questions to settle with PM / Josh
- Are the new professions **GL (`9219`)** or for the **new EO LOB** (new ISO, TBD — not `5415`)?
- Has business provided the EO ISO yet? Don't code EO professions until it's assigned.
- Do we turn on rating for the new professions now, or leave them picker-only for now?

---

## Does the code / prefix "matter"? (PM question)

**Short answer:** the system keys off the **whole code**, not the prefix. The prefix
(`9219` / `5415` / `9999`) is a naming convention that *mirrors* the carrier/product but is
not itself a runtime switch. There is exactly one place that reads a *part* of the code.

### 1. The full code = the identity + lookup key
- **Rating / underwriting** (`isoHelper.ts`) does an **exact-string match** of the full code
  against the `Underwriting Naming` column of `profession_mapper.csv` to get ISO, contractor
  flag, ISO classification, payment plan.
- **Product eligibility = "is this exact code present in that product's dataset"** — i.e.
  which survey JSON lists it as a choice + whether the mapper CSV has a row for it. A code
  with no mapper row cannot be rated → not eligible. This is exactly why the `5415` (E&O)
  codes are currently *picker-only*: they're in the CountryProfession choices but have no
  mapper rows.

### 2. One place reads *part* of the code — the ISO, for secondary-profession UI
`foxcom-forms/.../CommercialSurvey/index.tsx`:
```js
const primaryProfessionNamePattern = primaryProfession.split('_'); // [...,'9219','1820001','WORLD','EN']
const iso = primaryProfessionNamePattern[4].substring(0, 5);       // '18200'
secondaryProfessionsQuestion.choices = secondaryProfessionsMapper[parseInt(iso)] || [];
```
This assumes the `<ISO(5)><seq(2)>` format, which **only holds for `9219` GL codes**. For
`5415_13` it reads `13`; for `9999_92` it reads `92` → `secondaryProfessionsMapper[...]`
returns empty. ⚠️ Flag for EO rollout: secondary-profession UI effectively only works for GL.

### 3. The prefix is a carrier/product convention, NOT an `if` branch
No code does `if (prefix === '9219')` to decide profession eligibility. But the prefix
consistently tracks the carrier/product, and that mapping is baked into *coverage* field
names and quote flags:
- **`9219` → Munich** — the foxden GL / personal-services product. All mapper rows are 9219;
  coverage fields are `Coverage_Munich_201_9219_*`; flag `Munich_9219_QuoteFlag`.
- **`5415` → Beazley** — legacy consulting professions (picker-only); flag `Beazley_5415_QuoteFlag`.
  ⚠️ `5415` is an **old ISO** and is **not** the prefix for the upcoming EO LOB (that gets a new ISO, TBD).
- **`9999` → broker / generic bucket** — appears in broker-flow professions (e.g. Financial
  Planners `9999_92`), currently not foxden-GL-eligible.

Product/carrier **routing** at runtime is done via these per-carrier QuoteFlags, which the
**underwriting engine returns** (they're in the underwriting GraphQL schema) — not by the
frontend parsing a profession's prefix.

### Implication for the 5 EO migration buckets
Moving a profession into/out of a product = **adding/removing its full code** in that
product's survey JSON + mapper CSV (with the correct ISO embedded so rating + secondary
lookup work). It is **not** done by changing a prefix. Because lookups are exact-string and
coverage names embed the prefix, **treat the prefix as part of the stable ID** — changing a
profession's prefix would break the CSV match and coverage naming.

- *net-new (EO + GL)* → new code in both EO and GL datasets + mapper rows for both.
- *GL-only, not EO* → leave in GL dataset/mapper; do not add to EO dataset.
- *existing GL, also EO* → add existing code to the EO dataset (keep the GL row).
- *broker GL, not EO* → stays broker-only (e.g. `9999_*`); no EO dataset entry.
- *broker GL → EO **and** promoted to foxden GL* → add the code to both foxden GL and EO
  datasets + mapper rows. If it's a `9999` code, decide whether it needs re-coding to a
  proper ISO-embedded `9219` code so GL rating + secondary lookup behave (see §2 caveat).
