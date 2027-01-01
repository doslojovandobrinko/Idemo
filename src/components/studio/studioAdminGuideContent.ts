/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Studio Handbook — Role-Aware Operational Guide Content (EN)
 *
 * Structured cleanly so future localization can split out dictionaries without
 * architectural redesign.
 *
 * AUTHORITY MODEL (ZERO COMPETING PERMISSION SYSTEMS):
 *   Visibility is resolved strictly from existing authoritative Studio props
 *   (`isCreator`, `isSuperAdmin`, `isCountrySuperAdmin`, `role`, `canPublishLiveUpdates`).
 *   Dormant Designated Successors NEVER receive active Creator authority here.
 *   Backend, RLS, and authenticated server checks remain strictly authoritative.
 */

import type { StudioRole } from './types';

export type AdminGuideIllustrationKey =
  | 'editorial-desk'
  | 'media-archive'
  | 'governance-team';

export type AdminGuideAuthorityTier =
  | 'all'
  | 'curation'
  | 'partner_ops'
  | 'admin'
  | 'release'
  | 'creator';

export interface StudioGuideAuthorityContext {
  role: StudioRole;
  isCreator: boolean;
  isSuperAdmin: boolean;
  isCountrySuperAdmin: boolean;
  canPublishLiveUpdates: boolean;
}

export interface AdminGuideWalkthroughStep {
  title: string;
  detail: string;
}

export interface AdminGuideSafeguards {
  requiredAuthority: string;
  prerequisites?: readonly string[];
  warnings?: readonly string[];
  confirmation?: string;
  recovery?: string;
}

export interface AdminGuideChapter {
  id: string;
  contextKeys: string[];
  category: 'Workspace & Onboarding' | 'Curation & Media' | 'Partners' | 'Governance & Publishing';
  authorityTier: AdminGuideAuthorityTier;
  escalationNote?: string;
  title: string;
  shortSubtitle: string;
  illustrationKey: AdminGuideIllustrationKey;
  quickSteps: [string, string, string];
  walkthrough: AdminGuideWalkthroughStep[];
  safeguards?: AdminGuideSafeguards;
  tip: string;
  keywords: string[];
}

export const STUDIO_HANDBOOK_ILLUSTRATIONS: Record<
  AdminGuideIllustrationKey,
  { src: string; alt: string; testId: string }
> = {
  'editorial-desk': {
    src: '/assets/studio-handbook/illustrations/01_editorial_desk.webp',
    alt: 'Monochrome graphite sketch of an editorial desk beside a tall European window with lamp and open folio',
    testId: 'studio-handbook-illus-editorial',
  },
  'media-archive': {
    src: '/assets/studio-handbook/illustrations/02_media_archive.webp',
    alt: 'Monochrome graphite sketch of archival folders, blank prints, magnifying glass and fountain pen',
    testId: 'studio-handbook-illus-media',
  },
  'governance-team': {
    src: '/assets/studio-handbook/illustrations/03_governance_team.webp',
    alt: 'Monochrome graphite sketch of a library table with leather ledger, wax-sealed envelopes and brass compass',
    testId: 'studio-handbook-illus-governance',
  },
};

export function canViewStudioGuideChapter(
  chapter: AdminGuideChapter,
  ctx: StudioGuideAuthorityContext
): boolean {
  const isActiveCreator = ctx.isCreator === true;
  const isAnyAdmin = isActiveCreator || ctx.isSuperAdmin || ctx.isCountrySuperAdmin;

  switch (chapter.authorityTier) {
    case 'all':
      return true;
    case 'curation':
      return (
        isAnyAdmin ||
        ctx.role === 'Curator' ||
        ctx.role === 'Editor' ||
        ctx.role === 'Translator' ||
        ctx.role === 'Release Manager'
      );
    case 'partner_ops':
      return isAnyAdmin || ctx.role === 'Partner Manager';
    case 'admin':
      return isAnyAdmin;
    case 'release':
      // Match StudioPublications effective publishing authority (isCreator || canPublishLiveUpdates)
      return isActiveCreator || ctx.canPublishLiveUpdates === true;
    case 'creator':
      // Strictly active Global Creator only — dormant Designated Successors never qualify
      return isActiveCreator;
    default:
      return false;
  }
}

