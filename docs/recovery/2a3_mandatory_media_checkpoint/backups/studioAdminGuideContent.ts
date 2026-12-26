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
    ],
    tip: 'A full initial country launch package has 30 places (5 gold mandatory Roots rows + 25 curated places). Use “Save working copy (.xlsx)” or manual editing anytime to keep refining drafts without duplicates.',
    keywords: ['recommendations', 'import', 'inline fix', 'manual entry', 'working copy', 'worksheet', 'row', 'field', 'patch_draft', 'excel', 'xlsx', 'csv', 'json', 'template', 'roots', '30', 'upload', 'cards', 'missing location'],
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
        title: '3. Stay in full control',
        detail: 'Public publishing stays off by default, and pending invitations never count as active members. Revoke any active member immediately from the three-dot menu beside their name.',
      },
    ],
    tip: 'Team members only see the country they are invited to and cannot open other countries.',
    keywords: ['team', 'access', 'invite', 'prepared', 'sent', 'active', 'revoked', 'email', 'role', 'curator', 'editorial lead', 'translator', 'partner manager', 'release manager', 'revoke', 'password'],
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
      'Review live saved counts.',
      'Note any pending items.',
      'Save as draft & open workspace.',
    ],
    walkthrough: [
      {
        title: '1. Live persisted numbers only',
        detail: 'Every number on this screen—regions, places, mandatory Roots, and active team members—is read directly from saved database records.',
      },
      {
        title: '2. Pending invitations stay separate',
        detail: 'Sent and Prepared invitations are shown clearly alongside active members and never count as active team access until completed.',
      },
      {
        title: '3. Photos and launch stay human-governed',
        detail: 'Finishing the wizard saves your country safely as a private draft. Approved photos and public launch always require explicit human review.',
      },
    ],
    tip: 'You can save your progress at any step and resume right where you left off.',
    keywords: ['readiness', 'checklist', 'review', 'finish', 'draft', 'launch', 'roots', 'active'],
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
        title: '2. Human-only photo approval',
        detail: 'No photo is ever published automatically. Review photo rights and quality before marking imagery approved.',
      },
      {
        title: '3. Translations across 7 languages',
        detail: 'Check all seven visitor languages so travelers receive consistent quality in their chosen language.',
      },
    ],
    tip: 'Once approved and published, a place is protected so draft imports can never overwrite it.',
    keywords: ['editorial', 'review', 'approve', 'photos', 'media', 'translations', 'made in serbia'],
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
      'Check release readiness scores.',
      'Verify operational health status.',
      'Manage country workspace settings.',
    ],
    walkthrough: [
      {
        title: '1. Versioned destination releases',
        detail: 'Published countries deliver verified offline-ready packages so travelers enjoy instant speed even without signal.',
      },
      {
        title: '2. Operational checks',
        detail: 'Operations monitors service health and ensures inquiry handshakes run smoothly.',
      },
      {
        title: '3. Settings & country scope',
        detail: 'Review your active countries and workspace permissions under Settings.',
      },
    ],
    tip: 'Draft countries stay completely invisible to public travelers until explicitly launched.',
    keywords: ['releases', 'publications', 'operations', 'settings', 'offline', 'publish', 'scope'],
  },
];

export function resolveAdminGuideChapter(contextKey: string): AdminGuideChapter {
  const exact = STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(contextKey));
  if (exact) return exact;
  const baseKey = contextKey.split(':')[0];
  const base = STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(baseKey));
  return base || STUDIO_ADMIN_GUIDE_CHAPTERS[0];
}
