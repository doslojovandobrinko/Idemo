import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { UNPUBLISHED_PILOT_COLLECTIONS } from '../lib/editorialCollectionPilot';
import { parseCampaignDeepLink } from '../lib/canonicalLinks';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia/index';

import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';

const ROOT = process.cwd();
const ALL_7_LANGS = ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'] as const;

function readRel(relPath: string): string {
  const full = path.join(ROOT, relPath);
  assert.ok(fs.existsSync(full), `Expected file to exist: ${relPath}`);
  return fs.readFileSync(full, 'utf8');
}

const REMAINING_TRANSLATION_BATCHES = [
  {
    code: '4C-1B',
    country: 'RS',
    forward: 'supabase/migrations/20261215065000_translation_backfill_wave4_batch_4c1b_sr_col_sync.sql',
    rollback: 'supabase/migrations/rollbacks/20261215065000_translation_backfill_wave4_batch_4c1b_sr_col_sync_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'sr' as const,
  },
  {
    code: '4C-2',
    country: 'RS',
    forward: 'supabase/migrations/20261215070000_translation_backfill_wave4_batch_4c2_de.sql',
    rollback: 'supabase/migrations/rollbacks/20261215070000_translation_backfill_wave4_batch_4c2_de_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'de' as const,
  },
  {
    code: '4C-3',
    country: 'RS',
    forward: 'supabase/migrations/20261215080000_translation_backfill_wave4_batch_4c3_es.sql',
    rollback: 'supabase/migrations/rollbacks/20261215080000_translation_backfill_wave4_batch_4c3_es_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'es' as const,
  },
  {
    code: '4C-4',
    country: 'RS',
    forward: 'supabase/migrations/20261215090000_translation_backfill_wave4_batch_4c4_ru.sql',
    rollback: 'supabase/migrations/rollbacks/20261215090000_translation_backfill_wave4_batch_4c4_ru_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'ru' as const,
  },
  {
    code: '4C-5',
    country: 'RS',
    forward: 'supabase/migrations/20261215100000_translation_backfill_wave4_batch_4c5_hu_part1.sql',
    rollback: 'supabase/migrations/rollbacks/20261215100000_translation_backfill_wave4_batch_4c5_hu_part1_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'hu' as const,
  },
  {
    code: '4C-6',
    country: 'RS',
    forward: 'supabase/migrations/20261215110000_translation_backfill_wave4_batch_4c6_hu_part2.sql',
    rollback: 'supabase/migrations/rollbacks/20261215110000_translation_backfill_wave4_batch_4c6_hu_part2_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'RS'/i,
    langCheck: 'hu' as const,
  },
  {
    code: '3-ME',
    country: 'ME',
    forward: 'supabase/migrations/20261215120000_translation_backfill_wave3_montenegro.sql',
    rollback: 'supabase/migrations/rollbacks/20261215120000_translation_backfill_wave3_montenegro_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'ME'/i,
    langCheck: 'multi' as const,
  },
  {
    code: '3-HR',
    country: 'HR',
    forward: 'supabase/migrations/20261215130000_translation_backfill_wave3_croatia.sql',
    rollback: 'supabase/migrations/rollbacks/20261215130000_translation_backfill_wave3_croatia_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'HR'/i,
    langCheck: 'multi' as const,
  },
  {
    code: '3-HU',
    country: 'HU',
    forward: 'supabase/migrations/20261215140000_translation_backfill_wave3_hungary.sql',
    rollback: 'supabase/migrations/rollbacks/20261215140000_translation_backfill_wave3_hungary_rollback.sql',
    expectedCountryRe: /(?:UPPER\s*\(\s*BTRIM\s*\(\s*country_code\s*\)\s*\)|country_code)\s*=\s*'HU'/i,
    langCheck: 'multi' as const,
  },
];

