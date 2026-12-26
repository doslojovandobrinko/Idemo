# IDEMO — Definitive `IDEMO-country-draft-v1` Editorial JSON Specification

**Governance Version:** `1.2` (Authoritative)  
**Package:** `2A.3b` — Full Country Package Validation  
**Compatibility:** 100% backward-compatible with existing `IDEMO-country-draft-v1` files (`IDEMO_ZZ_30.json` and `2A.3a` fixtures).

---

## 1. Strict Separation Contract

- **Editorial content ONLY:** `IDEMO-country-draft-v1` carries country draft recommendations exclusively.
- **Studio team onboarding is strictly separate:** Team roles and invitations MUST use `IDEMO-country-team-v1`. Any editorial payload containing `members`, `team`, `studioTeam`, `studio_team`, `credentials`, or `passwords` is rejected fail-closed (`TEAM_CONFIG_MUST_BE_SEPARATE`).
- **Draft-only authority:** `mode` MUST equal `"draft"`. No JSON import may publish a recommendation, publish a collection, or approve visitor-visible media (Principle 30 & Principle 40).

---

## 2. Top-Level Payload Contract

| Field | Type | Requirement | Description & Validation Rules |
| :--- | :--- | :--- | :--- |
| `format` | `string` | **Required** | Must equal `"IDEMO-country-draft-v1"`. |
| `countryCode` | `string` | **Required** | Uppercase ISO country code (e.g., `"ES"`, `"IT"`, `"GR"`, `"TR"`, `"ZZ"`). Must match a pre-registered row in `public.countries` and the target import parameter. |
| `mode` | `string` | **Required** | Must equal `"draft"`. Non-draft values are rejected (`NON_DRAFT_MODE_REJECTED`). |
| `recommendations` | `array` | **Required** | Non-empty array of recommendation objects. Count rules depend on `import_mode`:<br>• `full_30`: **exactly 30** recommendations with **exactly 5** `mandatoryRoots: true` (additional `mandatoryRoots: false` items may legitimately carry `pillar: "ROOTS"`).<br>• `single_test`: **≥ 1** recommendation with **≥ 1** `mandatoryRoots: true` item.<br>• `patch_draft`: **1–29** draft recommendations for targeted individual updates. |

---

## 3. Exact Fields Required From the Editorial Team (Per Recommendation)

### A. Blocking Required Fields (Import Fails Closed If Missing or Invalid)

| JSON Field | Type | Validation Rule | Database Target |
| :--- | :--- | :--- | :--- |
| `key` | `string` | Unique within payload; matches `^{countryCode}-[A-Za-z0-9_-]+$` (e.g. `ES-01`..`ES-30`); zero cross-country collision. | `recommendations.source_id` |
| `mandatoryRoots` | `boolean` | `true` **exclusively** for the 5 signature mandatory ROOTS experiences (enforced by `full_30` and used to build `EC-{CC}-ROOTS`); `false` for all other 25 curated experiences (including additional non-mandatory items in the `ROOTS` pillar). | `metadata.mandatoryRoots` + auto-links `EC-{CC}-ROOTS` |
| `pillar` | `string \| null` | Editorial pillar classification (e.g. `"ROOTS"`, `"CULTURE"`, `"NATURE"`, `"GASTRONOMY"`). Preserved independently of `mandatoryRoots` — countries may legitimately have more than 5 items with `pillar: "ROOTS"`. | `metadata.pillar` |
| `category` | `string` | Non-empty canonical IDEMO category (`History`, `Culture`, `Nature`, `Gastronomy`, `Wellbeing`, `Travel`, `Nightlife`, `Shopping`, `Clubbing`, `Medical`). | `recommendations.category` |
| `serviceAreaId` | `string` | Must match an existing `public.service_areas.code` (or UUID) scoped to `countryCode`. | `recommendations.service_area_id` |
| `coordinates.lat` | `number` | Valid WGS84 latitude (`-90..90`) inside `countries.config.bounds` when bounds are configured. | `recommendations.latitude` |
| `coordinates.lng` | `number` | Valid WGS84 longitude (`-180..180`) inside `countries.config.bounds` when bounds are configured. | `recommendations.longitude` |
| `translations.en.title` | `string` | Non-empty English display title. | `recommendations.title_en` + `translations.en.title` |
| `translations.en.shortDescription` | `string` | Non-empty English short editorial summary (~35–60 words). | `recommendations.short_description_en` + `translations.en.shortDescription` |

### B. Full 7-Language Localization Contract (Required Before Publication; Non-Blocking Warning in Draft)

IDEMO supports **7 canonical languages**: `en`, `sr`, `de`, `es`, `hu`, `ru`, `zh`.

Each language block under `translations.<lang>` contains:

