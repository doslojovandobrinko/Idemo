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
    title: 'Add destinations & areas',
    shortSubtitle: 'Group your country into clear regions travelers recognise.',
    illustrationKey: 'service-areas',
    quickSteps: [
      'Name each main region.',
      'Add a local name if helpful.',
      'Save regions and continue.',
    ],
    walkthrough: [
      {
        title: '1. Start with 2 to 5 main areas',
        detail: 'Use familiar travel regions such as a capital city, a coast, a mountain park, or a wine valley.',
      },
      {
        title: '2. Keep region names clear',
        detail: 'Studio automatically creates clean region references behind the scenes so your recommendation import links cleanly.',
      },
      {
        title: '3. Manage existing regions anytime',
        detail: 'Open Destination Packages in the workspace menu to review regional counts, destination health, and website link checks.',
      },
    ],
    tip: 'Every place you import belongs to one of these areas, which also helps local partners serve the right region.',
    keywords: ['destinations', 'regions', 'service areas', 'packages', 'health', 'links'],
  },
  {
    id: 'recommendations-import',
    contextKeys: ['add-country:3', 'recommendations'],
    category: 'Curation',
    title: 'Import your list',
    shortSubtitle: 'Upload a full 30-place launch package or a smaller batch of drafts.',
    illustrationKey: 'import-list',
    quickSteps: [
      'Download the template.',
      'Fill in your places.',
      'Upload and check the preview.',
    ],
    walkthrough: [
      {
        title: '1. Download a ready-made template',
        detail: 'Use “Download CSV template (opens in Excel)” for spreadsheet editing, or “JSON template” for structured IDEMO files pre-filled with your country and regions.',
      },
      {
        title: '2. Preview before saving anything',
        detail: 'Upload your .csv or .json file and click “Validate & preview”. Studio checks every row in plain English without changing your database yet.',
      },
      {
        title: '3. Confirm as Super Admin',
        detail: 'Once the preview shows zero blocking issues, tick the confirmation box and import. All places arrive safely as drafts, and approved photos are never overwritten.',
      },
    ],
    tip: 'Both CSV spreadsheets (editable in Excel) and IDEMO JSON files are supported. A full country launch package has 30 places: 5 mandatory Roots plus 25 curated experiences.',
    keywords: ['recommendations', 'import', 'excel', 'csv', 'json', 'template', 'roots', '30', 'upload', 'cards', 'missing location'],
  },
  {
    id: 'team-access',
    contextKeys: ['add-country:4', 'team-access'],
    category: 'Team & Partners',
    title: 'Invite your team',
    shortSubtitle: 'Give each colleague a personal invitation limited to this country.',
    illustrationKey: 'team-invite',
    quickSteps: [
      'Enter their work email.',
      'Choose their role.',
      'Send a secure invitation.',
    ],
    walkthrough: [
      {
        title: '1. Use individual work emails only',
        detail: 'Never share logins or use generic inboxes like team@ or info@. Clicking “Send invitation” dispatches a personal sign-in link through the secure server-side invitation service.',
      },
      {
        title: '2. Understand the four member states',
        detail: 'Prepared means staged locally if email delivery was unavailable; Sent means the personal invitation was dispatched; Active means country access is live; Revoked means access was removed.',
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
        title: '3. Refine anytime in Recommendations',
        detail: 'After finishing the wizard, open Recommendations to edit individual places or upload an updated CSV or JSON file without creating duplicates.',
      },
    ],
    tip: 'Re-importing a draft updates it cleanly without creating duplicates.',
    keywords: ['preview', 'visitor preview', 'drafts', 'cards', 'photo pending review'],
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