test('FC-01: All 9 remaining translation migrations & rollbacks satisfy atomic, isolated, RLS-backed invariants', () => {
  for (const batch of REMAINING_TRANSLATION_BATCHES) {
    const fwd = readRel(batch.forward);
    const rb = readRel(batch.rollback);

    assert.ok(fwd.includes('BEGIN;') && fwd.includes('COMMIT;'), `${batch.code} forward must be transactional`);
    assert.ok(rb.includes('BEGIN;') && rb.includes('COMMIT;'), `${batch.code} rollback must be transactional`);
    assert.ok(fwd.includes('pg_advisory_xact_lock'), `${batch.code} forward must acquire advisory lock`);
    assert.ok(fwd.includes('ENABLE ROW LEVEL SECURITY'), `${batch.code} forward must lock backup table with RLS`);
    assert.ok(batch.expectedCountryRe.test(fwd), `${batch.code} must isolate ${batch.country}`);
    assert.ok(
      batch.expectedCountryRe.test(rb) ||
        (rb.includes(`v_cc CONSTANT TEXT := '${batch.country}';`) && rb.includes('UPPER(BTRIM(country_code)) = v_cc')),
      `${batch.code} rollback must isolate ${batch.country}`
    );
    assert.ok(
      !/COALESCE\s*\(\s*[^)]*country_code/i.test(fwd),
      `${batch.code} must NEVER use COALESCE(country_code, ...) heuristics`
    );
    assert.ok(
      !/COALESCE\s*\(\s*[^)]*country_code/i.test(rb),
      `${batch.code} rollback must NEVER use COALESCE(country_code, ...) heuristics`
    );

    if (batch.langCheck === 'ru' || batch.langCheck === 'multi') {
      assert.ok(/[\u0400-\u04FF]{10,}/.test(fwd), `${batch.code} must contain genuine Russian Cyrillic text`);
    }
    if (batch.langCheck === 'multi') {
      assert.ok(/[\u4E00-\u9FFF]{10,}/.test(fwd), `${batch.code} must contain genuine Simplified Chinese text`);
      assert.ok(!fwd.includes('的的'), `${batch.code} must not contain doubled Chinese character typo 的的`);
      const targetIdsMatch = fwd.match(/v_target_ids CONSTANT TEXT\[\] := ARRAY\[([^\]]+)\]::TEXT\[\];/);
      assert.ok(targetIdsMatch, `${batch.code} must declare v_target_ids`);
      const parsedIds = targetIdsMatch[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));
      assert.equal(parsedIds.length, 30, `${batch.code} must target exactly 30 published ${batch.country} rows`);
      const expectedPrefix = `${batch.country.toLowerCase()}-`;
      assert.ok(
        parsedIds.every((id) => id.startsWith(expectedPrefix)),
        `${batch.code} v_target_ids must all start with ${expectedPrefix} (never locale keys)`
      );
    }
    if (batch.code === '3-HU') {
      assert.ok(!fwd.includes('travertine'), '3-HU must not contain untranslated English "travertine"');
    }
  }
});

test('FC-02: Consolidated verification SQL covers all 4 countries (RS, ME, HR, HU) and all 7 languages', () => {
  const verifySql = readRel('supabase/tests/20261215140000_translation_backfill_all_waves_verify.sql');
  assert.ok(verifySql.includes("'RS'"), 'verify SQL must check RS');
  assert.ok(verifySql.includes("'ME'"), 'verify SQL must check ME');
  assert.ok(verifySql.includes("'HR'"), 'verify SQL must check HR');
  assert.ok(verifySql.includes("'HU'"), 'verify SQL must check HU');
  assert.ok(verifySql.includes('title_en') && verifySql.includes('en_4_of_4'), 'verify SQL must check English core columns');
  for (const lang of ['sr', 'hu', 'de', 'es', 'ru', 'zh']) {
    assert.ok(verifySql.includes(`'${lang}'`), `verify SQL must check language ${lang}`);
  }
  assert.ok(!/\b(UPDATE|INSERT|DELETE|DROP|ALTER)\b/i.test(verifySql), 'verify SQL must be strictly read-only');
});

test('FC-03: Pirot kilim UNESCO recognition is preserved in Wave 4 German/Spanish/Russian/Hungarian migrations', () => {
  const deSql = readRel('supabase/migrations/20261215070000_translation_backfill_wave4_batch_4c2_de.sql');
  const esSql = readRel('supabase/migrations/20261215080000_translation_backfill_wave4_batch_4c3_es.sql');
  const ruSql = readRel('supabase/migrations/20261215090000_translation_backfill_wave4_batch_4c4_ru.sql');
  const hu2Sql = readRel('supabase/migrations/20261215110000_translation_backfill_wave4_batch_4c6_hu_part2.sql');

  for (const [label, sql] of [
    ['4C-2 DE', deSql],
    ['4C-3 ES', esSql],
    ['4C-4 RU', ruSql],
    ['4C-6 HU', hu2Sql],
  ] as const) {
    if (sql.includes('PKG-006')) {
      assert.ok(
        /UNESCO|ЮНЕСКО/i.test(sql),
        `${label} includes PKG-006 and must preserve verified UNESCO recognition`
      );
    }
  }
});

