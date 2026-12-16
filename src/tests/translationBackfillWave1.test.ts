/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Regression & Safety Test Suite — IDEMO Translation Backfill Wave 1
 *
 * Verifies:
 *   1. Exact unchanged approved translation payloads (30 HU = 180 fields,
 *      16 RS pilot stops = 168 fields, EC-006..EC-008 = 111 fields; 459 total)
 *      matching authoritative repository sources with zero blank entries.
 *   2. Strict compliance with all Wave 1 & Final Pre-Execution Safety Corrections:
 *      - Provenance-backed rollback via private RLS-locked service_role-only
 *        public.translation_backfill_wave1_backup_20261215.
 *      - Strict JSONB type safety: aborts on unexpected populated non-string
 *        leaf values or non-object containers (translations / locale / journeyRationale).
 *      - Strict explicit country isolation: zero NULL-to-RS country_code fallback
 *        across forward, rollback, precheck, and post-migration verify SQL.
 *      - Explicit exclusion of stops 116 & 132 in sr & zh (protects 13 SR & 13 ZH
 *        suspected English placeholders).
 *      - Preservation of EC-006..EC-008 as is_published = FALSE and EC-001..EC-005 untouched.
 *      - Strictly read-only pre-migration precheck SQL and post-migration verify SQL.
 *   3. Behavioral simulation covering provenance-backed rollback of:
 *      - Pre-existing identical values (preserved untouched).
 *      - Newly inserted values (removed cleanly; empty containers removed only if new).
 *      - Originally blank ("", "   ") and JSON null fields (restored in exact original form).
 *      - Originally SQL NULL translations column (restored cleanly).
 *      - Subsequent human editorial changes (preserved untouched; backup retained).
 *      - All unrelated JSONB content (preserved untouched).
 *      - Strict JSONB type-safety aborts on non-string values and non-object containers.
 *   4. Retention of frontend fallbacks and Supabase SSOT precedence in runtime helpers.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HUNGARY_RECOMMENDATIONS_HU } from '../data/hungaryRecommendationsHu';
import { PILOT_STOP_MISSING_TRANSLATIONS } from '../data/translations/serbia/pilotStopTranslations';
import { UNPUBLISHED_PILOT_COLLECTIONS } from '../lib/editorialCollectionPilot';
import { getLocalizedValue } from '../lib/utils';
import {
  getLocalizedCollectionTakeaway,
  getLocalizedCollectionStopRationale,
} from '../lib/editorialCollectionService';
import type { EditorialCollection } from '../types';

const ROOT = process.cwd();
const FORWARD_SQL_PATH = path.join(
  ROOT,
  'supabase/migrations/20261215040000_translation_backfill_wave1_ssot_promotion.sql'
);
const ROLLBACK_SQL_PATH = path.join(
  ROOT,
  'supabase/migrations/rollbacks/20261215040000_translation_backfill_wave1_ssot_promotion_rollback.sql'
);
const PRECHECK_SQL_PATH = path.join(
  ROOT,
  'supabase/tests/20261215040000_translation_backfill_wave1_precheck.sql'
);
const VERIFY_SQL_PATH = path.join(
  ROOT,
  'supabase/tests/20261215040000_translation_backfill_wave1_verify.sql'
);
const HU_SEED_SQL_PATH = path.join(
  ROOT,
  'supabase/migrations/20261211010000_seed_hungary_30_recommendations.sql'
);

interface ProvenanceRecord {
  targetTable: 'recommendations' | 'editorial_collections';
  targetRowId: string;
  countryCode: 'HU' | 'RS';
  locale: string;
  fieldPath: string;
  rowTranslationsWasNull: boolean;
  localeExistedBefore: boolean;
  containerExistedBefore: boolean;
  fieldExistedBefore: boolean;
  previousValue: unknown; // undefined when fieldExistedBefore === false; null | "" | "   " when true
  promotedValue: string;
}

function isPlainJsonObject(val: unknown): val is Record<string, unknown> {
  return val !== null && typeof val === 'object' && !Array.isArray(val);
}

