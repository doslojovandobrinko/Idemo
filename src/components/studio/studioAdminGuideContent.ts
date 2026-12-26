/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Package 2A.3d Embedded Studio Admin Guide Content
 * Covers all existing and new Studio functions in calm, plain English.
 */

export type AdminGuideIllustrationKey =
  | 'country-map'
  | 'service-areas'
  | 'import-list'
  | 'team-invite'
  | 'visitor-preview'
  | 'readiness'
  | 'workspace'
  | 'partners';

export interface AdminGuideWalkthroughStep {
  title: string;
  detail: string;
}

export interface AdminGuideChapter {
  id: string;
  contextKeys: string[];
  category: 'Onboarding' | 'Curation' | 'Team & Partners' | 'Publishing & System';
  title: string;
  shortSubtitle: string;
  illustrationKey: AdminGuideIllustrationKey;
  quickSteps: [string, string, string];
  walkthrough: AdminGuideWalkthroughStep[];
  tip: string;
  keywords: string[];
}

export const STUDIO_ADMIN_GUIDE_CHAPTERS: AdminGuideChapter[] = [
  {
    id: 'add-country-details',
    contextKeys: ['add-country:1', 'add-country'],
    category: 'Onboarding',
    title: 'Set up a country',
    shortSubtitle: 'Create a private country workspace visible only to your team.',
    illustrationKey: 'country-map',
    quickSteps: [
      'Choose a country.',
      'Check the details.',
      'Save and continue.',
    ],
    walkthrough: [
      {
        title: '1. Pick or type a country',
        detail: 'Choose from the country menu or select “Add another country” to enter any destination name and two-letter code.',
      },
      {
        title: '2. Confirm everyday defaults',
        detail: 'Check the currency, main language, time zone, and international calling code. You can adjust them any time before launch.',
      },
      {
        title: '3. Save as a private draft',
        detail: 'Click “Save draft” to pause and come back later, or “Continue to destinations” to define your regions. Visitors never see a draft country.',
      },
    ],
    tip: 'Every new country starts as a private draft so your team can prepare places calmly without rushing.',
    keywords: ['add country', 'new country', 'setup', 'currency', 'timezone', 'calling code', 'draft', 'resume'],
  },
  {
    id: 'add-country-areas',
    contextKeys: ['add-country:2', 'destinations'],
    category: 'Onboarding',
    title: 'Download Excel template & upload regions',
    shortSubtitle: 'Populate an entire country from one friendly 5-sheet Excel (.xlsx) workbook — or JSON/CSV — with optional manual edits.',
    illustrationKey: 'service-areas',
    quickSteps: [
      'Download the Excel template.',
      'Upload your Excel or JSON file.',
      'Review regions and continue.',
    ],
    walkthrough: [
      {
        title: '1. Download the universal 5-sheet Excel template (.xlsx)',
        detail: 'Click “Download Excel template (.xlsx)” for a plain-language workbook pre-filled with your country defaults: Start Here (illustrated guide), Country, Recommendations (30 editable rows including 5 gold mandatory Roots rows), Regions (auto-filled automatically), and Readiness (live error checks). All technical IDs stay hidden.',
      },
      {
        title: '2. Upload one Excel (.xlsx), JSON, or CSV file',
        detail: 'Click “Upload country package” with your Excel workbook (or an IDEMO-country-draft-v1 JSON / CSV file). Studio verifies the country code, automatically builds regions from your recommendations, applies any manual corrections from the Regions tab, matches existing regions to prevent duplicates, and shows a visual preview.',
      },
      {
        title: '3. Manual additions and linked-data protection',
        detail: 'You can still edit any region name inline, add extra regions manually, or remove unlinked draft areas. Regions linked to loaded places or saved database records stay protected from accidental removal.',
      },
    ],
    tip: 'One Excel (.xlsx) or JSON upload populates both Step 2 (Destinations) and Step 3 (Recommendations) — zero manual region entry and no second upload required.',
    keywords: ['destinations', 'regions', 'service areas', 'excel', 'xlsx', 'template', 'workbook', 'upload country package', 'automatic', 'packages', 'health', 'links'],
  },
  {
    id: 'recommendations-import',
    contextKeys: ['add-country:3', 'recommendations'],
    category: 'Curation',
    title: 'Validate, fix & import recommendations',
    shortSubtitle: 'Automatically reuse your uploaded Excel/JSON package, save incomplete working files, fix exact worksheet rows, or add places manually.',
    illustrationKey: 'import-list',
    quickSteps: [
      'Review auto-loaded places.',
      'Fix worksheet/row blockers or add manually.',
      'Confirm import as Super Admin.',
    ],
    walkthrough: [
      {
        title: '1. Automatic reuse & incomplete working files',
        detail: 'Your Step 2 Excel (.xlsx) or JSON upload carries straight into Step 3 and converts automatically into the standard draft package while preserving every editorial, practical, geographic, media, provenance, and translation field. Not finished yet? Click “Save draft” or “Save working copy (.xlsx)” to pause and resume later.',
      },
      {
        title: '2. Exact Worksheet, Row & Field error pointers',
        detail: 'Invalid or incomplete files can never corrupt the database. Every blocking issue points to the exact Worksheet, Row, and Field to fix (for example, Recommendations · Row 12 · Short Summary), with “Edit & fix inline” right beside each place. Studio never invents missing coordinates, descriptions, sources, or translations.',
      },
      {
        title: '3. Separate manual place entry & Super Admin confirmation',
        detail: 'Use “Add or edit a place manually” anytime to add a new place or refine an existing draft without opening a spreadsheet, or switch to “Update selected drafts (1–29 places)” for targeted patches. Existing JSON and CSV templates remain supported. Tick the Super Admin confirmation once validation passes; photos still require human approval.',
      },
      {
        title: '4. Unified Bulk Premium Media Import (ZIP + media_manifest.json)',
        detail: 'From Recommendations, click “Import Media ZIP” to upload one country-specific ZIP containing WebP photographs and media_manifest.json (supporting hero and gallery sets). Studio stages photographs privately inside Supabase Storage with attribution, license, and provenance, blocks duplicates or foreign-country mismatches, protects already-approved media from automatic replacement, and routes final photograph approval strictly to the Creator (Principle 40).',
      },
    ],
    tip: 'A full initial country launch package has 30 places (5 gold mandatory Roots rows + 25 curated places). After launch, you can continue adding 31st+ places or stage revisions to live places without altering the live traveler view until Creator publishes the next release.',
    keywords: ['recommendations', 'import', 'inline fix', 'manual entry', 'working copy', 'worksheet', 'row', 'field', 'patch_draft', 'excel', 'xlsx', 'csv', 'json', 'template', 'roots', '30', 'upload', 'cards', 'missing location', 'media zip', 'webp', 'media_manifest.json', 'bulk media', 'gallery', 'revision', '31st'],
  },
  {
    id: 'team-access',
    contextKeys: ['add-country:4', 'team-access'],
    category: 'Team & Partners',
    title: 'Invite your team',
    shortSubtitle: 'Keep team access separate from editorial files, and invite collaborators now or later.',
    illustrationKey: 'team-invite',
    quickSteps: [
      'Invite now or skip for later.',
      'Enter each work email & role.',
      'Send a secure invitation.',
    ],
    walkthrough: [
      {
        title: '1. Separate from editorial packages (optional during draft setup)',
        detail: 'Team configuration is never placed inside a country Excel or JSON package. You can invite local collaborators now or continue straight to Visitor preview and add your team later without blocking private draft preparation.',
      },
      {
        title: '2. Individual work emails and clear member states',
        detail: 'Never share logins or use generic inboxes like team@ or info@. Prepared means staged locally if email delivery was unavailable; Sent means the personal invitation was dispatched; Active means country access is live; Revoked means access was removed.',
      },
      {
        title: '3. Automatic invitation activation, multi-country access & revocation',
        detail: 'When an invited team member signs in with their confirmed work email, Studio automatically activates their pending country workspace membership (including multi-country members). Public publishing always stays off by default; you can cancel pending invitations or revoke active members at any time.',
      },
      {
        title: '4. Creator Continuity & optional dormant Designated Successor',
        detail: 'IDEMO maintains exactly one explicit server-enforced active Creator and at most one optional dormant Designated Successor inside Team & Access. Super Admin status never confers Creator authority. Only the active Creator may nominate, replace, or revoke a successor (who must hold an independent verified account with MFA enrolled and receives zero operational access while dormant). Voluntary transfer requires fresh MFA verification and explicit confirmation; emergency succession requires documented two-custodian verification through the controlled recovery runbook and never activates through inactivity alone.',
      },
    ],
    tip: 'Team members only see the countries they are invited to, never receive automatic publishing rights, and can be revoked immediately. Creator succession is atomic, audited permanently, and never self-activatable.',
    keywords: ['team', 'access', 'invite', 'accept', 'activation', 'multi-country', 'prepared', 'sent', 'active', 'revoked', 'cancel', 'email', 'role', 'curator', 'editorial lead', 'translator', 'partner manager', 'release manager', 'revoke', 'password', 'creator', 'continuity', 'successor', 'succession', 'mfa', 'transfer', 'custodian'],
  },
  {
    id: 'add-country-preview',
    contextKeys: ['add-country:5'],
    category: 'Onboarding',
    title: 'Preview draft places',
    shortSubtitle: 'Inspect your imported draft cards privately inside Studio before review.',
    illustrationKey: 'visitor-preview',
    quickSteps: [
      'Review loaded draft cards.',
      'Check map pins and review flags.',
      'Continue to readiness summary.',
    ],
    walkthrough: [
      {
        title: '1. Private Studio preview only',
        detail: 'This step loads your draft places directly from the database for Studio inspection without writing them into public traveler offline caches.',
      },
      {
        title: '2. Check counts and photo status',
        detail: 'Verify the saved place count, mandatory Roots count, and any “Photo pending review” or “Missing location” flags on each card.',
      },
      {
        title: '3. Refine anytime via Excel, JSON, CSV, or manual edit',
        detail: 'After finishing the wizard, open Recommendations or return to Step 3 to edit individual places manually or upload an updated Excel (.xlsx), JSON, or CSV file without creating duplicates.',
      },
    ],
    tip: 'Re-importing a draft updates it cleanly without creating duplicates.',
    keywords: ['preview', 'visitor preview', 'drafts', 'cards', 'photo pending review', 'excel', 'xlsx'],
  },
  {
    id: 'add-country-readiness',
    contextKeys: ['add-country:6'],
    category: 'Onboarding',
    title: 'Check launch readiness',
    shortSubtitle: 'Review live database counts before handing the draft workspace to your team.',
    illustrationKey: 'readiness',
    quickSteps: [
      'Review live saved counts and photo progress (e.g. 18/30).',
      'Inspect any missing or flagged photographs.',
      'Save as private draft & open workspace.',
    ],
    walkthrough: [
      {
        title: '1. Live persisted numbers only',
        detail: 'Every number on this screen—regions, places, mandatory Roots, approved photos, and active team members—is read directly from saved database records.',
      },
      {
        title: '2. Mandatory Media (30/30) & Seven-Language Release Gate',
        detail: 'Before any new country can go live, the server verifies 30+ eligible recommendations, exact 5 mandatory Roots, 30 distinct Creator-approved hero photographs with verified provenance and usage rights, and complete titles and descriptions across all 7 visitor languages (EN, SR, DE, ES, HU, RU, ZH).',
      },
      {
        title: '3. Incomplete private drafts are always allowed',
        detail: 'Finishing the wizard saves your country safely as a private draft even while photos or translations are still in progress. Test countries remain permanently blocked from going live.',
      },
    ],
    tip: 'You can save incomplete drafts at any step; public country activation unlocks automatically on the server only when 30/30 Creator-approved photos, 5/5 Roots, and all 7 languages pass verification.',
    keywords: ['readiness', 'checklist', 'review', 'finish', 'draft', 'launch', 'roots', 'active', 'media standard', '30/30', 'photos', 'provenance', 'rights', 'seven languages', '7 languages', 'translations'],
  },
  {
    id: 'dashboard',
    contextKeys: ['dashboard'],
    category: 'Curation',
    title: 'Your Studio workspace',
    shortSubtitle: 'Switch countries, track editorial priorities, or onboard a new country.',
    illustrationKey: 'workspace',
    quickSteps: [
      'Check your active country above.',
      'Review items needing attention.',
      'Open any section from the menu.',
    ],
    walkthrough: [
      {
        title: '1. Country switcher at the top',
        detail: 'Use the country selector in the top bar to switch between live and draft countries without ever mixing their content.',
      },
      {
        title: '2. Add a new country anytime',
        detail: 'Super Admins can start the guided 6-step Add Country wizard directly from the Workspace menu or Dashboard.',
      },
      {
        title: '3. Priority attention radar',
        detail: 'The dashboard highlights partner proposals, places awaiting review, and completeness gaps for the active country.',
      },
    ],
    tip: 'Your active country is always shown beside the IDEMO Studio logo with its Draft or Live label.',
    keywords: ['dashboard', 'home', 'workspace', 'overview', 'radar', 'tasks'],
  },
  {
    id: 'editorial-review',
    contextKeys: ['editorial-review', 'made-in-serbia'],
    category: 'Curation',
    title: 'Editorial review & photos',
    shortSubtitle: 'Verify accuracy, approve imagery, and move drafts toward release.',
    illustrationKey: 'import-list',
    quickSteps: [
      'Select a draft place to review.',
      'Verify text, pin, and photo rights.',
      'Record your editorial decision.',
    ],
    walkthrough: [
      {
        title: '1. Human editorial standards',
        detail: 'Every recommendation is checked for calm, factual tone and real visitor usefulness before approval.',
      },
      {
        title: '2. Creator-only photo approval & Bulk Premium Media Import',
        detail: 'Under Principle 40, no photo is ever approved or replaced automatically. Use “Import Media ZIP” inside Recommendations to stage WebP hero and gallery sets privately with attribution, license, and provenance; only the Creator can approve photographs for release. Unmatched places stay safely pending.',
      },
      {
        title: '3. Seven-language editing & post-launch revisions',
        detail: 'Open any recommendation to edit all seven visitor languages (EN, SR, DE, ES, HU, RU, ZH) without fabricating missing content. Updates to already-published recommendations are staged as controlled revisions so travelers keep seeing the verified live version until Creator publishes the next release.',
      },
    ],
    tip: 'Once approved by the Creator, a recommendation’s hero photograph is protected from automatic replacement in future bulk ZIP imports, and unmatched places remain pending until reviewed.',
    keywords: ['editorial', 'review', 'approve', 'creator', 'photos', 'media', 'media standard', 'provenance', 'rights', 'principle 40', 'translations', '7 languages', 'hungarian', 'made in serbia', 'bulk media', 'zip', 'webp', 'media_manifest.json', 'gallery', 'revision'],
  },
  {
    id: 'partners',
    contextKeys: ['partners', 'private-escapes', 'partner-coverage'],
    category: 'Team & Partners',
    title: 'Partners & Private Escapes',
    shortSubtitle: 'Vet local hosts and guides, review passports, and monitor coverage.',
    illustrationKey: 'partners',
    quickSteps: [
      'Review submitted partner profiles.',
      'Verify details before activating.',
      'Check regional coverage gaps.',
    ],
    walkthrough: [
      {
        title: '1. Explicit partner verification',
        detail: 'Every partner starts unverified and inactive until an authorised Studio manager reviews and activates their profile.',
      },
      {
        title: '2. Private Escapes hospitality',
        detail: 'Enable Private Escapes only for verified active hospitality partners in an authorised country.',
      },
      {
        title: '3. Partner coverage matrix',
        detail: 'Use Partner Coverage to make sure every flagship recommendation has reliable local concierge backing.',
      },
    ],
    tip: 'Partner records are strictly isolated per country.',
    keywords: ['partners', 'passport', 'private escapes', 'coverage', 'hospitality', 'inquiries'],
  },
  {
    id: 'publications',
    contextKeys: ['publications', 'operations', 'settings'],
    category: 'Publishing & System',
    title: 'Releases, operations & settings',
    shortSubtitle: 'Track versioned destination bundles, operational health, and country access.',
    illustrationKey: 'readiness',
    quickSteps: [
      'Check release readiness scores and 30/30 approved photo progress.',
      'Resolve any missing or flagged photographs.',
      'Verify operational health and country access.',
    ],
    walkthrough: [
      {
        title: '1. Server-enforced readiness & presentation artwork',
        detail: 'Before any new country can go live, the server verifies 30+ recommendations, exact 5 mandatory Roots, 30 Creator-approved distinct hero photographs with provenance and rights, and complete 7-language translations. Configure the Country Selector artwork URL and Welcome headline directly inside Publications.',
      },
      {
        title: '2. Authoritative Creator-only server publication & dynamic activation',
        detail: 'When Creator confirms publication, the server atomically promotes approved photographs from private storage to public delivery, commits a versioned SHA-256 release manifest, and activates the country dynamically across the visitor Country Selector, Welcome screen, Planner, Mood Orbit, and offline cache—with automatic fail-closed cleanup if any step fails.',
      },
      {
        title: '3. Post-launch additions, revisions & server rollback',
        detail: 'Continue adding 31st+ places or staging revisions to published places anytime without altering the live traveler view. Creator can publish a new version or roll back immediately to any prior verified server release from the ledger while existing live countries remain untouched.',
      },
    ],
    tip: 'Draft and test countries stay invisible to public travelers until all server gates pass and the Creator explicitly publishes a versioned release.',
    keywords: ['releases', 'publications', 'operations', 'settings', 'offline', 'publish', 'rollback', 'creator', 'artwork', 'headline', 'scope', 'media standard', '30/30', '7 languages', 'provenance', 'activation'],
  },
];

export function resolveAdminGuideChapter(contextKey: string): AdminGuideChapter {
  const exact = STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(contextKey));
  if (exact) return exact;
  const baseKey = contextKey.split(':')[0];
  const base = STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(baseKey));
  return base || STUDIO_ADMIN_GUIDE_CHAPTERS[0];
}
