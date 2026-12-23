# IDEMO Governance Framework Version

## Current Version

**Version:** 1.2  
**Status:** APPROVED  
**Effective Date:** 21 December 2026  
**Approved By:** Creator (Project Owner)  
**Applies To:** All IDEMO application, backend, operations, editorial and AI-assisted development work  
**Supersedes:** Version 1.1 (19 December 2026)

## Authoritative Governance Documents

The following documents form the approved IDEMO Governance Framework:

1. `IDEMO_PLATFORM_CONSTITUTION.md`
2. `PROJECT_PRINCIPLES.md`
3. `IDEMO_LIVING_TRAVEL_GALLERY.md`
4. `CANONICAL_BASELINE_V1.md`
5. `AI_IMPLEMENTATION_PROTOCOL.md`
6. `ARCHITECTURE_CHECKLIST.md`
7. `API_CONTRACT_SPECIFICATION.md`
8. `DATA_MODEL_STANDARD.md`
9. `EDITORIAL_PUBLISHING_POLICY.md`
10. `AI_INTEGRATION_POLICY.md`
11. `SECURITY_MODEL.md`
12. `CHANGE_CONTROL_POLICY.md`

All future implementation work must comply with the current approved version of this framework.

## Modification Policy

Governance documents must not be modified as part of ordinary implementation work.

Any proposed governance change requires:

1. A documented reason for the change.
2. Identification of all affected governance documents.
3. An architecture and security impact review.
4. Explicit approval from the Project Owner.
5. A governance version increment.
6. A dated change-log entry.
7. Verification that the revised documents remain internally consistent.
8. Confirmation that no existing security, editorial or architectural control has been weakened unintentionally.

Silent changes, incidental rewrites and implementation-driven exceptions are prohibited.

## Prohibition Against Invented Versions

AI agents, developers, and automated tools must never invent, fabricate, or guess governance version numbers. If the governance version cannot be verified from `GOVERNANCE_VERSION.md`, it must be explicitly reported as `UNKNOWN` rather than fabricated.

## Versioning Rules

Use semantic versioning for the governance framework:

- **Patch version:** clarification that does not change meaning or obligations.
- **Minor version:** new rule or expanded requirement that remains backward compatible.
- **Major version:** material change to architecture, authority, security boundaries or governance obligations.

## Precedence

If governance documents appear inconsistent, use the following precedence order:

1. `IDEMO_PLATFORM_CONSTITUTION.md`
2. `PROJECT_PRINCIPLES.md`
3. `SECURITY_MODEL.md`
4. `API_CONTRACT_SPECIFICATION.md`
5. `AI_INTEGRATION_POLICY.md`
6. `DATA_MODEL_STANDARD.md`
7. `EDITORIAL_PUBLISHING_POLICY.md`
8. `IDEMO_LIVING_TRAVEL_GALLERY.md`
9. `CHANGE_CONTROL_POLICY.md`
10. `AI_IMPLEMENTATION_PROTOCOL.md`
11. `ARCHITECTURE_CHECKLIST.md`

A perceived contradiction must be reported for review. It must not be resolved silently.

## Current Change Log

### Version 1.2 — 21 December 2026 (Single-Approval Reconciliation)

- Recorded the Creator-authorised narrow exception in `EDITORIAL_PUBLISHING_POLICY.md` establishing **Private Escapes** as the sole category within the editorially reviewed Recommendation framework permitting direct offer publication by explicitly authorised hospitality partners (`partners.status = 'active'` AND `partners.can_publish_private_escapes = TRUE` granted via Studio → Partners → Lifecycle & Verification → Grant Access to Private Escapes).
- **Single Studio Authorisation:** Granting Private Escapes access on an active partner constitutes the single explicit Studio authorisation for that hospitality partner; a redundant second Hospitality Passport approval is not required. Authorised partners save a server-validated Hospitality Profile (`hospitality_verification_status = 'profile_complete'`, preserving existing `'verified'` records) and may update it without individual Studio re-approval, while never fabricating human verification records (`reviewed_by`, `reviewed_at`, `pricing_credibility_verified`).
- Individual Private Escape offers publish directly once the Hospitality Profile is complete and the partner's country is commercially activated (`countries.private_escapes_enabled = TRUE`), using Creator-approved generic category artwork automatically assigned by experience category (6 preserved assets; max 4 optional private property photos disclosed only at the authorised Stage 3/4 handshake).
- Studio retains unilateral authority to suspend (`hospitality_verification_status = 'suspended'`, `suspended_by_studio`), withdraw (`withdrawn_by_studio`), revoke partner eligibility, toggle country activation independently across `RS`, `ME`, `HR`, `HU`, and perform retrospective pricing/anonymity audits. Partners cannot independently bypass Studio suspensions or edit/resume Studio-moderated offers.
- Confirmed zero weakening of editorial approval, publishing, media authority, or security controls for Recommendations, Private Openings, Made in Serbia, Editorial Collections, Partner Passports, Translations, or any other category.

### Version 1.1 — 19 December 2026

- Added Creator-authorised permanent product philosophy document `IDEMO_LIVING_TRAVEL_GALLERY.md`.
- Integrated references into `AI_IMPLEMENTATION_PROTOCOL.md` and `/GEMINI.md` Mandatory Reading Order so all future AI sessions evaluate alignment with the Living Travel Gallery principles.
- Confirmed zero weakening of constitutional, security, API, data-model, or editorial controls.

### Version 1.0 — 23 July 2026

- Established the initial approved IDEMO Governance Framework.
- Consolidated all governance documents under `/docs/governance/`.
- Formalised governance authority, versioning, precedence and change control.
