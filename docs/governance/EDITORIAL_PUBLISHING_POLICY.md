# Editorial Publishing Policy

## Purpose and Scope

This document establishes the editorial standards, publication workflows, and quality review gates governing all content within the IDEMO platform. In compliance with `/docs/governance/IDEMO_PLATFORM_CONSTITUTION.md` Section 7 and 13, IDEMO protects its premium brand positioning through rigorous human editorial oversight, where **quality always overrides quantity**.

---

## Editorial Publishing Lifecycle

Every recommendation, collection, and localized translation MUST pass through the following strict state sequence before becoming visible in the public application:

```
[Draft] 
   │
   ▼
[Editorial Review] ──► [Fact & Image Verification] ──► [Translation Review]
                                                              │
                                                              ▼
[Published] ◄── [Editorial Approval] ◄── [Quality Scoring & Verification]
```

### State Definitions

1. **Draft**: Initial entry created manually or drafted by Gemini AI. Inaccessible to public clients.
2. **Editorial Review**: Under active review by human editorial staff for tone, voice, and alignment with the IDEMO Editorial Luxury Design Language.
3. **Fact & Image Verification**: Geographic location, operational details, pricing ranges, and high-resolution visual assets verified.
4. **Translation Review**: Multi-language accuracy confirmed for supported languages.
5. **Quality Scoring**: Quantitative assessment ensuring a minimum quality threshold (e.g. 85/100) before approval.
6. **Approved / Scheduled**: Fully cleared content queued for publication.
7. **Published**: Actively served to presentation clients via public Edge Functions.
8. **Paused / Archived**: Temporarily hidden or permanently withdrawn without deleting historical reference logs.

---

## Quality Gates & Standards

### 1. The "Quality Over Volume" Imperative
* IDEMO's luxury position relies on curated excellence. A small, pristine catalogue of verified experiences is strictly preferred over a dense, unverified listing.

### 2. Mandatory Verification Gates
* **Factual Accuracy**: Opening times, location coordinates, and access rules must be verified against official primary sources.
* **Visual Standards**: All attached images must be high-resolution, professionally licensed, and free of artificial watermarks or low-quality compression artifacts.
* **Tone & Language**: Descriptions must remain understated, literal, and elegant—strictly avoiding marketing hype, cliches, or self-praising adjectives.

### 3. Human Approval Requirement
* AI models (Gemini) MAY draft descriptions, suggest tags, or propose translations.
* AI models MUST NEVER directly transition a recommendation or translation to `published` status. Publication requires an explicit, authenticated human editor action.

---

## HUMAN-ONLY MEDIA CHANGE AUTHORITY (INVARIANT RULE)

* **Status**: CORE / PERMANENT PLATFORM INVARIANT
* **Runtime Verification**: HUMAN VERIFIED & SYSTEM ENFORCED

IDEMO recommendation imagery is a protected part of the visual identity and product quality.

### Non-Negotiable Rule
**NO recommendation image may EVER be modified without explicit human approval.**

"Modified" includes, without limitation:
- adding a new recommendation image
- replacing an existing image
- removing an image
- changing the primary image
- changing image ordering
- substituting a fallback image
- changing an image path/reference
- regenerating or replacing media during publication
- changing destination-package media references
- changing cached/offline media mappings
- automatically repairing an image mismatch by selecting another image
- AI-generated replacement imagery
- media migration that results in a different visitor-visible image

### Automation / AI Authority Limits
Automated systems, Gemini, agents, scripts, migrations, publication processes, validators, and fallback resolvers MAY:
- detect media inconsistencies
- identify broken references
- compare canonical vs rendered media
- flag stale media
- propose a replacement
- prepare a candidate change
- validate provenance/license/integrity
- report a required change

They MAY NOT:
- approve the change
- publish the change
- replace the image
- change the primary-media designation
- silently use a different visitor-visible image

without explicit human approval.

### Human Approval Requirement
Every visitor-visible media change must require an explicit human approval action in IDEMO Studio or another governed human-approval mechanism.

Approval must identify:
- recommendation ID
- current image
- proposed image
- reason for change
- approving human (and authoritative actor identity, authority scope, and country code)
- approval timestamp
- resulting canonical media reference

No implicit approval. No automatic approval. No "best effort" replacement. No fallback substitution when an approved canonical image exists.