function jsonTypeOf(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function extractDollarQuotedJson<T = any>(sql: string, tag: string): T {
  const startToken = `$${tag}$`;
  const firstIdx = sql.indexOf(startToken);
  assert.ok(firstIdx !== -1, `Missing opening tag ${startToken}`);
  const secondIdx = sql.indexOf(startToken, firstIdx + startToken.length);
  assert.ok(secondIdx !== -1, `Missing closing tag ${startToken}`);
  const raw = sql.slice(firstIdx + startToken.length, secondIdx).trim();
  return JSON.parse(raw) as T;
}

// Mirrors exact PostgreSQL forward merge + provenance capture + JSONB type-safety aborts
function simulateForwardRecWithProvenance(
  rowId: string,
  countryCode: 'HU' | 'RS',
  existingTranslations: unknown,
  localePatchMap: Record<string, Record<string, string>>,
  backupStore: Map<string, ProvenanceRecord>
): { next: Record<string, any> | null; updated: boolean; fieldsPromoted: number } {
  const rowTrWasNull = existingTranslations === null || existingTranslations === undefined;
  if (!rowTrWasNull && !isPlainJsonObject(existingTranslations)) {
    throw new Error(
      `WAVE 1 ABORTED: Unexpected JSONB type on recommendations.translations (${jsonTypeOf(existingTranslations)})`
    );
  }

  const origTr: Record<string, any> = rowTrWasNull ? {} : structuredClone(existingTranslations as Record<string, any>);
  const nextTr: Record<string, any> = structuredClone(origTr);
  let fieldsPromoted = 0;

  for (const [lang, fields] of Object.entries(localePatchMap)) {
    const localeExistedBefore = Object.prototype.hasOwnProperty.call(origTr, lang);
    if (localeExistedBefore && !isPlainJsonObject(origTr[lang])) {
      throw new Error(
        `WAVE 1 ABORTED: Unexpected JSONB type on recommendations.translations->${lang} (${jsonTypeOf(origTr[lang])})`
      );
    }

    const origLangObj: Record<string, any> = localeExistedBefore ? origTr[lang] : {};
    const langObj: Record<string, any> = structuredClone(origLangObj);

    for (const [field, val] of Object.entries(fields)) {
      if (typeof val !== 'string' || val.trim() === '') continue;

      const fieldExistedBefore = Object.prototype.hasOwnProperty.call(origLangObj, field);
      let shouldPopulate = false;
      let prevVal: unknown = undefined;

      if (!fieldExistedBefore) {
        shouldPopulate = true;
      } else {
        const cur = origLangObj[field];
        const curType = jsonTypeOf(cur);
        if (curType === 'null') {
          shouldPopulate = true;
          prevVal = null;
        } else if (curType === 'string') {
          if ((cur as string).trim() === '') {
            shouldPopulate = true;
            prevVal = cur;
          }
        } else {
          throw new Error(
            `WAVE 1 ABORTED: Unexpected JSONB type on recommendations (${lang}.${field}: ${curType})`
          );
        }
      }

      if (shouldPopulate) {
        langObj[field] = val;
        const pk = `recommendations::${rowId}::${lang}::${field}`;
        if (!backupStore.has(pk)) {
          backupStore.set(pk, {
            targetTable: 'recommendations',
            targetRowId: rowId,
            countryCode,
            locale: lang,
            fieldPath: field,
            rowTranslationsWasNull: rowTrWasNull,
            localeExistedBefore,
            containerExistedBefore: localeExistedBefore,
            fieldExistedBefore,
            previousValue: prevVal,
            promotedValue: val,
          });
        }
        fieldsPromoted++;
      }
    }

    if (JSON.stringify(langObj) !== JSON.stringify(origLangObj)) {
      nextTr[lang] = langObj;
    }
  }

  const updated = JSON.stringify(nextTr) !== JSON.stringify(origTr);
  return {
    next: updated ? nextTr : (rowTrWasNull ? null : origTr),
    updated,
    fieldsPromoted,
  };
}

// Mirrors exact PostgreSQL provenance-driven rollback for recommendations
function simulateRollbackRecWithProvenance(
  rowId: string,
  liveTranslations: unknown,
  backupStore: Map<string, ProvenanceRecord>
): {
  next: Record<string, any> | null;
  reverted: boolean;
  fieldsReverted: number;
  preservedEdits: number;
  backupDropped: boolean;
} {
  const rowRecords = [...backupStore.values()].filter(
    (r) => r.targetTable === 'recommendations' && r.targetRowId === rowId
  );
  if (rowRecords.length === 0) {
    return {
      next: liveTranslations as Record<string, any> | null,
      reverted: false,
      fieldsReverted: 0,
      preservedEdits: 0,
      backupDropped: backupStore.size === 0,
    };
  }

  if (!isPlainJsonObject(liveTranslations)) {
    return {
      next: liveTranslations as Record<string, any> | null,
      reverted: false,
      fieldsReverted: 0,
      preservedEdits: rowRecords.length,
      backupDropped: false,
    };
  }

  const origLive = structuredClone(liveTranslations);
  const nextTr = structuredClone(origLive);
  const rowTrWasNull = rowRecords.some((r) => r.rowTranslationsWasNull);
  let fieldsReverted = 0;
  let preservedEdits = 0;

  const locales = [...new Set(rowRecords.map((r) => r.locale))].sort();
  for (const lang of locales) {
    const locRecords = rowRecords.filter((r) => r.locale === lang);
    const localeExistedBefore = locRecords.some((r) => r.localeExistedBefore);

    if (!Object.prototype.hasOwnProperty.call(nextTr, lang) || !isPlainJsonObject(nextTr[lang])) {
      preservedEdits += locRecords.length;
      continue;
    }

    const langObj: Record<string, any> = { ...(nextTr[lang] as Record<string, any>) };
    for (const prov of locRecords) {
      if (
        Object.prototype.hasOwnProperty.call(langObj, prov.fieldPath) &&
        typeof langObj[prov.fieldPath] === 'string' &&
        langObj[prov.fieldPath] === prov.promotedValue
      ) {
        if (prov.fieldExistedBefore) {
          langObj[prov.fieldPath] = prov.previousValue;
        } else {
          delete langObj[prov.fieldPath];
        }
        backupStore.delete(`recommendations::${rowId}::${lang}::${prov.fieldPath}`);
        fieldsReverted++;
      } else {
        preservedEdits++;
      }
    }

    if (Object.keys(langObj).length === 0 && !localeExistedBefore) {
      delete nextTr[lang];
    } else {
      nextTr[lang] = langObj;
    }
  }

  let finalTr: Record<string, any> | null = nextTr;
  let reverted = JSON.stringify(nextTr) !== JSON.stringify(origLive);
  if (Object.keys(nextTr).length === 0 && rowTrWasNull) {
    finalTr = null;
    reverted = true;
  }

  return {
    next: finalTr,
    reverted,
    fieldsReverted,
    preservedEdits,
    backupDropped: backupStore.size === 0 && preservedEdits === 0,
  };
}

// Mirrors exact PostgreSQL forward merge + provenance capture + JSONB type-safety aborts for editorial_collections
function simulateForwardCollectionWithProvenance(
  colId: string,
  existingTranslations: unknown,
  colPatchMap: Record<string, { visitorTakeaway?: string; journeyRationale?: Record<string, string> }>,
  backupStore: Map<string, ProvenanceRecord>
): { next: Record<string, any>; updated: boolean; fieldsPromoted: number } {
  const rowTrWasNull = existingTranslations === null || existingTranslations === undefined;
  if (!rowTrWasNull && !isPlainJsonObject(existingTranslations)) {
    throw new Error(
      `WAVE 1 ABORTED: Unexpected JSONB type on editorial_collections.translations (${jsonTypeOf(existingTranslations)})`
    );
  }

  const origTr: Record<string, any> = rowTrWasNull ? {} : structuredClone(existingTranslations as Record<string, any>);
  const nextTr: Record<string, any> = structuredClone(origTr);
  let fieldsPromoted = 0;

  for (const [lang, patch] of Object.entries(colPatchMap)) {
    const localeExistedBefore = Object.prototype.hasOwnProperty.call(origTr, lang);
    if (localeExistedBefore && !isPlainJsonObject(origTr[lang])) {
      throw new Error(
        `WAVE 1 ABORTED: Unexpected JSONB type on editorial_collections.translations->${lang} (${jsonTypeOf(origTr[lang])})`
      );
    }

    const origLangObj: Record<string, any> = localeExistedBefore ? origTr[lang] : {};
    const langObj: Record<string, any> = structuredClone(origLangObj);

    if (typeof patch.visitorTakeaway === 'string' && patch.visitorTakeaway.trim() !== '') {
      const fieldExistedBefore = Object.prototype.hasOwnProperty.call(origLangObj, 'visitorTakeaway');
      let shouldPopulate = false;
      let prevVal: unknown = undefined;

      if (!fieldExistedBefore) {
        shouldPopulate = true;
      } else {
        const cur = origLangObj.visitorTakeaway;
        const curType = jsonTypeOf(cur);
        if (curType === 'null') {
          shouldPopulate = true;
          prevVal = null;
        } else if (curType === 'string') {
          if ((cur as string).trim() === '') {
            shouldPopulate = true;
            prevVal = cur;
          }
        } else {
          throw new Error(
            `WAVE 1 ABORTED: Unexpected JSONB type on editorial_collections (${lang}.visitorTakeaway: ${curType})`
          );
        }
      }

      if (shouldPopulate) {
        langObj.visitorTakeaway = patch.visitorTakeaway;
        const pk = `editorial_collections::${colId}::${lang}::visitorTakeaway`;
        if (!backupStore.has(pk)) {
          backupStore.set(pk, {
            targetTable: 'editorial_collections',
            targetRowId: colId,
            countryCode: 'RS',
            locale: lang,
            fieldPath: 'visitorTakeaway',
            rowTranslationsWasNull: rowTrWasNull,
            localeExistedBefore,
            containerExistedBefore: localeExistedBefore,
            fieldExistedBefore,
            previousValue: prevVal,
            promotedValue: patch.visitorTakeaway,
          });
        }
        fieldsPromoted++;
      }
    }

    if (patch.journeyRationale && isPlainJsonObject(patch.journeyRationale)) {
      const jrExistedBefore = Object.prototype.hasOwnProperty.call(origLangObj, 'journeyRationale');
      if (jrExistedBefore && !isPlainJsonObject(origLangObj.journeyRationale)) {
        throw new Error(
          `WAVE 1 ABORTED: Unexpected JSONB type on editorial_collections (${lang}.journeyRationale: ${jsonTypeOf(origLangObj.journeyRationale)})`
        );
      }

      const origJrObj: Record<string, any> = jrExistedBefore ? origLangObj.journeyRationale : {};
      const jrObj: Record<string, any> = structuredClone(origJrObj);

      for (const [stopId, note] of Object.entries(patch.journeyRationale)) {
        if (typeof note !== 'string' || note.trim() === '') continue;

        const fieldExistedBefore = Object.prototype.hasOwnProperty.call(origJrObj, stopId);
        let shouldPopulate = false;
        let prevVal: unknown = undefined;

        if (!fieldExistedBefore) {
          shouldPopulate = true;
        } else {
          const cur = origJrObj[stopId];
          const curType = jsonTypeOf(cur);
          if (curType === 'null') {
            shouldPopulate = true;
            prevVal = null;
          } else if (curType === 'string') {
            if ((cur as string).trim() === '') {
              shouldPopulate = true;
              prevVal = cur;
            }
          } else {
            throw new Error(
              `WAVE 1 ABORTED: Unexpected JSONB type on editorial_collections (${lang}.journeyRationale.${stopId}: ${curType})`
            );
          }
        }

        if (shouldPopulate) {
          jrObj[stopId] = note;
          const fieldPath = `journeyRationale.${stopId}`;
          const pk = `editorial_collections::${colId}::${lang}::${fieldPath}`;
          if (!backupStore.has(pk)) {
            backupStore.set(pk, {
              targetTable: 'editorial_collections',
              targetRowId: colId,
              countryCode: 'RS',
              locale: lang,
              fieldPath,
              rowTranslationsWasNull: rowTrWasNull,
              localeExistedBefore,
              containerExistedBefore: jrExistedBefore,
              fieldExistedBefore,
              previousValue: prevVal,
              promotedValue: note,
            });
          }
          fieldsPromoted++;
        }
      }

      if (JSON.stringify(jrObj) !== JSON.stringify(origJrObj)) {
        langObj.journeyRationale = jrObj;
      }
    }

    if (JSON.stringify(langObj) !== JSON.stringify(origLangObj)) {
      nextTr[lang] = langObj;
    }
  }

  return {
    next: nextTr,
    updated: JSON.stringify(nextTr) !== JSON.stringify(origTr),
    fieldsPromoted,
  };
}

// Mirrors exact PostgreSQL provenance-driven rollback for editorial_collections
function simulateRollbackCollectionWithProvenance(
  colId: string,
  liveTranslations: unknown,
  backupStore: Map<string, ProvenanceRecord>
): {
  next: Record<string, any>;
  reverted: boolean;
  fieldsReverted: number;
  preservedEdits: number;
  backupDropped: boolean;
} {
  const rowRecords = [...backupStore.values()].filter(
    (r) => r.targetTable === 'editorial_collections' && r.targetRowId === colId
  );
  if (rowRecords.length === 0 || !isPlainJsonObject(liveTranslations)) {
    return {
      next: (liveTranslations as Record<string, any>) || {},
      reverted: false,
      fieldsReverted: 0,
      preservedEdits: isPlainJsonObject(liveTranslations) ? 0 : rowRecords.length,
      backupDropped: backupStore.size === 0,
    };
  }

  const origLive = structuredClone(liveTranslations);
  const nextTr = structuredClone(origLive);
  let fieldsReverted = 0;
  let preservedEdits = 0;

  const locales = [...new Set(rowRecords.map((r) => r.locale))].sort();
  for (const lang of locales) {
    const locRecords = rowRecords.filter((r) => r.locale === lang);
    const localeExistedBefore = locRecords.some((r) => r.localeExistedBefore);

    if (!Object.prototype.hasOwnProperty.call(nextTr, lang) || !isPlainJsonObject(nextTr[lang])) {
      preservedEdits += locRecords.length;
      continue;
    }

    const langObj: Record<string, any> = structuredClone(nextTr[lang] as Record<string, any>);

    // visitorTakeaway
    for (const prov of locRecords.filter((r) => r.fieldPath === 'visitorTakeaway')) {
      if (
        Object.prototype.hasOwnProperty.call(langObj, 'visitorTakeaway') &&
        typeof langObj.visitorTakeaway === 'string' &&
        langObj.visitorTakeaway === prov.promotedValue
      ) {
        if (prov.fieldExistedBefore) {
          langObj.visitorTakeaway = prov.previousValue;
        } else {
          delete langObj.visitorTakeaway;
        }
        backupStore.delete(`editorial_collections::${colId}::${lang}::visitorTakeaway`);
        fieldsReverted++;
      } else {
        preservedEdits++;
      }
    }

    // journeyRationale.<stopId>
    const jrRecords = locRecords.filter((r) => r.fieldPath.startsWith('journeyRationale.'));
    if (jrRecords.length > 0) {
      const jrExistedBefore = jrRecords.some((r) => r.containerExistedBefore);
      if (!Object.prototype.hasOwnProperty.call(langObj, 'journeyRationale') || !isPlainJsonObject(langObj.journeyRationale)) {
        preservedEdits += jrRecords.length;
      } else {
        const jrObj: Record<string, any> = { ...(langObj.journeyRationale as Record<string, any>) };
        for (const prov of jrRecords) {
          const stopId = prov.fieldPath.slice('journeyRationale.'.length);
          if (
            Object.prototype.hasOwnProperty.call(jrObj, stopId) &&
            typeof jrObj[stopId] === 'string' &&
            jrObj[stopId] === prov.promotedValue
          ) {
            if (prov.fieldExistedBefore) {
              jrObj[stopId] = prov.previousValue;
            } else {
              delete jrObj[stopId];
            }
            backupStore.delete(`editorial_collections::${colId}::${lang}::${prov.fieldPath}`);
            fieldsReverted++;
          } else {
            preservedEdits++;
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
      delete nextTr[lang];
    } else {
      nextTr[lang] = langObj;
    }
  }

  return {
    next: nextTr,
    reverted: JSON.stringify(nextTr) !== JSON.stringify(origLive),
    fieldsReverted,
    preservedEdits,
    backupDropped: backupStore.size === 0 && preservedEdits === 0,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

const forwardSql = fs.readFileSync(FORWARD_SQL_PATH, 'utf8');
const rollbackSql = fs.readFileSync(ROLLBACK_SQL_PATH, 'utf8');
const precheckSql = fs.readFileSync(PRECHECK_SQL_PATH, 'utf8');
const verifySql = fs.readFileSync(VERIFY_SQL_PATH, 'utf8');
const huSeedSql = fs.readFileSync(HU_SEED_SQL_PATH, 'utf8');

const fwdHu = extractDollarQuotedJson<Record<string, Record<string, Record<string, string>>>>(
  forwardSql,
  'hu_wave1_payload'
);
const fwdRs = extractDollarQuotedJson<Record<string, Record<string, Record<string, string>>>>(
  forwardSql,
  'rs_wave1_payload'
);
const fwdEc = extractDollarQuotedJson<
  Record<string, Record<string, { visitorTakeaway?: string; journeyRationale?: Record<string, string> }>>
>(forwardSql, 'ec_wave1_payload');

// ---------------------------------------------------------------------------
// CHECK 1: Approved forward payloads are intact, non-blank & total 459 fields
// ---------------------------------------------------------------------------
test('Check 1: Approved forward JSONB payloads are non-blank and total exactly 459 fields', () => {
  let total = 0;
  for (const [id, locales] of Object.entries(fwdHu)) {
    for (const [lang, fields] of Object.entries(locales)) {
      for (const [k, v] of Object.entries(fields)) {
        assert.ok(typeof v === 'string' && v.trim().length > 0, `Blank HU value at ${id}.${lang}.${k}`);
        total++;
      }
    }
  }
  for (const [id, locales] of Object.entries(fwdRs)) {
    for (const [lang, fields] of Object.entries(locales)) {
      for (const [k, v] of Object.entries(fields)) {
        assert.ok(typeof v === 'string' && v.trim().length > 0, `Blank RS value at ${id}.${lang}.${k}`);
        total++;
      }
    }
  }
  for (const [cid, locales] of Object.entries(fwdEc)) {
    for (const [lang, patch] of Object.entries(locales)) {
      if (patch.visitorTakeaway !== undefined) {
        assert.ok(patch.visitorTakeaway.trim().length > 0, `Blank takeaway at ${cid}.${lang}`);
        total++;
      }
      if (patch.journeyRationale) {
        for (const [sid, note] of Object.entries(patch.journeyRationale)) {
          assert.ok(typeof note === 'string' && note.trim().length > 0, `Blank rationale at ${cid}.${lang}.${sid}`);
          total++;
        }
      }
    }
  }
  assert.equal(total, 459, 'Approved Wave 1 payload must remain exactly 459 fields (180 HU + 168 RS + 111 EC)');
});

// ---------------------------------------------------------------------------
// CHECK 2: Hungary — exact 30 canonical IDs × 6 fields = 180 fields
// ---------------------------------------------------------------------------
test('Check 2: Hungary payload matches all 30 canonical HU IDs (180 fields) 1-to-1 with source & seed', () => {
  const seedIds = [...new Set([...huSeedSql.matchAll(/'(hu-[a-z]+-\d{2})'/g)].map((m) => m[1]))].sort();
  const packIds = Object.keys(HUNGARY_RECOMMENDATIONS_HU).sort();
  const sqlIds = Object.keys(fwdHu).sort();

  assert.equal(seedIds.length, 30, 'Expected 30 HU seed IDs');
  assert.deepEqual(sqlIds, seedIds, 'Wave 1 HU IDs must match canonical HU seed IDs exactly');
  assert.deepEqual(sqlIds, packIds, 'Wave 1 HU IDs must match HUNGARY_RECOMMENDATIONS_HU exactly');

  let fieldCount = 0;
  for (const id of sqlIds) {
    assert.deepEqual(Object.keys(fwdHu[id]), ['hu'], `HU record ${id} must only target 'hu' locale`);
    assert.deepEqual(fwdHu[id].hu, HUNGARY_RECOMMENDATIONS_HU[id], `HU payload mismatch for ${id}`);
    fieldCount += Object.keys(fwdHu[id].hu).length;
  }
  assert.equal(fieldCount, 180, 'Expected exactly 180 HU fields (30 recs × 6 fields)');
});

// ---------------------------------------------------------------------------
// CHECK 3: Serbia 16 pilot stops + strict exclusion of 13 SR & 13 ZH placeholders
// ---------------------------------------------------------------------------
test('Check 3: Serbia 16 pilot stops match canonical IDs and explicitly exclude 116 & 132 sr/zh placeholders', () => {
  const expectedStops = [
    '121', '122', '2', '128', '116',
    '73', '28', '53', '90', '111',
    'G-01', 'G-02', 'G-03', 'G-04', 'G-07', '132',
  ].sort();

  const sqlStops = Object.keys(fwdRs).sort();
  assert.equal(sqlStops.length, 16, 'Expected exactly 16 Serbia pilot stop IDs');
  assert.deepEqual(sqlStops, expectedStops, 'RS stop IDs must match EC-006..EC-008 stops exactly');

  const countsByLang: Record<string, number> = { en: 0, sr: 0, hu: 0, de: 0, es: 0, ru: 0, zh: 0 };
  let totalFields = 0;

  for (const [id, locales] of Object.entries(fwdRs)) {
    assert.equal(locales.en, undefined, `Wave 1 must NEVER target 'en' on RS stop ${id}`);
    assert.equal(locales.sr, undefined, `Wave 1 must NEVER target 'sr' on RS stop ${id} (protects 13 SR placeholders)`);
    if (id === '116' || id === '132') {
      assert.equal(
        locales.zh,
        undefined,
        `Wave 1 must explicitly EXCLUDE 'zh' on stop ${id} (protects 13 ZH suspected English placeholders)`
      );
    }

    for (const [lang, fields] of Object.entries(locales)) {
      countsByLang[lang] = (countsByLang[lang] || 0) + 1;
      const sourceEntry = PILOT_STOP_MISSING_TRANSLATIONS[lang]?.[id];
      assert.ok(sourceEntry, `Missing authoritative source for RS ${id}.${lang}`);
      assert.deepEqual(fields, sourceEntry, `RS payload mismatch for ${id}.${lang}`);
      totalFields += Object.keys(fields).length;
    }
  }

  assert.equal(countsByLang.en, 0);
  assert.equal(countsByLang.sr, 0);
  assert.equal(countsByLang.hu, 16, 'All 16 pilot stops must have hu');
  assert.equal(countsByLang.de, 7, '7 missing pilot stops must have de');
  assert.equal(countsByLang.es, 7, '7 missing pilot stops must have es');
  assert.equal(countsByLang.ru, 7, '7 missing pilot stops must have ru');
  assert.equal(countsByLang.zh, 5, '5 missing craft stops (G-01..G-04, G-07) must have zh; 116 & 132 excluded');
  assert.equal(totalFields, 168, 'Expected exactly 168 RS fields (42 locale-rows × 4 fields)');
});

// ---------------------------------------------------------------------------
// CHECK 4: EC-006..EC-008 editorial notes & journey rationales only
// ---------------------------------------------------------------------------
test('Check 4: EC-006..EC-008 payload promotes ONLY missing visitorTakeaway (5 langs) & journeyRationale (6 langs)', () => {
  const ecIds = Object.keys(fwdEc).sort();
  assert.deepEqual(ecIds, ['EC-006', 'EC-007', 'EC-008'], 'Must target ONLY EC-006, EC-007, EC-008');

  let takeawayCount = 0;
  let rationaleCount = 0;

  for (const cid of ecIds) {
    const sourceCol = UNPUBLISHED_PILOT_COLLECTIONS.find((c) => c.id === cid);
    assert.ok(sourceCol, `Missing source pilot collection ${cid}`);
    assert.equal(sourceCol.isPublished, false, `${cid} must remain unpublished in source`);

    const locales = fwdEc[cid];
    assert.deepEqual(
      Object.keys(locales).sort(),
      ['de', 'es', 'hu', 'ru', 'sr', 'zh'],
      `${cid} must target sr, hu, de, es, ru, zh only (en already complete)`
    );

    for (const [lang, patch] of Object.entries(locales)) {
      const allowedKeys = lang === 'sr' ? ['journeyRationale'] : ['journeyRationale', 'visitorTakeaway'];
      assert.deepEqual(
        Object.keys(patch).sort(),
        allowedKeys,
        `${cid}.${lang} must ONLY carry ${allowedKeys.join(', ')} — never overwrite title/subtitle/introduction/scope`
      );

      const srcTr: { visitorTakeaway?: string; journeyRationale?: Record<string, string> } =
        (sourceCol.translations as Record<string, { visitorTakeaway?: string; journeyRationale?: Record<string, string> }>)?.[lang] || {};
      if (lang !== 'sr') {
        assert.equal(patch.visitorTakeaway, srcTr.visitorTakeaway, `${cid}.${lang}.visitorTakeaway mismatch`);
        takeawayCount++;
      }

      const expectedStopIds = [...sourceCol.recommendationIds].sort();
      const actualStopIds = Object.keys(patch.journeyRationale || {}).sort();
      assert.deepEqual(actualStopIds, expectedStopIds, `${cid}.${lang}.journeyRationale stop IDs mismatch`);

      for (const sid of expectedStopIds) {
        assert.equal(
          patch.journeyRationale?.[sid],
          srcTr.journeyRationale?.[sid],
          `${cid}.${lang}.journeyRationale.${sid} mismatch`
        );
        rationaleCount++;
      }
    }
  }

  assert.equal(takeawayCount, 15, 'Expected 15 visitorTakeaway fields (3 collections × 5 languages)');
  assert.equal(rationaleCount, 96, 'Expected 96 journeyRationale fields (16 stops × 6 languages)');
});

// ---------------------------------------------------------------------------
// CHECK 5: SQL safeguards — private backup RLS, strict country isolation, JSONB
//          type safety aborts, draft protection, and read-only pre/post SQL
// ---------------------------------------------------------------------------
test('Check 5: SQL scripts enforce private provenance backup, strict RS/HU isolation, JSONB type aborts & read-only checks', () => {
  assert.match(forwardSql, /^BEGIN;/m, 'Forward SQL must open atomic transaction');
  assert.match(forwardSql, /^COMMIT;\s*$/m, 'Forward SQL must close atomic transaction');
  assert.match(rollbackSql, /^BEGIN;/m, 'Rollback SQL must open atomic transaction');
  assert.match(rollbackSql, /^COMMIT;\s*$/m, 'Rollback SQL must close atomic transaction');

  // Private provenance backup table security (matches rpe_canonical_migration_backup_20261215)
  assert.match(forwardSql, /CREATE TABLE IF NOT EXISTS public\.translation_backfill_wave1_backup_20261215\b/);
  assert.match(forwardSql, /ALTER TABLE public\.translation_backfill_wave1_backup_20261215 ENABLE ROW LEVEL SECURITY;/);
  assert.match(forwardSql, /REVOKE ALL ON TABLE public\.translation_backfill_wave1_backup_20261215 FROM PUBLIC, anon, authenticated;/);
  assert.match(forwardSql, /GRANT ALL ON TABLE public\.translation_backfill_wave1_backup_20261215 TO service_role;/);
  assert.match(forwardSql, /chk_wave1_backup_prev_value_consistency/);
  assert.match(forwardSql, /pg_advisory_xact_lock\(2026121504\)/);
  assert.match(rollbackSql, /pg_advisory_xact_lock\(2026121504\)/);
  assert.match(rollbackSql, /FROM public\.translation_backfill_wave1_backup_20261215/);
  assert.match(rollbackSql, /IF v_remaining_backup_rows = 0 AND v_preserved_edits = 0 THEN\s+DROP TABLE public\.translation_backfill_wave1_backup_20261215;/);

  // Zero unauthorized DDL / metadata / publication / imagery / partner mutations
  for (const [label, sql] of [
    ['forward', forwardSql],
    ['rollback', rollbackSql],
  ] as const) {
    assert.doesNotMatch(sql, /\bCREATE\s+(FUNCTION|VIEW|INDEX|TRIGGER|EXTENSION)\b/i, `${label} must not create functions/views/indexes/triggers`);
    assert.doesNotMatch(sql, /\bSET\s+is_published\b/i, `${label} must NEVER modify is_published`);
    assert.doesNotMatch(sql, /\bSET\s+image_url\b/i, `${label} must NEVER modify image_url`);
    assert.doesNotMatch(sql, /\bSET\s+hero_image\b/i, `${label} must NEVER modify hero_image`);
    assert.doesNotMatch(sql, /\bSET\s+metadata\b/i, `${label} must NEVER modify metadata`);
    assert.doesNotMatch(sql, /\bpublic\.partners\b/i, `${label} must NEVER touch partners`);
    assert.match(
      sql,
      /AND UPPER\(BTRIM\(country_code\)\) = 'RS'\s+AND is_published = FALSE/,
      `${label} must restrict editorial_collections updates to explicit RS unpublished pilots`
    );
  }

  // Strict country isolation across ALL 4 SQL files: NEVER classify NULL country_code as 'RS'
  for (const [label, sql] of [
    ['forward', forwardSql],
    ['rollback', rollbackSql],
    ['precheck', precheckSql],
    ['verify', verifySql],
  ] as const) {
    assert.doesNotMatch(
      sql,
      /COALESCE\([^)]*country_code[^)]*,\s*'RS'\)/i,
      `${label} must NEVER classify NULL country_code as 'RS'`
    );
  }

  // Preflight & JSONB type-safety abort guards in forward SQL
  assert.match(forwardSql, /WAVE 1 ABORTED: Target recommendation source_id\(s\) have NULL or blank country_code/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Missing canonical HU recommendations with explicit country_code = ''HU''/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Missing canonical RS pilot stop recommendations with explicit country_code = ''RS''/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Missing RS pilot collections with explicit country_code = ''RS''/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Pilot collections unexpectedly published/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Unexpected JSONB type on public\.recommendations\.translations/);
  assert.match(forwardSql, /WAVE 1 ABORTED: Unexpected JSONB type on public\.editorial_collections/);
  assert.match(forwardSql, /Refusing to overwrite populated non-string value/);

  // Both precheck and post-migration verification SQL must be strictly read-only
  for (const [label, sql] of [
    ['precheck', precheckSql],
    ['verify', verifySql],
  ] as const) {
    assert.doesNotMatch(sql, /\b(INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE)\b/i, `${label} SQL must be strictly read-only`);
  }
  assert.match(precheckSql, /fields_requiring_backfill/);
  assert.match(precheckSql, /fields_already_populated_string/);
  assert.match(precheckSql, /null_country_rows_found/);
  assert.match(precheckSql, /unexpected_non_string_or_container_count/);
  assert.match(precheckSql, /guardrail_ec_006_008_draft_check/);
  assert.match(precheckSql, /guardrail_rs_116_132_placeholders_excluded/);

  assert.match(verifySql, /hu_30_recommendations/);
  assert.match(verifySql, /rs_16_pilot_stops_locales/);
  assert.match(verifySql, /rs_placeholders_untouched/);
  assert.match(verifySql, /ec_006_008_pilots_complete_and_draft/);
  assert.match(verifySql, /ec_001_005_published_untouched/);
});

// ---------------------------------------------------------------------------
// CHECK 6: Provenance-backed rollback tests (pre-existing identical, newly inserted,
//          originally blank/null, SQL NULL translations, subsequent edits, unrelated keys)
// ---------------------------------------------------------------------------
test('Check 6: Provenance-backed rollback preserves pre-existing identical values, exact blank/null forms, subsequent edits & unrelated JSONB', () => {
  // 6a. Pre-existing IDENTICAL translation + originally missing + blank "" + whitespace "   " + JSON null + unrelated keys
  const backupHu = new Map<string, ProvenanceRecord>();
  const huInitial = {
    de: { title: 'Burgviertel Buda & Fischerbastei', location: 'Burgberg, Budapest' },
    customMeta: { verifiedBy: 'editor-1' },
    hu: {
      // Exact byte-for-byte IDENTICAL string already existed before Wave 1!
      title: HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].title,
      // Originally blank empty string
      shortDescription: '',
      // Originally blank whitespace string
      longDescription: '   ',
      // Originally JSON null
      location: null,
      // bestTimeToVisit & insiderTip are originally MISSING keys
      // Unrelated key inside hu locale
      curatorNote: 'Keep existing curated note',
    },
  };

  const huFwd1 = simulateForwardRecWithProvenance(
    'row-hu-1',
    'HU',
    huInitial,
    fwdHu['hu-budapest-01'],
    backupHu
  );
  assert.equal(huFwd1.updated, true);
  // Only 5 fields promoted (title already existed identically -> skipped, NO provenance row!)
  assert.equal(huFwd1.fieldsPromoted, 5, 'Pre-existing identical title must be skipped and not counted as promoted');
  assert.equal(backupHu.size, 5, 'Provenance table must contain ONLY the 5 actually modified fields');
  assert.equal(backupHu.has('recommendations::row-hu-1::hu::title'), false, 'Pre-existing identical title must have ZERO provenance row');
  assert.deepEqual(huFwd1.next!.de, huInitial.de, 'Unrelated locale preserved');
  assert.deepEqual(huFwd1.next!.customMeta, huInitial.customMeta, 'Unrelated root key preserved');
  assert.equal(huFwd1.next!.hu.curatorNote, 'Keep existing curated note', 'Unrelated locale key preserved');
  assert.equal(huFwd1.next!.hu.shortDescription, HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].shortDescription);
  assert.equal(huFwd1.next!.hu.longDescription, HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].longDescription);
  assert.equal(huFwd1.next!.hu.location, HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].location);
  assert.equal(huFwd1.next!.hu.bestTimeToVisit, HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].bestTimeToVisit);
  assert.equal(huFwd1.next!.hu.insiderTip, HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].insiderTip);

  // 2nd forward run is a strict 0-diff no-op
  const huFwd2 = simulateForwardRecWithProvenance(
    'row-hu-1',
    'HU',
    huFwd1.next,
    fwdHu['hu-budapest-01'],
    backupHu
  );
  assert.equal(huFwd2.updated, false, '2nd forward run must be 0-diff idempotent');
  assert.equal(huFwd2.fieldsPromoted, 0);
  assert.equal(backupHu.size, 5);

  // Clean rollback restores EXACT pre-Wave-1 state:
  // - Pre-existing identical title PRESERVED untouched!
  // - Originally "" restored to ""!
  // - Originally "   " restored to "   "!
  // - Originally JSON null restored to null!
  // - Originally missing bestTimeToVisit & insiderTip REMOVED!
  // - Unrelated de, customMeta, curatorNote PRESERVED!
  const huCleanRb = simulateRollbackRecWithProvenance('row-hu-1', huFwd1.next, backupHu);
  assert.equal(huCleanRb.reverted, true);
  assert.equal(huCleanRb.fieldsReverted, 5);
  assert.equal(huCleanRb.preservedEdits, 0);
  assert.equal(huCleanRb.backupDropped, true, 'Backup table drops cleanly when 0 provenance rows remain');
  assert.deepEqual(huCleanRb.next, huInitial, 'Clean rollback must restore exact pre-Wave-1 JSONB including identical, blank, and null values');
  assert.equal('bestTimeToVisit' in huCleanRb.next!.hu, false, 'Originally missing key must be removed');
  assert.equal('insiderTip' in huCleanRb.next!.hu, false, 'Originally missing key must be removed');
  assert.strictEqual(huCleanRb.next!.hu.shortDescription, '', 'Originally empty string must be restored as ""');
  assert.strictEqual(huCleanRb.next!.hu.longDescription, '   ', 'Originally whitespace string must be restored as "   "');
  assert.strictEqual(huCleanRb.next!.hu.location, null, 'Originally JSON null must be restored as null');
  assert.strictEqual(
    huCleanRb.next!.hu.title,
    HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].title,
    'Pre-existing identical translation must NEVER be removed on rollback'
  );

  // 2nd rollback run is a safe no-op
  const huCleanRb2 = simulateRollbackRecWithProvenance('row-hu-1', huCleanRb.next, backupHu);
  assert.equal(huCleanRb2.reverted, false);
  assert.equal(huCleanRb2.fieldsReverted, 0);

  // 6b. Newly inserted locale from SQL NULL translations + subsequent editorial edit preservation
  const backupNull = new Map<string, ProvenanceRecord>();
  const nullFwd = simulateForwardRecWithProvenance(
    'row-hu-null',
    'HU',
    null,
    fwdHu['hu-balaton-01'],
    backupNull
  );
  assert.equal(nullFwd.updated, true);
  assert.equal(nullFwd.fieldsPromoted, 6);

  // Clean rollback of originally SQL NULL translations restores SQL NULL
  const backupNullClean = structuredClone(backupNull);
  const nullCleanRb = simulateRollbackRecWithProvenance('row-hu-null', nullFwd.next, backupNullClean);
  assert.equal(nullCleanRb.reverted, true);
  assert.strictEqual(nullCleanRb.next, null, 'Originally SQL NULL translations must restore cleanly to NULL');
  assert.equal(nullCleanRb.backupDropped, true);

  // Subsequent human edit after Wave 1 + newly added unrelated key MUST be preserved on rollback
  const editedAfterWave1 = structuredClone(nullFwd.next!);
  editedAfterWave1.hu.shortDescription = 'Human-refined Hungarian description after Wave 1';
  editedAfterWave1.hu.editorTag = 'verified-in-studio';
  const editRb = simulateRollbackRecWithProvenance('row-hu-null', editedAfterWave1, backupNull);
  assert.equal(editRb.reverted, true);
  assert.equal(editRb.fieldsReverted, 5, '5 untouched Wave 1 fields reverted');
  assert.equal(editRb.preservedEdits, 1, '1 subsequent human editorial edit preserved');
  assert.equal(editRb.backupDropped, false, 'Backup table must be retained when subsequent edits were preserved');
  assert.deepEqual(editRb.next, {
    hu: {
      shortDescription: 'Human-refined Hungarian description after Wave 1',
      editorTag: 'verified-in-studio',
    },
  });

  // 6c. Originally existing empty locale object `{}` is preserved as `{}` on clean rollback
  const backupEmptyLoc = new Map<string, ProvenanceRecord>();
  const emptyLocInit = { hu: {} };
  const emptyLocFwd = simulateForwardRecWithProvenance(
    'row-hu-empty-loc',
    'HU',
    emptyLocInit,
    fwdHu['hu-tokaj-01'],
    backupEmptyLoc
  );
  const emptyLocRb = simulateRollbackRecWithProvenance('row-hu-empty-loc', emptyLocFwd.next, backupEmptyLoc);
  assert.deepEqual(emptyLocRb.next, { hu: {} }, 'Pre-existing empty locale object {} must remain {} on rollback');

  // 6d. Editorial Collection EC-007: pre-existing identical takeaway + blank/null/missing stop rationales + subsequent edit
  const backupEc = new Map<string, ProvenanceRecord>();
  const ec007Initial = {
    en: {
      title: 'Wild Herbs & Mountain Honey',
      visitorTakeaway: 'Existing EN note',
      journeyRationale: { '73': 'Existing EN 73' },
    },
    sr: {
      title: 'Divlje bilje i planinski med',
      visitorTakeaway: 'Existing SR note',
      // journeyRationale missing -> created by Wave 1
    },
    de: {
      title: 'Wildkräuter & Berghonig',
      introduction: 'Existing live DB German intro',
      // Pre-existing IDENTICAL visitorTakeaway!
      visitorTakeaway: fwdEc['EC-007'].de.visitorTakeaway,
      journeyRationale: {
        // Pre-existing IDENTICAL rationale for stop 73!
        '73': fwdEc['EC-007'].de.journeyRationale!['73'],
        // Originally JSON null
        '28': null,
        // Originally empty string ""
        '53': '',
        // Originally whitespace "  "
        '90': '  ',
        // Stop '111' is originally MISSING
      },
    },
    hu: {
      title: 'Vadgyógynövények és hegyi méz',
      // Originally whitespace visitorTakeaway
      visitorTakeaway: '   ',
      // Originally existing empty journeyRationale container
      journeyRationale: {},
    },
  };

  const ecFwd1 = simulateForwardCollectionWithProvenance('EC-007', ec007Initial, fwdEc['EC-007'], backupEc);
  assert.equal(ecFwd1.updated, true);
  assert.equal(backupEc.has('editorial_collections::EC-007::de::visitorTakeaway'), false, 'Pre-existing identical DE takeaway must not be tracked');
  assert.equal(backupEc.has('editorial_collections::EC-007::de::journeyRationale.73'), false, 'Pre-existing identical DE stop 73 rationale must not be tracked');
  assert.equal(ecFwd1.next.de.journeyRationale['28'], fwdEc['EC-007'].de.journeyRationale!['28']);
  assert.equal(ecFwd1.next.de.journeyRationale['53'], fwdEc['EC-007'].de.journeyRationale!['53']);
  assert.equal(ecFwd1.next.de.journeyRationale['90'], fwdEc['EC-007'].de.journeyRationale!['90']);
  assert.equal(ecFwd1.next.de.journeyRationale['111'], fwdEc['EC-007'].de.journeyRationale!['111']);
  assert.equal(ecFwd1.next.hu.visitorTakeaway, fwdEc['EC-007'].hu.visitorTakeaway);

  // 2nd run idempotency on EC-007
  const ecFwd2 = simulateForwardCollectionWithProvenance('EC-007', ecFwd1.next, fwdEc['EC-007'], backupEc);
  assert.equal(ecFwd2.updated, false);
  assert.equal(ecFwd2.fieldsPromoted, 0);

  // Clean rollback of EC-007 restores EXACT original state (including identical DE values, null, "", "  ", "   ", empty hu.journeyRationale {}, and removes new sr.journeyRationale)
  const backupEcClean = structuredClone(backupEc);
  const ecCleanRb = simulateRollbackCollectionWithProvenance('EC-007', ecFwd1.next, backupEcClean);
  assert.equal(ecCleanRb.preservedEdits, 0);
  assert.equal(ecCleanRb.backupDropped, true);
  assert.deepEqual(ecCleanRb.next, ec007Initial, 'Clean EC-007 rollback must restore exact pre-Wave-1 structure');

  // Rollback with subsequent human editorial edit on DE stop 111 preserves edit + keeps pre-existing identical + restores null/""/"  "
  const ecEdited = structuredClone(ecFwd1.next);
  ecEdited.de.journeyRationale['111'] = 'Editor-refined DE stop 111 note';
  const ecEditRb = simulateRollbackCollectionWithProvenance('EC-007', ecEdited, backupEc);
  assert.equal(ecEditRb.preservedEdits, 1);
  assert.equal(ecEditRb.backupDropped, false);
  assert.strictEqual(ecEditRb.next.de.visitorTakeaway, fwdEc['EC-007'].de.visitorTakeaway, 'Pre-existing identical DE takeaway preserved');
  assert.strictEqual(ecEditRb.next.de.journeyRationale['73'], fwdEc['EC-007'].de.journeyRationale!['73'], 'Pre-existing identical DE stop 73 preserved');
  assert.strictEqual(ecEditRb.next.de.journeyRationale['28'], null, 'Originally JSON null stop 28 restored');
  assert.strictEqual(ecEditRb.next.de.journeyRationale['53'], '', 'Originally empty string stop 53 restored');
  assert.strictEqual(ecEditRb.next.de.journeyRationale['90'], '  ', 'Originally whitespace stop 90 restored');
  assert.strictEqual(ecEditRb.next.de.journeyRationale['111'], 'Editor-refined DE stop 111 note', 'Subsequent human edit preserved');
  assert.strictEqual(ecEditRb.next.sr.journeyRationale, undefined, 'Newly created sr.journeyRationale removed cleanly');
  assert.deepEqual(ecEditRb.next.hu.journeyRationale, {}, 'Originally existing empty hu.journeyRationale {} preserved');
  assert.strictEqual(ecEditRb.next.hu.visitorTakeaway, '   ', 'Originally whitespace hu.visitorTakeaway restored');
});

