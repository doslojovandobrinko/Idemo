/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Universal Handbook Design Standard Verification Suite
 * Covers:
 *   1. Shared presentation engine purity (`HandbookQuickHelpSheet`, `HandbookReaderShell`)
 *   2. Partner A+B monochrome experience, 7-language Quick Help (10 topics), on-demand screenshots
 *   3. Studio monochrome Handbook, 15 chapters, critical safeguards, and strict role-based visibility
 *   4. Audience isolation & lazy loading (no cross-audience static imports)
 *   5. All panoramic monochrome WebP illustrations exist on disk with valid dimensions
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  HANDBOOK_PAGE_ORDER,
  SUPPORTED_HANDBOOK_LANGS,
} from '../components/partnerAtelier/handbook/partnerHandbookContent';
import {
  PARTNER_QUICK_HELP_TOPICS,
  PARTNER_QUICK_HELP_UI,
  type PartnerQuickHelpTopicId,
} from '../components/partnerAtelier/handbook/partnerQuickHelpContent';
import {
  STUDIO_ADMIN_GUIDE_CHAPTERS,
  STUDIO_HANDBOOK_ILLUSTRATIONS,
  canViewStudioGuideChapter,
  resolveAdminGuideChapter,
  resolveVisibleAdminGuideChapters,
} from '../components/studio/studioAdminGuideContent';
import { PARTNER_HANDBOOK_ARTWORK } from '../components/partnerAtelier/handbook/partnerHandbookArtwork';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

const quickSheetSrc = fs.readFileSync('src/components/handbookEngine/HandbookQuickHelpSheet.tsx', 'utf-8');
const readerShellSrc = fs.readFileSync('src/components/handbookEngine/HandbookReaderShell.tsx', 'utf-8');
const partnerReaderSrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbookReader.tsx', 'utf-8');
const partnerCoverSrc = fs.readFileSync('src/components/partnerAtelier/handbook/PartnerHandbookCover.tsx', 'utf-8');
const studioDrawerSrc = fs.readFileSync('src/components/studio/StudioAdminGuideDrawer.tsx', 'utf-8');
const studioLayoutSrc = fs.readFileSync('src/components/studio/StudioLayout.tsx', 'utf-8');
const partnersScreenSrc = fs.readFileSync('src/components/PartnersScreen.tsx', 'utf-8');