export const STUDIO_ADMIN_GUIDE_CHAPTERS: AdminGuideChapter[] = [
  {
    id: 'dashboard',
    contextKeys: ['dashboard'],
    category: 'Workspace & Onboarding',
    authorityTier: 'all',
    title: 'Workspace & navigation',
    shortSubtitle: 'Switch countries, check priorities, and open authorised tools.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Confirm your active country and Draft/Live status above.',
      'Review priority tasks on the attention radar.',
      'Open any authorised section from the sidebar menu.',
    ],
    walkthrough: [
      {
        title: '1. Country isolation in the top bar',
        detail: 'Switch strictly between countries you are authorised to manage. Content, partners, and releases never mix across countries.',
      },
      {
        title: '2. Role-aware menu & authority',
        detail: 'Visible navigation items match your authenticated role. Sensitive country setup, approval, and publication actions remain server-enforced.',
      },
      {
        title: '3. Attention radar',
        detail: 'The dashboard surfaces pending proposals, incomplete drafts, and readiness gaps for the active country only.',
      },
    ],
    tip: 'Always verify the country code and Draft/Live badge next to the IDEMO wordmark before making edits.',
    keywords: ['dashboard', 'home', 'workspace', 'overview', 'navigation', 'radar', 'tasks', 'country'],
  },
  {
    id: 'add-country-details',
    contextKeys: ['add-country:1', 'add-country'],
    category: 'Workspace & Onboarding',
    authorityTier: 'admin',
    escalationNote: 'Country onboarding requires Super Admin or Global Creator authority.',
    title: 'Country onboarding',
    shortSubtitle: 'Create an isolated private draft country workspace.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Select a country or enter its name and ISO code.',
      'Confirm currency, main language, time zone and calling code.',
      'Save as a private draft before moving to regions.',
    ],
    walkthrough: [
      {
        title: '1. Pick country & defaults',
        detail: 'Choose from the preset list or add a new destination with its two-letter ISO code. Verify currency, primary language, time zone, and calling code.',
      },
      {
        title: '2. Private draft isolation',
        detail: 'New countries stay private drafts invisible to public travellers until all server release gates pass and Creator publishes a release.',
      },
      {
        title: '3. Resume anytime',
        detail: 'Click “Save draft” to pause at any wizard step without losing uploaded regions or recommendations.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Super Admin / Global Creator',
      prerequisites: ['Confirmed destination ISO code, primary language, currency, and time zone.'],
      warnings: ['Test countries remain permanently blocked from live public activation.'],
      recovery: 'Incomplete drafts remain safely editable and never alter live destinations.',
    },
    tip: 'Every new country begins as a private draft so teams can curate calmly without affecting live travellers.',
    keywords: ['add country', 'onboarding', 'new country', 'setup', 'currency', 'timezone', 'draft', 'iso'],
  },
  {
    id: 'add-country-areas',
    contextKeys: ['add-country:2', 'destinations'],
    category: 'Workspace & Onboarding',
    authorityTier: 'curation',
    title: 'Destinations & regions',
    shortSubtitle: 'Manage regions via the 5-sheet Excel workbook, JSON/CSV, or inline edits.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Download the universal 5-sheet Excel template (.xlsx).',
      'Upload your Excel, JSON or CSV country package.',
      'Review auto-built regions and linked-data protections.',
    ],
    walkthrough: [
      {
        title: '1. Universal 5-sheet Excel workbook',
        detail: 'Contains Start Here, Country, Recommendations (30 rows including 5 mandatory Roots), Regions (auto-filled), and Readiness.',
      },
      {
        title: '2. Single upload for Steps 2 & 3',
        detail: 'Studio verifies the country code, matches existing regions to prevent duplicates, and carries recommendations straight into Step 3.',
      },
      {
        title: '3. Linked-data protection',
        detail: 'Regions linked to saved places or database records cannot be accidentally deleted.',
      },
    ],
    tip: 'One Excel (.xlsx) or JSON upload populates both regions and draft recommendations cleanly.',
    keywords: ['destinations', 'regions', 'service areas', 'excel', 'xlsx', 'template', 'upload', 'csv', 'json'],
  },
  {
    id: 'recommendations-import',
    contextKeys: ['add-country:3', 'recommendations'],
    category: 'Curation & Media',
    authorityTier: 'curation',
    title: 'Recommendations & bulk imports',
    shortSubtitle: 'Import draft places, resolve exact row blockers, or add entries manually.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Review auto-loaded places or add entries manually.',
      'Fix exact Worksheet · Row · Field validation pointers.',
      'Stage drafts cleanly; photos still require Creator approval.',
    ],
    walkthrough: [
      {
        title: '1. Safe validation pointers',
        detail: 'Invalid files cannot corrupt the database. Every blocker points to the exact Worksheet, Row, and Field with inline editing.',
      },
      {
        title: '2. Manual entry & targeted patches',
        detail: 'Use “Add or edit a place manually” or “Update selected drafts” anytime without replacing the entire workbook.',
      },
      {
        title: '3. Post-launch 31st+ additions & revisions',
        detail: 'After launch, add new places or stage revisions to live entries without changing the live traveller view until Creator publishes.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Curator / Editor (Super Admin confirmation for full country import)',
      prerequisites: ['Matching country ISO code; verified coordinates, tone, and sources.'],
      warnings: ['Studio never invents missing coordinates, descriptions, provenance, or translations.'],
      recovery: 'Incomplete working files can be saved as drafts and re-imported safely without duplicates.',
    },
    tip: 'Initial launch requires 30 eligible places (5 mandatory Roots + 25 curated places).',
    keywords: ['recommendations', 'import', 'excel', 'xlsx', 'json', 'csv', 'inline fix', 'manual', 'patch', '31st', 'revision'],
  },
  {
    id: 'collections',
    contextKeys: ['collections'],
    category: 'Curation & Media',
    authorityTier: 'curation',
    title: 'Collections',
    shortSubtitle: 'Curate thematic sequences that help travellers explore calmly.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Select only verified or draft places matching the active country.',
      'Write a calm, factual theme title and short introduction.',
      'Confirm sequence and visibility before inclusion in a release.',
    ],
    walkthrough: [
      {
        title: '1. Country-isolated curation',
        detail: 'Collections group recommendations within a single active country so itineraries stay geographically coherent.',
      },
      {
        title: '2. Editorial restraint',
        detail: 'Keep descriptions understated, literal, and useful — avoid hype or promotional language.',
      },
      {
        title: '3. Draft until published',
        detail: 'Collection edits stay private drafts until included in a published destination release.',
      },
    ],
    tip: 'Note: Collections are surfaced inside Studio curation workflows rather than a separate top-level sidebar tab when inactive.',
    keywords: ['collections', 'themes', 'curated lists', 'grouping', 'sequence'],
  },
  {
    id: 'roots-made-in',
    contextKeys: ['made-in-serbia'],
    category: 'Curation & Media',
    authorityTier: 'curation',
    title: 'ROOTS & Made In workflows',
    shortSubtitle: 'Manage the 5 mandatory ROOTS entries and country-specific artisan highlights.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Verify exactly 5 mandatory ROOTS entries per launch country.',
      'Confirm authentic provenance for Made In producers and crafts.',
      'Keep country-specific tabs strictly isolated to their destination.',
    ],
    walkthrough: [
      {
        title: '1. Mandatory 5 ROOTS gate',
        detail: 'Every country launch package must include exactly 5 approved ROOTS entries representing enduring cultural pillars.',
      },
      {
        title: '2. Country-specific Made In (e.g. Made in Serbia)',
        detail: 'Appears only when authorised for that destination (such as RS). Verify producer details, location, and honest editorial copy.',
      },
      {
        title: '3. No cross-country copying',
        detail: 'Artisan records and ROOTS entries belong strictly to one country scope.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Curator / Editor (Creator approval required for final media and publication)',
      warnings: ['Server release checks block launch if ROOTS count is not exactly 5.'],
    },
    tip: 'ROOTS rows are highlighted in gold inside the universal Excel workbook template.',
    keywords: ['roots', 'made in serbia', 'made in', 'producers', 'artisan', '5 mandatory'],
  },
  {
    id: 'editorial-review',
    contextKeys: ['editorial-review'],
    category: 'Curation & Media',
    authorityTier: 'curation',
    title: 'Editorial review & translations',
    shortSubtitle: 'Check factual accuracy, tone, and complete 7-language parity.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Open each draft entry and verify location, tone and facts.',
      'Check all 7 visitor languages (EN, SR, DE, ES, HU, RU, ZH).',
      'Record your review decision without fabricating missing text.',
    ],
    walkthrough: [
      {
        title: '1. Human editorial quality',
        detail: 'Verify every recommendation is literal, calm, accurate, and genuinely useful for urban travellers.',
      },
      {
        title: '2. Seven-language release gate',
        detail: 'Complete titles and descriptions are required across EN, SR, DE, ES, HU, RU, and ZH before public country launch.',
      },
      {
        title: '3. Controlled post-launch revisions',
        detail: 'Edits to published entries stage as drafts so live travellers continue seeing the verified published version.',
      },
    ],
    tip: 'Never substitute machine guesses for unverified local facts, coordinates, or translations.',
    keywords: ['editorial', 'review', 'translations', 'languages', '7 languages', 'en', 'sr', 'de', 'es', 'hu', 'ru', 'zh', 'hungarian'],
  },
  {
    id: 'media-approval',
    contextKeys: ['media-approval'],
    category: 'Curation & Media',
    authorityTier: 'curation',
    title: 'Media ZIP imports & approval queue',
    shortSubtitle: 'Stage WebP media safely; final photo approval is Creator-exclusive (Principle 40).',
    illustrationKey: 'media-archive',
    quickSteps: [
      'Use “Import Media ZIP” with WebPs and media_manifest.json.',
      'Verify attribution, licence, provenance and country match.',
      'Escalate staged photos to the Global Creator for approval.',
    ],
    walkthrough: [
      {
        title: '1. Bulk ZIP staging (private storage)',
        detail: 'One country-specific ZIP containing WebP photographs and media_manifest.json stages hero and gallery assets privately inside storage.',
      },
      {
        title: '2. Duplicate & foreign-country guards',
        detail: 'Studio blocks duplicates, foreign-country mismatches, and automatic replacement of already-approved hero photographs.',
      },
      {
        title: '3. Principle 40 — Human-only media authority',
        detail: 'No script, AI model, or automated job may approve, replace, or remove visitor-visible media. Only the active Global Creator approves staged photographs for release.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Staging: Curator / Editor / Admin · Final Approval: Active Global Creator ONLY',
      prerequisites: [
        'Valid WebP assets matching the active country.',
        'Completed media_manifest.json with attribution, licence, and provenance.',
      ],
      warnings: [
        '30 distinct Creator-approved hero photographs are mandatory before a new country can go live.',
        'Already-approved hero images are locked against silent overwrite by bulk ZIP imports.',
      ],
      confirmation: 'Creator explicitly reviews and approves each image inside the approval queue.',
      recovery: 'Unmatched or flagged photos stay safely pending without altering live media.',
    },
    tip: 'If approved canonical media is ever unavailable, preserve the reference, surface a warning, and escalate for human review.',
    keywords: ['media', 'zip', 'import media zip', 'webp', 'media_manifest.json', 'approval queue', 'principle 40', 'photos', 'provenance', 'rights', '30/30', 'gallery'],
  },
  {
    id: 'preview',
    contextKeys: ['preview', 'add-country:5'],
    category: 'Curation & Media',
    authorityTier: 'all',
    title: 'Private Studio preview',
    shortSubtitle: 'Inspect draft places privately without touching public offline caches.',
    illustrationKey: 'media-archive',
    quickSteps: [
      'Open Preview from the sidebar or wizard Step 5.',
      'Inspect cards, map pins, photo flags and language display.',
      'Return to Recommendations or Editorial Review to adjust.',
    ],
    walkthrough: [
      {
        title: '1. Isolated draft inspection',
        detail: 'Preview loads database drafts strictly inside Studio and never writes them into public visitor offline caches.',
      },
      {
        title: '2. Spot blockers early',
        detail: 'Look for “Photo pending review”, “Missing location”, or incomplete language fields before readiness checks.',
      },
      {
        title: '3. Multi-language spot check',
        detail: 'Verify labels, titles, and layout pacing across representative visitor languages before launch.',
      },
    ],
    tip: 'Draft and upcoming countries remain invisible to public travellers even when previewed inside Studio.',
    keywords: ['preview', 'visitor preview', 'draft preview', 'cards', 'photo pending review'],
  },
  {
    id: 'add-country-readiness',
    contextKeys: ['add-country:6'],
    category: 'Workspace & Onboarding',
    authorityTier: 'admin',
    escalationNote: 'Launch readiness checks and draft completion require Super Admin or Global Creator authority.',
    title: 'Launch readiness gate',
    shortSubtitle: 'Verify live database counts before handing over a draft country.',
    illustrationKey: 'editorial-desk',
    quickSteps: [
      'Check live saved counts (regions, places, ROOTS, photos).',
      'Inspect missing photographs or incomplete translations.',
      'Save safely as a private draft even while work continues.',
    ],
    walkthrough: [
      {
        title: '1. Persisted server counts only',
        detail: 'All numbers reflect real database records — never estimates or cached placeholders.',
      },
      {
        title: '2. Full launch requirements',
        detail: 'Server activation verifies 30+ eligible places, exact 5 mandatory ROOTS, 30 distinct Creator-approved hero photos with rights/provenance, and all 7 languages.',
      },
      {
        title: '3. Safe draft completion',
        detail: 'Finishing the wizard saves the workspace privately while remaining items are completed.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Super Admin / Global Creator',
      warnings: ['Test countries can never be activated for public travellers.'],
    },
    tip: 'Public activation unlocks on the server only after every mandatory gate passes.',
    keywords: ['readiness', 'checklist', '30/30', 'roots', '7 languages', 'launch', 'gate'],
  },
  {
    id: 'partners',
    contextKeys: ['partners', 'private-escapes', 'partner-coverage'],
    category: 'Partners',
    authorityTier: 'partner_ops',
    escalationNote: 'Partner verification and Private Escapes require Partner Manager, Super Admin, or Global Creator authority.',
    title: 'Partners, Escapes & coverage',
    shortSubtitle: 'Verify local hosts, manage Private Escapes, and track regional coverage.',
    illustrationKey: 'governance-team',
    quickSteps: [
      'Review submitted Partner Passports carefully before verification.',
      'Keep verification, active status and routing eligibility separate.',
      'Monitor flagship coverage gaps in Partner Coverage.',
    ],
    walkthrough: [
      {
        title: '1. Principle 39 — Explicit human lifecycle control',
        detail: 'Unknown or missing state always fails safe toward CANDIDATE / UNVERIFIED / INACTIVE. No partner becomes concierge-routable without explicit authorised action.',
      },
      {
        title: '2. Private Escapes hospitality',
        detail: 'Enable only for verified, active hospitality partners inside an authorised country.',
      },
      {
        title: '3. Coverage matrix',
        detail: 'Verify flagship recommendations have reliable local partner backing without crossing country boundaries.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Partner Manager / Super Admin / Global Creator',
      warnings: ['Never infer routing eligibility automatically from profile verification or login activity.'],
    },
    tip: 'Partner records remain strictly isolated per country.',
    keywords: ['partners', 'passport', 'private escapes', 'coverage', 'principle 39', 'verify', 'activate', 'suspend', 'routing'],
  },
  {
    id: 'publications',
    contextKeys: ['publications'],
    category: 'Governance & Publishing',
    authorityTier: 'release',
    escalationNote: 'Public release publication and rollback require active Global Creator authority or an effective live-publishing grant for the selected country. Contact the Global Creator to request publishing authority or release approval.',
    title: 'Publication, withdrawal & rollback',
    shortSubtitle: 'Promote verified releases atomically and roll back safely if needed.',
    illustrationKey: 'governance-team',
    quickSteps: [
      'Verify 30+ places, 5 ROOTS, 30/30 approved photos and 7 languages.',
      'Configure Country Selector artwork and Welcome headline.',
      'Publish or roll back exclusively through the server release ledger.',
    ],
    walkthrough: [
      {
        title: '1. Server-enforced readiness',
        detail: 'Before publishing, the server verifies counts, rights/provenance, 30 distinct Creator-approved photos, and all 7 languages.',
      },
      {
        title: '2. Atomic publication & asset promotion',
        detail: 'Confirming publication promotes approved images from private to public storage, writes a SHA-256 versioned manifest, and activates the country with fail-closed cleanup on error.',
      },
      {
        title: '3. Withdrawal & server rollback',
        detail: 'Creator can revert to any prior verified server release from the ledger immediately while leaving other live countries untouched.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Release Manager / Authorised Publisher · Final Production Activation: Global Creator',
      prerequisites: [
        '30+ eligible recommendations & exact 5 mandatory ROOTS.',
        '30 distinct Creator-approved hero photos with verified rights and provenance.',
        'Complete 7-language copy and approved Country Selector presentation artwork.',
      ],
      warnings: [
        'Publishing updates public visitor delivery and offline caches immediately.',
        'Never bypass failed server readiness gates.',
      ],
      confirmation: 'Explicit confirmation step required before committing a live release or rollback.',
      recovery: 'Use the server release ledger to roll back cleanly to any previous verified manifest.',
    },
    tip: 'Revisions to live places remain private drafts until the next verified release is published.',
    keywords: ['publications', 'publish', 'release', 'withdraw', 'rollback', 'recovery', 'sha-256', 'manifest', 'ledger', 'artwork'],
  },
  {
    id: 'team-access',
    contextKeys: ['add-country:4', 'team-access'],
    category: 'Governance & Publishing',
    authorityTier: 'admin',
    escalationNote: 'Team administration and role revocation require Super Admin or Global Creator authority.',
    title: 'Team access & role matrix',
    shortSubtitle: 'Invite collaborators with individual work emails and least-privilege roles.',
    illustrationKey: 'governance-team',
    quickSteps: [
      'Use individual work emails — never shared team inboxes.',
      'Assign the narrowest operational role needed.',
      'Cancel pending invites or revoke access immediately when finished.',
    ],
    walkthrough: [
      {
        title: '1. Member states',
        detail: 'Prepared = staged locally if email delivery failed; Sent = invitation dispatched; Active = live country access; Revoked = access removed.',
      },
      {
        title: '2. Role matrix overview',
        detail: 'Curator (drafts & notes) · Editor (review & editorial checks) · Translator (7-language parity) · Partner Manager (partner vetting & coverage) · Release Manager (readiness checks) · Super Admin (country-level admin).',
      },
      {
        title: '3. Publishing stays off by default',
        detail: 'Inviting a collaborator never grants Creator authority or automatic public publishing rights.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Super Admin / Global Creator',
      warnings: [
        'Super Admin status never confers Global Creator authority.',
        'Revoking an active member removes country access immediately.',
      ],
      confirmation: 'Confirm email address, country scope, and role before sending or revoking.',
      recovery: 'Revoked members may be re-invited explicitly by an authorised administrator.',
    },
    tip: 'Team access is never placed inside country Excel or JSON packages.',
    keywords: ['team', 'access', 'invite', 'roles', 'permissions', 'matrix', 'revoke', 'curator', 'editor', 'translator', 'partner manager', 'release manager', 'super admin'],
  },
  {
    id: 'creator-succession',
    contextKeys: ['creator-succession'],
    category: 'Governance & Publishing',
    authorityTier: 'creator',
    title: 'Creator authority & succession',
    shortSubtitle: 'Global Creator-exclusive continuity and dormant Designated Successor controls.',
    illustrationKey: 'governance-team',
    quickSteps: [
      'Maintain one explicit active Creator and optional dormant successor.',
      'Require verified independent account with MFA before nomination.',
      'Execute voluntary transfer only with fresh MFA confirmation.',
    ],
    walkthrough: [
      {
        title: '1. Zero dormant authority',
        detail: 'A Designated Successor holds zero operational or Handbook Creator authority while dormant. Inactivity alone never activates succession.',
      },
      {
        title: '2. Voluntary transfer',
        detail: 'Requires fresh MFA verification and explicit active Creator confirmation inside Team & Access. Every transition is permanently audited.',
      },
      {
        title: '3. Emergency succession runbook',
        detail: 'Requires documented two-custodian verification through the controlled recovery procedure — never self-activatable.',
      },
    ],
    safeguards: {
      requiredAuthority: 'Active Global Creator ONLY (dormant Designated Successor excluded)',
      prerequisites: ['Independent verified account with MFA enrolled for the nominated successor.'],
      warnings: [
        'Transferring active Creator authority is atomic and permanently logged.',
        'Do not treat Super Admin access as equivalent to Creator authority.',
      ],
      confirmation: 'Fresh MFA verification + explicit confirmation required.',
      recovery: 'Emergency succession requires the documented two-custodian recovery runbook.',
    },
    tip: 'This chapter is visible exclusively to the authenticated active Global Creator.',
    keywords: ['creator', 'succession', 'designated successor', 'mfa', 'transfer', 'custodian', 'continuity'],
  },
  {
    id: 'operations-settings',
    contextKeys: ['operations', 'settings'],
    category: 'Governance & Publishing',
    authorityTier: 'admin',
    escalationNote: 'Operations diagnostics and country settings require Super Admin or Global Creator authority.',
    title: 'Operations & settings',
    shortSubtitle: 'Monitor country health, cache readiness, and destination defaults.',
    illustrationKey: 'governance-team',
    quickSteps: [
      'Inspect active country operational health indicators.',
      'Verify defaults (time zone, currency, language) stay accurate.',
      'Coordinate any critical changes with release readiness.',
    ],
    walkthrough: [
      {
        title: '1. Active-country health only',
        detail: 'Operational indicators reflect the selected country scope without exposing unrelated destinations.',
      },
      {
        title: '2. Settings hygiene',
        detail: 'Adjust destination defaults carefully; verify downstream impact on Planner and visitor displays.',
      },
      {
        title: '3. Escalation path',
        detail: 'For platform-level security, permissions, or production releases, escalate to the active Global Creator.',
      },
    ],
    tip: 'Keep changes documented with a clear editorial or operational reason.',
    keywords: ['operations', 'settings', 'health', 'defaults', 'diagnostics'],
  },
];

export function resolveVisibleAdminGuideChapters(
  ctx: StudioGuideAuthorityContext
): AdminGuideChapter[] {
  return STUDIO_ADMIN_GUIDE_CHAPTERS.filter((chapter) =>
    canViewStudioGuideChapter(chapter, ctx)
  );
}

export function resolveAdminGuideChapter(
  contextKey: string,
  ctx?: StudioGuideAuthorityContext
): { chapter: AdminGuideChapter; restrictedNotice?: string } {
  const baseKey = contextKey.split(':')[0];
  const matched =
    STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(contextKey)) ||
    STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.contextKeys.includes(baseKey)) ||
    STUDIO_ADMIN_GUIDE_CHAPTERS[0];

  if (!ctx || canViewStudioGuideChapter(matched, ctx)) {
    return { chapter: matched };
  }

  const visible = resolveVisibleAdminGuideChapters(ctx);
  const fallback = visible[0] || STUDIO_ADMIN_GUIDE_CHAPTERS[0];
  return {
    chapter: fallback,
    restrictedNotice:
      matched.escalationNote ||
      'This section requires higher operational authority. Contact your Country Super Admin or the Global Creator for assistance.',
  };
}