#### Authorised Human Approvers (Governance 1.3)
Principle 40 explicit human media approval may be performed ONLY by:
1. The verified Global IDEMO Creator (`public.creator_authority_registry`, `status = 'ACTIVE'`), across any registered country; OR
2. A verified, active, unrevoked Country Super Admin (`public.studio_country_access`, `assigned_role = 'country_super_admin'`, `is_active = TRUE`) strictly for recommendations whose authoritative database `country_code` matches their explicitly assigned country — covering both `STUDIO_DRAFT` preparation prior to first activation and `LIVE` staged revisions.

Neither the Global Creator nor a Country Super Admin may bypass human visual inspection, provenance/license/attribution requirements, uniqueness across recommendations, the mandatory 30 distinct hero photographs / 5 mandatory ROOTS / 7-language launch gates, or permanent non-public test-only restrictions on `ZZ` (Zedland). Automated systems, AI models, ordinary country staff, unassigned admins, and client-side role labels hold zero media approval authority.

### Fail-Safe Rule
If approved canonical media is unavailable, broken, missing, or inconsistent:
**DO NOT replace it automatically.**

Instead:
1. preserve the approved media reference,
2. surface a media integrity warning,
3. block any automated publication that would result in a different image,
4. require human review and explicit approval.

### Canonical Media Immutability
Once an image has been explicitly approved as the primary media for a recommendation, that approved mapping is immutable until another explicit human approval replaces it. Publication, package generation, cache refresh, migrations, sync operations, or application updates must never alter that approved mapping.

---

## RECOMMENDATION LIFECYCLE MANAGEMENT INVARIANT

* **Status**: CORE / NON-REGRESSION
* **Runtime Verification**: HUMAN VERIFIED

Every IDEMO recommendation MUST remain manageable throughout its lifecycle. An authorized Admin MUST always be able to:
- **CREATE**: New recommendations begin as draft/research candidates (`CANDIDATE` / `NEEDS RESEARCH`), never auto-promote, and require explicit Admin approval before publication.
- **MODIFY**: Admin can modify local drafts, source-backed drafts, Supabase-backed unpublished records, and approved/canonical recommendations. Editing preserves lifecycle state unless the Admin explicitly performs a lifecycle action.
- **DELETE / RETIRE**: Consistent `Delete Recommendation` capability across all items:
  - *Local-only drafts*: Purged from local storage and active Studio desk.
  - *Static/source-backed drafts*: Persists a `RETIRED` tombstone in `safeStorage`.
  - *Supabase unpublished records*: Executed via governed draft abandonment.
  - *Published/canonical records*: Uses governed non-destructive retirement (`submit_recommendation_retire_secure` + `approve_recommendation_work_item_secure`), setting `is_published = false`, excluding from active packages and Visitor runtime, while preserving canonical IDs, partner/history mappings, media provenance, and historical package references.
- **APPROVE**: Explicit authenticated human Admin action only.
- **PUBLISH**: Explicit governed action only.
- **RETIRE**: Explicit Admin action only.

### Invariant Maxims
1. *"Everything is draft until explicitly approved."*
2. *"No implicit lifecycle transitions."*

---

## AUTHORISED EXCEPTION — PRIVATE ESCAPES DIRECT HOSPITALITY PUBLICATION (GOVERNANCE 1.2)

By explicit Creator authorisation (Governance Version 1.2, 21 December 2026, reconciled with the Single-Approval & Instant Publication Amendment), **Private Escapes** is the **sole authorised exception** within the editorially reviewed Recommendation framework permitting direct offer publication by explicitly authorised hospitality partners.

