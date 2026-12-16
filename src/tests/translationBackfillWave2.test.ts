/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * IDEMO — Translation Backfill Wave 2 Regression Test Suite
 *
 * Verifies the Wave 2 Published Editorial Collections SSOT promotion package:
 *   - Forward migration:  supabase/migrations/20261215050000_translation_backfill_wave2_published_collections.sql
 *   - Rollback migration: supabase/migrations/rollbacks/20261215050000_translation_backfill_wave2_published_collections_rollback.sql
 *   - Pre-check SQL:      supabase/tests/20261215050000_translation_backfill_wave2_precheck.sql
 *   - Post-verify SQL:    supabase/tests/20261215050000_translation_backfill_wave2_verify.sql
 *
 * Scope strictly limited to EC-001 through EC-005 (explicit country_code = 'RS', is_published = TRUE):
 *   1. visitorTakeaway — DE, ES, HU, RU, ZH across 5 collections (25 fields; EN & SR preserved).
 *   2. journeyRationale — SR, DE, ES, HU, RU, ZH across 22 stops (132 fields; EN preserved).
 *   Total: 5 rows, 157 JSONB fields.
 *
 * Run with: npx tsx src/tests/translationBackfillWave2.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_EDITORIAL_COLLECTIONS } from '../data/editorialCollections';
import {
  getLocalizedCollectionStopRationale,
  getLocalizedCollectionTakeaway,
} from '../lib/editorialCollectionService';
import type { EditorialCollection } from '../types';

type Wave2LocalePatch = {
  visitorTakeaway?: string;
  journeyRationale?: Record<string, string>;
};

type Wave2Payload = Record<string, Record<string, Wave2LocalePatch>>;

type BackupEntry = {
  target_table: 'editorial_collections';
  target_row_id: string;
  canonical_identifier: string;
  country_code: 'RS';
  locale: string;
  field_path: string;
  row_translations_was_null: boolean;
  locale_existed_before: boolean;
  container_existed_before: boolean;
  field_existed_before: boolean;
  previous_value: unknown;
  promoted_value: string;
};

type SimulatedCollectionRow = {
  id: string;
  country_code: string | null;
  is_published: boolean;
  recommendation_ids: string[];
  hero_image: string;
  translations: unknown;
};

let passed = 0;
let failed = 0;