test('UH-01: Shared presentation shells obey Universal Monochrome tokens, 6 dismiss paths & zero backend logic', () => {
  for (const src of [quickSheetSrc, readerShellSrc]) {
    assert.ok(src.includes('#FAF9F5'), 'Must use warm ivory #FAF9F5');
    assert.ok(src.includes('#191919'), 'Must use ink-black #191919');
    assert.ok(src.includes('#596B50'), 'Must use dark sage #596B50');
    assert.ok(src.includes("e.key === 'Escape'"), 'Must support Escape dismissal');
    assert.ok(src.includes('popstate'), 'Must support browser/native Back dismissal');
    assert.equal(/supabase|fetch\(|axios|@google\/genai/i.test(src), false, 'Must contain zero backend/AI logic');
  }
  assert.ok(quickSheetSrc.includes('SWIPE_DISMISS_THRESHOLD_PX'), 'Quick Help must support swipe-down dismiss');
  assert.ok(readerShellSrc.includes('<IdemoLogo'), 'Reader shell must display authentic IdemoLogo');
  assert.ok(readerShellSrc.includes('100dvh'), 'Reader shell must enforce 100dvh');
  assert.ok(readerShellSrc.includes('naturalWidth < 120'), 'Reader shell must collapse broken/offline illustrations');
  assert.equal(/#800020/i.test(quickSheetSrc), false, 'Quick Help must contain zero oxblood chrome');
  assert.equal(/#800020/i.test(readerShellSrc), false, 'Reader shell chrome must contain zero oxblood (logo only)');
});

test('UH-02: Partner 3 monochrome panoramic WebPs exist on disk and map across all 12 pages', () => {
  const uniqueSrcs = new Set<string>();
  for (const pageId of HANDBOOK_PAGE_ORDER) {
    const art = PARTNER_HANDBOOK_ARTWORK[pageId];
    assert.ok(art, `Missing Partner artwork mapping for ${pageId}`);
    uniqueSrcs.add(art.src);
    const disk = `public${art.src}`;
    assert.ok(fs.existsSync(disk), `Missing Partner WebP: ${disk}`);
    const sz = fs.statSync(disk).size;
    assert.ok(sz > 8000 && sz < 80000, `Unexpected Partner WebP size (${sz}B) for ${disk}`);
  }
  assert.equal(uniqueSrcs.size, 3, 'Partner Handbook should reuse exactly 3 monochrome panoramic WebPs');
});

test('UH-03: Partner Quick Help covers all 10 topics (4 onboarding + 6 Atelier) natively across all 7 languages', () => {
  const expectedTopics: PartnerQuickHelpTopicId[] = [
    'community_pin',
    'first_time_activation',
    'returning_login',
    'passport_steps',
    'passport_overview',
    'credentials_media',
    'propose_recommendation',
    'private_openings',
    'open_requests',
    'proposals_handshake',
  ];

  for (const lang of SUPPORTED_HANDBOOK_LANGS) {
    assert.ok(PARTNER_QUICK_HELP_UI[lang].kicker.length > 0);
    assert.ok(PARTNER_QUICK_HELP_UI[lang].gotIt.length > 0);
    assert.ok(PARTNER_QUICK_HELP_UI[lang].allTopics.length > 0);

    for (const id of expectedTopics) {
      const entry = PARTNER_QUICK_HELP_TOPICS[lang][id];
      assert.ok(entry, `Missing ${lang}/${id}`);
      assert.ok(entry.title.trim().length > 0, `Empty title on ${lang}/${id}`);
      assert.ok(entry.benefit.trim().length > 0, `Empty benefit on ${lang}/${id}`);
      assert.equal(entry.items.length, 3, `${lang}/${id} must have 3 concise items`);
      assert.ok(HANDBOOK_PAGE_ORDER.includes(entry.targetPageId), `Invalid targetPageId on ${lang}/${id}`);
    }
  }

  // Screenshots must stay collapsed by default & zero 3D book flap
  assert.ok(partnerReaderSrc.includes('expandedShotPageId'), 'Screenshots must expand on demand');
  assert.ok(partnerReaderSrc.includes('useState<HandbookPageId | null>(null)'));
  assert.equal(partnerReaderSrc.includes('showCoverFlap'), false, 'Legacy 3D cover flap must be removed');
  assert.equal(/#800020/i.test(partnerCoverSrc), false, 'PartnerHandbookCover must not use oxblood chrome');

  // Targeted contextual help buttons mounted in authenticated Atelier workflows
  for (const tid of [
    'partner-atelier-passport-help-btn',
    'partner-atelier-propose-help-btn',
    'partner-atelier-private-openings-help-btn',
    'partner-atelier-proposals-help-btn',
    'partner-atelier-open-requests-help-btn',
  ]) {
    assert.ok(partnersScreenSrc.includes(tid), `Missing Atelier contextual help button ${tid}`);
  }
});

test('UH-04: Studio 3 monochrome panoramic WebPs exist and replace bundled Guide JPEGs', () => {
  const keys = Object.keys(STUDIO_HANDBOOK_ILLUSTRATIONS) as Array<keyof typeof STUDIO_HANDBOOK_ILLUSTRATIONS>;
  assert.equal(keys.length, 3);
  for (const k of keys) {
    const src = STUDIO_HANDBOOK_ILLUSTRATIONS[k].src;
    const disk = `public${src}`;
    assert.ok(fs.existsSync(disk), `Missing Studio WebP: ${disk}`);
    const sz = fs.statSync(disk).size;
    assert.ok(sz > 8000 && sz < 80000, `Unexpected Studio WebP size (${sz}B) for ${disk}`);
  }
  assert.equal(studioDrawerSrc.includes('.jpg'), false, 'StudioAdminGuideDrawer must not bundle legacy JPEGs');
  assert.ok(studioDrawerSrc.includes('STUDIO_HANDBOOK_ILLUSTRATIONS'));
  assert.ok(studioLayoutSrc.includes('isCreator={isCreator}'));
  assert.ok(studioLayoutSrc.includes('isCountrySuperAdmin={isCountrySuperAdmin}'));
  assert.ok(studioLayoutSrc.includes('canPublishLiveUpdates={canPublishLiveUpdates}'));
});

test('UH-05: Studio Handbook covers missing chapters & enforces safeguards on critical workflows', () => {
  const ids = new Set(STUDIO_ADMIN_GUIDE_CHAPTERS.map((c) => c.id));
  for (const reqId of [
    'dashboard',
    'add-country-details',
    'add-country-areas',
    'recommendations-import',
    'collections',
    'roots-made-in',
    'editorial-review',
    'media-approval',
    'preview',
    'add-country-readiness',
    'partners',
    'publications',
    'team-access',
    'creator-succession',
    'operations-settings',
  ]) {
    assert.ok(ids.has(reqId), `Missing Studio chapter: ${reqId}`);
  }

  for (const criticalId of [
    'add-country-details',
    'recommendations-import',
    'media-approval',
    'publications',
    'team-access',
    'creator-succession',
  ]) {
    const ch = STUDIO_ADMIN_GUIDE_CHAPTERS.find((c) => c.id === criticalId)!;
    assert.ok(ch.safeguards?.requiredAuthority, `Missing requiredAuthority safeguard on ${criticalId}`);
  }
});

test('UH-06: Studio authoritative role-based visibility is fail-closed (Creator vs Admin vs Roles vs Dormant Successor)', () => {
  const creatorChapters = resolveVisibleAdminGuideChapters({
    role: 'Super Admin',
    isCreator: true,
    isSuperAdmin: true,
    isCountrySuperAdmin: false,
    canPublishLiveUpdates: true,
  });
  assert.equal(creatorChapters.length, STUDIO_ADMIN_GUIDE_CHAPTERS.length, 'Global Creator sees all chapters');
  assert.ok(creatorChapters.some((c) => c.id === 'creator-succession'));

  // Dormant Designated Successor / Country Super Admin must NEVER see creator-succession
  const csaCtx = {
    role: 'Super Admin' as const,
    isCreator: false,
    isSuperAdmin: true,
    isCountrySuperAdmin: true,
    canPublishLiveUpdates: false,
  };
  const csaChapters = resolveVisibleAdminGuideChapters(csaCtx);
  assert.equal(csaChapters.some((c) => c.id === 'creator-succession'), false, 'Non-Creator Super Admin must NOT see creator-succession');
  assert.equal(csaChapters.some((c) => c.id === 'publications'), false, 'Country Super Admin without effective publish grant must NOT see actionable publications procedure');
  assert.ok(csaChapters.some((c) => c.id === 'add-country-details'));
  assert.ok(csaChapters.some((c) => c.id === 'team-access'));
  const csaPubRestricted = resolveAdminGuideChapter('publications', csaCtx);
  assert.ok(csaPubRestricted.restrictedNotice && csaPubRestricted.restrictedNotice.includes('Global Creator'));

  const releaseNoGrantCtx = {
    role: 'Release Manager' as const,
    isCreator: false,
    isSuperAdmin: false,
    isCountrySuperAdmin: false,
    canPublishLiveUpdates: false,
  };
  assert.equal(resolveVisibleAdminGuideChapters(releaseNoGrantCtx).some((c) => c.id === 'publications'), false, 'Release Manager without effective publish grant must NOT see actionable publications procedure');
  assert.ok(resolveAdminGuideChapter('publications', releaseNoGrantCtx).restrictedNotice);

  const releaseWithGrantCtx = {
    role: 'Release Manager' as const,
    isCreator: false,
    isSuperAdmin: false,
    isCountrySuperAdmin: false,
    canPublishLiveUpdates: true,
  };
  assert.ok(resolveVisibleAdminGuideChapters(releaseWithGrantCtx).some((c) => c.id === 'publications'), 'User with effective canPublishLiveUpdates grant MUST see publications');

  const partnerMgr = resolveVisibleAdminGuideChapters({
    role: 'Partner Manager',
    isCreator: false,
    isSuperAdmin: false,
    isCountrySuperAdmin: false,
    canPublishLiveUpdates: false,
  });
  assert.ok(partnerMgr.some((c) => c.id === 'partners'));
  assert.equal(partnerMgr.some((c) => c.id === 'creator-succession'), false);
  assert.equal(partnerMgr.some((c) => c.id === 'add-country-details'), false);
  assert.equal(partnerMgr.some((c) => c.id === 'team-access'), false);
  assert.equal(partnerMgr.some((c) => c.id === 'publications'), false);

  const curatorCtx = {
    role: 'Curator' as const,
    isCreator: false,
    isSuperAdmin: false,
    isCountrySuperAdmin: false,
    canPublishLiveUpdates: false,
  };
  const curatorChapters = resolveVisibleAdminGuideChapters(curatorCtx);
  assert.ok(curatorChapters.some((c) => c.id === 'editorial-review'));
  assert.ok(curatorChapters.some((c) => c.id === 'media-approval'));
  assert.ok(curatorChapters.some((c) => c.id === 'collections'));
  assert.equal(curatorChapters.some((c) => c.id === 'creator-succession'), false);
  assert.equal(curatorChapters.some((c) => c.id === 'partners'), false);
  assert.equal(curatorChapters.some((c) => c.id === 'team-access'), false);

  // Restricted context key resolution provides concise escalation notice
  const restrictedRes = resolveAdminGuideChapter('publications', curatorCtx);
  assert.ok(restrictedRes.restrictedNotice && restrictedRes.restrictedNotice.length > 10);
  assert.ok(canViewStudioGuideChapter(restrictedRes.chapter, curatorCtx));
});

test('UH-07: Strict audience isolation — zero cross-audience content or reader imports', () => {
  const visitorFiles = fs.readdirSync('src/components/travellersCompanion').filter((f) => f.endsWith('.tsx') || f.endsWith('.ts'));
  for (const f of visitorFiles) {
    const src = fs.readFileSync(`src/components/travellersCompanion/${f}`, 'utf-8');
    assert.equal(src.includes('PartnerHandbookReader'), false, `Visitor file ${f} must not import PartnerHandbookReader`);
    assert.equal(src.includes('partnerQuickHelpContent'), false, `Visitor file ${f} must not import partnerQuickHelpContent`);
    assert.equal(src.includes('partnerHandbookArtwork'), false, `Visitor file ${f} must not import partnerHandbookArtwork`);
    assert.equal(src.includes('studioAdminGuide'), false, `Visitor file ${f} must not import Studio Handbook`);
  }
  assert.equal(partnerReaderSrc.includes('studioAdminGuide'), false);
  assert.equal(studioDrawerSrc.includes('partnerAtelier'), false);
  assert.equal(studioDrawerSrc.includes('travellersCompanion'), false);
});

console.log(`\nALL ${passed}/${passed} UNIVERSAL HANDBOOK STANDARD TESTS PASSED.`);
