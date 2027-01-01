/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Intelligence — Phase 1 Verification Suite
 * Governance Version 1.3
 *
 * Covers:
 *   1. Feature flag default-OFF behavior.
 *   2. Fail-closed client authority resolver (Global Creator vs Country Super Admin vs denied roles).
 *   3. CSV formula-injection neutralization and non-PII export headers.
 *   4. Static SQL migration & rollback contract assertions (least privilege, empty search_path, zero DDL/writes).
 *   5. Simulated in-memory PostgreSQL (PGlite) execution of the ACTUAL Phase 1 SQL migration + rollback,
 *      verifying RBAC enforcement, unique counting, counter_by_visitor exclusion, converted PR separation,
 *      original PR proposal SLA, canceled/closed/expired separation, ZZ/synthetic/mismatch exclusion,
 *      avg/median/buckets/daily trend math, and clean rollback.
 *
 * NOTE: PGlite tests are SIMULATED local PostgreSQL verification — NOT live Supabase staging verification.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import {
  buildIntelligenceCsv,
  escapeCsvCell,
  formatDurationMinutes,
  formatTrendDateLabel,
  isIntelligencePhase1Enabled,
  resolveIntelligenceAuthority,
} from '../lib/studioIntelligenceService';
import type {
  StudioCountryAccessEntry,
  StudioCountryScopeResult,
} from '../lib/studioCountryScopeService';

const MIGRATION_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/20261231140000_intelligence_phase1_aggregate_rpcs.sql'
);
const ROLLBACK_PATH = path.resolve(
  process.cwd(),
  'supabase/migrations/rollbacks/20261231140000_intelligence_phase1_aggregate_rpcs_rollback.sql'
);
const VITE_CONFIG_PATH = path.resolve(process.cwd(), 'vite.config.ts');
const STUDIO_LAYOUT_PATH = path.resolve(process.cwd(), 'src/components/studio/StudioLayout.tsx');
const STUDIO_SIDEBAR_PATH = path.resolve(process.cwd(), 'src/components/studio/StudioSidebar.tsx');

function makeEntry(overrides: Partial<StudioCountryAccessEntry>): StudioCountryAccessEntry {
  return {
    countryCode: 'RS',
    slug: 'serbia',
    nameEn: 'Serbia',
    publicLaunchStatus: 'LIVE',
    allowFranchiseDirectPublish: false,
    isTestCountry: false,
    canPublishPublic: true,
    assignedRole: 'curator',
    isCountrySuperAdmin: false,
    ...overrides,
  };
}

