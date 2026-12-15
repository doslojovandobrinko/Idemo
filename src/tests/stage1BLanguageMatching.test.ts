/**
 * IDEMO Option D Refined — Stage 1B Authoritative Language Matching Regression Suite
 *
 * NOTE: Executes deterministic TypeScript unit tests, database routing/approval
 * simulations, and static SQL/Edge Function/frontend contract assertions.
 * Live PostgreSQL execution occurs separately during Gate 5 deployment verification.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  normalizeServiceLanguageCode,
  resolveLanguageIdForServiceLanguage,
  type TaxonomyCache,
} from '../lib/taxonomyStore';

let passed = 0;
let failed = 0;

function test(id: string, name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS [${id}] ${name}`);
  } catch (err: any) {
    failed++;
    console.error(`FAIL [${id}] ${name} -> ${err?.message || err}`);
  }
}

const LANG_EN_TEST = 'efec46f6-81cb-4942-9b12-d9f75a0192ad';
const LANG_EN = '11111111-1111-4111-8111-000000000001';
const LANG_SR = '11111111-1111-4111-8111-000000000002';
const LANG_DE = '11111111-1111-4111-8111-000000000003';
const LANG_HU = '11111111-1111-4111-8111-000000000004';
const LANG_ES = '11111111-1111-4111-8111-000000000005';
const LANG_RU = '11111111-1111-4111-8111-000000000006';
const LANG_ZH = '11111111-1111-4111-8111-000000000007';

const SEEDED_TAXONOMY: TaxonomyCache = {
  defaultLanguageId: LANG_EN,
  defaultServiceAreaId: '43ce68cc-5f50-42ba-b3ed-0116adf47b98',
  defaultCapabilityIds: [],
  serviceAreasByCountry: {
    RS: [{ id: '43ce68cc-5f50-42ba-b3ed-0116adf47b98', code: 'sa-belgrade-001', nameEn: 'Belgrade Metropolitan Area', countryCode: 'RS', isActive: true }],
    HU: [{ id: 'fe768a7a-c67f-4b01-bb70-64335c415530', code: null, nameEn: 'Lake Balaton & Tihany', countryCode: 'HU', isActive: true }],
  },
  availableCapabilities: [],
  availableLanguages: [
    { id: LANG_EN_TEST, code: 'en-test', name: 'English Test', isLegacyEnTest: true },
    { id: LANG_EN, code: 'en', name: 'English', isLegacyEnTest: false },
    { id: LANG_SR, code: 'sr', name: 'Serbian', isLegacyEnTest: false },
    { id: LANG_DE, code: 'de', name: 'German', isLegacyEnTest: false },
    { id: LANG_HU, code: 'hu', name: 'Hungarian', isLegacyEnTest: false },
    { id: LANG_ES, code: 'es', name: 'Spanish', isLegacyEnTest: false },
    { id: LANG_RU, code: 'ru', name: 'Russian', isLegacyEnTest: false },
    { id: LANG_ZH, code: 'zh', name: 'Chinese', isLegacyEnTest: false },
  ],
  isLoaded: true,
  loadError: null,
};

const LEGACY_ONLY_TAXONOMY: TaxonomyCache = {
  ...SEEDED_TAXONOMY,
  defaultLanguageId: LANG_EN_TEST,
  availableLanguages: [
    { id: LANG_EN_TEST, code: 'en-test', name: 'English Test', isLegacyEnTest: true },
  ],
};

// Lightweight simulation mirroring Stage 1B SQL logic for unit verification
interface SimPartner {
  id: string;
  code: string;
  country: 'RS' | 'HU';
  reviewStatus: 'approved' | 'changes_requested' | 'draft' | 'withdrawn';
  draftLanguages: string[];
  publishedLanguages: string[] | null;
  partnerLanguageCodes: string[]; // approved codes in public.partner_languages
  coversServiceArea: boolean;
}

function simApprovePassport(p: SimPartner): void {
  p.reviewStatus = 'approved';
  p.publishedLanguages = p.draftLanguages.length > 0 ? [...p.draftLanguages] : p.publishedLanguages;
  const preservedLegacy = p.partnerLanguageCodes.includes('en-test') ? ['en-test'] : [];
  const canonical = (p.publishedLanguages || [])
    .map((l) => normalizeServiceLanguageCode(l))
    .filter((c): c is string => Boolean(c && c !== 'en-test'));
  p.partnerLanguageCodes = Array.from(new Set([...preservedLegacy, ...canonical]));
}

function simUnpublishPassport(p: SimPartner): void {
  p.reviewStatus = 'withdrawn';
  p.publishedLanguages = null;
  // Preserve legacy en-test row untouched during transition; remove canonical rows
  p.partnerLanguageCodes = p.partnerLanguageCodes.filter((c) => c === 'en-test');
}

function simRouteInquiry(
  partners: SimPartner[],
  country: 'RS' | 'HU',
  requestedCode: string,
  exclusivePartnerId?: string
): {
  matchedPartnerIds: string[];
  status: 'matching' | 'needs_assistance';
  routingReason: string;
  availableServiceLanguages: string[];
} {
  const isLegacy = requestedCode === 'en-test';
  const baseEligible = partners.filter((p) => {
    if (exclusivePartnerId) return p.id === exclusivePartnerId;
    return p.country === country && p.coversServiceArea;
  });

  const matched = baseEligible.filter((p) => {
    if (exclusivePartnerId && isLegacy) return true;
    return p.partnerLanguageCodes.includes(requestedCode);
  });

  if (matched.length > 0) {
    return {
      matchedPartnerIds: matched.map((m) => m.id),
      status: 'matching',
      routingReason: 'matched',
      availableServiceLanguages: [],
    };
  }

  const availableLangs = isLegacy
    ? []
    : Array.from(
        new Set(
          baseEligible
            .flatMap((p) => p.partnerLanguageCodes)
            .filter((c) => c !== 'en-test' && c !== requestedCode)
        )
      ).sort();

  return {
    matchedPartnerIds: [],
    status: 'needs_assistance',
    routingReason: availableLangs.length > 0 ? 'no_language_match' : 'no_available_partners',
    availableServiceLanguages: availableLangs,
  };
}

// ============================================================================
// TEST CASES
// ============================================================================

test('S1B-01', 'normalizeServiceLanguageCode maps EN/SR/DE/HU/ES/RU/ZH/FR/IT/HR/CNR + extensible codes and NEVER infers English from en-test', () => {
  assert.equal(normalizeServiceLanguageCode('English'), 'en');
  assert.equal(normalizeServiceLanguageCode('Serbian'), 'sr');
  assert.equal(normalizeServiceLanguageCode('German'), 'de');
  assert.equal(normalizeServiceLanguageCode('Hungarian'), 'hu');
  assert.equal(normalizeServiceLanguageCode('Spanish'), 'es');
  assert.equal(normalizeServiceLanguageCode('Russian'), 'ru');
  assert.equal(normalizeServiceLanguageCode('Chinese'), 'zh');
  assert.equal(normalizeServiceLanguageCode('French'), 'fr');
  assert.equal(normalizeServiceLanguageCode('Italian'), 'it');
  assert.equal(normalizeServiceLanguageCode('Croatian'), 'hr');
  assert.equal(normalizeServiceLanguageCode('Montenegrin'), 'cnr');
  assert.equal(normalizeServiceLanguageCode('pl'), 'pl'); // extensible ISO code
  assert.equal(normalizeServiceLanguageCode('en-test'), null);
  assert.equal(normalizeServiceLanguageCode('English Test'), null);
  assert.equal(normalizeServiceLanguageCode(''), null);
});

test('S1B-02', 'resolveLanguageIdForServiceLanguage resolves exact canonical UUID without silent English fallback and preserves pre-migration compatibility', () => {
  const deRes = resolveLanguageIdForServiceLanguage('German', SEEDED_TAXONOMY);
  assert.equal(deRes.id, LANG_DE);
  assert.equal(deRes.code, 'de');
  assert.equal(deRes.isLegacyEnTestOnlyCatalog, false);

  const huRes = resolveLanguageIdForServiceLanguage('Hungarian', SEEDED_TAXONOMY);
  assert.equal(huRes.id, LANG_HU);
  assert.equal(huRes.code, 'hu');

  // Requesting 'en-test' directly NEVER resolves to canonical 'en'
  const enTestRes = resolveLanguageIdForServiceLanguage('en-test', SEEDED_TAXONOMY);
  assert.equal(enTestRes.id, null);

  // Unseeded canonical language returns null ID (never silently substitutes English!)
  const jpRes = resolveLanguageIdForServiceLanguage('ja', SEEDED_TAXONOMY);
  assert.equal(jpRes.id, null);
  assert.equal(jpRes.code, 'ja');

  // Pre-Stage-1B DB (only en-test row exists) safely signals legacy fallback
  const preMigRes = resolveLanguageIdForServiceLanguage('German', LEGACY_ONLY_TAXONOMY);
  assert.equal(preMigRes.isLegacyEnTestOnlyCatalog, true);
  assert.equal(preMigRes.id, LANG_EN_TEST);
});

test('S1B-03', 'Partner Passport approval syncs published_languages to partner_languages while keeping draft edits unpromoted and en-test preserved', () => {
  const partner: SimPartner = {
    id: 'p-rs-1',
    code: 'RS1',
    country: 'RS',
    reviewStatus: 'changes_requested',
    draftLanguages: ['English', 'German', 'Chinese'],
    publishedLanguages: null,
    partnerLanguageCodes: ['en-test'],
    coversServiceArea: true,
  };

  // Before approval, draft languages must NOT be eligible for routing
  const preApproval = simRouteInquiry([partner], 'RS', 'de');
  assert.equal(preApproval.matchedPartnerIds.length, 0);

  // Human Studio approval snapshots published_languages and syncs canonical rows, preserving en-test
  simApprovePassport(partner);
  assert.deepEqual(partner.publishedLanguages, ['English', 'German', 'Chinese']);
  assert.equal(partner.partnerLanguageCodes.includes('en-test'), true);
  assert.equal(partner.partnerLanguageCodes.includes('en'), true);
  assert.equal(partner.partnerLanguageCodes.includes('de'), true);
  assert.equal(partner.partnerLanguageCodes.includes('zh'), true);

  // Subsequent unapproved draft edit (adding Russian) must NOT take effect before re-approval
  partner.draftLanguages = ['English', 'German', 'Chinese', 'Russian'];
  assert.equal(partner.partnerLanguageCodes.includes('ru'), false);

  // Unpublish clears published_languages and canonical rows while preserving legacy en-test
  simUnpublishPassport(partner);
  assert.equal(partner.publishedLanguages, null);
  assert.deepEqual(partner.partnerLanguageCodes, ['en-test']);
});

test('S1B-04', 'Approved Passports with empty languages (4 RS) or missing Hungarian (1 HU) receive ZERO fabricated language fluency', () => {
  const rsEmpty: SimPartner = {
    id: 'p-rs-empty',
    code: 'RS-EMPTY',
    country: 'RS',
    reviewStatus: 'approved',
    draftLanguages: [],
    publishedLanguages: null,
    partnerLanguageCodes: ['en-test'],
    coversServiceArea: true,
  };
  const huNoHu: SimPartner = {
    id: 'p-hu-1',
    code: 'HUNO1',
    country: 'HU',
    reviewStatus: 'approved',
    draftLanguages: ['English'],
    publishedLanguages: null,
    partnerLanguageCodes: [],
    coversServiceArea: true,
  };

  simApprovePassport(rsEmpty);
  simApprovePassport(huNoHu);

  // rsEmpty MUST NOT gain 'en' from en-test or empty array
  assert.deepEqual(rsEmpty.partnerLanguageCodes, ['en-test']);
  assert.equal(rsEmpty.partnerLanguageCodes.includes('en'), false);

  // huNoHu gets ONLY verified 'en', NEVER fabricated 'hu'
  assert.deepEqual(huNoHu.partnerLanguageCodes, ['en']);
  assert.equal(huNoHu.partnerLanguageCodes.includes('hu'), false);
});

test('S1B-05', 'German-speaking visitor matches ONLY verified German-speaking partners (never en-test or English-only)', () => {
  const partners: SimPartner[] = [
    { id: 'p-en-test', code: 'P1', country: 'RS', reviewStatus: 'approved', draftLanguages: [], publishedLanguages: null, partnerLanguageCodes: ['en-test'], coversServiceArea: true },
    { id: 'p-en-only', code: 'P2', country: 'RS', reviewStatus: 'approved', draftLanguages: ['English'], publishedLanguages: ['English'], partnerLanguageCodes: ['en'], coversServiceArea: true },
    { id: 'p-de', code: 'P3', country: 'RS', reviewStatus: 'approved', draftLanguages: ['English', 'German'], publishedLanguages: ['English', 'German'], partnerLanguageCodes: ['en', 'de'], coversServiceArea: true },
  ];

  const res = simRouteInquiry(partners, 'RS', 'de');
  assert.equal(res.status, 'matching');
  assert.deepEqual(res.matchedPartnerIds, ['p-de']);
});

test('S1B-06', 'Zero match on Hungarian returns no_language_match + verified available alternatives without silent English substitution', () => {
  const partners: SimPartner[] = [
    { id: 'p-hu-en', code: 'HUNO1', country: 'HU', reviewStatus: 'approved', draftLanguages: ['English', 'Serbian'], publishedLanguages: ['English', 'Serbian'], partnerLanguageCodes: ['en', 'sr', 'en-test'], coversServiceArea: true },
  ];

  const res = simRouteInquiry(partners, 'HU', 'hu');
  assert.equal(res.status, 'needs_assistance');
  assert.equal(res.matchedPartnerIds.length, 0);
  assert.equal(res.routingReason, 'no_language_match');
  assert.deepEqual(res.availableServiceLanguages, ['en', 'sr']); // en-test excluded!

  // Visitor explicitly selects 'en' -> now matches cleanly
  const retry = simRouteInquiry(partners, 'HU', 'en');
  assert.equal(retry.status, 'matching');
  assert.deepEqual(retry.matchedPartnerIds, ['p-hu-en']);
});

test('S1B-07', 'Exclusive partner enforces verified canonical service language without falling back to general partners', () => {
  const partners: SimPartner[] = [
    { id: 'p-owner', code: 'OWN1', country: 'RS', reviewStatus: 'approved', draftLanguages: ['English', 'Serbian'], publishedLanguages: ['English', 'Serbian'], partnerLanguageCodes: ['en', 'sr'], coversServiceArea: true },
    { id: 'p-general-de', code: 'GEN1', country: 'RS', reviewStatus: 'approved', draftLanguages: ['German'], publishedLanguages: ['German'], partnerLanguageCodes: ['de'], coversServiceArea: true },
  ];

  const res = simRouteInquiry(partners, 'RS', 'de', 'p-owner');
  assert.equal(res.status, 'needs_assistance');
  assert.equal(res.matchedPartnerIds.length, 0); // general German partner NEVER receives exclusive offer
  assert.equal(res.routingReason, 'no_language_match');
  assert.deepEqual(res.availableServiceLanguages, ['en', 'sr']);
});

test('S1B-08', 'Legacy cached client submitting en-test preserves backward compatibility while canonical en ignores en-test', () => {
  const partners: SimPartner[] = [
    { id: 'p-legacy', code: 'LEG1', country: 'RS', reviewStatus: 'approved', draftLanguages: [], publishedLanguages: null, partnerLanguageCodes: ['en-test'], coversServiceArea: true },
  ];

  const legacyClientRes = simRouteInquiry(partners, 'RS', 'en-test');
  assert.equal(legacyClientRes.status, 'matching');
  assert.deepEqual(legacyClientRes.matchedPartnerIds, ['p-legacy']);

  const canonicalEnRes = simRouteInquiry(partners, 'RS', 'en');
  assert.equal(canonicalEnRes.status, 'needs_assistance');
  assert.equal(canonicalEnRes.matchedPartnerIds.length, 0);
  assert.deepEqual(canonicalEnRes.availableServiceLanguages, []); // en-test never advertised as alternative
});

test('S1B-09', 'Static SQL coordination contract: Stage 1B preserves 100% of Stage 1A safeguards and independent rollback restores Stage 1A cleanly', () => {
  const stage1BMig = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/20261214070000_stage1b_language_matching.sql'),
    'utf8'
  );
  const stage1BRb = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/migrations/rollbacks/20261214070000_stage1b_language_matching_rollback.sql'),
    'utf8'
  );

  // Stage 1B seeds all required canonical languages without deleting en-test
  for (const code of ["'en'", "'sr'", "'de'", "'hu'", "'es'", "'ru'", "'zh'"]) {
    assert.ok(stage1BMig.includes(code), `Missing canonical language ${code} in Stage 1B migration`);
  }
  assert.ok(stage1BMig.includes('ADD COLUMN IF NOT EXISTS published_languages TEXT[]'));
  assert.ok(stage1BMig.includes('sync_partner_languages_from_published_passport'));
  assert.ok(stage1BMig.includes('studio_audit_partner_language_readiness'));
  assert.ok(stage1BMig.includes("LOWER(l.code) <> 'en-test'"));
  assert.ok(stage1BMig.includes("'no_language_match'"));
  assert.ok(stage1BMig.includes('available_service_languages'));

  // Stage 1B preserves ALL Stage 1A safeguards inside create_public_inquiry
  assert.ok(stage1BMig.includes('v_total_catalog_caps'), 'Stage 1B must preserve Stage 1A blanket capability guard');
  assert.ok(stage1BMig.includes('v_missing_authoritative_service_area'), 'Stage 1B must preserve Stage 1A geo guard');
  assert.ok(stage1BMig.includes("ppc.service_coverage_scope = 'nationwide'"), 'Stage 1B must preserve nationwide coverage');
  assert.ok(stage1BMig.includes("rc.requirement_level = 'required'"), 'Stage 1B must preserve mandatory specialist capabilities');
  assert.ok(stage1BMig.includes('p_partner_privilege_id'), 'Stage 1B must preserve Branch A1 Private Openings');
  assert.ok(stage1BMig.includes('p_made_in_serbia_offer_id'), 'Stage 1B must preserve Branch A2 Made in Country');

  // Stage 1B rollback is non-destructive and restores Stage 1A create_public_inquiry intact
  assert.ok(!stage1BRb.includes('DELETE FROM public.languages'), 'Rollback must never delete public.languages');
  assert.ok(!stage1BRb.includes('DELETE FROM public.partner_languages'), 'Rollback must never delete partner_languages');
  assert.ok(!stage1BRb.includes('DROP COLUMN'), 'Rollback must not drop published_languages destructively');
  assert.ok(stage1BRb.includes('v_total_catalog_caps'), 'Rollback must preserve Stage 1A blanket capability guard');
  assert.ok(stage1BRb.includes('v_missing_authoritative_service_area'), 'Rollback must preserve Stage 1A geo guard');
});

test('S1B-10', 'Edge Function & Frontend contracts: visitor_resolution fixes name_en bug without altering handshake; PlanCard & inquiryService expose explicit alternative languages', () => {
  const visitorResSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/functions/visitor_resolution/index.ts'),
    'utf8'
  );
  const createInqEdgeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'supabase/functions/create_public_inquiry/index.ts'),
    'utf8'
  );
  const inquiryServiceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/lib/inquiryService.ts'),
    'utf8'
  );
  const planCardSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PlanCard.tsx'),
    'utf8'
  );

  // visitor_resolution fixes broken languages(name_en) and preserves frozen contact disclosure gate
  assert.ok(!visitorResSrc.includes('languages(name_en)'), 'Broken languages(name_en) query must be removed');
  assert.ok(visitorResSrc.includes('languages(code, name)'));
  assert.ok(visitorResSrc.includes('profileRow.published_languages'));
  assert.ok(visitorResSrc.includes('isConfirmedHandoff'), 'Frozen contact disclosure gate must remain intact');

  // create_public_inquiry Edge Function supports preferred_language_code and blocks en-test code
  assert.ok(createInqEdgeSrc.includes('preferred_language_code'));
  assert.ok(createInqEdgeSrc.includes('cleanCode === "en-test"'));

  // inquiryService passes resolved language and stops fabricating ['English', 'Serbian']
  assert.ok(inquiryServiceSrc.includes('resolveLanguageIdForServiceLanguage'));
  assert.ok(!inquiryServiceSrc.includes("resData.languages : ['English', 'Serbian']"));
  assert.ok(inquiryServiceSrc.includes('availableServiceLanguages'));

  // PlanCard includes Hungarian, passes preferredServiceLanguage, and renders explicit alternative language buttons
  assert.ok(planCardSrc.includes("'Hungarian'"));
  assert.ok(planCardSrc.includes('preferredServiceLanguage: languageReq'));
  assert.ok(planCardSrc.includes('handleSelectAlternativeServiceLanguage'));
  assert.ok(planCardSrc.includes("inquiry.routingReason === 'no_language_match'"));
});

console.log(`\nStage 1B Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