test('FC-04: Signature Collections EC-009 (Wild Waters) & EC-010 (Forest Traditions) are complete 7-language unpublished drafts with zero weapons guidance', () => {
  const ec009 = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === 'EC-009');
  const ec010 = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === 'EC-010');

  assert.ok(ec009, 'EC-009 must exist in UNPUBLISHED_PILOT_COLLECTIONS');
  assert.ok(ec010, 'EC-010 must exist in UNPUBLISHED_PILOT_COLLECTIONS');
  assert.equal(ec009.slug, 'wild-waters');
  assert.equal(ec010.slug, 'forest-traditions');
  assert.ok(
    UNPUBLISHED_PILOT_COLLECTIONS.filter((c) => /^EC-0(06|07|08|09|10)$/.test(c.id)).length === 5,
    'All 5 Signature Collection pilots (EC-006..EC-010) must be registered'
  );

  const publishedRsRecIds = new Set(INITIAL_RECOMMENDATIONS.map((r) => String(r.id)));
  const approvedCanonicalImages = new Set(Object.values(CANONICAL_PRIMARY_MEDIA_MAP));

  // Forbidden weapons / firearms / ammunition / ballistics terms across all 7 languages
  const FORBIDDEN_WEAPONS_RE =
    /\b(rifle|rifles|shotgun|shotguns|firearm|firearms|ammunition|ammo|ballistic|ballistics|caliber|calibre|gunpowder|trigger\s+pull|scope\s+zeroing|puška|puške|vatreno\s+oružje|municija|kalibar|puska|lőfegyver|lőszer|kaliber|gewehr|schrotflinte|schusswaffe|munition|escopeta|arma\s+de\s+fuego|munición|ружь[её]|огнестрельн|боеприпас|калибр|步枪|猎枪|枪支|弹药|口径)\b/iu;

  for (const col of [ec009, ec010]) {
    assert.equal(col.isPublished, false, `${col.id} must remain strictly unpublished draft`);
    assert.equal(col.countryCode, 'RS', `${col.id} must be scoped to RS`);
    assert.equal(col.pillarCodes?.[0], 'nature_wellbeing', `${col.id} primary pillar must be nature_wellbeing`);
    assert.equal(col.recommendationIds.length, 5, `${col.id} must contain 5 verified stops`);

    // Verify hero image is an existing human-approved asset in CANONICAL_PRIMARY_MEDIA_MAP (Principle 40)
    assert.ok(
      approvedCanonicalImages.has(col.heroImage),
      `${col.id} heroImage (${col.heroImage}) must match an approved canonical primary image`
    );

    // Verify every linked stop exists in RS catalog
    for (const stopId of col.recommendationIds) {
      assert.ok(
        publishedRsRecIds.has(String(stopId)),
        `${col.id} stop ${stopId} must exist in INITIAL_RECOMMENDATIONS`
      );
    }

    // Verify all 7 languages across all localized fields & journey rationales
    for (const lang of ALL_7_LANGS) {
      const tr = col.translations?.[lang];
      assert.ok(tr, `${col.id} translations[${lang}] missing`);
      assert.ok((tr.title ?? '').trim().length > 0, `${col.id} title[${lang}] missing`);
      assert.ok((tr.subtitle ?? '').trim().length > 0, `${col.id} subtitle[${lang}] missing`);
      assert.ok((tr.introduction ?? '').trim().length > 40, `${col.id} introduction[${lang}] too short`);
      assert.ok((tr.visitorTakeaway ?? '').trim().length > 20, `${col.id} visitorTakeaway[${lang}] too short`);
      assert.ok((tr.estimatedDuration ?? '').trim().length > 0, `${col.id} estimatedDuration[${lang}] missing`);
      assert.ok((tr.estimatedBudget ?? '').trim().length > 0, `${col.id} estimatedBudget[${lang}] missing`);
      assert.ok((tr.recommendedSeasonLabel ?? '').trim().length > 0, `${col.id} recommendedSeasonLabel[${lang}] missing`);
      assert.ok((tr.geographicScope ?? '').trim().length > 0, `${col.id} geographicScope[${lang}] missing`);

      const rationaleTexts: string[] = [];
      for (const stopId of col.recommendationIds) {
        const rat = tr.journeyRationale?.[stopId];
        assert.ok(rat && rat.trim().length > 20, `${col.id} stop ${stopId} journeyRationale[${lang}] missing`);
        rationaleTexts.push(rat);
      }

      const combined = [
        tr.title,
        tr.subtitle,
        tr.introduction,
        tr.visitorTakeaway,
        tr.estimatedDuration,
        tr.estimatedBudget,
        tr.recommendedSeasonLabel,
        tr.geographicScope,
        ...rationaleTexts,
      ].join(' ');
      assert.ok(
        !FORBIDDEN_WEAPONS_RE.test(combined),
        `${col.id} (${lang}) must NEVER contain weapons/firearms/ballistics guidance`
      );
    }
  }

  // Verify SQL migration & rollback for EC-009 / EC-010
  const ecSql = readRel('supabase/migrations/20261215150000_stage2_pilot_collections_ec009_ec010.sql');
  const ecRb = readRel('supabase/migrations/rollbacks/20261215150000_stage2_pilot_collections_ec009_ec010_rollback.sql');

  assert.ok(ecSql.includes('BEGIN;') && ecSql.includes('COMMIT;'), 'EC-009/EC-010 migration must be atomic');
  assert.ok(ecSql.includes("'EC-009'") && ecSql.includes("'EC-010'"), 'EC-009/EC-010 SQL must seed both codes');
  const ecInsertSection = ecSql.slice(ecSql.indexOf('INSERT INTO public.editorial_collections'));
  assert.ok(
    ecInsertSection.includes('FALSE') && !/is_published\s*=\s*TRUE/i.test(ecInsertSection),
    'EC-009/EC-010 INSERT must stay strictly unpublished (is_published = FALSE)'
  );
  assert.ok(!FORBIDDEN_WEAPONS_RE.test(ecInsertSection), 'EC-009/EC-010 SQL INSERT payload must not contain weapons guidance');
  assert.ok(ecRb.includes('is_published = TRUE'), 'EC-009/EC-010 rollback must refuse deleting published collections');
});