function makeScope(overrides: Partial<StudioCountryScopeResult>): StudioCountryScopeResult {
  return {
    authenticated: true,
    isSuperAdmin: false,
    isCreator: false,
    allowedCountries: [makeEntry({})],
    source: 'supabase',
    migrationPending: false,
    ...overrides,
  };
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

async function run() {
  console.log('=== IDEMO Intelligence Phase 1 — Access, Contracts & Metrics Suite ===\n');

  // --------------------------------------------------------------------------
  // 1. Feature Flag Default-OFF
  // --------------------------------------------------------------------------
  await test('INT-01: Feature flag defaults strictly to OFF', () => {
    assert.equal(isIntelligencePhase1Enabled(undefined), false);
    assert.equal(isIntelligencePhase1Enabled(null), false);
    assert.equal(isIntelligencePhase1Enabled(''), false);
    assert.equal(isIntelligencePhase1Enabled('false'), false);
    assert.equal(isIntelligencePhase1Enabled('1'), false);
    assert.equal(isIntelligencePhase1Enabled(false), false);
    assert.equal(isIntelligencePhase1Enabled('true'), true);
    assert.equal(isIntelligencePhase1Enabled(' TRUE '), true);
    assert.equal(isIntelligencePhase1Enabled(true), true);
  });

  // --------------------------------------------------------------------------
  // 2. Fail-Closed Authority Resolver
  // --------------------------------------------------------------------------
  await test('INT-02: Global Creator gets worldwide access & Countries tab', () => {
    const auth = resolveIntelligenceAuthority({
      countryScope: makeScope({
        isCreator: true,
        isSuperAdmin: true,
        allowedCountries: [
          makeEntry({ countryCode: 'RS', slug: 'serbia', nameEn: 'Serbia' }),
          makeEntry({ countryCode: 'ME', slug: 'montenegro', nameEn: 'Montenegro' }),
          makeEntry({ countryCode: 'ZZ', slug: 'serbia', nameEn: 'Test ZZ', isTestCountry: true }),
        ],
      }),
      activeCountryCode: 'RS',
    });
    assert.equal(auth.canAccess, true);
    assert.equal(auth.canViewGlobal, true);
    assert.equal(auth.canViewCountriesTab, true);
    assert.equal(auth.lockedCountryCode, null);
    assert.deepEqual(
      auth.selectableCountries.map((c) => c.countryCode),
      ['RS', 'ME']
    );
  });

  await test('INT-03: Country Super Admin locked strictly to own non-test country', () => {
    const rsEntry = makeEntry({
      countryCode: 'RS',
      slug: 'serbia',
      nameEn: 'Serbia',
      assignedRole: 'country_super_admin',
      isCountrySuperAdmin: true,
    });
    const auth = resolveIntelligenceAuthority({
      countryScope: makeScope({
        isCreator: false,
        isSuperAdmin: false,
        allowedCountries: [rsEntry],
      }),
      activeCountryCode: 'RS',
      activeCountryAccess: rsEntry,
    });
    assert.equal(auth.canAccess, true);
    assert.equal(auth.canViewGlobal, false);
    assert.equal(auth.canViewCountriesTab, false);
    assert.equal(auth.lockedCountryCode, 'RS');
    assert.deepEqual(auth.selectableCountries, [{ countryCode: 'RS', nameEn: 'Serbia' }]);
  });

  await test('INT-04: Generic Super Admin, Editor/Curator, local_fallback, unauthenticated, and ZZ fail closed', () => {
    // Generic Super Admin without isCreator and without isCountrySuperAdmin
    assert.equal(
      resolveIntelligenceAuthority({
        countryScope: makeScope({
          isCreator: false,
          isSuperAdmin: true,
          allowedCountries: [makeEntry({ assignedRole: 'super_admin', isCountrySuperAdmin: false })],
        }),
        activeCountryCode: 'RS',
      }).canAccess,
      false
    );

    // Curator / Editor / Partner Manager / Translator / Release Manager
    for (const role of ['curator', 'editorial_lead', 'partner_manager', 'translator', 'release_manager']) {
      assert.equal(
        resolveIntelligenceAuthority({
          countryScope: makeScope({
            allowedCountries: [makeEntry({ assignedRole: role, isCountrySuperAdmin: false })],
          }),
          activeCountryCode: 'RS',
        }).canAccess,
        false,
        `Role ${role} must be denied`
      );
    }

    // local_fallback source
    assert.equal(
      resolveIntelligenceAuthority({
        countryScope: makeScope({ source: 'local_fallback', isCreator: true }),
        activeCountryCode: 'RS',
      }).canAccess,
      false
    );

    // Unauthenticated
    assert.equal(
      resolveIntelligenceAuthority({
        countryScope: makeScope({ authenticated: false, isCreator: true }),
        activeCountryCode: 'RS',
      }).canAccess,
      false
    );

    // Test country ZZ even with isCountrySuperAdmin
    assert.equal(
      resolveIntelligenceAuthority({
        countryScope: makeScope({
          allowedCountries: [makeEntry({ countryCode: 'ZZ', isTestCountry: true, isCountrySuperAdmin: true })],
        }),
        activeCountryCode: 'ZZ',
      }).canAccess,
      false
    );
  });

  // --------------------------------------------------------------------------
  // 3. CSV Formula-Injection Neutralization & Non-PII Export
  // --------------------------------------------------------------------------
  await test('INT-05: CSV escapes formula injection and contains zero PII columns', () => {
    assert.equal(escapeCsvCell('=CMD()'), `"'=CMD()"`);
    assert.equal(escapeCsvCell('+1+1'), `"'+1+1"`);
    assert.equal(escapeCsvCell('-10'), `"'-10"`);
    assert.equal(escapeCsvCell('@SUM(A1)'), `"'@SUM(A1)"`);
    assert.equal(escapeCsvCell('Belgrade "Prime"'), '"Belgrade ""Prime"""');

    const csv = buildIntelligenceCsv({
      tab: 'partners',
      scopeLabel: 'RS',
      windowDays: 30,
      partners: {
        success: true,
        partners: [
          {
            partner_id: 'p-1',
            public_code: 'PTR-01',
            name: '=EvilPartner',
            country_code: 'RS',
            offers_count: 5,
            unique_inquiries_offered: 4,
            answered_offers: 4,
            declined_offers: 0,
            expired_offers: 1,
            withdrawn_offers: 0,
            not_selected_offers: 0,
            selected_offers: 2,
            response_rate_pct: 80,
            avg_first_reply_minutes: 9.5,
            median_first_reply_minutes: 8.0,
            pr_proposals_count: 1,
          },
        ],
      },
    });
    assert.ok(csv.includes(`"'=EvilPartner"`), 'Formula injection must be neutralized');
    const header = csv.split('\n')[0].toLowerCase();
    for (const forbidden of ['email', 'phone', 'visitor', 'token', 'notes', 'description']) {
      assert.ok(!header.includes(forbidden), `CSV header must not contain PII field: ${forbidden}`);
    }
  });

  await test('INT-05B: Duration formatting converts >=60 min to Xh YYm and keeps decimal minutes below 1h', () => {
    assert.equal(formatDurationMinutes(null), '—');
    assert.equal(formatDurationMinutes(undefined), '—');
    assert.equal(formatDurationMinutes(Number.NaN), '—');
    assert.equal(formatDurationMinutes(0.4), '< 1 min');
    assert.equal(formatDurationMinutes(1), '1 min');
    assert.equal(formatDurationMinutes(12), '12 min');
    assert.equal(formatDurationMinutes(14.5), '14.5 min');
    assert.equal(formatDurationMinutes(59.9), '59.9 min');
    assert.equal(formatDurationMinutes(60), '1h 00m');
    assert.equal(formatDurationMinutes(65.2), '1h 05m');
    assert.equal(formatDurationMinutes(303.4), '5h 03m');
    assert.equal(formatDurationMinutes(119.6), '2h 00m');
    assert.equal(formatTrendDateLabel('2026-12-31'), 'Dec 31');
    assert.equal(formatTrendDateLabel('2026-01-05'), 'Jan 5');
    assert.equal(formatTrendDateLabel('invalid'), 'invalid');
  });

  // --------------------------------------------------------------------------
  // 4. Static SQL, Rollback & Bundle-Isolation Contracts
  // --------------------------------------------------------------------------
  await test('INT-06: Migration & rollback SQL satisfy strict Phase 1 governance contracts', () => {
    const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    const rollback = fs.readFileSync(ROLLBACK_PATH, 'utf8');
    const nonCommentSql = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');

    const expectedRpcs = [
      'idemo_intelligence_get_overview_secure',
      'idemo_intelligence_get_inquiries_breakdown_secure',
      'idemo_intelligence_get_partners_performance_secure',
      'idemo_intelligence_get_countries_performance_secure',
    ];
    for (const rpc of expectedRpcs) {
      assert.ok(sql.includes(`CREATE OR REPLACE FUNCTION public.${rpc}(`), `Missing RPC ${rpc}`);
      assert.ok(rollback.includes(`DROP FUNCTION IF EXISTS public.${rpc}(`), `Rollback missing ${rpc}`);
      assert.ok(
        sql.includes(`REVOKE ALL ON FUNCTION public.${rpc}(`),
        `Missing REVOKE ALL on ${rpc}`
      );
    }

    assert.equal((nonCommentSql.match(/SECURITY DEFINER/g) || []).length, 4);
    assert.equal((nonCommentSql.match(/SET search_path = ''/g) || []).length, 4);
    assert.equal((nonCommentSql.match(/FROM PUBLIC, anon, service_role;/g) || []).length, 4);
    assert.equal((nonCommentSql.match(/TO authenticated;/g) || []).length, 4);
    assert.ok(!nonCommentSql.includes('v_is_service'), 'Must NEVER include service_role RBAC bypass');
    assert.ok(!/GRANT\s+EXECUTE[^;]*service_role/i.test(nonCommentSql), 'Must NEVER grant EXECUTE to service_role');
    assert.ok(nonCommentSql.includes('idemo_internal.user_is_creator(v_uid)'));
    assert.ok(nonCommentSql.includes('idemo_internal.user_is_country_super_admin(v_uid, v_target_cc)'));
    assert.ok(!nonCommentSql.includes('idemo_is_super_admin'), 'Must NEVER use legacy JWT helper');
    assert.ok(!nonCommentSql.includes('counter_by_visitor'), 'Must use strict allowlist only');
    assert.ok(nonCommentSql.includes("i.inquiry_domain::TEXT <> 'personal_request'"));
    assert.ok(nonCommentSql.includes("intelligence_phase1_enabled"));
    assert.ok(
      nonCommentSql.includes("PREFLIGHT_FAILED: One or more target Intelligence RPC signatures already exist."),
      'Preflight must reject pre-existing target RPC signatures'
    );
    assert.ok(
      nonCommentSql.includes("AT TIME ZONE 'UTC'"),
      'All RPC windows must use explicit UTC calendar boundaries'
    );
    assert.equal((nonCommentSql.match(/AND \(NOT io\.has_expired_match OR io\.has_active_offer\)/g) || []).length, 2);
    assert.equal((nonCommentSql.match(/AND NOT io\.has_active_offer/g) || []).length, 2);
    assert.equal((nonCommentSql.match(/\bp\.is_onboarding_template IS FALSE\b/g) || []).length, 9);
    assert.equal((nonCommentSql.match(/\bp_exp\.is_onboarding_template IS FALSE\b/g) || []).length, 2);
    assert.equal((nonCommentSql.match(/\bp_act\.is_onboarding_template IS FALSE\b/g) || []).length, 2);
    assert.equal((nonCommentSql.match(/m_act\.expires_at > pg_catalog\.now\(\)/g) || []).length, 2);
    assert.equal((nonCommentSql.match(/m_act\.expires_at > pg_catalog\.timezone\(/g) || []).length, 0);

    // Zero DDL/index/write statements outside comments
    for (const forbidden of [/\bCREATE\s+TABLE\b/i, /\bALTER\s+TABLE\b/i, /\bCREATE\s+INDEX\b/i, /\bINSERT\s+INTO\b/i, /\bUPDATE\s+public\./i, /\bDELETE\s+FROM\b/i]) {
      assert.ok(!forbidden.test(nonCommentSql), `Phase 1 migration must not contain ${forbidden}`);
    }
  });

  await test('INT-07: Lazy loading, default-OFF UI wiring & SW precache exclusion verified in source', () => {
    const viteCfg = fs.readFileSync(VITE_CONFIG_PATH, 'utf8');
    const layoutSrc = fs.readFileSync(STUDIO_LAYOUT_PATH, 'utf8');
    const sidebarSrc = fs.readFileSync(STUDIO_SIDEBAR_PATH, 'utf8');

    assert.ok(
      /NON_TRAVELER_LAZY_CHUNK_RE[\s\S]*StudioIntelligence/.test(viteCfg),
      'StudioIntelligence must be excluded from traveler SW precache'
    );
    assert.ok(
      layoutSrc.includes("React.lazy(() =>") && layoutSrc.includes("import('./StudioIntelligence')"),
      'StudioIntelligence must be lazy-loaded in StudioLayout'
    );
    assert.ok(
      layoutSrc.includes('isIntelligencePhase1Enabled()'),
      'StudioLayout must gate Intelligence behind isIntelligencePhase1Enabled()'
    );
    assert.ok(
      sidebarSrc.includes("if (item.id === 'intelligence' && !canAccessIntelligence)"),
      'StudioSidebar must hide Intelligence unless canAccessIntelligence is true'
    );
    const serviceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/lib/studioIntelligenceService.ts'),
      'utf8'
    );
    assert.ok(
      serviceSrc.includes('import.meta.env.VITE_IDEMO_INTELLIGENCE_ENABLED'),
      'isIntelligencePhase1Enabled must reference literal import.meta.env.VITE_IDEMO_INTELLIGENCE_ENABLED for Vite replacement'
    );
    assert.ok(
      !serviceSrc.includes('import.meta as any)?.env') && !serviceSrc.includes('import.meta?.env'),
      'Must not optional-chain import.meta.env (breaks Vite 6 env injection)'
    );
  });

  // --------------------------------------------------------------------------
  // 5. Simulated PostgreSQL (PGlite) Execution of Actual Phase 1 SQL + Rollback
  // --------------------------------------------------------------------------
  const db = new PGlite();
  try {
    await db.exec(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
      END $$;

      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE SCHEMA IF NOT EXISTS idemo_internal;

      CREATE OR REPLACE FUNCTION auth.uid() RETURNS UUID LANGUAGE sql STABLE AS $$
        SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
      $$;
      CREATE OR REPLACE FUNCTION auth.role() RETURNS TEXT LANGUAGE sql STABLE AS $$
        SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), 'anon');
      $$;

      CREATE TABLE public.system_settings (
        key VARCHAR(255) PRIMARY KEY,
        value TEXT NOT NULL,
        description TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE TABLE public.countries (
        code VARCHAR(8) PRIMARY KEY,
        name_en TEXT NOT NULL,
        public_launch_status TEXT NOT NULL DEFAULT 'LIVE',
        is_test_country BOOLEAN NOT NULL DEFAULT FALSE
      );
      CREATE TABLE public.creator_authority_registry (
        user_id UUID PRIMARY KEY,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      );
      CREATE TABLE public.studio_country_access (
        user_id UUID NOT NULL,
        country_code VARCHAR(8) NOT NULL,
        role TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE
      );
      CREATE TABLE public.recommendations (
        id TEXT PRIMARY KEY,
        country_code VARCHAR(8) NOT NULL
      );
      CREATE TABLE public.service_areas (
        id TEXT PRIMARY KEY,
        country_code VARCHAR(8) NOT NULL
      );
      CREATE TABLE public.partners (
        id UUID PRIMARY KEY,
        public_code TEXT,
        name TEXT NOT NULL,
        country_code VARCHAR(8) NOT NULL,
        is_onboarding_template BOOLEAN NOT NULL DEFAULT FALSE
      );

      CREATE TYPE public.inquiry_status AS ENUM (
        'new','matching','awaiting_visitor','confirmed','in_progress','completed','canceled','needs_assistance','closed'
      );
      CREATE TYPE public.match_status AS ENUM (
        'offered','viewed','accepted','declined','expired','withdrawn','not_selected','selected'
      );
      CREATE TYPE public.response_type AS ENUM (
        'accept_as_requested','propose_alternative','counter_by_visitor'
      );

      CREATE TABLE public.inquiries (
        id UUID PRIMARY KEY,
        public_reference_code TEXT,
        inquiry_domain TEXT NOT NULL DEFAULT 'guide',
        country_code VARCHAR(8),
        recommendation_id TEXT,
        service_area_id TEXT,
        status public.inquiry_status NOT NULL,
        visitor_notes TEXT,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE public.inquiry_matches (
        id UUID PRIMARY KEY,
        inquiry_id UUID NOT NULL,
        partner_id UUID NOT NULL,
        status public.match_status NOT NULL,
        offered_at TIMESTAMPTZ NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE public.partner_responses (
        id UUID PRIMARY KEY,
        match_id UUID UNIQUE NOT NULL,
        response_type public.response_type NOT NULL,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE public.personal_requests (
        id UUID PRIMARY KEY,
        public_reference_code TEXT,
        country_code VARCHAR(8),
        status TEXT NOT NULL,
        description TEXT,
        created_at TIMESTAMPTZ NOT NULL
      );
      CREATE TABLE public.personal_request_proposals (
        id UUID PRIMARY KEY,
        personal_request_id UUID NOT NULL,
        partner_id UUID NOT NULL,
        response_type public.response_type NOT NULL,
        created_at TIMESTAMPTZ NOT NULL
      );

      CREATE OR REPLACE FUNCTION idemo_internal.user_is_creator(p_uid UUID)
      RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
        SELECT EXISTS (SELECT 1 FROM public.creator_authority_registry WHERE user_id = p_uid AND is_active = TRUE);
      $$;
      CREATE OR REPLACE FUNCTION idemo_internal.user_is_country_super_admin(p_uid UUID, p_cc TEXT)
      RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER AS $$
        SELECT EXISTS (
          SELECT 1 FROM public.studio_country_access
          WHERE user_id = p_uid
            AND UPPER(country_code) = UPPER(p_cc)
            AND role = 'country_super_admin'
            AND is_active = TRUE
        );
      $$;
    `);

    // Apply the ACTUAL Phase 1 migration SQL verbatim
    const migrationSql = fs.readFileSync(MIGRATION_PATH, 'utf8');
    await db.exec(migrationSql);

    // Seed users, countries & rich edge-case scenarios
    const CREATOR = '00000000-0000-0000-0000-000000000001';
    const CSA_RS = '00000000-0000-0000-0000-000000000002';
    const GENERIC_SA = '00000000-0000-0000-0000-000000000003';
    const CURATOR = '00000000-0000-0000-0000-000000000004';
    const P_RS_1 = '10000000-0000-0000-0000-000000000001';
    const P_RS_2 = '10000000-0000-0000-0000-000000000002';
    const P_ME_1 = '10000000-0000-0000-0000-000000000003';

    const nowMs = Date.now();
    const minsAgo = (m: number) => new Date(nowMs - m * 60_000).toISOString();
    const minsFromNow = (m: number) => new Date(nowMs + m * 60_000).toISOString();

    await db.exec(`
      INSERT INTO public.countries (code, name_en, public_launch_status, is_test_country) VALUES
        ('RS', 'Serbia', 'LIVE', FALSE),
        ('ME', 'Montenegro', 'STUDIO_DRAFT', FALSE),
        ('ZZ', 'Synthetic Testland', 'STUDIO_DRAFT', TRUE);

      INSERT INTO public.creator_authority_registry (user_id, is_active) VALUES ('${CREATOR}', TRUE);
      INSERT INTO public.studio_country_access (user_id, country_code, role, is_active) VALUES
        ('${CSA_RS}', 'RS', 'country_super_admin', TRUE),
        ('${GENERIC_SA}', 'RS', 'super_admin', TRUE),
        ('${CURATOR}', 'RS', 'curator', TRUE);

      INSERT INTO public.recommendations (id, country_code) VALUES
        ('rec-rs', 'RS'),
        ('rec-me', 'ME');
      INSERT INTO public.service_areas (id, country_code) VALUES
        ('sa-rs', 'RS'),
        ('sa-me', 'ME');
      INSERT INTO public.partners (id, public_code, name, country_code) VALUES
        ('${P_RS_1}', 'RS-P1', 'Danube Guides', 'RS'),
        ('${P_RS_2}', 'RS-P2', 'Belgrade Heritage', 'RS'),
        ('${P_ME_1}', 'ME-P1', 'Kotor Sail', 'ME');

      -- RS clean inquiry #1: TWO offers & TWO genuine responses (must count as 1 inquiry, 1 answered, first reply = 4 min)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000001', 'INQ-RS-001', 'guide', 'RS', 'rec-rs', 'sa-rs', 'confirmed', 'Hello', '${minsAgo(120)}');
      INSERT INTO public.inquiry_matches VALUES
        ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', '${P_RS_1}', 'selected', '${minsAgo(120)}', '${minsFromNow(30)}'),
        ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', '${P_RS_2}', 'not_selected', '${minsAgo(119)}', '${minsFromNow(30)}');
      INSERT INTO public.partner_responses VALUES
        ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'accept_as_requested', '${minsAgo(116)}'),
        ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'propose_alternative', '${minsAgo(100)}');

      -- RS clean inquiry #2: answered in 10 min (bucket 5-15)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000002', 'INQ-RS-002', 'wine', 'RS', 'rec-rs', 'sa-rs', 'awaiting_visitor', 'Wine', '${minsAgo(90)}');
      INSERT INTO public.inquiry_matches VALUES
        ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', '${P_RS_1}', 'accepted', '${minsAgo(90)}', '${minsFromNow(30)}');
      INSERT INTO public.partner_responses VALUES
        ('40000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', 'propose_alternative', '${minsAgo(80)}');

      -- RS clean inquiry #3: ONLY counter_by_visitor -> MUST NOT count as answered! Active awaiting_reply
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000003', 'INQ-RS-003', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Counter only', '${minsAgo(60)}');
      INSERT INTO public.inquiry_matches VALUES
        ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000003', '${P_RS_2}', 'offered', '${minsAgo(60)}', '${minsFromNow(30)}');
      INSERT INTO public.partner_responses VALUES
        ('40000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', 'counter_by_visitor', '${minsAgo(50)}');

      -- RS clean inquiry #4: canceled (excluded from response_rate_pct denominator)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000004', 'INQ-RS-004', 'guide', 'RS', 'rec-rs', 'sa-rs', 'canceled', 'Changed plans', '${minsAgo(45)}');

      -- RS clean inquiry #5: closed (excluded from response_rate_pct denominator)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000005', 'INQ-RS-005', 'guide', 'RS', 'rec-rs', 'sa-rs', 'closed', 'Closed', '${minsAgo(40)}');

      -- RS clean inquiry #6: expired match (unanswered, in response_rate denominator, counted in expired_count)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000006', 'INQ-RS-006', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Missed', '${minsAgo(180)}');
      INSERT INTO public.inquiry_matches VALUES
        ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000006', '${P_RS_1}', 'expired', '${minsAgo(180)}', '${minsAgo(150)}');

      -- Excluded rows (must NOT pollute KPIs; MUST surface in Creator data_quality)
      -- 1) Converted personal_request inside public.inquiries (0-min SLA trap)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000007', 'PR-CONV-001', 'personal_request', 'RS', NULL, NULL, 'confirmed', 'Converted', '${minsAgo(15)}');
      -- 2) ZZ test country inquiry
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000008', 'INQ-ZZ-001', 'guide', 'ZZ', NULL, NULL, 'new', 'Testland', '${minsAgo(15)}');
      -- 3) Synthetic smoke test inquiry
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000009', 'SMOKE-TEST-01', 'guide', 'RS', 'rec-rs', 'sa-rs', 'new', '[e2e test]', '${minsAgo(15)}');
      -- 4) Conflicting country (inquiry RS, recommendation ME)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000010', 'INQ-CONF-01', 'guide', 'RS', 'rec-me', 'sa-rs', 'new', 'Mismatch', '${minsAgo(15)}');

      -- ME clean inquiry #1: answered in 40 min (bucket >30)
      INSERT INTO public.inquiries VALUES
        ('20000000-0000-0000-0000-000000000011', 'INQ-ME-001', 'yacht', 'ME', 'rec-me', 'sa-me', 'confirmed', 'Bay sail', '${minsAgo(100)}');
      INSERT INTO public.inquiry_matches VALUES
        ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000011', '${P_ME_1}', 'selected', '${minsAgo(100)}', '${minsFromNow(30)}');
      INSERT INTO public.partner_responses VALUES
        ('40000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000006', 'accept_as_requested', '${minsAgo(60)}');

      -- Separate Personal Request (original proposal SLA = 20 min, NOT 0 min)
      INSERT INTO public.personal_requests VALUES
        ('50000000-0000-0000-0000-000000000001', 'PR-RS-001', 'RS', 'selected', 'Private vineyard day', '${minsAgo(100)}'),
        ('50000000-0000-0000-0000-000000000002', 'PR-RS-002', 'RS', 'open', 'Open request', '${minsAgo(50)}');
      INSERT INTO public.personal_request_proposals VALUES
        ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', '${P_RS_1}', 'propose_alternative', '${minsAgo(80)}'),
        ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', '${P_RS_2}', 'counter_by_visitor', '${minsAgo(40)}');
    `);

    const setCaller = async (uid: string | null, role: 'anon' | 'authenticated' | 'service_role') => {
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '${uid || ''}', false);`);
      await db.exec(`SELECT set_config('request.jwt.claim.role', '${role}', false);`);
    };

    const callRpc = async <T = any>(sqlText: string): Promise<T> => {
      const res = await db.query<{ res: T }>(sqlText);
      return res.rows[0].res;
    };

    // 5A: Default-OFF & invalid feature flag values block even Global Creator
    await test('INT-08 [SIMULATED PGlite]: Absent, false, empty, and invalid flag values fail closed', async () => {
      await setCaller(CREATOR, 'authenticated');
      const absent = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure(NULL, 30) AS res`);
      assert.equal(absent.success, false);
      assert.equal(absent.error, 'FEATURE_DISABLED');

      for (const badValue of ['false', '', '   ', 'yes']) {
        await db.query(
          `INSERT INTO public.system_settings (key, value, description)
           VALUES ('intelligence_phase1_enabled', $1, 'Simulated test flag')
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [badValue]
        );
        const out = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure(NULL, 30) AS res`);
        assert.equal(out.success, false, `Value "${badValue}" must fail closed`);
        assert.equal(out.error, 'FEATURE_DISABLED', `Value "${badValue}" must return FEATURE_DISABLED`);
      }

      // Enable feature flag for remaining simulated tests
      await db.exec(`
        UPDATE public.system_settings
        SET value = 'true', updated_at = NOW()
        WHERE key = 'intelligence_phase1_enabled';
      `);
    });

    // 5A-bis: Verify service_role lacks EXECUTE privilege and cannot bypass RBAC
    await test('INT-08B [SIMULATED PGlite]: service_role has no EXECUTE privilege and cannot bypass RBAC', async () => {
      const sigs = [
        'public.idemo_intelligence_get_overview_secure(text, integer)',
        'public.idemo_intelligence_get_inquiries_breakdown_secure(text, integer)',
        'public.idemo_intelligence_get_partners_performance_secure(text, integer)',
        'public.idemo_intelligence_get_countries_performance_secure(integer)',
      ];
      for (const sig of sigs) {
        const res = await db.query<{ sr: boolean; an: boolean; au: boolean }>(
          `SELECT
             has_function_privilege('service_role', $1, 'EXECUTE') AS sr,
             has_function_privilege('anon', $1, 'EXECUTE') AS an,
             has_function_privilege('authenticated', $1, 'EXECUTE') AS au`,
          [sig]
        );
        assert.equal(res.rows[0].sr, false, `service_role must NOT have EXECUTE on ${sig}`);
        assert.equal(res.rows[0].an, false, `anon must NOT have EXECUTE on ${sig}`);
        assert.equal(res.rows[0].au, true, `authenticated MUST have EXECUTE on ${sig}`);
      }

      // Confirm calling with auth.role() = 'service_role' and no uid still fails closed (no RBAC bypass)
      await setCaller(null, 'service_role');
      const noBypass = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure(NULL, 30) AS res`);
      assert.equal(noBypass.success, false);
      assert.equal(noBypass.error, 'UNAUTHORIZED');

      // Confirm SET ROLE service_role is denied at PostgreSQL privilege level
      await db.exec(`SET ROLE service_role;`);
      try {
        await assert.rejects(
          () => db.query(`SELECT public.idemo_intelligence_get_overview_secure(NULL, 30)`),
          /permission denied/i
        );
      } finally {
        await db.exec(`RESET ROLE;`);
      }
    });

    // 5B: RBAC fail-closed verification
    await test('INT-09 [SIMULATED PGlite]: Strict database-enforced RBAC across all 4 RPCs', async () => {
      // Unauthenticated
      await setCaller(null, 'authenticated');
      const unauth = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
      assert.equal(unauth.error, 'UNAUTHORIZED');

      // Generic Super Admin denied
      await setCaller(GENERIC_SA, 'authenticated');
      const gsa = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
      assert.equal(gsa.error, 'FORBIDDEN');

      // Curator denied
      await setCaller(CURATOR, 'authenticated');
      const cur = await callRpc(`SELECT public.idemo_intelligence_get_partners_performance_secure('RS', 30) AS res`);
      assert.equal(cur.error, 'FORBIDDEN');

      // RS Country Super Admin: allowed RS, denied ALL, denied ME, denied Countries, denied ZZ
      await setCaller(CSA_RS, 'authenticated');
      const rsOk = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
      assert.equal(rsOk.success, true);
      assert.equal(rsOk.data_quality, null, 'Discrepancy reporting must be Creator-only');

      const allDenied = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure(NULL, 30) AS res`);
      assert.equal(allDenied.error, 'FORBIDDEN');

      const meDenied = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('ME', 30) AS res`);
      assert.equal(meDenied.error, 'FORBIDDEN');

      const countriesDenied = await callRpc(`SELECT public.idemo_intelligence_get_countries_performance_secure(30) AS res`);
      assert.equal(countriesDenied.error, 'FORBIDDEN');

      const zzDenied = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('ZZ', 30) AS res`);
      assert.equal(zzDenied.error, 'INVALID_COUNTRY');

      // Invalid window rejected
      const badWin = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 14) AS res`);
      assert.equal(badWin.error, 'INVALID_WINDOW');
    });

    // 5C: Exact KPI math, exclusions, and Personal Requests separation (Global Creator)
    await test('INT-10 [SIMULATED PGlite]: Unique counting, allowlist, exclusions, PR SLA & Creator data_quality', async () => {
      await setCaller(CREATOR, 'authenticated');
      const ov = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
      assert.equal(ov.success, true);

      // RS clean inquiries: #1 (answered 4m), #2 (answered 10m), #3 (counter only + live offer -> awaiting), #4 (canceled), #5 (closed), #6 (expired, no active offer)
      assert.equal(ov.summary.inquiries_total, 6);
      assert.equal(ov.summary.answered_count, 2);
      assert.equal(ov.summary.awaiting_reply_count, 1); // #3 only (mutually exclusive from expired #6)
      assert.equal(ov.summary.active_offers_count, 1); // #3 has live offered match
      assert.equal(ov.summary.canceled_count, 1);
      assert.equal(ov.summary.closed_count, 1);
      assert.equal(ov.summary.expired_count, 1); // #6 only
      assert.equal(
        ov.summary.answered_count +
          ov.summary.awaiting_reply_count +
          ov.summary.canceled_count +
          ov.summary.closed_count +
          ov.summary.expired_count,
        ov.summary.inquiries_total
      );
      // Denominator = 6 - canceled(1) - closed(1) = 4; answered = 2 -> 50%
      assert.equal(Number(ov.summary.response_rate_pct), 50);
      // Avg of (4, 10) = 7.0; Median = 7.0
      assert.equal(Number(ov.summary.avg_first_reply_minutes), 7);
      assert.equal(Number(ov.summary.median_first_reply_minutes), 7);

      // Buckets
      assert.deepEqual(ov.reply_time_buckets, {
        under_5: 1,
        from_5_to_15: 1,
        from_15_to_30: 0,
        over_30: 0,
        answered_total: 2,
      });

      // Daily trend has 30 points and sums to 6 inquiries / 2 answered
      assert.equal(ov.daily_trend.length, 30);
      const sumInq = ov.daily_trend.reduce((acc: number, p: any) => acc + p.inquiries, 0);
      const sumAns = ov.daily_trend.reduce((acc: number, p: any) => acc + p.answered, 0);
      assert.equal(sumInq, 6);
      assert.equal(sumAns, 2);

      // Personal Requests separate with original proposal SLA (20 min) & counter_by_visitor excluded
      assert.equal(ov.personal_requests.requests_total, 2);
      assert.equal(ov.personal_requests.answered_count, 1);
      assert.equal(ov.personal_requests.awaiting_proposal_count, 1);
      assert.equal(Number(ov.personal_requests.response_rate_pct), 50);
      assert.equal(Number(ov.personal_requests.avg_first_proposal_minutes), 20);
      assert.equal(Number(ov.personal_requests.median_first_proposal_minutes), 20);

      // Creator-only data_quality counts excluded records in RS scope
      assert.equal(ov.data_quality.country_mismatch_count, 1);
      assert.equal(ov.data_quality.excluded_synthetic_count, 1);
      assert.equal(ov.data_quality.excluded_converted_personal_requests_count, 1);

      // Zero PII keys check
      const serialized = JSON.stringify(ov).toLowerCase();
      for (const pii of ['email', 'phone', 'visitor_name', 'visitor_notes', 'token']) {
        assert.ok(!serialized.includes(`"${pii}"`), `Unexpected PII key in RPC payload: ${pii}`);
      }
    });

    // 5D: Breakdown, Partners, and Global Countries RPCs
    await test('INT-11 [SIMULATED PGlite]: Breakdown, Partner offer/inquiry metrics & Countries comparison', async () => {
      await setCaller(CREATOR, 'authenticated');

      const bd = await callRpc(`SELECT public.idemo_intelligence_get_inquiries_breakdown_secure(NULL, 30) AS res`);
      assert.equal(bd.success, true);
      const domainTotal = bd.by_domain.reduce((s: number, d: any) => s + d.count, 0);
      assert.equal(domainTotal, 7); // 6 RS + 1 ME

      const partners = await callRpc(`SELECT public.idemo_intelligence_get_partners_performance_secure('RS', 30) AS res`);
      assert.equal(partners.success, true);
      const p1 = partners.partners.find((p: any) => p.public_code === 'RS-P1');
      assert.equal(p1.offers_count, 3);
      assert.equal(p1.unique_inquiries_offered, 3);
      assert.equal(p1.answered_offers, 2);
      assert.equal(p1.expired_offers, 1);
      assert.equal(p1.selected_offers, 1);
      assert.equal(p1.pr_proposals_count, 1);
      assert.equal(Number(p1.response_rate_pct), 66.7);

      const p2 = partners.partners.find((p: any) => p.public_code === 'RS-P2');
      assert.equal(p2.offers_count, 2);
      assert.equal(p2.answered_offers, 1); // counter_by_visitor on match #4 excluded!
      assert.equal(p2.pr_proposals_count, 0); // counter_by_visitor on PR excluded!

      const countries = await callRpc(`SELECT public.idemo_intelligence_get_countries_performance_secure(30) AS res`);
      assert.equal(countries.success, true);
      assert.deepEqual(
        countries.countries.map((c: any) => c.country_code),
        ['RS', 'ME'] // ZZ excluded
      );
      const rsRow = countries.countries.find((c: any) => c.country_code === 'RS');
      assert.equal(rsRow.inquiries_total, 6);
      assert.equal(rsRow.country_mismatch_count, 1);
      const meRow = countries.countries.find((c: any) => c.country_code === 'ME');
      assert.equal(meRow.inquiries_total, 1);
      assert.equal(Number(meRow.avg_first_reply_minutes), 40);
    });

    // 5D-bis: Verify all 5 Phase 1 corrections under adversarial edge cases
    await test('INT-11B [SIMULATED PGlite]: Partner eligibility, mutual exclusion, UTC bounds, PR cohort & preflight rejection', async () => {
      // 1) Preflight rejects re-applying migration when target RPC signatures already exist
      await assert.rejects(
        () => db.exec(migrationSql),
        /PREFLIGHT_FAILED: One or more target Intelligence RPC signatures already exist/i
      );
      await db.exec('ROLLBACK;'); // clear aborted transaction block from failed migration BEGIN

      // Seed adversarial records inside RS (use a fresh transaction)
      const todayUtc = new Date();
      todayUtc.setUTCHours(0, 0, 0, 0);
      const boundaryOutside30 = new Date(todayUtc.getTime() - 30 * 86_400_000 + 23 * 3_600_000).toISOString(); // day -30 at 23:00 UTC (outside 30-day calendar window!)
      const oldPrCreated = new Date(todayUtc.getTime() - 40 * 86_400_000 + 10 * 3_600_000).toISOString();
      const recentTs = new Date(Date.now() - 30 * 60_000).toISOString();
      const expiredTs = new Date(Date.now() - 10 * 60_000).toISOString();
      const futureTs = new Date(Date.now() + 60 * 60_000).toISOString();
      const P_SYNTH = '10000000-0000-0000-0000-000000000099';

      await db.exec(`
        INSERT INTO public.partners (id, public_code, name, country_code) VALUES
          ('${P_SYNTH}', 'RS-QA', 'QA-Test Partner', 'RS');

        -- A) RS inquiry answered ONLY by cross-country ME partner and synthetic RS partner -> MUST stay unanswered (awaiting/expired), NOT answered
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000021', 'INQ-RS-BADPTR', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Bad partner reply', '${recentTs}');
        INSERT INTO public.inquiry_matches VALUES
          ('30000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000021', '${P_ME_1}', 'accepted', '${recentTs}', '${futureTs}'),
          ('30000000-0000-0000-0000-000000000022', '20000000-0000-0000-0000-000000000021', '${P_SYNTH}', 'accepted', '${recentTs}', '${futureTs}');
        INSERT INTO public.partner_responses VALUES
          ('40000000-0000-0000-0000-000000000021', '30000000-0000-0000-0000-000000000021', 'accept_as_requested', '${new Date(Date.now() - 20 * 60_000).toISOString()}'),
          ('40000000-0000-0000-0000-000000000022', '30000000-0000-0000-0000-000000000022', 'accept_as_requested', '${new Date(Date.now() - 20 * 60_000).toISOString()}');

        -- B) Cascaded inquiry: one expired match AND one live offered match -> awaiting_reply (+1), NOT expired (+0)
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000022', 'INQ-RS-CASCADE', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Cascaded', '${recentTs}');
        INSERT INTO public.inquiry_matches VALUES
          ('30000000-0000-0000-0000-000000000023', '20000000-0000-0000-0000-000000000022', '${P_RS_1}', 'expired', '${recentTs}', '${expiredTs}'),
          ('30000000-0000-0000-0000-000000000024', '20000000-0000-0000-0000-000000000022', '${P_RS_2}', 'offered', '${recentTs}', '${futureTs}');

        -- C) UTC calendar boundary row (day -30 at 23:00 UTC): excluded in 30d UTC calendar window, included in 90d
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000023', 'INQ-RS-BOUNDARY', 'guide', 'RS', 'rec-rs', 'sa-rs', 'closed', 'UTC boundary', '${boundaryOutside30}');

        -- D) Personal Request cohort & partner eligibility edge cases:
        --    1. 40d-old PR with recent proposal -> MUST NOT inflate 30d partners.pr_proposals_count
        --    2. Synthetic PR with valid RS partner proposal -> MUST NOT inflate any RPC
        --    3. Clean recent PR with cross-country ME partner proposal -> MUST NOT count as answered
        INSERT INTO public.personal_requests VALUES
          ('50000000-0000-0000-0000-000000000021', 'PR-RS-OLD', 'RS', 'open', 'Old request', '${oldPrCreated}'),
          ('50000000-0000-0000-0000-000000000022', 'SMOKE-PR-01', 'RS', 'open', 'Synthetic PR', '${recentTs}'),
          ('50000000-0000-0000-0000-000000000023', 'PR-RS-CROSSPTR', 'RS', 'open', 'Cross partner PR', '${recentTs}');
        INSERT INTO public.personal_request_proposals VALUES
          ('60000000-0000-0000-0000-000000000021', '50000000-0000-0000-0000-000000000021', '${P_RS_1}', 'accept_as_requested', '${recentTs}'),
          ('60000000-0000-0000-0000-000000000022', '50000000-0000-0000-0000-000000000022', '${P_RS_1}', 'accept_as_requested', '${recentTs}'),
          ('60000000-0000-0000-0000-000000000023', '50000000-0000-0000-0000-000000000023', '${P_ME_1}', 'accept_as_requested', '${recentTs}');
      `);

      await setCaller(CREATOR, 'authenticated');
      const ov30 = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
      const ov90 = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 90) AS res`);
      const bd30 = await callRpc(`SELECT public.idemo_intelligence_get_inquiries_breakdown_secure('RS', 30) AS res`);
      const ptr30 = await callRpc(`SELECT public.idemo_intelligence_get_partners_performance_secure('RS', 30) AS res`);
      const c30 = await callRpc(`SELECT public.idemo_intelligence_get_countries_performance_secure(30) AS res`);
      const rsC30 = c30.countries.find((c: any) => c.country_code === 'RS');

      // Base 6 RS + #21 (BADPTR) + #22 (CASCADE) = 8; boundary row #23 MUST be excluded in 30d and included in 90d
      assert.equal(ov30.summary.inquiries_total, 8);
      assert.equal(ov30.daily_trend.reduce((s: number, p: any) => s + p.inquiries, 0), 8);
      assert.equal(bd30.by_domain.reduce((s: number, d: any) => s + d.count, 0), 8);
      assert.equal(rsC30.inquiries_total, 8);
      assert.equal(ov90.summary.inquiries_total, 9);

      // Answered remains 2 (BADPTR replies from ME-P1 & QA-Test Partner ignored everywhere)
      assert.equal(ov30.summary.answered_count, 2);
      assert.equal(rsC30.answered_count, 2);
      assert.equal(ov30.daily_trend.reduce((s: number, p: any) => s + p.answered, 0), 2);

      // Mutual exclusion: #3 (counter) + #21 (no eligible reply/offer) + #22 (expired+live offer) => awaiting = 3; #6 only => expired = 1
      assert.equal(ov30.summary.awaiting_reply_count, 3);
      assert.equal(ov30.summary.expired_count, 1);
      assert.equal(rsC30.awaiting_reply_count, 3);
      assert.equal(rsC30.expired_count, 1);

      // Breakdown match_outcomes excludes cross-country & synthetic partner matches (no 'accepted' inflation beyond P_RS_1 on #2)
      const acceptedMatches = bd30.match_outcomes.find((m: any) => m.status === 'accepted')?.count || 0;
      assert.equal(acceptedMatches, 1);

      // Personal Request cohort & partner parity: 2 base + #23 (CROSSPTR unanswered) = 3 total, 1 answered, P_RS_1 pr_proposals_count = 1
      assert.equal(ov30.personal_requests.requests_total, 3);
      assert.equal(ov30.personal_requests.answered_count, 1);
      assert.equal(rsC30.personal_requests_total, 3);
      assert.equal(rsC30.personal_requests_answered, 1);
      const bdPrTotal = bd30.personal_requests_by_status.reduce((s: number, p: any) => s + p.count, 0);
      assert.equal(bdPrTotal, 3);
      const p1 = ptr30.partners.find((p: any) => p.public_code === 'RS-P1');
      assert.equal(p1.pr_proposals_count, 1);
    });

    // 5D-ter: Onboarding-template partner exclusion & UTC vs Europe/Belgrade expiry consistency
    await test('INT-11C [SIMULATED PGlite]: Onboarding template excluded across all 4 RPCs & expiry consistent in UTC and Europe/Belgrade', async () => {
      const P_TPL = '10000000-0000-0000-0000-000000000088';
      const recentTs = new Date(Date.now() - 30 * 60_000).toISOString();
      const replyTs = new Date(Date.now() - 25 * 60_000).toISOString();
      const expiredTs = new Date(Date.now() - 20 * 60_000).toISOString();
      const futureTs = new Date(Date.now() + 20 * 60_000).toISOString();

      await db.exec(`
        INSERT INTO public.partners (id, public_code, name, country_code, is_onboarding_template) VALUES
          ('${P_TPL}', 'RS-TPL', 'Onboarding Studio Partner', 'RS', TRUE);

        -- 1) Clean RS inquiry answered ONLY by onboarding-template partner -> MUST stay unanswered (awaiting), partner excluded everywhere
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000031', 'INQ-RS-TPL', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Template reply', '${recentTs}');
        INSERT INTO public.inquiry_matches VALUES
          ('30000000-0000-0000-0000-000000000031', '20000000-0000-0000-0000-000000000031', '${P_TPL}', 'accepted', '${recentTs}', '${futureTs}');
        INSERT INTO public.partner_responses VALUES
          ('40000000-0000-0000-0000-000000000031', '30000000-0000-0000-0000-000000000031', 'accept_as_requested', '${replyTs}');

        -- 2) Cascaded inquiry: expired eligible partner match + live onboarding-template offer -> MUST be expired (template excluded from has_active_offer)
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000032', 'INQ-RS-TPL-CAS', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'Template offer', '${recentTs}');
        INSERT INTO public.inquiry_matches VALUES
          ('30000000-0000-0000-0000-000000000032', '20000000-0000-0000-0000-000000000032', '${P_RS_1}', 'expired', '${recentTs}', '${expiredTs}'),
          ('30000000-0000-0000-0000-000000000033', '20000000-0000-0000-0000-000000000032', '${P_TPL}', 'offered', '${recentTs}', '${futureTs}');

        -- 3) Clean RS Personal Request with proposal ONLY from onboarding-template partner -> MUST stay unanswered
        INSERT INTO public.personal_requests VALUES
          ('50000000-0000-0000-0000-000000000031', 'PR-RS-TPL', 'RS', 'open', 'Template PR', '${recentTs}');
        INSERT INTO public.personal_request_proposals VALUES
          ('60000000-0000-0000-0000-000000000031', '50000000-0000-0000-0000-000000000031', '${P_TPL}', 'accept_as_requested', '${replyTs}');

        -- 4) Expiry boundary pair for UTC vs Europe/Belgrade session check:
        --    #33 has an expired match + offered match expiring in +20m -> active_offer / awaiting_reply
        --    #34 has an expired match + offered match that ALREADY expired 20m ago -> expired (catches timezone()-to-timestamptz shift under Europe/Belgrade)
        INSERT INTO public.inquiries VALUES
          ('20000000-0000-0000-0000-000000000033', 'INQ-RS-TZ-LIVE', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'TZ live offer', '${recentTs}'),
          ('20000000-0000-0000-0000-000000000034', 'INQ-RS-TZ-PAST', 'guide', 'RS', 'rec-rs', 'sa-rs', 'matching', 'TZ past offer', '${recentTs}');
        INSERT INTO public.inquiry_matches VALUES
          ('30000000-0000-0000-0000-000000000034', '20000000-0000-0000-0000-000000000033', '${P_RS_1}', 'expired', '${recentTs}', '${expiredTs}'),
          ('30000000-0000-0000-0000-000000000035', '20000000-0000-0000-0000-000000000033', '${P_RS_2}', 'offered', '${recentTs}', '${futureTs}'),
          ('30000000-0000-0000-0000-000000000036', '20000000-0000-0000-0000-000000000034', '${P_RS_1}', 'expired', '${recentTs}', '${expiredTs}'),
          ('30000000-0000-0000-0000-000000000037', '20000000-0000-0000-0000-000000000034', '${P_RS_2}', 'offered', '${recentTs}', '${expiredTs}');
      `);

      await setCaller(CREATOR, 'authenticated');
      const runForTz = async (tz: 'UTC' | 'Europe/Belgrade') => {
        await db.exec(`SET TIME ZONE '${tz}';`);
        const ov = await callRpc(`SELECT public.idemo_intelligence_get_overview_secure('RS', 30) AS res`);
        const bd = await callRpc(`SELECT public.idemo_intelligence_get_inquiries_breakdown_secure('RS', 30) AS res`);
        const ptr = await callRpc(`SELECT public.idemo_intelligence_get_partners_performance_secure('RS', 30) AS res`);
        const c = await callRpc(`SELECT public.idemo_intelligence_get_countries_performance_secure(30) AS res`);
        return { ov, bd, ptr, rsC: c.countries.find((row: any) => row.country_code === 'RS') };
      };

      try {
        const utc = await runForTz('UTC');
        const bg = await runForTz('Europe/Belgrade');

        for (const [label, snap] of [
          ['UTC', utc],
          ['Europe/Belgrade', bg],
        ] as const) {
          // Inquiries: 8 (from INT-11B) + #31 + #32 + #33 + #34 = 12
          assert.equal(snap.ov.summary.inquiries_total, 12, `${label}: inquiries_total`);
          assert.equal(snap.rsC.inquiries_total, 12, `${label}: countries inquiries_total`);
          // Answered stays 2 (#31 template reply excluded)
          assert.equal(snap.ov.summary.answered_count, 2, `${label}: answered_count`);
          assert.equal(snap.rsC.answered_count, 2, `${label}: countries answered_count`);
          assert.equal(snap.ov.daily_trend.reduce((s: number, p: any) => s + p.answered, 0), 2, `${label}: daily answered`);
          // Awaiting: 3 (INT-11B) + #31 (template reply ignored) + #33 (future +20m offer) = 5
          assert.equal(snap.ov.summary.awaiting_reply_count, 5, `${label}: awaiting_reply_count`);
          assert.equal(snap.rsC.awaiting_reply_count, 5, `${label}: countries awaiting_reply_count`);
          // Active offers: 2 (#3, #22) + #33 (+20m live offer) = 3 (#32 template offer & #34 -20m expired offer excluded)
          assert.equal(snap.ov.summary.active_offers_count, 3, `${label}: active_offers_count`);
          // Expired: 1 (#6) + #32 (template live offer ignored) + #34 (-20m offer expired!) = 3
          assert.equal(snap.ov.summary.expired_count, 3, `${label}: expired_count`);
          assert.equal(snap.rsC.expired_count, 3, `${label}: countries expired_count`);
          // Breakdown match_outcomes excludes P_TPL accepted match (stays 1)
          const acceptedMatches = snap.bd.match_outcomes.find((m: any) => m.status === 'accepted')?.count || 0;
          assert.equal(acceptedMatches, 1, `${label}: breakdown accepted matches`);
          // Partners RPC excludes P_TPL entirely
          assert.equal(
            snap.ptr.partners.some((p: any) => p.public_code === 'RS-TPL'),
            false,
            `${label}: onboarding template partner must be excluded`
          );
          // Personal Requests: 3 (INT-11B) + #31 = 4 total, answered remains 1 (template PR proposal ignored)
          assert.equal(snap.ov.personal_requests.requests_total, 4, `${label}: PR total`);
          assert.equal(snap.ov.personal_requests.answered_count, 1, `${label}: PR answered`);
          assert.equal(snap.rsC.personal_requests_total, 4, `${label}: countries PR total`);
          assert.equal(snap.rsC.personal_requests_answered, 1, `${label}: countries PR answered`);
        }

        // Exact cross-timezone parity on summary & countries rows
        assert.deepEqual(bg.ov.summary, utc.ov.summary);
        assert.deepEqual(bg.rsC, utc.rsC);
      } finally {
        await db.exec(`SET TIME ZONE 'UTC';`);
      }
    });

    // 5E: Rollback cleanly drops all 4 RPCs and leaves zero residue
    await test('INT-12 [SIMULATED PGlite]: Rollback cleanly removes all 4 RPCs', async () => {
      const rollbackSql = fs.readFileSync(ROLLBACK_PATH, 'utf8');
      await db.exec(rollbackSql);
      const check = await db.query<{ cnt: string }>(`
        SELECT COUNT(*)::TEXT AS cnt
        FROM pg_proc p
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public'
          AND p.proname LIKE 'idemo_intelligence_%';
      `);
      assert.equal(Number(check.rows[0].cnt), 0);
    });
  } finally {
    await db.close();
  }

  console.log(`\nALL ${passed} TESTS PASSED (Unit + Static Contracts + Simulated PGlite).`);
  console.log('NOTE: Live Supabase staging verification has NOT been executed yet.');
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