| Subfield | Type | Requirement | Database Target |
| :--- | :--- | :--- | :--- |
| `title` | `string` | Required in `en`; required across all 7 languages before publication. | `translations.<lang>.title` (`title_en`/`title_sr` mirrored) |
| `tagline` | `string \| null` | Recommended concise editorial hook. | `translations.<lang>.tagline` |
| `shortDescription` | `string` | Required in `en`; required across all 7 languages before publication. | `translations.<lang>.shortDescription` (`short_description_en`/`_sr` mirrored) |
| `longDescription` | `string \| null` | Recommended (~100–200 words, factual, understated editorial tone). | `translations.<lang>.longDescription` (`long_description_en`/`_sr` mirrored) |
| `location` | `string \| null` | Neighborhood, town, or landmark locality. | `translations.<lang>.location` (`location_en`/`_sr` mirrored) |
| `bestTimeToVisit` | `string \| null` | Best time of day / season guidance. | `translations.<lang>.bestTimeToVisit` (`best_time_to_visit_en`/`_sr` mirrored) |
| `insiderTip` | `string \| null` | Concrete local editorial tip. | `translations.<lang>.insiderTip` (`insider_tip_en`/`_sr` mirrored) |

*Non-destructive draft updates:* Updating a draft merges `existing.translations || incoming.translations`, so updating a single language (e.g., `de`) via `patch_draft` never erases the other 6 languages. Missing languages out of the 7 emit a non-blocking `INCOMPLETE_TRANSLATION_COVERAGE` warning during preview.

### C. Practical, Provenance & Editorial Context Fields (Standard in `IDEMO-country-draft-v1`)

| JSON Field | Type | Description | Database Target |
| :--- | :--- | :--- | :--- |
| `recommendedVisitDuration` | `number` | Typical visit duration in minutes (e.g. `120`). Auto-derives `duration` label if omitted. | `metadata.recommendedVisitDuration` + `recommendations.duration` |
| `travelOrigin` | `string \| null` | Reference hub / starting point (e.g. `"Zed City (Central Square)"`). | `metadata.travelOrigin` + derived `recommendations.travel_time` |
| `travelTimeMinutes` | `number \| null` | Estimated one-way travel time in minutes from `travelOrigin`. | `recommendations.travel_time_minutes` |
| `estimatedCost` | `string \| null` | Realistic visitor spend range (e.g. `"€15 - €25"`). | `recommendations.estimated_cost` |
| `preferredTransport` | `string \| null` | Practical access mode (e.g. `"Walking"`, `"Car"`, `"Train"`, `"Boat"`). | `recommendations.preferred_transport` |
| `seasonality` | `string \| null` | `"all"` (or `"year-round"`), `"summer"`, `"winter"`, or `"spring-fall"`. | `metadata.seasonality` |
| `practicalInfo` | `object` | `{ opening_hours, admission_fee, website }` (optional `contact_phone`, `contact_email`). | `metadata.practicalInfo` + `metadata.website` |
| `humanityConnection` | `string \| null` | Local artisan, custodian, community, or living heritage context. | `metadata.draft_import.humanityConnection` |
| `sources` | `string[] \| object[]` | Primary factual references consulted by the editorial team. | `metadata.draft_import.sources` |
| `checkedOn` | `string \| null` | ISO date (`YYYY-MM-DD`) when facts were verified. | `metadata.draft_import.checkedOn` |
| `editorialBrief` | `string \| null` | Internal editorial curation rationale (never shown verbatim to visitors). | `metadata.draft_import.editorialBrief` |
| `reviewWarnings` | `string[]` | Editorial notes/flags handed off to Studio review. | `metadata.draft_import.reviewWarnings` |

### D. Mood Orbit & Planner Metadata (Backward-Compatible; Recommended for Complete Packages)

If omitted, draft import still succeeds with non-blocking warnings (`MISSING_MOOD_ORBIT_COORDINATES` / `MISSING_SENSORY_CALIBRATION`) and falls back to category defaults in Studio preview. Supplying them enables accurate Mood Orbit positioning and Planner scheduling immediately:

| JSON Field | Type | Range / Allowed Values | Database Target |
| :--- | :--- | :--- | :--- |
| `coordinateX` | `number` | `-5` to `+5` (Mood Orbit horizontal axis: reflective/calm ↔ energetic/social) | `recommendations.coordinate_x` |
| `coordinateY` | `number` | `-5` to `+5` (Mood Orbit vertical axis: nature/heritage ↔ urban/contemporary) | `recommendations.coordinate_y` |
| `moods` | `string[]` | Concise mood tags (e.g. `["reflective","heritage","scenic"]`) | `recommendations.moods` |
| `energy` | `number` | `1`–`10` | `metadata.energy` |
| `social` | `number` | `1`–`10` | `metadata.social` |
| `luxury` | `number` | `1`–`10` | `metadata.luxury` |
| `urbanity` | `number` | `1`–`10` | `metadata.urbanity` |
| `nature` | `number` | `1`–`10` | `metadata.nature` |
| `weatherDependency` | `number` | `1`–`10` (`1` = indoor/all-weather, `10` = strictly fair-weather outdoor) | `metadata.weatherDependency` |
| `budgetLevel` | `string` | `"free" \| "low" \| "moderate" \| "high" \| "exclusive"` | `metadata.budgetLevel` |
| `familySuitability` | `boolean` | `true \| false` | `metadata.familySuitability` |
| `accessibility` | `boolean` | `true \| false` | `metadata.accessibility` |
| `premiumLevel` | `string` | `"standard" \| "premium" \| "ultra"` | `metadata.premiumLevel` |
| `duration` | `string` | Optional human label (auto-derived from `recommendedVisitDuration` if omitted) | `recommendations.duration` |
| `travelTime` | `string` | Optional human label (auto-derived from `travelTimeMinutes` + `travelOrigin` if omitted) | `recommendations.travel_time` |