// ---------------------------------------------------------------------------
// CHECK 7: Strict JSONB Type Safety — aborts on populated non-string values
//          or unexpected non-object containers (never silently overwrites)
// ---------------------------------------------------------------------------
test('Check 7: Strict JSONB type safety aborts on unexpected non-string values and non-object containers', () => {
  const nonStringValues: unknown[] = [123, true, false, ['a'], { nested: 'obj' }];

  // Recommendations: leaf non-string values must abort
  for (const badVal of nonStringValues) {
    assert.throws(
      () =>
        simulateForwardRecWithProvenance(
          'row-bad-leaf',
          'HU',
          { hu: { title: badVal } },
          fwdHu['hu-budapest-01'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-string recommendation field (${jsonTypeOf(badVal)})`
    );
  }

  // Recommendations: non-object translations root or locale container must abort
  for (const badContainer of ['broken', 42, true, ['x']]) {
    assert.throws(
      () =>
        simulateForwardRecWithProvenance(
          'row-bad-root',
          'HU',
          badContainer,
          fwdHu['hu-budapest-01'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-object translations root (${jsonTypeOf(badContainer)})`
    );
  }
  for (const badLocale of [null, 'broken', 42, true, ['x']]) {
    assert.throws(
      () =>
        simulateForwardRecWithProvenance(
          'row-bad-loc',
          'HU',
          { hu: badLocale },
          fwdHu['hu-budapest-01'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-object locale container (${jsonTypeOf(badLocale)})`
    );
  }

  // Editorial collections: non-string visitorTakeaway, non-object journeyRationale, non-string stop rationale must abort
  for (const badVal of nonStringValues) {
    assert.throws(
      () =>
        simulateForwardCollectionWithProvenance(
          'EC-007',
          { de: { visitorTakeaway: badVal } },
          fwdEc['EC-007'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-string visitorTakeaway (${jsonTypeOf(badVal)})`
    );
    assert.throws(
      () =>
        simulateForwardCollectionWithProvenance(
          'EC-007',
          { de: { journeyRationale: { '73': badVal } } },
          fwdEc['EC-007'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-string journeyRationale stop (${jsonTypeOf(badVal)})`
    );
  }
  for (const badJr of [null, 'broken', 99, false, ['73']]) {
    assert.throws(
      () =>
        simulateForwardCollectionWithProvenance(
          'EC-007',
          { de: { journeyRationale: badJr } },
          fwdEc['EC-007'],
          new Map()
        ),
      /WAVE 1 ABORTED: Unexpected JSONB type/,
      `Expected abort on non-object journeyRationale container (${jsonTypeOf(badJr)})`
    );
  }

  // RS stop 116 with existing SR & ZH English placeholders remains 100% untouched in SR & ZH
  const backupRs116 = new Map<string, ProvenanceRecord>();
  const rs116Initial = {
    sr: {
      title: 'Rukopisni tragovi Tare (Manastir Rača)',
      shortDescription: 'A gentle walking trail in Tara National Park',
      longDescription: 'This tranquil route begins at Rača Monastery',
      location: 'Tara National Park',
    },
    zh: {
      title: '塔拉的手稿小径（拉查修道院与周边景观）',
      shortDescription: 'A gentle walking trail in Tara National Park',
      longDescription: 'This tranquil route begins at Rača Monastery',
      location: 'Tara National Park',
    },
  };
  const rs116Merged = simulateForwardRecWithProvenance('row-rs-116', 'RS', rs116Initial, fwdRs['116'], backupRs116);
  assert.equal(rs116Merged.updated, true);
  assert.deepEqual(rs116Merged.next!.sr, rs116Initial.sr, 'Stop 116 sr placeholder must remain untouched');
  assert.deepEqual(rs116Merged.next!.zh, rs116Initial.zh, 'Stop 116 zh placeholder must remain untouched');
  assert.equal(rs116Merged.fieldsPromoted, 16, 'Stop 116 promotes ONLY hu, de, es, ru (4 × 4 = 16 fields)');
});

// ---------------------------------------------------------------------------
// CHECK 8: Frontend fallbacks retained & Supabase SSOT takes precedence when populated
// ---------------------------------------------------------------------------
test('Check 8: Frontend fallbacks remain intact pre-migration and defer to Supabase SSOT post-migration', () => {
  // Pre-migration (DB missing hu): fallback still serves Hungarian
  const huPreDb = { id: 'hu-budapest-01', title: 'Buda Castle District', translations: {} };
  assert.equal(
    getLocalizedValue(huPreDb, 'title', 'hu'),
    HUNGARY_RECOMMENDATIONS_HU['hu-budapest-01'].title
  );

  // Post-migration (DB has editor-updated hu): Supabase SSOT wins over static fallback
  const huPostDb = {
    id: 'hu-budapest-01',
    title: 'Buda Castle District',
    translations: { hu: { title: 'Supabase SSOT Hungarian Title' } },
  };
  assert.equal(getLocalizedValue(huPostDb, 'title', 'hu'), 'Supabase SSOT Hungarian Title');

  // EC-007 post-migration: Supabase SSOT wins over UNPUBLISHED_PILOT_COLLECTIONS overlay
  const ec007PostDb: EditorialCollection = {
    id: 'EC-007',
    countryCode: 'RS',
    slug: 'wild-herbs-honey',
    titleEn: 'Wild Herbs & Mountain Honey',
    subtitleEn: 'Sub',
    introductionEn: 'Intro',
    heroImage: '/img.webp',
    category: 'Nature & Trails',
    recommendationIds: ['73', '28'],
    isPublished: false,
    translations: {
      de: {
        title: 'Wildkräuter & Berghonig',
        visitorTakeaway: 'Supabase SSOT DE Editorial Note',
        journeyRationale: { '73': 'Supabase SSOT DE Stop 73' },
      },
    },
  };
  assert.equal(getLocalizedCollectionTakeaway(ec007PostDb, 'de'), 'Supabase SSOT DE Editorial Note');
  assert.equal(
    getLocalizedCollectionStopRationale(ec007PostDb, { id: '73' }, 'de'),
    'Supabase SSOT DE Stop 73'
  );
});

console.log(`\nALL WAVE 1 REGRESSION CHECKS PASSED (${passed}/${passed})`);
