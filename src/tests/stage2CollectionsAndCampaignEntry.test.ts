/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  SUPPORTED_INTERFACE_LANGS,
  buildCanonicalCollectionPath,
  buildCanonicalCollectionUrl,
  buildCanonicalRecommendationUrl,
  countryIdToIsoCode,
  normalizeInterfaceLang,
  parseCampaignDeepLink,
} from '../lib/canonicalLinks';
import {
  canPreviewUnpublishedCollection,
  resolvePublicCollectionById,
  UNPUBLISHED_PILOT_COLLECTIONS,
} from '../lib/editorialCollectionPilot';
import {
  getCountryCollectionsCacheKey,
  mapSupabaseEditorialCollectionRow,
  persistCachedEditorialCollections,
  readCachedEditorialCollections,
} from '../lib/editorialCollectionsLoader';
import {
  filterCollectionsByPillar,
  getLocalizedCollectionBudget,
  getLocalizedCollectionDuration,
  getLocalizedCollectionIntroduction,
  getLocalizedCollectionScope,
  getLocalizedCollectionSeason,
  getLocalizedCollectionStopRationale,
  getLocalizedCollectionSubtitle,
  getLocalizedCollectionTakeaway,
  getLocalizedCollectionTitle,
  getLocalizedPillarLabelsForCollection,
  getLocalizedPilotStopField,
  getRecommendationsForCollection,
  localizeDurationExpression,
  localizeIndicativeCost,
} from '../lib/editorialCollectionService';
import {
  DEFAULT_EDITORIAL_PILLARS,
  INITIAL_EDITORIAL_COLLECTIONS,
} from '../data/editorialCollections';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { getLanguageBadgeForCountry, getLanguagesForCountry } from '../data/montenegroCultureData';
import { safeStorage } from '../lib/safeStorage';