### E. Media Candidate References & Principle 40 Human-Only Approval Controls

| JSON Field | Type | Rules |
| :--- | :--- | :--- |
| `media` | `array` | Array of **unapproved media candidate references** (`[]` allowed for early drafts). Each candidate object supports:<br>• `url` (`string`, **required** if candidate provided): must begin with `https://` or `/assets/` (unsafe protocols like `javascript:`, `data:`, `http://` are **rejected fail-closed** with `INVALID_MEDIA_CANDIDATE_URL`).<br>• `acquisitionMethod` (`string`, optional): must be one of `original`, `commissioned`, `partner_supplied`, `licensed`, `public_domain`, `tourism_board` (otherwise rejected with `INVALID_MEDIA_ACQUISITION_METHOD`).<br>• `altText` (`string \| Record<lang, string>`), `provenanceSource`, `licenceType`, `attributionRequired` (`boolean`), `attributionText`, `creatorName`. |

**Principle 40 Hard Invariants:**
1. Draft imports **NEVER** populate `public.recommendations.image_url` from `media[]` candidates. Every newly imported draft starts with `image_url = NULL` and `metadata.mediaReviewStatus = "PENDING_HUMAN_MEDIA_APPROVAL"`.
2. Any attempt to include `image_url`, `mediaApproval`, `is_published`, or `autoApproveMedia` in a recommendation item is rejected fail-closed (`FORBIDDEN_PUBLICATION_OR_MEDIA_OVERRIDE`).
3. Once a human approves media (`image_url` + `metadata.mediaApproval`) or records an editorial decision (`metadata.editorialDecision`), all subsequent `full_30` re-imports and `patch_draft` updates **preserve them byte-for-byte**.
4. Once a recommendation (`is_published = TRUE`) or `EC-{CC}-ROOTS` (`is_published = TRUE`) is published, draft imports attempting to modify it are **rejected fail-closed** (`PUBLISHED_RECORD_PROTECTED` / `PUBLISHED_COLLECTION_PROTECTED`).

---

## 4. Minimal Canonical JSON Template

```json
{
  "format": "IDEMO-country-draft-v1",
  "countryCode": "ES",
  "mode": "draft",
  "recommendations": [
    {
      "key": "ES-01",
      "mandatoryRoots": true,
      "pillar": "ROOTS",
      "category": "History",
      "serviceAreaId": "sa-es-central",
      "coordinates": { "lat": 40.4168, "lng": -3.7038 },
      "recommendedVisitDuration": 120,
      "travelOrigin": "Madrid (Sol)",
      "travelTimeMinutes": 15,
      "estimatedCost": "€12 - €18",
      "preferredTransport": "Walking",
      "seasonality": "all",
      "practicalInfo": {
        "opening_hours": "Daily 09:00-18:00",
        "admission_fee": "€12 standard entry",
        "website": "https://example.org/es-01"
      },
      "coordinateX": -2.0,
      "coordinateY": -1.5,
      "moods": ["heritage", "reflective", "architectural"],
      "energy": 4,
      "social": 4,
      "luxury": 5,
      "urbanity": 7,
      "nature": 2,
      "weatherDependency": 2,
      "budgetLevel": "moderate",
      "familySuitability": true,
      "accessibility": true,
      "premiumLevel": "standard",
      "translations": {
        "en": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "sr": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "de": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "es": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "hu": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "ru": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." },
        "zh": { "title": "...", "tagline": "...", "shortDescription": "...", "longDescription": "...", "location": "...", "bestTimeToVisit": "...", "insiderTip": "..." }
      },
      "humanityConnection": "...",
      "sources": ["Primary verified archive or official site"],
      "checkedOn": "2026-12-25",
      "media": [
        {
          "url": "https://cdn.example.org/candidates/es-01.jpg",
          "acquisitionMethod": "licensed",
          "provenanceSource": "Municipal Heritage Archive",
          "licenceType": "Editorial License",
          "attributionRequired": true,
          "attributionText": "Photo: Municipal Heritage Archive",
          "altText": "Limestone facade in morning light"
        }
      ],
      "editorialBrief": "Internal curation note for Studio review.",
      "reviewWarnings": []
    }
  ]
}
```