### Scope & Strict Prerequisites (Single Studio Authorisation)
1. **Single Studio Partner Authorisation:** Explicit Studio Admin authorisation via `Studio → Partners → Lifecycle & Verification → Grant Access to Private Escapes` (`partners.can_publish_private_escapes = TRUE` on an active partner `partners.status = 'active'`) constitutes the single explicit Studio authorisation for that hospitality partner. A redundant second Studio Hospitality Passport approval is not required.
2. **Server-Validated Hospitality Profile:** Once authorised, the partner completes mandatory hospitality fields and clicks **Save Hospitality Profile**. Server-side validation verifies completeness and correctness (valid property category, at least one valid direct reservation contact channel, optional valid `https://` website, optional max 4 private property photographs under the partner's private folder) before persisting `hospitality_profile_published` and marking `hospitality_verification_status = 'profile_complete'` (historical `'verified'` records remain compatible). Subsequent profile updates are re-validated server-side without individual Studio approval, unless explicitly suspended by Studio (`hospitality_verification_status = 'suspended'`).
3. **Direct Individual Offer Publication:** Authorised partners with a complete Hospitality Profile may independently create offers, preview anonymous visitor cards, save drafts, publish instantly (`status = 'published'`), duplicate, edit and republish, pause, resume, and withdraw Private Escape offers without per-offer Studio review.
4. **Approved Generic Artwork & Private Property Photos:** Public anonymous offer cards automatically use the six existing Creator-approved generic category images mapped deterministically by `experience_category`. No partner-selected public photographs, image generation, substitution, or additional artwork approval is permitted. Optional private property photographs (maximum 4) remain strictly private and are disclosed only at the authorised Stage 3/4 handshake stage.
5. **No Fabricated Review Records:** Automated server-side profile validation and direct partner publication MUST NEVER fabricate human verification or Studio approval records (`reviewed_by`, `reviewed_at`, `pricing_credibility_verified` remain unset/`FALSE` until a genuine human Studio action or retrospective audit occurs).
6. **Automated Commercial Enforcement:** Server-authoritative 20%–80% unrounded discount bounds, mandatory commercial terms, reference price substantiation, comparable-conditions attestation, anonymous Stage 1 projection, 4-stage handshake, and immutable historical inquiry snapshots remain strictly enforced.
7. **Studio Oversight & Moderation Lock:** IDEMO Studio retains permanent unilateral authority to suspend Hospitality Profiles (`hospitality_verification_status = 'suspended'`), grant or revoke partner Private Escapes access, conduct retrospective pricing/anonymity audits, and suspend (`suspended_by_studio`) or withdraw (`withdrawn_by_studio`) any offer. A partner MUST NEVER independently bypass a Studio hospitality suspension or edit, resume, or republish an offer locked by Studio moderation.
8. **Country Activation Separation:** Authorised partners may complete their Hospitality Profile and prepare/save offer drafts regardless of commercial country activation. Public publication strictly requires commercial country activation (`countries.private_escapes_enabled = TRUE`, default `FALSE`, controlled independently per country across `RS`, `ME`, `HR`, `HU` by SuperAdmin).

### Non-Expansion Guarantee
This exception applies **exclusively** to Private Escapes hospitality offers. It does **not** weaken, alter, or relax human editorial pre-approval or Human-Only Media Authority for Recommendations, Private Openings, Made in Serbia, Editorial Collections, Destination Packages, Partner Passports, or Translations.

---

## FRANCHISE COUNTRY OPERATIONAL AUTHORITY & ACTIVATION BOUNDARY (GOVERNANCE 1.3)

By explicit Creator authorisation (Governance Version 1.3, 27 December 2026), IDEMO separates central platform governance from single-country franchise operational accountability using existing `public.creator_authority_registry` and `public.studio_country_access`:

1. **Global Creator Exclusive Authority:** Only the verified Global IDEMO Creator may appoint or revoke `country_super_admin` grants, create new country records, set per-country publish entitlement policy (`countries.allow_franchise_direct_publish`), execute initial country activation or re-activation (`public_launch_status` transitioning to `'LIVE'`), and exercise central governance oversight across all countries.
2. **Country Super Admin Operational Accountability (Assigned Country Only):** An explicitly assigned, active, unrevoked `country_super_admin` holds operational and editorial accountability strictly within their assigned country:
   - Staging and explicitly approving own-country `STUDIO_DRAFT` and `LIVE` recommendation media (Principle 40), bound to validated database row country ownership and canonical country storage paths.
   - Managing own-country draft recommendations, translations, partners, and ordinary country staff (`editorial_lead`, `curator`, `translator`, `partner_manager`, `release_manager`) — with zero ability to self-elevate, grant/revoke `country_super_admin`, create countries, or access any unassigned country.
   - Publishing compliant updates and executing rollbacks **only** after the Creator has activated the country to `LIVE`, provided the country is non-test (`is_test_country = FALSE`), `countries.allow_franchise_direct_publish = TRUE`, and the admin's active grant has `can_publish_public = TRUE`. All 30-photo, 5-ROOTS, 7-language, and provenance/rights launch triggers remain strictly enforced.
3. **Preserved Roles & Synthetic Test Lock:** Ordinary country staff permissions and legitimate global operational admin workflows remain preserved except for privileges explicitly reserved to the verified Global Creator or assigned Country Super Admin. The ninth synthetic test country `ZZ` (Zedland) remains permanently non-public and non-activatable for all roles.

---

## Cross References

* `/docs/governance/IDEMO_PLATFORM_CONSTITUTION.md` (Section 7, 13)
* `/docs/governance/AI_INTEGRATION_POLICY.md`
* `/docs/governance/DATA_MODEL_STANDARD.md`
* `/docs/governance/SECURITY_MODEL.md`
* `/docs/governance/GOVERNANCE_VERSION.md` (Version 1.3)