function runStage2Tests() {
  console.log('--- ORIGINAL STAGE 2: COLLECTIONS, PILLARS, CAMPAIGN ENTRY & RLS CONTRACT TESTS ---');

  // --------------------------------------------------------------------------
  // T1: All 7 existing interface languages across all 4 countries (RS, ME, HR, HU)
  // --------------------------------------------------------------------------
  assert.deepEqual([...SUPPORTED_INTERFACE_LANGS], ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh']);
  for (const cid of ['serbia', 'montenegro', 'croatia', 'hungary'] as const) {
    const options = getLanguagesForCountry(cid);
    assert.equal(options.length, 7, `${cid} must offer all 7 interface languages`);
    const codes = new Set(options.map((o) => o.code));
    for (const lang of SUPPORTED_INTERFACE_LANGS) {
      assert.ok(codes.has(lang), `${cid} missing language ${lang}`);
    }
  }
  assert.equal(getLanguageBadgeForCountry('hu', 'serbia'), 'HU');
  assert.equal(getLanguageBadgeForCountry('sr', 'hungary'), 'SR');
  assert.equal(getLanguageBadgeForCountry('sr', 'montenegro'), 'ME');
  assert.equal(getLanguageBadgeForCountry('sr', 'croatia'), 'HR');
  assert.equal(normalizeInterfaceLang('DE-at'), 'de');
  assert.equal(normalizeInterfaceLang('xx'), null);
  console.log('✅ PASS T1: All 7 interface languages available across all 4 countries with accurate badges.');

  // --------------------------------------------------------------------------
  // T2: Campaign entry URL parsing & canonical share URL building
  // --------------------------------------------------------------------------
  const parsedCampaign = parseCampaignDeepLink('?country=rs&lang=de&collection=wild-herbs-honey');
  assert.equal(parsedCampaign.countryId, 'serbia');
  assert.equal(parsedCampaign.langParam, 'de');
  assert.equal(parsedCampaign.collectionParam, 'wild-herbs-honey');
  assert.equal(parsedCampaign.isPreviewParam, false);

  const parsedLegacyRec = parseCampaignDeepLink('?country=hu&lang=hu&rec_id=HU-BUD-01');
  assert.equal(parsedLegacyRec.countryId, 'hungary');
  assert.equal(parsedLegacyRec.langParam, 'hu');
  assert.equal(parsedLegacyRec.recIdParam, 'HU-BUD-01');

  const parsedShortRec = parseCampaignDeepLink('?country=me&lang=en&rec=ME-KOT-01');
  assert.equal(parsedShortRec.countryId, 'montenegro');
  assert.equal(parsedShortRec.recIdParam, 'ME-KOT-01');

  assert.equal(
    buildCanonicalCollectionUrl({
      origin: 'https://idemo.rs/',
      countryId: 'serbia',
      lang: 'de',
      collectionSlugOrId: 'wild-herbs-honey',
    }),
    'https://idemo.rs/?country=rs&lang=de&collection=wild-herbs-honey'
  );
  assert.equal(
    buildCanonicalCollectionPath({
      countryId: 'serbia',
      lang: 'en',
      collectionSlugOrId: 'sacred-serbia',
      includePreview: true,
    }),
    '/?country=rs&lang=en&collection=sacred-serbia&preview=true'
  );
  assert.equal(
    buildCanonicalRecommendationUrl({
      origin: 'https://idemo.rs',
      countryId: 'croatia',
      lang: 'hu',
      recId: 'HR-DBV-01',
    }),
    'https://idemo.rs/?country=hr&lang=hu&rec=HR-DBV-01'
  );
  assert.equal(countryIdToIsoCode('serbia'), 'RS');
  assert.equal(countryIdToIsoCode('montenegro'), 'ME');
  assert.equal(countryIdToIsoCode('croatia'), 'HR');
  assert.equal(countryIdToIsoCode('hungary'), 'HU');
  console.log('✅ PASS T2: Campaign entry URL parsing and canonical sharing builders verified.');

  // --------------------------------------------------------------------------
  // T3: Country-scoped Studio preview enforcement & cross-country draft denial
  // --------------------------------------------------------------------------
  // Public signed-out visitor with ?preview=true -> BLOCKED
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: false,
      hasAuthorizedStudioSession: false,
      isSuperAdmin: false,
      authorizedCountries: [],
      targetCountryCode: 'RS',
      hasPreviewParam: true,
    }),
    false,
    'Signed-out visitor with ?preview=true MUST be denied'
  );

  // Montenegro-only Studio operator attempting to preview Serbia draft -> BLOCKED
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: false,
      hasAuthorizedStudioSession: true,
      isSuperAdmin: false,
      authorizedCountries: ['ME'],
      targetCountryCode: 'RS',
      hasPreviewParam: true,
    }),
    false,
    'Cross-country Studio operator (ME) MUST be denied RS draft preview'
  );

  // Studio role with empty country access -> BLOCKED
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: false,
      hasAuthorizedStudioSession: true,
      isSuperAdmin: false,
      authorizedCountries: [],
      targetCountryCode: 'RS',
      hasPreviewParam: true,
    }),
    false,
    'Studio role without active country scope MUST be denied'
  );

  // Serbia-authorized Studio operator previewing RS draft -> ALLOWED
  assert.equal(
    canPreviewUnpublishedCollection({
      isDevBuild: false,
      isAdmin: false,
      hasAuthorizedStudioSession: true,
      isSuperAdmin: false,
      authorizedCountries: ['RS'],
      targetCountryCode: 'RS',
      hasPreviewParam: true,
    }),
    true,
    'RS-authorized Studio operator with ?preview=true must be allowed for RS drafts'
  );

  // Existing global Serbia Super Admin previewing any country -> ALLOWED
  for (const cc of ['RS', 'ME', 'HR', 'HU']) {
    assert.equal(
      canPreviewUnpublishedCollection({
        isDevBuild: false,
        isAdmin: false,
        hasAuthorizedStudioSession: true,
        isSuperAdmin: true,
        authorizedCountries: ['RS', 'ME', 'HR', 'HU'],
        targetCountryCode: cc,
        hasPreviewParam: true,
      }),
      true,
      `Global Super Admin must be allowed to preview ${cc} drafts`
    );
  }
  console.log('✅ PASS T3: Country-scoped Studio preview enforcement and cross-country denial verified.');

  // --------------------------------------------------------------------------
  // T4: Authoritative EC-001..EC-005 preservation & reconciled 16 pilot stops
  // --------------------------------------------------------------------------
  assert.deepEqual(
    INITIAL_EDITORIAL_COLLECTIONS.map((c) => c.id),
    ['EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005'],
    'EC-001 through EC-005 IDs must remain strictly preserved'
  );
  assert.equal(
    INITIAL_EDITORIAL_COLLECTIONS.find((c) => c.id === 'EC-003')?.titleEn,
    'Serbia of Three Faiths',
    'EC-003 must remain Serbia of Three Faiths verbatim'
  );
  for (const col of INITIAL_EDITORIAL_COLLECTIONS) {
    assert.equal(col.isPublished, true, `${col.id} must remain published`);
    assert.ok(col.slug && col.slug.length > 3, `${col.id} must have a canonical slug`);
    assert.ok(Array.isArray(col.pillarCodes) && col.pillarCodes.length >= 1, `${col.id} must map to at least one pillar`);
  }

  // Reconcile the 3 Serbian pilot collections: EC-006 (5), EC-007 (5), EC-008 (6) = 16 stops
  const pilotIds = ['EC-006', 'EC-007', 'EC-008'] as const;
  const expectedCounts: Record<string, number> = { 'EC-006': 5, 'EC-007': 5, 'EC-008': 6 };
  const expectedSlugs: Record<string, string> = {
    'EC-006': 'sacred-serbia',
    'EC-007': 'wild-herbs-honey',
    'EC-008': 'behind-closed-doors',
  };

  let totalPilotStops = 0;
  for (const pid of pilotIds) {
    const pilot = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === pid);
    assert.ok(pilot, `Pilot ${pid} must exist in unpublished draft set`);
    assert.equal(pilot.isPublished, false, `Pilot ${pid} MUST remain unpublished (isPublished=false)`);
    assert.equal(pilot.countryCode, 'RS', `Pilot ${pid} must belong to RS`);
    assert.equal(pilot.slug, expectedSlugs[pid]);
    assert.equal(pilot.presentationMode, 'curated_selection', `Dispersed pilot ${pid} must use curated_selection`);
    assert.equal(pilot.recommendationIds.length, expectedCounts[pid]);
    totalPilotStops += pilot.recommendationIds.length;

    // Verify every linked recommendation resolves in public Serbia dataset with approved photo
    const resolvedStops = getRecommendationsForCollection(pilot, INITIAL_RECOMMENDATIONS);
    assert.equal(
      resolvedStops.length,
      expectedCounts[pid],
      `All ${expectedCounts[pid]} stops for ${pid} must resolve in Serbia INITIAL_RECOMMENDATIONS`
    );
    for (const stop of resolvedStops) {
      assert.equal(stop.publicationStatus, 'CANONICAL', `Stop ${stop.id} must be publicly CANONICAL`);
      assert.ok(stop.image && stop.image.length > 5, `Stop ${stop.id} must have an approved image`);
    }

    // Verify all 7 languages resolve cleanly for each pilot
    for (const lang of SUPPORTED_INTERFACE_LANGS) {
      assert.ok(getLocalizedCollectionTitle(pilot, lang).length > 3, `${pid} missing title in ${lang}`);
      assert.ok(getLocalizedCollectionSubtitle(pilot, lang).length > 5, `${pid} missing subtitle in ${lang}`);
      assert.ok(getLocalizedCollectionIntroduction(pilot, lang).length > 15, `${pid} missing intro in ${lang}`);
      assert.ok(getLocalizedCollectionDuration(pilot, lang).length > 2, `${pid} missing duration in ${lang}`);
      assert.ok(getLocalizedCollectionBudget(pilot, lang).length > 2, `${pid} missing budget in ${lang}`);
      assert.ok(getLocalizedCollectionSeason(pilot, lang).length > 2, `${pid} missing season in ${lang}`);
      const pillarLabels = getLocalizedPillarLabelsForCollection(pilot, lang, DEFAULT_EDITORIAL_PILLARS);
      assert.ok(pillarLabels.length >= 1, `${pid} missing localized pillar labels in ${lang}`);
    }
  }
  assert.equal(totalPilotStops, 16, 'Reconciled pilot recommendation reference total must be 5 + 5 + 6 = 16');

  // Verify slug & legacy ID lookup + multi-pillar filtering + r.dbId matching
  const bySlugPublic = resolvePublicCollectionById('serbia-of-three-faiths', INITIAL_EDITORIAL_COLLECTIONS, false, {
    countryCode: 'RS',
  });
  assert.equal(bySlugPublic.collection?.id, 'EC-003');
  const byLegacyIdPublic = resolvePublicCollectionById('EC-003', INITIAL_EDITORIAL_COLLECTIONS, false, {
    countryCode: 'RS',
  });
  assert.equal(byLegacyIdPublic.collection?.id, 'EC-003');

  const draftBlockedPublic = resolvePublicCollectionById('wild-herbs-honey', INITIAL_EDITORIAL_COLLECTIONS, false, {
    countryCode: 'RS',
  });
  assert.equal(draftBlockedPublic.collection, null);
  assert.equal(draftBlockedPublic.blockedAsUnpublished, true);

  // Authoritative live Supabase omission must NOT resurrect unpublished draft from local pilot fallback
  const authoritativeOmission = resolvePublicCollectionById(
    'wild-herbs-honey',
    INITIAL_EDITORIAL_COLLECTIONS,
    true,
    { countryCode: 'RS', isLiveAuthoritative: true }
  );
  assert.equal(
    authoritativeOmission.collection,
    null,
    'When Supabase responds authoritatively without a draft, local fallback MUST NOT resurrect it'
  );
  assert.equal(authoritativeOmission.blockedAsUnpublished, true);

  // r.dbId UUID matching test
  const uuidRec = { ...INITIAL_RECOMMENDATIONS[0], id: '73', dbId: '11111111-2222-3333-4444-555555555555' };
  const uuidResolved = getRecommendationsForCollection(
    { ...INITIAL_EDITORIAL_COLLECTIONS[0], recommendationIds: ['11111111-2222-3333-4444-555555555555'], recommendedOrder: undefined },
    [uuidRec]
  );
  assert.equal(uuidResolved.length, 1);
  assert.equal(uuidResolved[0].id, '73');

  const craftCollections = filterCollectionsByPillar(UNPUBLISHED_PILOT_COLLECTIONS, 'craft_table');
  assert.ok(craftCollections.some((c) => c.id === 'EC-007'));
  assert.ok(craftCollections.some((c) => c.id === 'EC-008'));
  console.log('✅ PASS T4: EC-001..EC-005 preservation, 16 reconciled pilot stops, 7-language copy, and slug/UUID matching verified.');

  // --------------------------------------------------------------------------
  // T5: Drafts never enter public offline cache & country-scoped cache isolation
  // --------------------------------------------------------------------------
  const draftPilot = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === 'EC-007')!;
  const publishedCol = INITIAL_EDITORIAL_COLLECTIONS[0];
  persistCachedEditorialCollections('RS', [publishedCol, draftPilot]);
  const cachedRs = readCachedEditorialCollections('RS') || [];
  assert.equal(cachedRs.length, 1, 'Only published collection may be persisted to RS offline cache');
  assert.equal(cachedRs[0].id, 'EC-001');
  assert.equal(cachedRs.some((c) => c.id === 'EC-007'), false, 'Draft EC-007 MUST NEVER enter public cache');
  assert.equal(readCachedEditorialCollections('ME'), null, 'ME cache must remain isolated from RS cache');

  // Even if cache storage is tampered with a draft record, readCachedEditorialCollections strips it
  safeStorage.setItem(
    getCountryCollectionsCacheKey('RS'),
    JSON.stringify({ savedAt: new Date().toISOString(), collections: [draftPilot] })
  );
  assert.equal(readCachedEditorialCollections('RS'), null, 'Drafts must never be returned from public offline cache');
  safeStorage.removeItem(getCountryCollectionsCacheKey('RS'));

  // Supabase row mapper test (normalized Stage 2 schema without duplicated title_en columns)
  const mappedRow = mapSupabaseEditorialCollectionRow({
    id: 'EC-007',
    country_code: 'RS',
    slug: 'wild-herbs-honey',
    category: 'Nature & Trails',
    presentation_mode: 'curated_selection',
    sort_order: 70,
    hero_image: '/src/assets/images/fruska_gora_herbal_pharmacy_1778847479340.webp',
    recommendation_ids: ['73', '28', '53', '90', '111'],
    translations: {
      en: { title: 'Wild Herbs & Mountain Honey', subtitle: 'Botanical selection', introduction: 'Intro' },
      de: { title: 'Wildkräuter & Berghonig' },
    },
    editorial_collection_pillars: [
      {
        pillar_code: 'nature_wellbeing',
        editorial_pillars: { code: 'nature_wellbeing', sort_order: 20, translations: { de: { label: 'Natur & Wohlbefinden' } }, is_active: true },
      },
      {
        pillar_code: 'craft_table',
        editorial_pillars: { code: 'craft_table', sort_order: 30, translations: { de: { label: 'Handwerk & Tafel' } }, is_active: true },
      },
    ],
    is_published: false,
  });
  assert.equal(mappedRow.countryCode, 'RS');
  assert.equal(mappedRow.isPublished, false);
  assert.deepEqual(mappedRow.pillarCodes, ['nature_wellbeing', 'craft_table']);
  assert.equal(getLocalizedCollectionTitle(mappedRow, 'de'), 'Wildkräuter & Berghonig');
  assert.deepEqual(
    getLocalizedPillarLabelsForCollection(mappedRow, 'de').map((p) => p.label),
    ['Natur & Wohlbefinden', 'Handwerk & Tafel']
  );
  console.log('✅ PASS T5: Draft exclusion from public offline cache and normalized Supabase row mapper verified.');

  // --------------------------------------------------------------------------
  // T6: SQL migration, RLS, rollback guard & App/Viewer static invariants
  // --------------------------------------------------------------------------
  const migrationSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261215020000_stage2_editorial_collections_and_pillars.sql'),
    'utf8'
  );
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS public.editorial_pillars'), 'Missing editorial_pillars');
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS public.editorial_collections'), 'Missing editorial_collections');
  assert.ok(migrationSql.includes('CREATE TABLE IF NOT EXISTS public.editorial_collection_pillars'), 'Missing editorial_collection_pillars');
  const nonCommentSql = migrationSql.replace(/--.*$/gm, '');
  assert.ok(!nonCommentSql.includes("country_code VARCHAR(2) NOT NULL DEFAULT 'RS'"), 'Must require explicit country_code without silent RS default');
  assert.ok(!nonCommentSql.includes('recommended_order'), 'Must not include redundant recommended_order column');
  assert.ok(migrationSql.includes('public.idemo_user_can_preview_country_editorial'), 'Missing country-scoped preview RLS helper');
  assert.ok(migrationSql.includes('public.idemo_user_has_country_access(p_country_code)'), 'Non-super-admin preview MUST require active country scope');
  assert.ok(migrationSql.includes('public.idemo_user_can_publish_country(p_country_code)'), 'Non-super-admin writes MUST require country publishing scope');
  assert.ok(migrationSql.includes("VALUES\n(\n    'EC-001'") || migrationSql.includes("'EC-001'"), 'Missing EC-001 seed');
  assert.ok(migrationSql.includes('"Serbia of Three Faiths"'), 'EC-003 seed must match authoritative Serbia of Three Faiths');
  assert.ok(!migrationSql.includes('INSERT INTO auth.users'), 'Migration MUST NEVER create Super Admin or auth accounts');

  const rollbackSql = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/rollbacks/20261215020000_stage2_editorial_collections_and_pillars_rollback.sql'),
    'utf8'
  );
  assert.ok(rollbackSql.includes('ABORTED STAGE 2 TEARDOWN TO PROTECT EDITORIAL DATA'), 'Rollback MUST guard against destroying post-seed editorial content');
  assert.ok(rollbackSql.includes('v_modified_collections'), 'Rollback MUST check for modified collections');
  assert.ok(rollbackSql.includes('v_published_pilots'), 'Rollback MUST check for published pilots');

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('hasCampaignLangOverrideRef'), 'App.tsx must isolate session-only campaign ?lang= from persisted language');
  assert.ok(appSrc.includes("idemo_get_my_studio_country_scope"), 'App.tsx must verify Studio country scope for collection preview');
  assert.ok(!appSrc.includes("selectedCountryId !== 'hungary' && language === 'hu'"), 'Old non-Hungary HU language block must be removed');
  assert.ok(appSrc.includes('buildCanonicalRecommendationUrl'), 'DetailsScreen share must use canonical recommendation URL');

  const viewerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/EditorialCollectionViewer.tsx'), 'utf8');
  assert.ok(viewerSrc.includes('#FAF9F5') && viewerSrc.includes('#800020') && viewerSrc.includes('#2D3025'), 'Viewer must preserve IDEMO Ivory/Oxblood/Charcoal palette');
  assert.ok(viewerSrc.includes('IdemoLogo'), 'Viewer must render existing IdemoLogo');
  assert.ok(viewerSrc.includes('onInquireRec(String(rec.id))'), 'Concierge enquiry must bind strictly to an explicitly selected experience');
  assert.ok(!viewerSrc.includes('onInquireRec(String(orderedStops[0]'), 'Viewer must NEVER silently bind collection enquiry to first recommendation');
  console.log('✅ PASS T6: SQL migration RLS, non-destructive rollback guard, and App/Viewer invariants verified.');

  // --------------------------------------------------------------------------
  // T7: Post-Preview Refinement — Full 7-Language Localisation, Concise Cards & Action Hierarchy
  // --------------------------------------------------------------------------
  const englishDurationLeakRegex = /\b(hours?|days?|weekend|half day|full day)\b/i;
  const englishCostLeakRegex = /\b(free|per night|per day|per person|moderate)\b/i;

  for (const pid of pilotIds) {
    const pilot = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === pid)!;
    const resolvedStops = getRecommendationsForCollection(pilot, INITIAL_RECOMMENDATIONS);

    // Simulate an un-migrated live Supabase draft row missing non-EN journeyRationale & visitorTakeaway
    const simulatedLegacyLiveDraft = {
      ...pilot,
      isPublished: false,
      translations: {
        en: {
          ...pilot.translations!.en,
          estimatedDuration: '1–2 hours to multi-day stays per experience',
          estimatedBudget: '€20 – €240 per experience (indicative)',
          visitorTakeaway: 'Select any experience below to view notes.',
        },
        de: {
          title: pilot.translations!.de!.title,
          subtitle: pilot.translations!.de!.subtitle,
          introduction: pilot.translations!.de!.introduction,
          estimatedDuration: '1–2 Stunden bis mehrtägige Aufenthalte je Erlebnis',
          estimatedBudget: '€20 – €240 je Erlebnis (Richtwert)',
          recommendedSeasonLabel: pilot.translations!.de!.recommendedSeasonLabel,
          geographicScope: `${pilot.translations!.de!.geographicScope} (kuratierte Auswahl)`,
        },
      },
    };

    for (const lang of SUPPORTED_INTERFACE_LANGS) {
      const takeaway = getLocalizedCollectionTakeaway(pilot, lang);
      assert.ok(takeaway.length > 20, `${pid} missing visitorTakeaway in ${lang}`);
      assert.ok(!/\b(below|ispod)\b/i.test(takeaway), `${pid} Editorial Note in ${lang} must not reference experiences "below"`);
      if (lang !== 'en') {
        assert.notEqual(
          takeaway,
          getLocalizedCollectionTakeaway(pilot, 'en'),
          `${pid} visitorTakeaway in ${lang} must not fall back to English`
        );
      }

      // Concise metadata strips redundant qualifiers
      const dur = getLocalizedCollectionDuration(pilot, lang);
      const bud = getLocalizedCollectionBudget(pilot, lang);
      const scope = getLocalizedCollectionScope(pilot, lang);
      assert.ok(!/\(indicative\)|\(Richtwert\)|\(okvirno\)/i.test(bud), `${pid} budget in ${lang} must omit redundant qualifier`);
      assert.ok(!/curated selection|kuratierte Auswahl/i.test(scope), `${pid} scope in ${lang} must omit redundant parenthetical`);
      assert.ok(dur.length <= 28, `${pid} duration in ${lang} must stay concise (${dur})`);

      // Every stop must localize rationale, duration, cost, title, location, shortDescription across all 7 languages
      for (const stop of resolvedStops) {
        const stopRationale = getLocalizedCollectionStopRationale(pilot, stop, lang);
        assert.ok(stopRationale.length > 12, `${pid}/${stop.id} missing journeyRationale in ${lang}`);
        if (lang !== 'en') {
          assert.notEqual(
            stopRationale,
            getLocalizedCollectionStopRationale(pilot, stop, 'en'),
            `${pid}/${stop.id} journeyRationale in ${lang} must not fall back to English`
          );
        }

        const localizedDur = localizeDurationExpression(stop.duration, lang);
        assert.ok(localizedDur.length > 0, `Stop ${stop.id} duration missing in ${lang}`);
        if (lang !== 'en') {
          assert.ok(
            !englishDurationLeakRegex.test(localizedDur),
            `Stop ${stop.id} leaked English duration "${localizedDur}" in ${lang}`
          );
        }

        const localizedCost = localizeIndicativeCost(stop.estimatedCost, lang);
        if (lang !== 'en') {
          assert.ok(
            !englishCostLeakRegex.test(localizedCost),
            `Stop ${stop.id} leaked English cost qualifier "${localizedCost}" in ${lang}`
          );
        }

        const stopTitle = getLocalizedPilotStopField(stop, 'title', lang);
        const stopDesc = getLocalizedPilotStopField(stop, 'shortDescription', lang);
        assert.ok(stopTitle.length > 2, `Stop ${stop.id} missing title in ${lang}`);
        assert.ok(stopDesc.length > 10, `Stop ${stop.id} missing shortDescription in ${lang}`);
        if (lang !== 'en') {
          assert.notEqual(stopTitle, stop.title, `Stop ${stop.id} title fell back to English in ${lang}`);
          assert.notEqual(stopDesc, stop.shortDescription, `Stop ${stop.id} shortDescription fell back to English in ${lang}`);
        }
      }
    }

    // Legacy live draft simulation: German rationale, fixed takeaway, and concise budget/duration resolve cleanly
    const legacyDeTakeaway = getLocalizedCollectionTakeaway(simulatedLegacyLiveDraft, 'de');
    assert.ok(!/\b(below|ispod)\b/i.test(legacyDeTakeaway), 'Legacy live draft takeaway must be upgraded away from broken "below" reference');
    assert.notEqual(legacyDeTakeaway, getLocalizedCollectionTakeaway(simulatedLegacyLiveDraft, 'en'));
    assert.ok(!/Richtwert|je Erlebnis/i.test(getLocalizedCollectionBudget(simulatedLegacyLiveDraft, 'de')));
    assert.ok(!/kuratierte Auswahl/i.test(getLocalizedCollectionScope(simulatedLegacyLiveDraft, 'de')));
    const firstStopDeRationale = getLocalizedCollectionStopRationale(simulatedLegacyLiveDraft, resolvedStops[0], 'de');
    assert.notEqual(firstStopDeRationale, getLocalizedCollectionStopRationale(simulatedLegacyLiveDraft, resolvedStops[0], 'en'));
  }

  // Viewer UI structure assertions: language switcher scrolls outside sticky header; Signature action hierarchy
  const stickyStart = viewerSrc.indexOf('data-testid="collection-sticky-header"');
  const langBarStart = viewerSrc.indexOf('data-testid="collection-language-bar"');
  assert.ok(stickyStart > 0 && langBarStart > stickyStart, 'Language selector must render below and outside the sticky header');
  const stickyBlock = viewerSrc.slice(stickyStart, langBarStart);
  assert.ok(!stickyBlock.includes('collection-lang-'), 'Language selector buttons must NOT be inside the sticky header');
  assert.ok(viewerSrc.includes('data-testid={`collection-details-${rec.id}`}'), 'Details button must exist');
  assert.ok(viewerSrc.includes('data-testid={`collection-planner-${rec.id}`}'), 'Add to Planner button must exist');
  assert.ok(
    viewerSrc.includes("border-[#800020] bg-white hover:bg-[#800020]/5 text-[#800020]"),
    'Add to Planner must use oxblood outline'
  );
  assert.ok(
    viewerSrc.includes('bg-[#800020] hover:bg-[#660019] text-white text-[12.5px]'),
    'Concierge must use solid oxblood primary styling'
  );
  assert.ok(
    appSrc.includes('font-sans font-semibold tracking-[-0.01em] leading-[1.15]'),
    'Bottom NavButton must use non-truncating proportional sans typography'
  );
  console.log('✅ PASS T7: 7-language pilot localization, duration/cost formatting, Editorial Note fix, scrolling language bar, and Signature action hierarchy verified.');

  console.log('--- ALL ORIGINAL STAGE 2 TESTS PASSED ---');
}

runStage2Tests();