function assert(condition: unknown, label: string, detail?: string): void {
  if (condition) {
    passed += 1;
    console.log(`  [PASS] ${label}`);
  } else {
    failed += 1;
    console.error(`  [FAIL] ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function jsonTypeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function extractDollarQuotedJson<T>(sql: string, tag: string): T {
  const startToken = `$${tag}$`;
  const firstIdx = sql.indexOf(startToken);
  if (firstIdx === -1) {
    throw new Error(`Missing start delimiter ${startToken}`);
  }
  const secondIdx = sql.indexOf(startToken, firstIdx + startToken.length);
  if (secondIdx === -1) {
    throw new Error(`Missing end delimiter ${startToken}`);
  }
  const rawJson = sql.slice(firstIdx + startToken.length, secondIdx).trim();
  return JSON.parse(rawJson) as T;
}

/**
 * Faithful TypeScript mirror of the Wave 2 PostgreSQL forward migration logic
 * (strict country isolation, published-only, 22-stop parity, fail-closed JSONB
 * type safety, blank/null/missing-only promotion, and field-level provenance backup).
 */
function simulateWave2Forward(
  rows: SimulatedCollectionRow[],
  payload: Wave2Payload,
  backup: Map<string, BackupEntry>
): { rowsUpdated: number; fieldsPromoted: number } {
  const targetIds = Object.keys(payload).sort();

  // Precondition 1: No NULL/blank country_code on target rows
  const nullCountry = rows.filter(
    (r) => targetIds.includes(r.id) && (r.country_code === null || r.country_code.trim() === '')
  );
  if (nullCountry.length > 0) {
    throw new Error(
      `WAVE 2 ABORTED: Target editorial_collections have NULL or blank country_code: ${nullCountry.map((r) => r.id).join(',')}`
    );
  }

  // Precondition 2: All 5 explicit RS target collections present
  const explicitRsMap = new Map<string, SimulatedCollectionRow>();
  for (const r of rows) {
    if (r.country_code && r.country_code.trim().toUpperCase() === 'RS') {
      explicitRsMap.set(r.id, r);
    }
  }
  const missingIds = targetIds.filter((id) => !explicitRsMap.has(id));
  if (missingIds.length > 0) {
    throw new Error(`WAVE 2 ABORTED: Missing RS published collections: ${missingIds.join(',')}`);
  }

  // Precondition 3: EC-001..EC-005 must be published
  const unpublished = targetIds.filter((id) => explicitRsMap.get(id)?.is_published !== true);
  if (unpublished.length > 0) {
    throw new Error(`WAVE 2 ABORTED: Expected EC-001..EC-005 to be published: ${unpublished.join(',')}`);
  }

  // Precondition 4: EC-006..EC-008 remain unpublished drafts
  const publishedPilots = ['EC-006', 'EC-007', 'EC-008'].filter(
    (id) => explicitRsMap.get(id)?.is_published === true
  );
  if (publishedPilots.length > 0) {
    throw new Error(
      `WAVE 2 ABORTED: Unpublished pilot collections unexpectedly published: ${publishedPilots.join(',')}`
    );
  }

  // Precondition 5: Live recommendation_ids parity
  for (const id of targetIds) {
    const row = explicitRsMap.get(id)!;
    const liveStops = [...row.recommendation_ids].sort();
    const expectedStops = Object.keys(payload[id].sr?.journeyRationale || {}).sort();
    if (JSON.stringify(liveStops) !== JSON.stringify(expectedStops)) {
      throw new Error(`WAVE 2 ABORTED: Live recommendation_ids differ on collection: ${id}`);
    }
  }

  let rowsUpdated = 0;
  let fieldsPromoted = 0;

  for (const [colId, locales] of Object.entries(payload)) {
    const row = explicitRsMap.get(colId)!;
    const rowTrWasNull = row.translations === null || row.translations === undefined;

    if (!rowTrWasNull && !isPlainObject(row.translations)) {
      throw new Error(
        `WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections.translations (id=${colId}, type=${jsonTypeOf(row.translations)})`
      );
    }

    const origTr: Record<string, unknown> = rowTrWasNull
      ? {}
      : (row.translations as Record<string, unknown>);
    const newTr: Record<string, unknown> = deepClone(origTr);

    for (const [lang, patch] of Object.entries(locales)) {
      const localeExistedBefore = Object.prototype.hasOwnProperty.call(origTr, lang);
      if (localeExistedBefore && !isPlainObject(origTr[lang])) {
        throw new Error(
          `WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections.translations->${lang} (id=${colId}, type=${jsonTypeOf(origTr[lang])})`
        );
      }

      const origLangObj: Record<string, unknown> = localeExistedBefore
        ? (origTr[lang] as Record<string, unknown>)
        : {};
      const langObj: Record<string, unknown> = deepClone(origLangObj);

      // 2a. visitorTakeaway
      if (patch.visitorTakeaway && patch.visitorTakeaway.trim() !== '') {
        const fieldExistedBefore = Object.prototype.hasOwnProperty.call(origLangObj, 'visitorTakeaway');
        let shouldPopulate = false;
        let prevVal: unknown = undefined;

        if (!fieldExistedBefore) {
          shouldPopulate = true;
        } else {
          const existing = origLangObj.visitorTakeaway;
          const t = jsonTypeOf(existing);
          if (t === 'null') {
            shouldPopulate = true;
            prevVal = null;
          } else if (t === 'string') {
            if ((existing as string).trim() === '') {
              shouldPopulate = true;
              prevVal = existing;
            }
          } else {
            throw new Error(
              `WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=${colId}, locale=${lang}, field=visitorTakeaway, type=${t})`
            );
          }
        }

        if (shouldPopulate) {
          langObj.visitorTakeaway = patch.visitorTakeaway;
          const bKey = `editorial_collections::${colId}::${lang}::visitorTakeaway`;
          if (!backup.has(bKey)) {
            backup.set(bKey, {
              target_table: 'editorial_collections',
              target_row_id: colId,
              canonical_identifier: colId,
              country_code: 'RS',
              locale: lang,
              field_path: 'visitorTakeaway',
              row_translations_was_null: rowTrWasNull,
              locale_existed_before: localeExistedBefore,
              container_existed_before: localeExistedBefore,
              field_existed_before: fieldExistedBefore,
              previous_value: fieldExistedBefore ? prevVal : null,
              promoted_value: patch.visitorTakeaway,
            });
          }
          fieldsPromoted += 1;
        }
      }

      // 2b. journeyRationale.<stopId>
      if (patch.journeyRationale && isPlainObject(patch.journeyRationale)) {
        const containerExistedBefore = Object.prototype.hasOwnProperty.call(
          origLangObj,
          'journeyRationale'
        );
        if (containerExistedBefore && !isPlainObject(origLangObj.journeyRationale)) {
          throw new Error(
            `WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=${colId}, locale=${lang}, field=journeyRationale, type=${jsonTypeOf(origLangObj.journeyRationale)})`
          );
        }

        const origJrObj: Record<string, unknown> = containerExistedBefore
          ? (origLangObj.journeyRationale as Record<string, unknown>)
          : {};
        const jrObj: Record<string, unknown> = deepClone(origJrObj);

        for (const [stopId, stopNote] of Object.entries(patch.journeyRationale)) {
          if (!stopNote || stopNote.trim() === '') continue;

          const fieldExistedBefore = Object.prototype.hasOwnProperty.call(origJrObj, stopId);
          let shouldPopulate = false;
          let prevVal: unknown = undefined;

          if (!fieldExistedBefore) {
            shouldPopulate = true;
          } else {
            const existing = origJrObj[stopId];
            const t = jsonTypeOf(existing);
            if (t === 'null') {
              shouldPopulate = true;
              prevVal = null;
            } else if (t === 'string') {
              if ((existing as string).trim() === '') {
                shouldPopulate = true;
                prevVal = existing;
              }
            } else {
              throw new Error(
                `WAVE 2 ABORTED: Unexpected JSONB type on public.editorial_collections (id=${colId}, locale=${lang}, field=journeyRationale.${stopId}, type=${t})`
              );
            }
          }

          if (shouldPopulate) {
            jrObj[stopId] = stopNote;
            const fieldPath = `journeyRationale.${stopId}`;
            const bKey = `editorial_collections::${colId}::${lang}::${fieldPath}`;
            if (!backup.has(bKey)) {
              backup.set(bKey, {
                target_table: 'editorial_collections',
                target_row_id: colId,
                canonical_identifier: colId,
                country_code: 'RS',
                locale: lang,
                field_path: fieldPath,
                row_translations_was_null: rowTrWasNull,
                locale_existed_before: localeExistedBefore,
                container_existed_before: containerExistedBefore,
                field_existed_before: fieldExistedBefore,
                previous_value: fieldExistedBefore ? prevVal : null,
                promoted_value: stopNote,
              });
            }
            fieldsPromoted += 1;
          }
        }

        if (JSON.stringify(jrObj) !== JSON.stringify(origJrObj)) {
          langObj.journeyRationale = jrObj;
        }
      }

      if (JSON.stringify(langObj) !== JSON.stringify(origLangObj)) {
        newTr[lang] = langObj;
      }
    }

    if (JSON.stringify(newTr) !== JSON.stringify(origTr)) {
      row.translations = newTr;
      rowsUpdated += 1;
    }
  }

  return { rowsUpdated, fieldsPromoted };
}

/**
 * Faithful TypeScript mirror of the Wave 2 PostgreSQL provenance-driven rollback.
 */
function simulateWave2Rollback(
  rows: SimulatedCollectionRow[],
  backup: Map<string, BackupEntry>
): {
  rowsReverted: number;
  fieldsReverted: number;
  preservedEdits: number;
  backupDropped: boolean;
} {
  let rowsReverted = 0;
  let fieldsReverted = 0;
  let preservedEdits = 0;

  if (backup.size === 0) {
    return { rowsReverted: 0, fieldsReverted: 0, preservedEdits: 0, backupDropped: false };
  }

  const rowIds = Array.from(new Set(Array.from(backup.values()).map((e) => e.target_row_id))).sort();

  for (const colId of rowIds) {
    const row = rows.find(
      (r) =>
        r.id === colId &&
        r.country_code !== null &&
        r.country_code.trim().toUpperCase() === 'RS' &&
        r.is_published === true
    );

    const colEntries = Array.from(backup.entries()).filter(([, e]) => e.target_row_id === colId);

    if (!row || !isPlainObject(row.translations)) {
      preservedEdits += colEntries.length;
      continue;
    }

    const origTr = row.translations as Record<string, unknown>;
    const newTr = deepClone(origTr);

    const locales = Array.from(new Set(colEntries.map(([, e]) => e.locale))).sort();
    for (const lang of locales) {
      const locEntries = colEntries.filter(([, e]) => e.locale === lang);
      const localeExistedBefore = locEntries.some(([, e]) => e.locale_existed_before);

      if (!Object.prototype.hasOwnProperty.call(newTr, lang) || !isPlainObject(newTr[lang])) {
        preservedEdits += locEntries.length;
        continue;
      }

      const langObj = newTr[lang] as Record<string, unknown>;

      // 1a. visitorTakeaway
      for (const [bKey, prov] of locEntries.filter(([, e]) => e.field_path === 'visitorTakeaway')) {
        if (
          Object.prototype.hasOwnProperty.call(langObj, 'visitorTakeaway') &&
          typeof langObj.visitorTakeaway === 'string' &&
          langObj.visitorTakeaway === prov.promoted_value
        ) {
          if (prov.field_existed_before) {
            langObj.visitorTakeaway = prov.previous_value;
          } else {
            delete langObj.visitorTakeaway;
          }
          backup.delete(bKey);
          fieldsReverted += 1;
        } else {
          preservedEdits += 1;
        }
      }

      // 1b. journeyRationale.<stopId>
      const jrEntries = locEntries.filter(([, e]) => e.field_path.startsWith('journeyRationale.'));
      if (jrEntries.length > 0) {
        const jrExistedBefore = jrEntries.some(([, e]) => e.container_existed_before);
        if (
          !Object.prototype.hasOwnProperty.call(langObj, 'journeyRationale') ||
          !isPlainObject(langObj.journeyRationale)
        ) {
          preservedEdits += jrEntries.length;
        } else {
          const jrObj = langObj.journeyRationale as Record<string, unknown>;
          for (const [bKey, prov] of jrEntries) {
            const stopId = prov.field_path.slice('journeyRationale.'.length);
            if (
              Object.prototype.hasOwnProperty.call(jrObj, stopId) &&
              typeof jrObj[stopId] === 'string' &&
              jrObj[stopId] === prov.promoted_value
            ) {
              if (prov.field_existed_before) {
                jrObj[stopId] = prov.previous_value;
              } else {
                delete jrObj[stopId];
              }
              backup.delete(bKey);
              fieldsReverted += 1;
            } else {
              preservedEdits += 1;
            }
          }

          if (Object.keys(jrObj).length === 0 && !jrExistedBefore) {
            delete langObj.journeyRationale;
          } else {
            langObj.journeyRationale = jrObj;
          }
        }
      }

      if (Object.keys(langObj).length === 0 && !localeExistedBefore) {
        delete newTr[lang];
      } else {
        newTr[lang] = langObj;
      }
    }

    if (JSON.stringify(newTr) !== JSON.stringify(origTr)) {
      row.translations = newTr;
      rowsReverted += 1;
    }
  }

  const backupDropped = backup.size === 0 && preservedEdits === 0;
  return { rowsReverted, fieldsReverted, preservedEdits, backupDropped };
}

function buildBaselineRows(): SimulatedCollectionRow[] {
  return INITIAL_EDITORIAL_COLLECTIONS.map((col) => {
    const tr: Record<string, Record<string, unknown>> = {
      en: {
        title: col.titleEn,
        subtitle: col.subtitleEn,
        introduction: col.introductionEn,
        estimatedDuration: col.estimatedDuration,
        estimatedBudget: col.estimatedBudget,
        geographicScope: col.geographicScope,
        visitorTakeaway: col.visitorTakeawayEn,
        journeyRationale: deepClone(col.journeyRationale || {}),
      },
      sr: {
        title: col.titleSr,
        subtitle: col.subtitleSr,
        introduction: col.introductionSr,
        estimatedDuration: col.estimatedDuration,
        estimatedBudget: col.estimatedBudget,
        geographicScope: col.geographicScope,
        visitorTakeaway: col.visitorTakeawaySr,
      },
    };
    for (const lang of ['hu', 'de', 'es', 'ru', 'zh'] as const) {
      const existing = col.translations?.[lang];
      tr[lang] = {
        title: existing?.title || col.titleEn,
        subtitle: existing?.subtitle || col.subtitleEn,
        introduction: existing?.introduction || col.introductionEn,
        estimatedDuration: existing?.estimatedDuration || col.estimatedDuration,
        estimatedBudget: existing?.estimatedBudget || col.estimatedBudget,
        geographicScope: existing?.geographicScope || col.geographicScope,
      };
    }
    return {
      id: col.id,
      country_code: 'RS',
      is_published: true,
      recommendation_ids: [...col.recommendationIds],
      hero_image: col.heroImage,
      translations: tr,
    };
  });
}

// =============================================================================
// RUN SUITE
// =============================================================================

console.log('=== IDEMO Translation Backfill Wave 2 — Regression Suite ===\n');

const repoRoot = process.cwd();
const forwardPath = path.join(
  repoRoot,
  'supabase/migrations/20261215050000_translation_backfill_wave2_published_collections.sql'
);
const rollbackPath = path.join(
  repoRoot,
  'supabase/migrations/rollbacks/20261215050000_translation_backfill_wave2_published_collections_rollback.sql'
);
const precheckPath = path.join(
  repoRoot,
  'supabase/tests/20261215050000_translation_backfill_wave2_precheck.sql'
);
const verifyPath = path.join(
  repoRoot,
  'supabase/tests/20261215050000_translation_backfill_wave2_verify.sql'
);

const forwardSql = fs.readFileSync(forwardPath, 'utf8');
const rollbackSql = fs.readFileSync(rollbackPath, 'utf8');
const precheckSql = fs.readFileSync(precheckPath, 'utf8');
const verifySql = fs.readFileSync(verifyPath, 'utf8');

const payload = extractDollarQuotedJson<Wave2Payload>(forwardSql, 'ec_wave2_payload');

// -----------------------------------------------------------------------------
// 1. Scope & Exact Payload Completeness (5 collections, 22 stops, 157 fields)
// -----------------------------------------------------------------------------
console.log('1. Scope & Payload Completeness (EC-001..EC-005)');

const expectedCollectionIds = ['EC-001', 'EC-002', 'EC-003', 'EC-004', 'EC-005'];
const actualCollectionIds = Object.keys(payload).sort();
assert(
  JSON.stringify(actualCollectionIds) === JSON.stringify(expectedCollectionIds),
  'Payload contains strictly EC-001..EC-005 (excludes EC-006..EC-008)',
  `got=${JSON.stringify(actualCollectionIds)}`
);

const expectedLocales = ['de', 'es', 'hu', 'ru', 'sr', 'zh'];
const takeawayLocales = ['de', 'es', 'hu', 'ru', 'zh'];
const forbiddenKeys = [
  'title',
  'subtitle',
  'introduction',
  'geographicScope',
  'estimatedDuration',
  'estimatedBudget',
];

let totalTakeawayFields = 0;
let totalRationaleFields = 0;
let totalStops = 0;

for (const col of INITIAL_EDITORIAL_COLLECTIONS) {
  const colPayload = payload[col.id];
  assert(Boolean(colPayload), `${col.id} exists in Wave 2 payload`);
  totalStops += col.recommendationIds.length;

  const actualLocales = Object.keys(colPayload).sort();
  assert(
    JSON.stringify(actualLocales) === JSON.stringify(expectedLocales),
    `${col.id} defines exact 6 Wave 2 locales (sr, de, es, hu, ru, zh) and never overwrites en`,
    `got=${JSON.stringify(actualLocales)}`
  );

  // SR must NOT include visitorTakeaway (existing SR visitorTakeaway preserved)
  assert(
    !Object.prototype.hasOwnProperty.call(colPayload.sr, 'visitorTakeaway'),
    `${col.id}.sr omits visitorTakeaway (preserves existing SR takeaway)`
  );

  for (const lang of expectedLocales) {
    const patch = colPayload[lang];
    const patchKeys = Object.keys(patch);
    for (const forbidden of forbiddenKeys) {
      assert(
        !patchKeys.includes(forbidden),
        `${col.id}.${lang} does not mutate protected key '${forbidden}'`
      );
    }

    if (takeawayLocales.includes(lang)) {
      assert(
        typeof patch.visitorTakeaway === 'string' && patch.visitorTakeaway.trim().length >= 40,
        `${col.id}.${lang}.visitorTakeaway is non-empty editorial copy`
      );
      totalTakeawayFields += 1;
    }

    const jr = patch.journeyRationale || {};
    const expectedStopKeys = [...col.recommendationIds].sort();
    const actualStopKeys = Object.keys(jr).sort();
    assert(
      JSON.stringify(actualStopKeys) === JSON.stringify(expectedStopKeys),
      `${col.id}.${lang}.journeyRationale matches all ${expectedStopKeys.length} canonical stops`,
      `expected=${JSON.stringify(expectedStopKeys)} got=${JSON.stringify(actualStopKeys)}`
    );

    for (const stopId of col.recommendationIds) {
      assert(
        typeof jr[stopId] === 'string' && jr[stopId].trim().length >= 15,
        `${col.id}.${lang}.journeyRationale.${stopId} is non-empty editorial copy`
      );
      totalRationaleFields += 1;
    }
  }
}

assert(totalStops === 22, `Total stops across EC-001..EC-005 = 22 (got ${totalStops})`);
assert(totalTakeawayFields === 25, `Total visitorTakeaway fields = 25 (got ${totalTakeawayFields})`);
assert(totalRationaleFields === 132, `Total journeyRationale fields = 132 (got ${totalRationaleFields})`);
assert(
  totalTakeawayFields + totalRationaleFields === 157,
  `Total Wave 2 target fields = 157 (got ${totalTakeawayFields + totalRationaleFields})`
);

// -----------------------------------------------------------------------------
// 2. Editorial Translation Quality & Script Integrity
// -----------------------------------------------------------------------------
console.log('\n2. Translation Quality, Anti-Placeholder & Script Integrity');

const cyrillicRegex = /[\u0400-\u04FF]{5,}/;
const cjkRegex = /[\u4E00-\u9FFF]{5,}/;
const strayInvalidCharsRegex = /[\uFFFD\u0137]/; // Replacement char or stray Latvian ķ

let englishLeaks = 0;
let ruScriptFailures = 0;
let zhScriptFailures = 0;
let strayCharHits = 0;

for (const col of INITIAL_EDITORIAL_COLLECTIONS) {
  const enTakeaway = (col.visitorTakeawayEn || '').trim();
  const enRationales = col.journeyRationale || {};

  for (const lang of expectedLocales) {
    const patch = payload[col.id][lang];
    const texts: string[] = [];
    if (patch.visitorTakeaway) {
      texts.push(patch.visitorTakeaway);
      if (patch.visitorTakeaway.trim() === enTakeaway) englishLeaks += 1;
    }
    for (const [stopId, note] of Object.entries(patch.journeyRationale || {})) {
      texts.push(note);
      if (note.trim() === (enRationales[stopId] || '').trim()) englishLeaks += 1;
    }

    for (const text of texts) {
      if (strayInvalidCharsRegex.test(text)) strayCharHits += 1;
      if (lang === 'ru' && !cyrillicRegex.test(text)) ruScriptFailures += 1;
      if (lang === 'zh' && !cjkRegex.test(text)) zhScriptFailures += 1;
    }
  }
}

assert(englishLeaks === 0, `Zero verbatim English copy leaks across all 157 Wave 2 fields (leaks=${englishLeaks})`);
assert(ruScriptFailures === 0, `100% of Russian fields contain Cyrillic script (failures=${ruScriptFailures})`);
assert(zhScriptFailures === 0, `100% of Chinese fields contain CJK script (failures=${zhScriptFailures})`);
assert(strayCharHits === 0, `Zero stray or corrupted Unicode characters across all 157 fields (hits=${strayCharHits})`);

// -----------------------------------------------------------------------------
// 3. SQL Static Safeguards & Read-Only Enforcement
// -----------------------------------------------------------------------------
console.log('\n3. SQL Safeguards, Country Isolation & Read-Only Checks');

assert(
  forwardSql.includes('BEGIN;') && forwardSql.includes('COMMIT;'),
  'Forward migration runs inside an atomic BEGIN ... COMMIT transaction'
);
assert(
  forwardSql.includes('pg_advisory_xact_lock(2026121505)'),
  'Forward migration serializes with pg_advisory_xact_lock(2026121505)'
);
assert(
  rollbackSql.includes('BEGIN;') &&
    rollbackSql.includes('COMMIT;') &&
    rollbackSql.includes('pg_advisory_xact_lock(2026121505)'),
  'Rollback runs atomically and shares advisory lock 2026121505'
);
assert(
  forwardSql.includes('CREATE TABLE IF NOT EXISTS public.translation_backfill_wave2_backup_20261215') &&
    forwardSql.includes('ENABLE ROW LEVEL SECURITY') &&
    forwardSql.includes('REVOKE ALL ON TABLE public.translation_backfill_wave2_backup_20261215 FROM PUBLIC, anon, authenticated') &&
    forwardSql.includes('GRANT ALL ON TABLE public.translation_backfill_wave2_backup_20261215 TO service_role') &&
    forwardSql.includes('chk_wave2_backup_prev_value_consistency'),
  'Private backup table is RLS-locked, service_role-only, with consistency CHECK constraint'
);
assert(
  !/COALESCE\s*\([^)]*country_code/i.test(forwardSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(rollbackSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(precheckSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(verifySql),
  'Zero COALESCE(country_code, ...) heuristics in any Wave 2 SQL file (strict explicit RS isolation)'
);
assert(
  forwardSql.includes("UPPER(BTRIM(country_code)) = 'RS'") &&
    forwardSql.includes('is_published = TRUE') &&
    forwardSql.includes("ec.id IN ('EC-006', 'EC-007', 'EC-008')"),
  'Forward migration enforces explicit RS country, published EC-001..EC-005, and draft EC-006..EC-008 guardrails'
);
const extractSetClauses = (sql: string): string[] => {
  const noComments = sql.replace(/--.*$/gm, '');
  const matches = [...noComments.matchAll(/\bUPDATE\s+([\w.]+)\s+SET\s+([\s\S]*?)\bWHERE\b/gi)];
  return matches.map((m) => `${m[1].trim()}::${m[2].replace(/\s+/g, ' ').trim()}`);
};
const forwardUpdates = extractSetClauses(forwardSql);
const rollbackUpdates = extractSetClauses(rollbackSql);
assert(
  forwardUpdates.length === 1 &&
    forwardUpdates[0] === 'public.editorial_collections::translations = v_new_tr' &&
    rollbackUpdates.length === 1 &&
    rollbackUpdates[0] === 'public.editorial_collections::translations = v_new_tr',
  'Forward and rollback each contain exactly one UPDATE targeting ONLY public.editorial_collections.translations (never recommendations, partners, is_published, imagery, or recommendation_ids)',
  `forward=${JSON.stringify(forwardUpdates)} rollback=${JSON.stringify(rollbackUpdates)}`
);
assert(
  !/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(
    precheckSql.replace(/--.*$/gm, '')
  ),
  'Pre-migration check SQL is strictly read-only (SELECT only)'
);
assert(
  !/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(
    verifySql.replace(/--.*$/gm, '')
  ),
  'Post-migration verification SQL is strictly read-only (SELECT only)'
);

// -----------------------------------------------------------------------------
// 4. Provenance-Driven Forward & Rollback Simulation (All Edge Cases)
// -----------------------------------------------------------------------------
console.log('\n4. Provenance-Backed Forward & Rollback Regression Simulation');

// Scenario A: Clean baseline promotion + idempotency + clean full rollback
{
  const rows = buildBaselineRows();
  // Add an unpublished pilot EC-006 to confirm zero mutation
  rows.push({
    id: 'EC-006',
    country_code: 'RS',
    is_published: false,
    recommendation_ids: ['12', '13'],
    hero_image: '/pilot.webp',
    translations: { en: { title: 'Pilot 6' } },
  });
  const snapshotBefore = deepClone(rows);
  const backup = new Map<string, BackupEntry>();

  const run1 = simulateWave2Forward(rows, payload, backup);
  assert(
    run1.rowsUpdated === 5 && run1.fieldsPromoted === 157 && backup.size === 157,
    `Clean forward promotes exactly 5 rows / 157 fields / 157 provenance rows (got rows=${run1.rowsUpdated}, fields=${run1.fieldsPromoted}, backup=${backup.size})`
  );

  // Confirm EC-006 untouched
  assert(
    JSON.stringify(rows[5]) === JSON.stringify(snapshotBefore[5]),
    'Unpublished pilot EC-006 remains 100% untouched after forward'
  );

  // Confirm idempotency on 2nd forward run
  const run2 = simulateWave2Forward(rows, payload, backup);
  assert(
    run2.rowsUpdated === 0 && run2.fieldsPromoted === 0 && backup.size === 157,
    `Forward migration is strictly idempotent on 2nd run (rows=${run2.rowsUpdated}, fields=${run2.fieldsPromoted})`
  );

  // Clean full rollback restores exact byte-for-byte pre-migration state and drops backup
  const rb1 = simulateWave2Rollback(rows, backup);
  assert(
    rb1.rowsReverted === 5 &&
      rb1.fieldsReverted === 157 &&
      rb1.preservedEdits === 0 &&
      rb1.backupDropped === true &&
      backup.size === 0,
    `Clean rollback reverts all 5 rows / 157 fields and drops backup table (reverted=${rb1.fieldsReverted}, dropped=${rb1.backupDropped})`
  );
  assert(
    JSON.stringify(rows) === JSON.stringify(snapshotBefore),
    'Byte-for-byte restoration of all 5 collections + EC-006 after clean rollback'
  );

  // Idempotent 2nd rollback
  const rb2 = simulateWave2Rollback(rows, backup);
  assert(
    rb2.rowsReverted === 0 && rb2.fieldsReverted === 0,
    'Rollback is strictly idempotent on 2nd run'
  );
}

// Scenario B: Pre-existing identical translation, pre-existing custom translation,
//             originally JSON null, originally "" / "   ", pre-existing empty {},
//             unrelated JSONB keys, and subsequent human editorial edits!
{
  const rows = buildBaselineRows();
  const ec1Tr = rows[0].translations as Record<string, Record<string, unknown>>;
  const ec2Tr = rows[1].translations as Record<string, Record<string, unknown>>;
  const ec3Tr = rows[2].translations as Record<string, Record<string, unknown>>;

  // 1. Pre-existing IDENTICAL translation on EC-001.de.visitorTakeaway (must survive rollback!)
  const identicalTakeaway = payload['EC-001'].de.visitorTakeaway!;
  ec1Tr.de.visitorTakeaway = identicalTakeaway;

  // 2. Pre-existing IDENTICAL stop rationale on EC-001.sr.journeyRationale['130'] (must survive rollback!)
  const identicalStopNote = payload['EC-001'].sr.journeyRationale!['130'];
  ec1Tr.sr.journeyRationale = { '130': identicalStopNote };

  // 3. Pre-existing DIFFERENT approved translation on EC-002.hu.visitorTakeaway (must never be overwritten!)
  const preExistingCustomHu = 'Egyedi, korábban jóváhagyott szerkesztői összefoglaló.';
  ec2Tr.hu.visitorTakeaway = preExistingCustomHu;

  // 4. Originally JSON null on EC-002.de.visitorTakeaway & EC-002.de.journeyRationale['130']
  ec2Tr.de.visitorTakeaway = null;
  ec2Tr.de.journeyRationale = { '130': null };

  // 5. Originally blank "" and whitespace "   " on EC-003.es.visitorTakeaway & EC-003.es.journeyRationale['54']
  ec3Tr.es.visitorTakeaway = '';
  ec3Tr.es.journeyRationale = { '54': '   ' };

  // 6. Pre-existing empty {} container on EC-003.ru.journeyRationale (must remain {} after rollback!)
  ec3Tr.ru.journeyRationale = {};

  // 7. Unrelated custom JSONB metadata on EC-001.de
  ec1Tr.de.editorialNote = 'Preserve unrelated metadata key';

  const backup = new Map<string, BackupEntry>();
  const fwd = simulateWave2Forward(rows, payload, backup);

  // 3 fields were already populated (EC-001.de.visitorTakeaway, EC-001.sr.journeyRationale.130, EC-002.hu.visitorTakeaway)
  assert(
    fwd.fieldsPromoted === 154 && backup.size === 154,
    `Pre-existing identical & custom translations produce ZERO provenance rows (promoted=${fwd.fieldsPromoted}, expected=154)`
  );
  assert(
    (rows[1].translations as any).hu.visitorTakeaway === preExistingCustomHu,
    'Pre-existing non-empty custom translation preserved during forward'
  );
  assert(
    (rows[1].translations as any).de.visitorTakeaway === payload['EC-002'].de.visitorTakeaway &&
      (rows[2].translations as any).es.visitorTakeaway === payload['EC-003'].es.visitorTakeaway,
    'Originally JSON null and blank string fields populated during forward'
  );

  // Simulate 2 subsequent human editorial edits AFTER Wave 2
  const humanEditedTakeaway = 'Nach Wave 2 redaktionell verfeinerter Ausblick.';
  const humanEditedStopNote = 'Post-Wave-2 editorial refinement on stop 51.';
  (rows[2].translations as any).de.visitorTakeaway = humanEditedTakeaway;
  (rows[4].translations as any).es.journeyRationale['51'] = humanEditedStopNote;

  const rb = simulateWave2Rollback(rows, backup);

  assert(
    rb.fieldsReverted === 152 && rb.preservedEdits === 2 && rb.backupDropped === false && backup.size === 2,
    `Rollback reverts 152 untouched Wave 2 fields, preserves 2 subsequent edits, retains backup (reverted=${rb.fieldsReverted}, preserved=${rb.preservedEdits}, backupSize=${backup.size})`
  );

  // Verify ALL preservation invariants after rollback:
  assert(
    (rows[0].translations as any).de.visitorTakeaway === identicalTakeaway,
    'Pre-existing IDENTICAL visitorTakeaway preserved after rollback'
  );
  assert(
    (rows[0].translations as any).sr.journeyRationale['130'] === identicalStopNote &&
      Object.keys((rows[0].translations as any).sr.journeyRationale).length === 1,
    'Pre-existing IDENTICAL journeyRationale stop preserved while newly added sibling stops removed'
  );
  assert(
    (rows[1].translations as any).hu.visitorTakeaway === preExistingCustomHu,
    'Pre-existing custom approved translation preserved after rollback'
  );
  assert(
    (rows[1].translations as any).de.visitorTakeaway === null &&
      (rows[1].translations as any).de.journeyRationale['130'] === null,
    'Originally JSON null fields restored to exact JSON null'
  );
  assert(
    (rows[2].translations as any).es.visitorTakeaway === '' &&
      (rows[2].translations as any).es.journeyRationale['54'] === '   ',
    'Originally "" and "   " blank strings restored to exact original whitespace'
  );
  assert(
    isPlainObject((rows[2].translations as any).ru.journeyRationale) &&
      Object.keys((rows[2].translations as any).ru.journeyRationale).length === 0,
    'Pre-existing empty {} journeyRationale container preserved as {} after rollback'
  );
  assert(
    !Object.prototype.hasOwnProperty.call((rows[2].translations as any).hu, 'journeyRationale'),
    'Newly created journeyRationale container removed cleanly when empty after rollback'
  );
  assert(
    (rows[2].translations as any).de.visitorTakeaway === humanEditedTakeaway &&
      (rows[4].translations as any).es.journeyRationale['51'] === humanEditedStopNote,
    'Subsequent human editorial edits preserved untouched by rollback'
  );
  assert(
    (rows[0].translations as any).de.editorialNote === 'Preserve unrelated metadata key',
    'Unrelated JSONB metadata keys preserved untouched'
  );
}

// -----------------------------------------------------------------------------
// 5. Strict Fail-Closed Guards (JSONB Type Safety, Country Isolation, Draft Guard)
// -----------------------------------------------------------------------------
console.log('\n5. Strict Fail-Closed Guards (JSONB Type Safety & Country Isolation)');

function expectAbort(label: string, fn: () => void, expectedSubstring: string): void {
  try {
    fn();
    assert(false, label, 'Expected abort error but succeeded');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(expectedSubstring), label, `got error: ${msg}`);
  }
}

// 5a. NULL country_code must abort (never auto-classified as RS)
expectAbort(
  'Aborts if target collection has NULL country_code',
  () => {
    const rows = buildBaselineRows();
    rows[0].country_code = null;
    simulateWave2Forward(rows, payload, new Map());
  },
  'NULL or blank country_code'
);

// 5b. Unpublished target EC-001..EC-005 must abort
expectAbort(
  'Aborts if EC-001..EC-005 is not published',
  () => {
    const rows = buildBaselineRows();
    rows[2].is_published = false;
    simulateWave2Forward(rows, payload, new Map());
  },
  'Expected EC-001..EC-005 to be published'
);

// 5c. Published pilot EC-006 must abort
expectAbort(
  'Aborts if pilot EC-006..EC-008 is unexpectedly published',
  () => {
    const rows = buildBaselineRows();
    rows.push({
      id: 'EC-007',
      country_code: 'RS',
      is_published: true,
      recommendation_ids: ['1'],
      hero_image: '/x.webp',
      translations: {},
    });
    simulateWave2Forward(rows, payload, new Map());
  },
  'Unpublished pilot collections unexpectedly published'
);

// 5d. Stop ID drift must abort
expectAbort(
  'Aborts if live recommendation_ids differ from Wave 2 stop rationale keys',
  () => {
    const rows = buildBaselineRows();
    rows[3].recommendation_ids = [...rows[3].recommendation_ids, '999'];
    simulateWave2Forward(rows, payload, new Map());
  },
  'Live recommendation_ids differ'
);

// 5e. Non-string leaf values (number, boolean, array, object) must abort
for (const [label, badValue] of [
  ['number', 42],
  ['boolean', true],
  ['array', ['unexpected']],
  ['object', { nested: 'value' }],
] as const) {
  expectAbort(
    `Aborts on populated non-string visitorTakeaway (${label})`,
    () => {
      const rows = buildBaselineRows();
      (rows[0].translations as any).de.visitorTakeaway = badValue;
      simulateWave2Forward(rows, payload, new Map());
    },
    'Unexpected JSONB type'
  );

  expectAbort(
    `Aborts on populated non-string journeyRationale.<stopId> (${label})`,
    () => {
      const rows = buildBaselineRows();
      (rows[0].translations as any).hu.journeyRationale = { '130': badValue };
      simulateWave2Forward(rows, payload, new Map());
    },
    'Unexpected JSONB type'
  );
}

// 5f. Non-object containers must abort
expectAbort(
  'Aborts if translations is non-object array',
  () => {
    const rows = buildBaselineRows();
    rows[0].translations = ['bad'];
    simulateWave2Forward(rows, payload, new Map());
  },
  'Unexpected JSONB type'
);
expectAbort(
  'Aborts if translations.<lang> is non-object string',
  () => {
    const rows = buildBaselineRows();
    (rows[0].translations as any).ru = 'corrupted';
    simulateWave2Forward(rows, payload, new Map());
  },
  'Unexpected JSONB type'
);
expectAbort(
  'Aborts if journeyRationale container is non-object array',
  () => {
    const rows = buildBaselineRows();
    (rows[0].translations as any).zh.journeyRationale = ['not-an-object'];
    simulateWave2Forward(rows, payload, new Map());
  },
  'Unexpected JSONB type'
);

// -----------------------------------------------------------------------------
// 6. Runtime Localization Service Compatibility (All 7 Languages, Zero Fallback)
// -----------------------------------------------------------------------------
console.log('\n6. Runtime Editorial Collection Localization Resolution');

{
  const promotedRows = buildBaselineRows();
  simulateWave2Forward(promotedRows, payload, new Map());

  const allSevenLangs = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const;
  let resolvedTakeaways = 0;
  let resolvedRationales = 0;

  for (let i = 0; i < INITIAL_EDITORIAL_COLLECTIONS.length; i += 1) {
    const base = INITIAL_EDITORIAL_COLLECTIONS[i];
    const promoted: EditorialCollection = {
      ...base,
      translations: promotedRows[i].translations as EditorialCollection['translations'],
    };

    for (const lang of allSevenLangs) {
      const takeaway = getLocalizedCollectionTakeaway(promoted, lang);
      if (takeaway.trim().length > 0) {
        if (lang === 'en' || takeaway.trim() !== (base.visitorTakeawayEn || '').trim()) {
          resolvedTakeaways += 1;
        }
      }

      for (const stopId of base.recommendationIds) {
        const rationale = getLocalizedCollectionStopRationale(
          promoted,
          { id: stopId, dbId: stopId },
          lang,
          { allowEnglishFallback: false }
        );
        if (rationale.trim().length > 0) {
          if (lang === 'en' || rationale.trim() !== (base.journeyRationale?.[stopId] || '').trim()) {
            resolvedRationales += 1;
          }
        }
      }
    }
  }

  assert(
    resolvedTakeaways === 35,
    `All 5 collections × 7 languages resolve native visitorTakeaway (got ${resolvedTakeaways}/35)`
  );
  assert(
    resolvedRationales === 154,
    `All 22 stops × 7 languages resolve native journeyRationale with allowEnglishFallback=false (got ${resolvedRationales}/154)`
  );
}

// =============================================================================
// SUMMARY
// =============================================================================
console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) {
  process.exit(1);
}