test('FC-05: Direct preview URLs resolve cleanly for all 5 Signature Collection pilots (EC-006..EC-010)', () => {
  const expectedSlugs = [
    'sacred-serbia',
    'wild-herbs-honey',
    'behind-closed-doors',
    'wild-waters',
    'forest-traditions',
  ];
  for (const slug of expectedSlugs) {
    const parsed = parseCampaignDeepLink(`?country=rs&lang=en&collection=${slug}&preview=true`);
    assert.ok(parsed, `Preview URL must parse for ${slug}`);
    assert.equal(parsed.collectionParam, slug, `Preview URL must parse slug ${slug}`);
    assert.equal(parsed.isPreviewParam, true, `Preview URL must enable preview mode for ${slug}`);
    assert.equal(parsed.countryId, 'serbia', `Preview URL must target serbia for ${slug}`);
    assert.equal(parsed.langParam, 'en', `Preview URL must parse lang=en for ${slug}`);
  }
});

test('FC-06: Operational release-blocker fixes verified in src/App.tsx (no simulated Concierge bypass, bounded aggregate polling)', () => {
  const appSrc = readRel('src/App.tsx');

  // 1. DetailStatSmall opens external http(s) links safely with target="_blank" rel="noopener noreferrer"
  assert.ok(
    appSrc.includes('const isExternalHttp = /^https?:\\/\\//i.test(link);') &&
      appSrc.includes("rel={isExternalHttp ? 'noopener noreferrer' : undefined}"),
    'DetailStatSmall must open external website links safely in a new tab with noopener noreferrer'
  );

  // 2. handleTrailGuideInquiry routes to real Planner/Concierge instead of legacy simulated showConcierge modal
  const trailFnIdx = appSrc.indexOf('const handleTrailGuideInquiry');
  assert.ok(trailFnIdx > 0, 'handleTrailGuideInquiry must exist');
  const trailFnSlice = appSrc.slice(trailFnIdx, trailFnIdx + 450);
  assert.ok(!trailFnSlice.includes('setShowConcierge(true)'), 'handleTrailGuideInquiry must NEVER open legacy simulated Concierge modal');
  assert.ok(trailFnSlice.includes("onNavigate('plan')"), 'handleTrailGuideInquiry must route to real Planner/Concierge flow');

  // 3. Visit Website tile uses real link prop instead of legacy simulated showConcierge modal
  const visitIdx = appSrc.indexOf('{recommendation.website && (');
  assert.ok(visitIdx > 0, 'recommendation.website DetailStatSmall block must exist');
  const visitSlice = appSrc.slice(visitIdx, visitIdx + 550);
  assert.ok(!visitSlice.includes('setShowConcierge(true)'), 'Visit Website must NEVER open legacy simulated Concierge modal');
  assert.ok(visitSlice.includes('link={'), 'Visit Website must link directly to recommendation.website');

  // 4. scheduleNextPoll scales delay by trackedPollableCount * 4000 (<= 15 req/min vs 60 req/min server IP limit)
  assert.ok(
    appSrc.includes('trackedPollableCount * 4000'),
    'scheduleNextPoll must scale interval by trackedPollableCount * 4000 to stay well below 60 req/min IP limit'
  );
});
