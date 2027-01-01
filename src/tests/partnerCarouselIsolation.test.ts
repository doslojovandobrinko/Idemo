/**
 * Wave 3A (Cluster C — F01 Remediation) Behavioural & Contract Regression Test Suite
 * Verifies:
 *   1. All 8 LIVE countries (RS, ME, HR, HU, ES, IT, GR, TR) + isolated ZZ:
 *      canonical 14-slot schedules, 7d x AM/PM + boundary hour resolution, zero Serbia fallback.
 *   2. Authoritative Studio Country Scope & Role Enforcement (business-logic level):
 *      Global Creator, Super Admin, Country Super Admin, delegated roles, read-only roles,
 *      missing/unauthenticated scope (fail-closed even when client session claims Super Admin),
 *      and ZZ permanent block.
 *   3. Foreign, Malformed, Stale & Incompatible Cached Overrides (reproducing & proving fix
 *      for ME/HR/HU legacy tamper + ES/IT/GR/TR/ZZ tamper while preserving valid custom slides).
 *   4. Draft, Discard, Reset, Local Preview Separation, Rapid Country Switching & Reload/Logout persistence.
 *   5. Neutral Image Failure Recovery without infinite retry loops.
 *   6. Honest Publication Status & Component Wiring Guards (StudioLayout -> StudioPartners ->
 *      StudioPartnerCarousel -> PartnersScreen).
 *
 * Run: bun src/tests/partnerCarouselIsolation.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  buildDynamicCountryConfigFromDbRow,
  clearDynamicCountryConfigs,
  registerDynamicCountryConfig,
} from '../config/countries';
import {
  CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY,
  applyNeutralCarouselImageFallback,
  discardPartnerCarouselDraft,
  discardPartnerCarouselDraftAuthorized,
  getActiveSlotIndex,
  getCanonicalPartnerCarouselSlides,
  getPartnerCarouselDraftSlides,
  getPartnerCarouselRotatingImages,
  getPartnerCarouselSlides,
  hasPartnerCarouselLocalPreviewOverride,
  hasPartnerCarouselUnpublishedDraft,
  publishPartnerCarouselDraft,
  resetCarouselImageFallbackState,
  resetPartnerCarouselSlides,
  resetPartnerCarouselSlidesAuthorized,
  resolveStudioCarouselAuthority,
  savePartnerCarouselDraftSlides,
  savePartnerCarouselDraftSlidesAuthorized,
  savePartnerCarouselLocalPreviewAuthorized,
  savePartnerCarouselSlides,
  validatePartnerCarouselSlideForCountry,
  validatePartnerCarouselSlidesForCountry,
  type CarouselFallbackImageElementLike,
  type PartnerCarouselSlide,
} from '../lib/partnerCarouselStorage';
import { safeStorage } from '../lib/safeStorage';
import { STUDIO_NEUTRAL_MEDIA } from '../lib/studioCountryMedia';
import type { StudioCountryScopeResult } from '../lib/studioCountryScopeService';
import type { StudioUserSession } from '../components/studio/types';

let passed = 0;
let failed = 0;

function assert(condition: unknown, message: string): void {
  if (!condition) {
    failed += 1;
    console.error(`  FAIL: ${message}`);
    throw new Error(message);
  }
}

const CAROUSEL_STORAGE_KEYS = [
  'idemo_partner_carousel_config_v1',
  'idemo_partner_carousel_config_v1_montenegro',
  'idemo_partner_carousel_config_v1_croatia',
  'idemo_partner_carousel_config_v1_hungary',
  'idemo_partner_carousel_config_v1_spain',
  'idemo_partner_carousel_config_v1_greece',
  'idemo_partner_carousel_config_v1_italy',
  'idemo_partner_carousel_config_v1_turkey',
  'idemo_partner_carousel_config_v1_zz',
  'idemo_partner_carousel_draft_v1',
  'idemo_partner_carousel_draft_v1_montenegro',
  'idemo_partner_carousel_draft_v1_croatia',
  'idemo_partner_carousel_draft_v1_hungary',
  'idemo_partner_carousel_draft_v1_spain',
  'idemo_partner_carousel_draft_v1_greece',
  'idemo_partner_carousel_draft_v1_italy',
  'idemo_partner_carousel_draft_v1_turkey',
  'idemo_partner_carousel_draft_v1_zz',
];

function clearCarouselStorage(): void {
  for (const key of CAROUSEL_STORAGE_KEYS) {
    safeStorage.removeItem(key);
  }
}

function test(name: string, fn: () => void): void {
  clearDynamicCountryConfigs();
  clearCarouselStorage();
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`ERROR in "${name}":`, err instanceof Error ? err.message : err);
  } finally {
    clearCarouselStorage();
    clearDynamicCountryConfigs();
  }
}

function registerExpansionCountries(): void {
  for (const code of ['ES', 'GR', 'IT', 'TR']) {
    const built = buildDynamicCountryConfigFromDbRow({
      code,
      public_launch_status: 'LIVE',
      is_test_country: false,
    });
    if (built) registerDynamicCountryConfig(built);
  }
}

function makeCreatorScope(): StudioCountryScopeResult {
  return {
    authenticated: true,
    isSuperAdmin: true,
    isCreator: true,
    allowedCountries: [
      { countryCode: 'RS', slug: 'serbia', nameEn: 'Serbia', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: true, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'ME', slug: 'montenegro', nameEn: 'Montenegro', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: true, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'HR', slug: 'croatia', nameEn: 'Croatia', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: true, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'HU', slug: 'hungary', nameEn: 'Hungary', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: true, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'ES', slug: 'spain', nameEn: 'Spain', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: false, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'IT', slug: 'italy', nameEn: 'Italy', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: false, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'GR', slug: 'greece', nameEn: 'Greece', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: false, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'TR', slug: 'turkey', nameEn: 'Turkey', publicLaunchStatus: 'LIVE', allowFranchiseDirectPublish: false, canPublishPublic: true, assignedRole: 'super_admin' },
      { countryCode: 'ZZ', slug: 'zedland', nameEn: 'Zedland', publicLaunchStatus: 'STUDIO_DRAFT', allowFranchiseDirectPublish: false, isTestCountry: true, canPublishPublic: false, assignedRole: 'super_admin' },
    ],
    source: 'supabase',
    migrationPending: false,
  };
}

function makeCountryOperatorScope(
  countryCode: 'RS' | 'ME' | 'HR' | 'HU' | 'ES' | 'IT' | 'GR' | 'TR',
  slug: string,
  assignedRole: string,
  opts?: { isCountrySuperAdmin?: boolean; canManageCountryDrafts?: boolean }
): StudioCountryScopeResult {
  return {
    authenticated: true,
    isSuperAdmin: false,
    isCreator: false,
    allowedCountries: [
      {
        countryCode,
        slug,
        nameEn: slug,
        publicLaunchStatus: 'LIVE',
        allowFranchiseDirectPublish: false,
        canPublishPublic: false,
        assignedRole,
        isCountrySuperAdmin: opts?.isCountrySuperAdmin ?? assignedRole === 'country_super_admin',
        canManageCountryDrafts: opts?.canManageCountryDrafts ?? false,
      },
    ],
    source: 'supabase',
    migrationPending: false,
  };
}

const FAKE_CLIENT_ADMIN_SESSION: StudioUserSession = {
  email: 'spoof@example.com',
  name: 'Spoofed Client Role',
  role: 'Super Admin',
  authenticatedAt: '2026-12-28T00:00:00.000Z',
};

// ---------------------------------------------------------------------------
// 1. All 8 countries + ZZ: canonical schedules, timing boundaries, zero RS leaks
// ---------------------------------------------------------------------------
test('F01: All 8 countries + ZZ preserve valid schedules, timing boundaries (05:59/06:00/17:59/18:00), and zero RS leaks', () => {
  registerExpansionCountries();

  const zz = buildDynamicCountryConfigFromDbRow({
    code: 'ZZ',
    slug: 'zedland',
    name_en: 'Zedland',
    public_launch_status: 'LIVE',
    is_test_country: true,
    config: { capabilities: { partnerCarouselConfigured: true } },
  });
  if (zz) registerDynamicCountryConfig(zz);

  // Configured 4 countries: 14 slides, 7 days x AM/PM + boundary hours, valid country ownership
  for (const configured of ['serbia', 'montenegro', 'croatia', 'hungary'] as const) {
    const canonical = getCanonicalPartnerCarouselSlides(configured);
    const active = getPartnerCarouselSlides(configured);
    const rotating = getPartnerCarouselRotatingImages(configured);

    assert(canonical.length === 14, `${configured} must return 14 canonical slides`);
    assert(active.length === 14, `${configured} must return 14 active slides`);
    assert(rotating.length === 4, `${configured} must return 4 curated rotating images`);
    assert(
      validatePartnerCarouselSlidesForCountry(canonical, configured).valid === true,
      `${configured} canonical schedule must pass country content validation`
    );

    // Every day 0..6 AM & PM + hour boundaries
    for (let d = 0; d < 7; d++) {
      const am = active[getActiveSlotIndex(active, new Date(2026, 11, 27 + d, 10, 0, 0))];
      const pm = active[getActiveSlotIndex(active, new Date(2026, 11, 27 + d, 20, 0, 0))];
      assert(am?.dayIndex === d && am?.slotTime === 'AM', `${configured} day ${d} AM slot mismatch`);
      assert(pm?.dayIndex === d && pm?.slotTime === 'PM', `${configured} day ${d} PM slot mismatch`);
    }
    assert(active[getActiveSlotIndex(active, new Date(2026, 11, 28, 5, 59, 0))]?.slotTime === 'PM', `${configured} 05:59 -> PM`);
    assert(active[getActiveSlotIndex(active, new Date(2026, 11, 28, 6, 0, 0))]?.slotTime === 'AM', `${configured} 06:00 -> AM`);
    assert(active[getActiveSlotIndex(active, new Date(2026, 11, 28, 17, 59, 0))]?.slotTime === 'AM', `${configured} 17:59 -> AM`);
    assert(active[getActiveSlotIndex(active, new Date(2026, 11, 28, 18, 0, 0))]?.slotTime === 'PM', `${configured} 18:00 -> PM`);

    if (configured !== 'serbia') {
      assert(
        !active.some((s) => /uvac|kalemegdan|sjenica|salon_1905/i.test(s.imageUrl + s.titleEn + s.locationEn)),
        `${configured} must contain zero Serbia landmarks`
      );
    }
  }

  // Unconfigured expansion countries + ZZ + unknown strictly fail closed
  const serbiaSample = CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY.serbia.slice(0, 2);
  for (const key of ['spain', 'greece', 'italy', 'turkey', 'zz']) {
    safeStorage.setItem(`idemo_partner_carousel_config_v1_${key}`, JSON.stringify(serbiaSample));
  }
  for (const target of ['spain', 'ES', 'italy', 'IT', 'greece', 'GR', 'turkey', 'TR', 'zz', 'ZZ', 'zedland', 'atlantis', '']) {
    assert(getCanonicalPartnerCarouselSlides(target).length === 0, `${target || '(empty)'} canonical must be []`);
    assert(getPartnerCarouselSlides(target).length === 0, `${target || '(empty)'} published must be []`);
    assert(getPartnerCarouselRotatingImages(target).length === 0, `${target || '(empty)'} rotating must be []`);
  }
});

// ---------------------------------------------------------------------------
// 2. Country Content Isolation: Foreign, Malformed & Stale Cached Overrides
// ---------------------------------------------------------------------------
test('Wave 3A: Foreign, malformed & stale overrides are rejected on ME/HR/HU/ES/IT/GR/TR/ZZ while preserving legitimate custom slides', () => {
  registerExpansionCountries();

  const serbiaSlide = CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY.serbia[0]; // mon-am, Uvac, Sjenica
  const croatiaSlide = CANONICAL_PARTNER_CAROUSEL_BY_COUNTRY.croatia[0]; // hr-mon-am, Dubrovnik
  const montenegroCanonical = getCanonicalPartnerCarouselSlides('montenegro');

  // Seed legitimate Serbia local override first to confirm unrelated country data is untouched
  const customRsSlides = getCanonicalPartnerCarouselSlides('serbia').map((s) =>
    s.id === 'mon-am' ? { ...s, titleEn: 'Uvac Private Canyon Dawn', isCustom: true } : s
  );
  assert(savePartnerCarouselSlides(customRsSlides, 'serbia') === true, 'Valid Serbia custom slide must save');

  // A. Reproduce Wave 3 Defect: inject Serbian slide into Montenegro published & draft cache
  safeStorage.setItem('idemo_partner_carousel_config_v1_montenegro', JSON.stringify([serbiaSlide]));
  safeStorage.setItem('idemo_partner_carousel_draft_v1_montenegro', JSON.stringify([serbiaSlide]));

  const meSlides = getPartnerCarouselSlides('montenegro');
  assert(meSlides.length === 14, 'Montenegro must fall back to 14 canonical slides when override is foreign');
  assert(
    meSlides[0].id === 'me-mon-am' && meSlides[0].titleEn === montenegroCanonical[0].titleEn,
    `Montenegro must NEVER serve injected Serbian slide, got ${meSlides[0]?.id} / ${meSlides[0]?.titleEn}`
  );
  assert(hasPartnerCarouselLocalPreviewOverride('montenegro') === false, 'Foreign Montenegro override must not count as valid local preview');
  assert(hasPartnerCarouselUnpublishedDraft('montenegro') === false, 'Foreign Montenegro draft must not count as valid draft');
  assert(
    getPartnerCarouselDraftSlides('montenegro')[0].id === 'me-mon-am',
    'Montenegro draft reader must reject foreign draft and return canonical Montenegro'
  );

  // Confirm Serbia's legitimate local override was completely untouched
  assert(
    getPartnerCarouselSlides('serbia').find((s) => s.id === 'mon-am')?.titleEn === 'Uvac Private Canyon Dawn',
    'Rejecting Montenegro foreign cache must not disturb Serbia data'
  );

  // B. Cross-country Croatia slide injected into Hungary -> rejected
  safeStorage.setItem('idemo_partner_carousel_config_v1_hungary', JSON.stringify([croatiaSlide]));
  assert(
    getPartnerCarouselSlides('hungary')[0].id === 'hu-mon-am',
    'Hungary must reject Croatia cached override'
  );

  // C. Disguised Serbian asset or text inside a custom Montenegro slide -> rejected on write
  const disguisedSerbiaAsset: PartnerCarouselSlide = {
    id: 'montenegro-custom-disguised-1',
    dayIndex: 1,
    slotTime: 'AM',
    slotLabelEn: 'MONDAY DAYLIGHT',
    slotLabelSr: 'PONEDELJAK DAN',
    titleEn: 'Adriatic Cove Cruise',
    titleSr: 'Krstarenje Jadranom',
    locationEn: 'Boka Bay, Montenegro',
    locationSr: 'Boka, Crna Gora',
    tagEn: 'PARTNER PORTFOLIO',
    tagSr: 'PARTNERSKI PORTFOLIO',
    imageUrl: '/assets/images/silosi_belgrade_industrial_night_1778842947193.webp',
    isCustom: true,
  };
  assert(
    validatePartnerCarouselSlideForCountry(disguisedSerbiaAsset, 'montenegro').valid === false,
    'Disguised Serbia carousel asset must be rejected for Montenegro'
  );
  assert(
    savePartnerCarouselSlides([disguisedSerbiaAsset], 'montenegro') === false,
    'savePartnerCarouselSlides must block disguised Serbia asset on Montenegro'
  );

  const disguisedSerbiaText: PartnerCarouselSlide = {
    ...disguisedSerbiaAsset,
    imageUrl: '/assets/countries/montenegro/me-boka-01.jpg',
    locationEn: 'Sjenica & Pešter Plateau',
  };
  assert(
    validatePartnerCarouselSlideForCountry(disguisedSerbiaText, 'montenegro').valid === false,
    'Foreign Serbian geographic location text must be rejected for Montenegro'
  );

  // D. Malformed & unsafe records -> rejected
  const malformedCases: unknown[] = [
    'not-json-array',
    [],
    [{ id: 'me-bad-day', dayIndex: 9, slotTime: 'AM', titleEn: 'Bad', locationEn: 'Kotor', imageUrl: '/assets/countries/montenegro/me-boka-01.jpg' }],
    [{ id: 'me-bad-slot', dayIndex: 1, slotTime: 'NOON', titleEn: 'Bad', locationEn: 'Kotor', imageUrl: '/assets/countries/montenegro/me-boka-01.jpg' }],
    [{ id: 'me-xss-url', dayIndex: 1, slotTime: 'AM', titleEn: 'Bad', locationEn: 'Kotor', imageUrl: 'javascript:alert(1)' }],
  ];
  for (const bad of malformedCases) {
    safeStorage.setItem('idemo_partner_carousel_config_v1_montenegro', JSON.stringify(bad));
    assert(
      getPartnerCarouselSlides('montenegro')[0].id === 'me-mon-am',
      'Malformed cached override must be rejected cleanly'
    );
  }

  // E. Legitimate country-specific custom content -> preserved
  const validCustomMe: PartnerCarouselSlide[] = montenegroCanonical.map((s) =>
    s.id === 'me-mon-am'
      ? {
          ...s,
          id: 'montenegro-custom-sunset-1',
          titleEn: 'Perast Private Wooden Boat Dawn',
          locationEn: 'Perast & Boka Bay, Montenegro',
          imageUrl: '/assets/countries/montenegro/me-boka-01.jpg',
          isCustom: true,
        }
      : s
  );
  assert(savePartnerCarouselSlides(validCustomMe, 'montenegro') === true, 'Valid Montenegro custom slide must be accepted');
  assert(hasPartnerCarouselLocalPreviewOverride('montenegro') === true, 'Valid Montenegro local preview override must be detected');
  assert(
    getPartnerCarouselSlides('montenegro')[0].titleEn === 'Perast Private Wooden Boat Dawn',
    'Legitimate Montenegro custom slide must be served'
  );
});

// ---------------------------------------------------------------------------
// 3. Country Authority & Role Enforcement (Business-Logic Level)
// ---------------------------------------------------------------------------
test('Wave 3A: Authoritative Studio country scope enforces Creator, Country Admin, Read-Only & Fail-Closed locks', () => {
  registerExpansionCountries();

  const meCanonical = getCanonicalPartnerCarouselSlides('montenegro');
  const validMeEdit = meCanonical.map((s) =>
    s.id === 'me-mon-am' ? { ...s, titleEn: 'Kotor Authorized Local Edit', isCustom: true } : s
  );
  const hrCanonical = getCanonicalPartnerCarouselSlides('croatia');
  const validHrEdit = hrCanonical.map((s) =>
    s.id === 'hr-mon-am' ? { ...s, titleEn: 'Dubrovnik Authorized Local Edit', isCustom: true } : s
  );

  // A. Missing or local_fallback countryScope FAILS CLOSED even if client session claims Super Admin
  const missingAuth = resolveStudioCarouselAuthority('montenegro', null, FAKE_CLIENT_ADMIN_SESSION);
  assert(missingAuth.authorized === false && missingAuth.code === 'DENIED_MISSING_AUTHORITY', 'Missing scope must fail closed');
  const fallbackScope: StudioCountryScopeResult = {
    authenticated: false,
    isSuperAdmin: false,
    isCreator: false,
    allowedCountries: [],
    source: 'local_fallback',
    migrationPending: true,
  };
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validMeEdit, 'montenegro', fallbackScope, FAKE_CLIENT_ADMIN_SESSION).ok === false,
    'Fallback scope must block draft save even with spoofed Super Admin session'
  );
  assert(
    savePartnerCarouselLocalPreviewAuthorized(validMeEdit, 'montenegro', fallbackScope, FAKE_CLIENT_ADMIN_SESSION).ok === false,
    'Fallback scope must block local preview save'
  );
  assert(
    resetPartnerCarouselSlidesAuthorized('montenegro', fallbackScope, FAKE_CLIENT_ADMIN_SESSION).ok === false,
    'Fallback scope must block reset'
  );

  // B. Country Super Admin assigned ONLY to Montenegro (ME)
  const meAdminScope = makeCountryOperatorScope('ME', 'montenegro', 'country_super_admin');
  const meAuthOnMe = resolveStudioCarouselAuthority('montenegro', meAdminScope);
  assert(meAuthOnMe.authorized === true && meAuthOnMe.canEditDraft && meAuthOnMe.canReset && meAuthOnMe.canSaveLocalPreview, 'ME admin authorized on ME');
  assert(meAuthOnMe.canPublishAuthoritative === false, 'Authoritative cross-device publish must remain false in Wave 3A');
  assert(meAuthOnMe.allowedCountryIds.length === 1 && meAuthOnMe.allowedCountryIds[0] === 'montenegro', 'ME admin allowedCountryIds strictly [montenegro]');

  // ME admin DENIED on RS, HR, HU, IT, ES, GR, TR, ZZ across ALL actions
  for (const forbidden of ['serbia', 'croatia', 'hungary', 'italy', 'spain', 'greece', 'turkey', 'zz']) {
    const auth = resolveStudioCarouselAuthority(forbidden, meAdminScope);
    assert(auth.authorized === false && auth.canEditDraft === false && auth.canReset === false, `ME admin must be denied on ${forbidden}`);
  }
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validHrEdit, 'croatia', meAdminScope).code === 'DENIED_COUNTRY_OUT_OF_SCOPE',
    'ME admin cannot save Croatia draft'
  );
  assert(
    savePartnerCarouselLocalPreviewAuthorized(validHrEdit, 'croatia', meAdminScope).code === 'DENIED_COUNTRY_OUT_OF_SCOPE',
    'ME admin cannot apply Croatia local preview'
  );
  assert(
    resetPartnerCarouselSlidesAuthorized('croatia', meAdminScope).code === 'DENIED_COUNTRY_OUT_OF_SCOPE',
    'ME admin cannot reset Croatia'
  );

  // ME admin SUCCEEDS on Montenegro draft & local preview
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validMeEdit, 'montenegro', meAdminScope).ok === true,
    'ME admin can save Montenegro draft'
  );
  assert(
    savePartnerCarouselLocalPreviewAuthorized(validMeEdit, 'montenegro', meAdminScope).ok === true,
    'ME admin can apply Montenegro local preview'
  );

  // C. Delegated Read-Only role (translator) assigned to Croatia -> canView true, all mutations denied
  const hrTranslatorScope = makeCountryOperatorScope('HR', 'croatia', 'translator', {
    isCountrySuperAdmin: false,
    canManageCountryDrafts: false,
  });
  const translatorAuth = resolveStudioCarouselAuthority('croatia', hrTranslatorScope);
  assert(translatorAuth.canView === true && translatorAuth.authorized === false && translatorAuth.code === 'DENIED_ROLE_READ_ONLY', 'Translator must be read-only');
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validHrEdit, 'croatia', hrTranslatorScope).code === 'DENIED_ROLE_READ_ONLY',
    'Translator must be blocked from editing drafts'
  );

  // D. Delegated Partner Manager assigned to Croatia -> authorized on Croatia, blocked on Montenegro
  const hrPartnerMgrScope = makeCountryOperatorScope('HR', 'croatia', 'partner_manager');
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validHrEdit, 'croatia', hrPartnerMgrScope).ok === true,
    'Partner Manager authorized on assigned Croatia'
  );
  assert(
    savePartnerCarouselDraftSlidesAuthorized(validMeEdit, 'montenegro', hrPartnerMgrScope).code === 'DENIED_COUNTRY_OUT_OF_SCOPE',
    'Croatia Partner Manager blocked on Montenegro'
  );

  // E. Global Creator -> authorized across all non-ZZ countries, blocked on ZZ, unconfigured ES draft allowed / local preview blocked
  const creatorScope = makeCreatorScope();
  assert(resolveStudioCarouselAuthority('serbia', creatorScope).code === 'AUTHORIZED_GLOBAL_CREATOR', 'Creator authorized on RS');
  assert(resolveStudioCarouselAuthority('italy', creatorScope).code === 'AUTHORIZED_GLOBAL_CREATOR', 'Creator authorized on IT');
  assert(resolveStudioCarouselAuthority('italy', creatorScope).canSaveLocalPreview === false, 'Creator local preview stays fail-closed on unconfigured IT');
  assert(resolveStudioCarouselAuthority('zz', creatorScope).code === 'DENIED_TEST_COUNTRY_BLOCKED', 'Creator blocked on ZZ');
  assert(!resolveStudioCarouselAuthority('serbia', creatorScope).allowedCountryIds.includes('zz'), 'ZZ excluded from Creator carousel switcher');
});

// ---------------------------------------------------------------------------
// 4. Draft / Discard / Reset / Local Preview, Rapid Switching & Reload/Logout
// ---------------------------------------------------------------------------
test('Wave 3A: Draft/Preview/Reset lifecycle, rapid country switching, and same-browser reload/logout persistence', () => {
  registerExpansionCountries();
  const creatorScope = makeCreatorScope();

  const meOriginal = getPartnerCarouselSlides('montenegro')[0].titleEn;
  const hrOriginal = getPartnerCarouselSlides('croatia')[0].titleEn;

  const meDraft = getPartnerCarouselDraftSlides('montenegro').map((s) =>
    s.id === 'me-mon-am' ? { ...s, titleEn: 'Kotor Rapid Switch Draft', isCustom: true } : s
  );
  const hrDraft = getPartnerCarouselDraftSlides('croatia').map((s) =>
    s.id === 'hr-mon-am' ? { ...s, titleEn: 'Dubrovnik Rapid Switch Draft', isCustom: true } : s
  );
  const itDraft: PartnerCarouselSlide[] = [
    {
      id: 'italy-custom-1',
      dayIndex: 1,
      slotTime: 'AM',
      slotLabelEn: 'MONDAY DAYLIGHT • 06:00–18:00',
      slotLabelSr: 'PONEDELJAK DAN • 06:00–18:00',
      titleEn: 'Trastevere Morning Artisan Walk',
      titleSr: 'Jutarnja Šetnja Trastevereom',
      locationEn: 'Rome, Italy',
      locationSr: 'Rim, Italija',
      tagEn: 'PARTNER PORTFOLIO',
      tagSr: 'PARTNERSKI PORTFOLIO',
      imageUrl: STUDIO_NEUTRAL_MEDIA.landscapeCard,
      isCustom: true,
    },
  ];

  // Rapid country switching edits: ME -> HR -> IT -> ZZ -> ME
  assert(savePartnerCarouselDraftSlidesAuthorized(meDraft, 'montenegro', creatorScope).ok === true, 'ME draft save');
  assert(savePartnerCarouselDraftSlidesAuthorized(hrDraft, 'croatia', creatorScope).ok === true, 'HR draft save');
  assert(savePartnerCarouselDraftSlidesAuthorized(itDraft, 'italy', creatorScope).ok === true, 'IT draft save');
  assert(savePartnerCarouselDraftSlidesAuthorized(itDraft, 'zz', creatorScope).ok === false, 'ZZ draft blocked');

  // Portal readers still show canonical ME/HR and [] for IT (draft separation)
  assert(getPartnerCarouselSlides('montenegro')[0].titleEn === meOriginal, 'ME portal unchanged while in draft');
  assert(getPartnerCarouselSlides('croatia')[0].titleEn === hrOriginal, 'HR portal unchanged while in draft');
  assert(getPartnerCarouselSlides('italy').length === 0, 'IT portal remains []');

  // Local preview for IT fails closed; for ME succeeds locally
  assert(savePartnerCarouselLocalPreviewAuthorized(itDraft, 'italy', creatorScope).code === 'UNCONFIGURED_COUNTRY', 'IT local preview fail-closed');
  assert(publishPartnerCarouselDraft('italy').published === false, 'IT publishPartnerCarouselDraft fail-closed');
  assert(savePartnerCarouselLocalPreviewAuthorized(meDraft, 'montenegro', creatorScope).ok === true, 'ME local preview succeeds');
  assert(hasPartnerCarouselUnpublishedDraft('montenegro') === false, 'ME draft cleared after local preview apply');
  assert(hasPartnerCarouselLocalPreviewOverride('montenegro') === true, 'ME local preview flag set');
  assert(hasPartnerCarouselUnpublishedDraft('croatia') === true, 'HR draft preserved independently');

  // Simulate Studio logout / browser reload: non-carousel auth keys cleared, carousel keys survive in same browser
  safeStorage.setItem('idemo_studio_session_v1', '{"email":"admin@idemo.com"}');
  safeStorage.removeItem('idemo_studio_session_v1');
  assert(
    getPartnerCarouselSlides('montenegro')[0].titleEn === 'Kotor Rapid Switch Draft',
    'ME local preview persists across same-browser logout/reload'
  );
  assert(
    getPartnerCarouselDraftSlides('croatia')[0].titleEn === 'Dubrovnik Rapid Switch Draft',
    'HR local draft persists across same-browser logout/reload'
  );

  // Discard HR draft -> leaves ME untouched
  assert(discardPartnerCarouselDraftAuthorized('croatia', creatorScope).ok === true, 'HR draft discard');
  assert(hasPartnerCarouselUnpublishedDraft('croatia') === false, 'HR draft cleared');
  assert(
    getPartnerCarouselSlides('montenegro')[0].titleEn === 'Kotor Rapid Switch Draft',
    'Discarding HR draft must not touch ME'
  );

  // Reset ME -> restores canonical ME only
  assert(resetPartnerCarouselSlidesAuthorized('montenegro', creatorScope).ok === true, 'ME reset');
  assert(getPartnerCarouselSlides('montenegro')[0].titleEn === meOriginal, 'ME restored to canonical');
  assert(hasPartnerCarouselLocalPreviewOverride('montenegro') === false, 'ME local preview cleared on reset');
});

// ---------------------------------------------------------------------------
// 5. Neutral Image Failure Recovery (Broken URL + Fallback Failure, Zero Loops)
// ---------------------------------------------------------------------------
test('Wave 3A: Neutral image fallback recovers broken URLs once and stops cleanly if neutral asset fails (zero infinite retries)', () => {
  let terminalCallbackCount = 0;
  const mockImg: CarouselFallbackImageElementLike = {
    src: 'https://broken.example.invalid/404.jpg',
    dataset: {},
    onerror: () => {},
    style: {},
  };

  // Error 1: Primary broken image -> swaps once to STUDIO_NEUTRAL_MEDIA.landscapeCard
  const step1 = applyNeutralCarouselImageFallback(mockImg, () => {
    terminalCallbackCount += 1;
  });
  assert(step1 === 'neutral_applied', `Expected neutral_applied, got ${step1}`);
  assert(mockImg.src === STUDIO_NEUTRAL_MEDIA.landscapeCard, 'First error must swap src to STUDIO_NEUTRAL_MEDIA.landscapeCard');
  assert(mockImg.dataset.carouselImgFallback === 'neutral', 'Fallback state must record neutral');
  assert(terminalCallbackCount === 0, 'Terminal callback must not fire on first fallback');

  // Error 2: Neutral fallback itself fails -> terminal failure, detach onerror, hide cleanly
  const step2 = applyNeutralCarouselImageFallback(mockImg, () => {
    terminalCallbackCount += 1;
  });
  assert(step2 === 'terminal_failed', `Expected terminal_failed, got ${step2}`);
  assert(mockImg.dataset.carouselImgFallback === 'failed', 'Fallback state must transition to failed');
  assert(mockImg.onerror === null, 'onerror must be detached to prevent infinite retry loops');
  assert(mockImg.style.opacity === '0', 'Broken image must hide cleanly over dark editorial background');
  assert(terminalCallbackCount === 1, 'Terminal callback must fire exactly once');

  // Error 3: Repeated call -> strict no-op ('already_failed')
  const prevSrc = mockImg.src;
  const step3 = applyNeutralCarouselImageFallback(mockImg, () => {
    terminalCallbackCount += 1;
  });
  assert(step3 === 'already_failed', `Expected already_failed, got ${step3}`);
  assert(mockImg.src === prevSrc, 'src must not mutate after terminal failure');
  assert(terminalCallbackCount === 1, 'Terminal callback must never fire more than once');

  // Reset on slide/country switch restores clean state
  resetCarouselImageFallbackState(mockImg);
  assert(mockImg.dataset.carouselImgFallback === undefined && mockImg.style.opacity === '', 'Reset clears fallback state');
});

// ---------------------------------------------------------------------------
// 6. Honest Publication Status & Component Wiring Guards
// ---------------------------------------------------------------------------
test('Wave 3A Source guards: Honest status labels, authority wiring, and neutral image fallback across components', () => {
  const layoutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/studio/StudioLayout.tsx'), 'utf8');
  const studioPartnersSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/studio/StudioPartners.tsx'), 'utf8');
  const studioCarouselSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/studio/StudioPartnerCarousel.tsx'), 'utf8');
  const partnersSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/PartnersScreen.tsx'), 'utf8');

  // Authority propagation: StudioLayout -> StudioPartners -> StudioPartnerCarousel
  assert(
    layoutSrc.includes('<StudioPartners') && layoutSrc.includes('countryScope={countryScope}'),
    'StudioLayout must pass countryScope to StudioPartners'
  );
  assert(
    studioPartnersSrc.includes('<StudioPartnerCarousel activeCountryCode={activeCountryCode} session={session} countryScope={countryScope} />'),
    'StudioPartners must pass activeCountryCode, session, and countryScope to StudioPartnerCarousel'
  );

  // Honest publication status: NO misleading PUBLISHED LIVE / Publish Live claims
  assert(!studioCarouselSrc.includes('PUBLISHED LIVE'), 'StudioPartnerCarousel must not display misleading PUBLISHED LIVE badge');
  assert(!studioCarouselSrc.includes('>Publish Live<'), 'StudioPartnerCarousel must not label localStorage save as Publish Live');
  assert(
    studioCarouselSrc.includes('data-testid="studio-carousel-sync-unavailable-banner"') &&
      studioCarouselSrc.includes('data-testid="studio-carousel-authority-locked-banner"') &&
      studioCarouselSrc.includes('data-testid="studio-carousel-apply-local-preview"'),
    'StudioPartnerCarousel must render honest sync-unavailable, authority-locked, and local-preview controls'
  );
  assert(
    studioCarouselSrc.includes('resolveStudioCarouselAuthority(') &&
      studioCarouselSrc.includes('savePartnerCarouselDraftSlidesAuthorized(') &&
      studioCarouselSrc.includes('resetPartnerCarouselSlidesAuthorized(') &&
      studioCarouselSrc.includes('savePartnerCarouselSlides(updatedList, selectedCountry)'),
    'StudioPartnerCarousel must enforce authority wrappers and keep legacy savePartnerCarouselSlides contract'
  );
  assert(
    studioCarouselSrc.includes('applyNeutralCarouselImageFallback(e.currentTarget)'),
    'StudioPartnerCarousel images must wire applyNeutralCarouselImageFallback'
  );
  assert(
    !studioCarouselSrc.includes('placeholder="e.g. Sjenica & Pešter"'),
    'StudioPartnerCarousel form placeholders must not hardcode Serbian Sjenica & Pešter'
  );

  // PartnersScreen neutral fallback & onError recovery
  assert(
    partnersSrc.includes('getPartnerCarouselRotatingImages(countryId)') &&
      partnersSrc.includes('getCountryCapabilities(countryId).partnerCarouselConfigured') &&
      partnersSrc.includes('data-testid="partner-carousel-neutral-fallback"') &&
      partnersSrc.includes('applyNeutralCarouselImageFallback(e.currentTarget)'),
    'PartnersScreen must enforce capability gating, neutral fallback, and onError recovery'
  );
});

console.log(`\nWave 3A Partner Carousel Remediation summary: ${passed} passed, ${failed} failed.`);
if (failed > 0) {
  process.exit(1);
}
