/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * IDEMO — Translation Backfill Wave 4, Batch 4C-1 Regression Test Suite
 *
 * Verifies:
 *   - Forward migration:  supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql
 *   - Rollback migration: supabase/migrations/rollbacks/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr_rollback.sql
 *   - Pre-check SQL:      supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_precheck.sql
 *   - Post-verify SQL:    supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_verify.sql
 *
 * Run with: npx tsx src/tests/translationBackfillWave4Batch4c1.test.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import { PILOT_STOP_MISSING_TRANSLATIONS } from '../data/translations/serbia/pilotStopTranslations';

type CoreEntry = {
  title: string;
  shortDescription: string;
  longDescription: string;
  location: string;
};

type PlaceholderEntry = {
  shortDescription: string;
  longDescription: string;
  location?: string;
};

type TitleRefineEntry = {
  expectedOriginalTitle: string;
  newTitle: string;
};

type Wave4BackupEntry = {
  batch_id: string;
  target_table: 'recommendations';
  target_row_id: string;
  country_code: 'RS';
  locale: string;
  target_storage: 'jsonb' | 'column';
  field_path: string;
  operation_kind: 'missing_fill' | 'placeholder_replace' | 'title_refine' | 'sr_mirror_sync';
  row_translations_was_null: boolean;
  locale_existed_before: boolean;
  field_existed_before: boolean;
  previous_value: unknown;
  promoted_value: string;
};

type SimRecRow = {
  id: string;
  source_id: string;
  country_code: string | null;
  is_published: boolean;
  title_en: string;
  short_description_en: string;
  long_description_en: string;
  location_en: string;
  title_sr: string | null;
  short_description_sr: string | null;
  long_description_sr: string | null;
  location_sr: string | null;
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

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val));
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function jsonTypeOf(val: unknown): string {
  if (val === null) return 'null';
  if (Array.isArray(val)) return 'array';
  return typeof val;
}

function extractDollarJson<T>(sql: string, tag: string): T {
  const token = `$${tag}$`;
  const start = sql.indexOf(token);
  if (start === -1) throw new Error(`Missing start delimiter ${token}`);
  const end = sql.indexOf(token, start + token.length);
  if (end === -1) throw new Error(`Missing end delimiter ${token}`);
  return JSON.parse(sql.slice(start + token.length, end).trim()) as T;
}

const repoRoot = process.cwd();
const forwardSql = fs.readFileSync(
  path.join(repoRoot, 'supabase/migrations/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr.sql'),
  'utf8'
);
const rollbackSql = fs.readFileSync(
  path.join(repoRoot, 'supabase/migrations/rollbacks/20261215060000_translation_backfill_wave4_batch_4c1_zh_sr_rollback.sql'),
  'utf8'
);
const precheckSql = fs.readFileSync(
  path.join(repoRoot, 'supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_precheck.sql'),
  'utf8'
);
const verifySql = fs.readFileSync(
  path.join(repoRoot, 'supabase/tests/20261215060000_translation_backfill_wave4_batch_4c1_verify.sql'),
  'utf8'
);

const zhCorePayload = extractDollarJson<Record<string, CoreEntry>>(forwardSql, 'zh_core_payload');
const zhLocPayload = extractDollarJson<Record<string, string>>(forwardSql, 'zh_loc_payload');
const srPhPayload = extractDollarJson<Record<string, PlaceholderEntry>>(forwardSql, 'sr_ph_payload');
const zhPhPayload = extractDollarJson<Record<string, PlaceholderEntry>>(forwardSql, 'zh_ph_payload');
const zhTitlePayload = extractDollarJson<Record<string, TitleRefineEntry>>(forwardSql, 'zh_title_payload');
const srMirrorIds = ['G-09'];

const allTargetIds = Array.from(
  new Set([
    ...Object.keys(zhCorePayload),
    ...Object.keys(zhLocPayload),
    ...Object.keys(srPhPayload),
    ...Object.keys(zhPhPayload),
    ...Object.keys(zhTitlePayload),
    ...srMirrorIds,
  ])
).sort();

function simulateBatch4C1Forward(
  rows: SimRecRow[],
  backup: Map<string, Wave4BackupEntry>
): { rowsUpdated: number; jsonbWrites: number; columnWrites: number } {
  const nullCountry = rows.filter(
    (r) => allTargetIds.includes(r.source_id) && (r.country_code === null || r.country_code.trim() === '')
  );
  if (nullCountry.length > 0) {
    throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: NULL or blank country_code: ${nullCountry.map((r) => r.source_id).join(',')}`);
  }

  const rsMap = new Map<string, SimRecRow>();
  for (const r of rows) {
    if (r.country_code && r.country_code.trim().toUpperCase() === 'RS' && r.is_published) {
      rsMap.set(r.source_id, r);
    }
  }
  const missing = allTargetIds.filter((id) => !rsMap.has(id));
  if (missing.length > 0) {
    throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Missing explicit RS published recommendations: ${missing.join(',')}`);
  }

  let rowsUpdated = 0;
  let jsonbWrites = 0;
  let columnWrites = 0;

  for (const sid of allTargetIds) {
    const rec = rsMap.get(sid)!;
    const rowTrWasNull = rec.translations === null || rec.translations === undefined;
    if (!rowTrWasNull && !isPlainObject(rec.translations)) {
      throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations (source_id=${sid})`);
    }
    const origTr: Record<string, unknown> = rowTrWasNull ? {} : (rec.translations as Record<string, unknown>);
    const newTr: Record<string, unknown> = deepClone(origTr);

    let newSrShort = rec.short_description_sr;
    let newSrLong = rec.long_description_sr;
    let newSrLoc = rec.location_sr;
    let colChanged = false;

    const recordBackup = (entry: Wave4BackupEntry) => {
      const k = `${entry.batch_id}::${entry.target_table}::${entry.target_row_id}::${entry.locale}::${entry.target_storage}::${entry.field_path}`;
      if (!backup.has(k)) backup.set(k, entry);
    };

    // 2A. Missing ZH core
    if (zhCorePayload[sid]) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'zh');
      if (locExisted && !isPlainObject(origTr.zh)) {
        throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=${sid})`);
      }
      const origLang = locExisted ? (origTr.zh as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'zh') ? (newTr.zh as Record<string, unknown>) : {};
      for (const field of ['title', 'shortDescription', 'longDescription', 'location'] as const) {
        const val = zhCorePayload[sid][field];
        const fieldExisted = Object.prototype.hasOwnProperty.call(origLang, field);
        let shouldPop = false;
        let prev: unknown = null;
        if (!fieldExisted) {
          shouldPop = true;
        } else {
          const t = jsonTypeOf(origLang[field]);
          if (t === 'null') {
            shouldPop = true;
            prev = null;
          } else if (t === 'string') {
            if ((origLang[field] as string).trim() === '') {
              shouldPop = true;
              prev = origLang[field];
            }
          } else {
            throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, zh, ${field}, ${t})`);
          }
        }
        if (shouldPop) {
          langObj[field] = val;
          recordBackup({
            batch_id: '4C-1',
            target_table: 'recommendations',
            target_row_id: sid,
            country_code: 'RS',
            locale: 'zh',
            target_storage: 'jsonb',
            field_path: field,
            operation_kind: 'missing_fill',
            row_translations_was_null: rowTrWasNull,
            locale_existed_before: locExisted,
            field_existed_before: fieldExisted,
            previous_value: fieldExisted ? prev : null,
            promoted_value: val,
          });
          jsonbWrites += 1;
        }
      }
      if (JSON.stringify(langObj) !== JSON.stringify(origLang)) newTr.zh = langObj;
    }

    // 2B. Missing ZH location-only
    if (zhLocPayload[sid]) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'zh');
      if (locExisted && !isPlainObject(origTr.zh)) {
        throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=${sid})`);
      }
      const origLang = locExisted ? (origTr.zh as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'zh') ? (newTr.zh as Record<string, unknown>) : {};
      const val = zhLocPayload[sid];
      const fieldExisted = Object.prototype.hasOwnProperty.call(origLang, 'location');
      let shouldPop = false;
      let prev: unknown = null;
      if (!fieldExisted) {
        shouldPop = true;
      } else {
        const t = jsonTypeOf(origLang.location);
        if (t === 'null') {
          shouldPop = true;
          prev = null;
        } else if (t === 'string') {
          if ((origLang.location as string).trim() === '') {
            shouldPop = true;
            prev = origLang.location;
          }
        } else {
          throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, zh, location, ${t})`);
        }
      }
      if (shouldPop) {
        langObj.location = val;
        recordBackup({
          batch_id: '4C-1',
          target_table: 'recommendations',
          target_row_id: sid,
          country_code: 'RS',
          locale: 'zh',
          target_storage: 'jsonb',
          field_path: 'location',
          operation_kind: 'missing_fill',
          row_translations_was_null: rowTrWasNull,
          locale_existed_before: locExisted,
          field_existed_before: fieldExisted,
          previous_value: fieldExisted ? prev : null,
          promoted_value: val,
        });
        jsonbWrites += 1;
      }
      if (JSON.stringify(langObj) !== JSON.stringify(origLang)) newTr.zh = langObj;
    }

    // 2C. Confirmed SR placeholders (JSONB + mirrored _sr columns)
    if (srPhPayload[sid]) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'sr');
      if (locExisted && !isPlainObject(origTr.sr)) {
        throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=${sid})`);
      }
      const origLang = locExisted ? (origTr.sr as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'sr') ? (newTr.sr as Record<string, unknown>) : {};
      for (const field of ['shortDescription', 'longDescription', 'location'] as const) {
        const val = srPhPayload[sid][field];
        if (!val) continue;
        const enSrc = (
          field === 'shortDescription'
            ? rec.short_description_en
            : field === 'longDescription'
            ? rec.long_description_en
            : rec.location_en
        ).trim();

        if (Object.prototype.hasOwnProperty.call(origLang, field)) {
          const t = jsonTypeOf(origLang[field]);
          if (t !== 'string' && t !== 'null') {
            throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, sr, ${field}, ${t})`);
          }
          if (t === 'string' && (origLang[field] as string).trim().toLowerCase() === enSrc.toLowerCase()) {
            langObj[field] = val;
            recordBackup({
              batch_id: '4C-1',
              target_table: 'recommendations',
              target_row_id: sid,
              country_code: 'RS',
              locale: 'sr',
              target_storage: 'jsonb',
              field_path: field,
              operation_kind: 'placeholder_replace',
              row_translations_was_null: rowTrWasNull,
              locale_existed_before: locExisted,
              field_existed_before: true,
              previous_value: origLang[field],
              promoted_value: val,
            });
            jsonbWrites += 1;
          }
        }

        const colVal =
          field === 'shortDescription'
            ? rec.short_description_sr
            : field === 'longDescription'
            ? rec.long_description_sr
            : rec.location_sr;
        const colName =
          field === 'shortDescription'
            ? 'short_description_sr'
            : field === 'longDescription'
            ? 'long_description_sr'
            : 'location_sr';
        if (colVal !== null && colVal.trim().toLowerCase() === enSrc.toLowerCase()) {
          if (field === 'shortDescription') newSrShort = val;
          else if (field === 'longDescription') newSrLong = val;
          else newSrLoc = val;
          colChanged = true;
          recordBackup({
            batch_id: '4C-1',
            target_table: 'recommendations',
            target_row_id: sid,
            country_code: 'RS',
            locale: 'sr',
            target_storage: 'column',
            field_path: colName,
            operation_kind: 'placeholder_replace',
            row_translations_was_null: false,
            locale_existed_before: true,
            field_existed_before: true,
            previous_value: colVal,
            promoted_value: val,
          });
          columnWrites += 1;
        }
      }
      if (JSON.stringify(langObj) !== JSON.stringify(origLang)) newTr.sr = langObj;
    }

    // 2D. Confirmed ZH placeholders
    if (zhPhPayload[sid]) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'zh');
      if (locExisted && !isPlainObject(origTr.zh)) {
        throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->zh (source_id=${sid})`);
      }
      const origLang = locExisted ? (origTr.zh as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'zh') ? (newTr.zh as Record<string, unknown>) : {};
      for (const field of ['shortDescription', 'longDescription', 'location'] as const) {
        const val = zhPhPayload[sid][field];
        if (!val) continue;
        const enSrc = (
          field === 'shortDescription'
            ? rec.short_description_en
            : field === 'longDescription'
            ? rec.long_description_en
            : rec.location_en
        ).trim();
        if (Object.prototype.hasOwnProperty.call(origLang, field)) {
          const t = jsonTypeOf(origLang[field]);
          if (t !== 'string' && t !== 'null') {
            throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, zh, ${field}, ${t})`);
          }
          if (t === 'string' && (origLang[field] as string).trim().toLowerCase() === enSrc.toLowerCase()) {
            langObj[field] = val;
            recordBackup({
              batch_id: '4C-1',
              target_table: 'recommendations',
              target_row_id: sid,
              country_code: 'RS',
              locale: 'zh',
              target_storage: 'jsonb',
              field_path: field,
              operation_kind: 'placeholder_replace',
              row_translations_was_null: rowTrWasNull,
              locale_existed_before: locExisted,
              field_existed_before: true,
              previous_value: origLang[field],
              promoted_value: val,
            });
            jsonbWrites += 1;
          }
        }
      }
      if (JSON.stringify(langObj) !== JSON.stringify(origLang)) newTr.zh = langObj;
    }

    // 2E. Authorized ZH title refinements (126 & 132)
    if (zhTitlePayload[sid]) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'zh');
      const origLang = locExisted ? (origTr.zh as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'zh') ? (newTr.zh as Record<string, unknown>) : {};
      const { expectedOriginalTitle, newTitle } = zhTitlePayload[sid];
      if (Object.prototype.hasOwnProperty.call(origLang, 'title')) {
        const t = jsonTypeOf(origLang.title);
        if (t !== 'string' && t !== 'null') {
          throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, zh, title, ${t})`);
        }
        if (t === 'string' && (origLang.title as string).trim() === expectedOriginalTitle) {
          langObj.title = newTitle;
          newTr.zh = langObj;
          recordBackup({
            batch_id: '4C-1',
            target_table: 'recommendations',
            target_row_id: sid,
            country_code: 'RS',
            locale: 'zh',
            target_storage: 'jsonb',
            field_path: 'title',
            operation_kind: 'title_refine',
            row_translations_was_null: rowTrWasNull,
            locale_existed_before: locExisted,
            field_existed_before: true,
            previous_value: origLang.title,
            promoted_value: newTitle,
          });
          jsonbWrites += 1;
        }
      }
    }

    // 2F. G-09 SR JSONB mirror sync
    if (srMirrorIds.includes(sid)) {
      const locExisted = Object.prototype.hasOwnProperty.call(origTr, 'sr');
      if (locExisted && !isPlainObject(origTr.sr)) {
        throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type on translations->sr (source_id=${sid})`);
      }
      const origLang = locExisted ? (origTr.sr as Record<string, unknown>) : {};
      const langObj = Object.prototype.hasOwnProperty.call(newTr, 'sr') ? (newTr.sr as Record<string, unknown>) : {};
      const colMap: Record<string, string | null> = {
        title: rec.title_sr,
        shortDescription: rec.short_description_sr,
        longDescription: rec.long_description_sr,
        location: rec.location_sr,
      };
      for (const field of ['title', 'shortDescription', 'longDescription', 'location'] as const) {
        const val = colMap[field];
        if (!val || val.trim() === '') continue;
        const fieldExisted = Object.prototype.hasOwnProperty.call(origLang, field);
        let shouldPop = false;
        let prev: unknown = null;
        if (!fieldExisted) shouldPop = true;
        else {
          const t = jsonTypeOf(origLang[field]);
          if (t === 'null') {
            shouldPop = true;
            prev = null;
          } else if (t === 'string') {
            if ((origLang[field] as string).trim() === '') {
              shouldPop = true;
              prev = origLang[field];
            }
          } else {
            throw new Error(`WAVE 4 BATCH 4C-1 ABORTED: Unexpected JSONB type (${sid}, sr, ${field}, ${t})`);
          }
        }
        if (shouldPop) {
          langObj[field] = val;
          recordBackup({
            batch_id: '4C-1',
            target_table: 'recommendations',
            target_row_id: sid,
            country_code: 'RS',
            locale: 'sr',
            target_storage: 'jsonb',
            field_path: field,
            operation_kind: 'sr_mirror_sync',
            row_translations_was_null: rowTrWasNull,
            locale_existed_before: locExisted,
            field_existed_before: fieldExisted,
            previous_value: fieldExisted ? prev : null,
            promoted_value: val,
          });
          jsonbWrites += 1;
        }
      }
      if (JSON.stringify(langObj) !== JSON.stringify(origLang)) newTr.sr = langObj;
    }

    if (JSON.stringify(newTr) !== JSON.stringify(origTr) || colChanged) {
      rec.translations = newTr;
      rec.short_description_sr = newSrShort;
      rec.long_description_sr = newSrLong;
      rec.location_sr = newSrLoc;
      rowsUpdated += 1;
    }
  }

  return { rowsUpdated, jsonbWrites, columnWrites };
}

function simulateBatch4C1Rollback(
  rows: SimRecRow[],
  backup: Map<string, Wave4BackupEntry>
): {
  rowsReverted: number;
  jsonbReverted: number;
  columnReverted: number;
  preservedEdits: number;
  backupDropped: boolean;
} {
  let rowsReverted = 0;
  let jsonbReverted = 0;
  let columnReverted = 0;
  let preservedEdits = 0;

  const batchEntries = Array.from(backup.entries()).filter(([, e]) => e.batch_id === '4C-1');
  if (batchEntries.length === 0) {
    return { rowsReverted: 0, jsonbReverted: 0, columnReverted: 0, preservedEdits: 0, backupDropped: false };
  }

  const rowIds = Array.from(new Set(batchEntries.map(([, e]) => e.target_row_id))).sort();
  for (const sid of rowIds) {
    const rec = rows.find(
      (r) => r.source_id === sid && r.country_code?.trim().toUpperCase() === 'RS' && r.is_published
    );
    const rowEntries = batchEntries.filter(([, e]) => e.target_row_id === sid);
    if (!rec) {
      preservedEdits += rowEntries.length;
      continue;
    }

    const origTr = rec.translations;
    const newTr = isPlainObject(origTr) ? deepClone(origTr) : origTr;
    let newSrShort = rec.short_description_sr;
    let newSrLong = rec.long_description_sr;
    let newSrLoc = rec.location_sr;
    let colChanged = false;

    const jsonbEntries = rowEntries.filter(([, e]) => e.target_storage === 'jsonb');
    if (isPlainObject(newTr)) {
      const locales = Array.from(new Set(jsonbEntries.map(([, e]) => e.locale))).sort();
      for (const locale of locales) {
        const locEntries = jsonbEntries.filter(([, e]) => e.locale === locale);
        const localeExistedBefore = locEntries.some(([, e]) => e.locale_existed_before);
        if (!Object.prototype.hasOwnProperty.call(newTr, locale) || !isPlainObject(newTr[locale])) {
          preservedEdits += locEntries.length;
          continue;
        }
        const langObj = newTr[locale] as Record<string, unknown>;
        for (const [bKey, prov] of locEntries) {
          if (
            Object.prototype.hasOwnProperty.call(langObj, prov.field_path) &&
            typeof langObj[prov.field_path] === 'string' &&
            langObj[prov.field_path] === prov.promoted_value
          ) {
            if (prov.field_existed_before) langObj[prov.field_path] = prov.previous_value;
            else delete langObj[prov.field_path];
            backup.delete(bKey);
            jsonbReverted += 1;
          } else {
            preservedEdits += 1;
          }
        }
        if (Object.keys(langObj).length === 0 && !localeExistedBefore) delete newTr[locale];
        else newTr[locale] = langObj;
      }
    } else {
      preservedEdits += jsonbEntries.length;
    }

    const colEntries = rowEntries.filter(([, e]) => e.target_storage === 'column');
    for (const [bKey, prov] of colEntries) {
      const cur =
        prov.field_path === 'short_description_sr'
          ? rec.short_description_sr
          : prov.field_path === 'long_description_sr'
          ? rec.long_description_sr
          : rec.location_sr;
      if (cur !== null && cur === prov.promoted_value) {
        const prev = prov.field_existed_before && typeof prov.previous_value === 'string' ? prov.previous_value : null;
        if (prov.field_path === 'short_description_sr') newSrShort = prev;
        else if (prov.field_path === 'long_description_sr') newSrLong = prev;
        else newSrLoc = prev;
        colChanged = true;
        backup.delete(bKey);
        columnReverted += 1;
      } else {
        preservedEdits += 1;
      }
    }

    if (JSON.stringify(newTr) !== JSON.stringify(origTr) || colChanged) {
      rec.translations = newTr;
      rec.short_description_sr = newSrShort;
      rec.long_description_sr = newSrLong;
      rec.location_sr = newSrLoc;
      rowsReverted += 1;
    }
  }

  const backupDropped = backup.size === 0 && preservedEdits === 0;
  return { rowsReverted, jsonbReverted, columnReverted, preservedEdits, backupDropped };
}

function buildBaseline45Rows(): SimRecRow[] {
  const staticMap = new Map(INITIAL_RECOMMENDATIONS.map((r) => [r.id, r]));
  const rows: SimRecRow[] = [];

  for (const sid of allTargetIds) {
    if (sid === 'G-09') {
      rows.push({
        id: 'uuid-g-09',
        source_id: 'G-09',
        country_code: 'RS',
        is_published: true,
        title_en: 'Svrljig Frula & Gajde Instrument Carving',
        short_description_en: 'Discover how traditional wooden flutes (frula) and Svrljig bagpipes (gajde) are hand-carved, tuned, and tested in South-Eastern Serbia.',
        long_description_en: 'The Svrljig area is legendary for its folk music traditions and master wind instrument makers.',
        location_en: 'Svrljig / Eastern Serbia',
        title_sr: 'Radionice izrade frula i gajdi u Svrljigu',
        short_description_sr: 'Otkrijte kako se drvene frule i svrljiške gajde ručno dube, podešavaju i štimuju u tradicionalnim radionicama jugoistočne Srbije.',
        long_description_sr: 'Svrljiški kraj je čuven po muzičkoj tradiciji i majstorima za izradu narodnih duvačkih instrumenata.',
        location_sr: 'Svrljig / Eastern Serbia',
        translations: {},
      });
      continue;
    }

    const r = staticMap.get(sid)!;
    const tr: Record<string, Record<string, unknown>> = {
      sr: {
        title: r.translations?.sr?.title || r.title,
        shortDescription: srPhPayload[sid] ? r.shortDescription : r.translations?.sr?.shortDescription || '',
        longDescription: srPhPayload[sid] ? r.longDescription : r.translations?.sr?.longDescription || '',
        location: srPhPayload[sid] ? r.location : r.translations?.sr?.location || r.location,
      },
    };

    if (zhLocPayload[sid]) {
      tr.zh = {
        title: r.translations?.zh?.title || '已有中文标题',
        shortDescription: r.translations?.zh?.shortDescription || '已有中文简介',
        longDescription: r.translations?.zh?.longDescription || '已有中文详述',
      };
    } else if (zhPhPayload[sid]) {
      tr.zh = {
        title:
          sid === '126'
            ? '通过人民了解尼斯'
            : sid === '132'
            ? '石库中的美酒（黄昏时分的拉扎茨皮姆尼采）'
            : r.translations?.zh?.title || '已有中文标题',
        shortDescription: r.shortDescription,
        longDescription: r.longDescription,
        location: r.location,
      };
    }

    rows.push({
      id: `uuid-${sid}`,
      source_id: sid,
      country_code: 'RS',
      is_published: true,
      title_en: r.title,
      short_description_en: r.shortDescription,
      long_description_en: r.longDescription,
      location_en: r.location,
      title_sr: r.translations?.sr?.title || r.title,
      short_description_sr: srPhPayload[sid] ? r.shortDescription : r.translations?.sr?.shortDescription || null,
      long_description_sr: srPhPayload[sid] ? r.longDescription : r.translations?.sr?.longDescription || null,
      location_sr: srPhPayload[sid] ? r.location : r.translations?.sr?.location || null,
      translations: tr,
    });
  }

  return rows;
}

// =============================================================================
// RUN SUITE
// =============================================================================
console.log('=== IDEMO Translation Backfill Wave 4, Batch 4C-1 — Regression Suite ===\n');

// 1. Scope & Exact Reconciled Counts
console.log('1. Reconciled Scope & Field Counts');
assert(allTargetIds.length === 45, `Total distinct Batch 4C-1 records = 45 (got ${allTargetIds.length})`);
assert(Object.keys(zhCorePayload).length === 22 && Boolean(zhCorePayload['G-09']), 'ZH missing core = 22 rows including G-09');
assert(Object.keys(zhLocPayload).length === 10, 'ZH missing location-only = 10 rows (155..164)');
assert(
  Object.keys(srPhPayload).length === 13 && Boolean(srPhPayload['116']) && Boolean(srPhPayload['132']),
  'SR placeholders = all 13 rows explicitly retaining 116 and 132'
);
assert(
  Object.keys(zhPhPayload).length === 13 && Boolean(zhPhPayload['116']) && Boolean(zhPhPayload['132']),
  'ZH placeholders = all 13 rows explicitly retaining 116 and 132'
);
assert(
  !srPhPayload['125'].location && !srPhPayload['126'].location && !srPhPayload['144'].location,
  'Invariant Serbian proper names (125 Topola, 126 Niš, 144 Subotica) preserved untouched in SR'
);
assert(
  Object.values(srPhPayload).filter((v) => Boolean(v.location)).length === 10,
  'Exactly 10 non-invariant SR placeholder locations replaced (36 logical SR fields total)'
);
assert(
  srPhPayload['116'].shortDescription === PILOT_STOP_MISSING_TRANSLATIONS.sr['116'].shortDescription &&
    srPhPayload['132'].longDescription === PILOT_STOP_MISSING_TRANSLATIONS.sr['132'].longDescription &&
    zhPhPayload['116'].shortDescription === PILOT_STOP_MISSING_TRANSLATIONS.zh['116'].shortDescription &&
    zhPhPayload['132'].location === PILOT_STOP_MISSING_TRANSLATIONS.zh['132'].location &&
    zhTitlePayload['132'].newTitle === PILOT_STOP_MISSING_TRANSLATIONS.zh['132'].title,
  'Approved reusable translations for 116 and 132 reused verbatim from pilotStopTranslations.ts'
);
assert(
  Object.keys(zhTitlePayload).sort().join(',') === '126,132' &&
    zhTitlePayload['126'].expectedOriginalTitle === '通过人民了解尼斯' &&
    zhTitlePayload['126'].newTitle.includes('尼什'),
  'Authorized ZH title refinements strictly limited to 126 (尼斯 -> 尼什) and 132'
);

// 2. Language, Script & Factual Non-Propagation Checks
console.log('\n2. Language Quality, Script & Factual Safeguards');
const cjkRegex = /[\u4E00-\u9FFF]{2,}/;
const doubledParticleRegex = /的的/;
const ijekavianRegex = /\b(pješač|rijek|mjest|lijep|vijek|svijet|djec)/i;
const cyrillicRegex = /[\u0400-\u04FF]/;

let zhScriptErrs = 0;
let zhDoubledErrs = 0;
for (const entry of Object.values(zhCorePayload)) {
  for (const txt of [entry.title, entry.shortDescription, entry.longDescription, entry.location]) {
    if (!cjkRegex.test(txt)) zhScriptErrs += 1;
    if (doubledParticleRegex.test(txt)) zhDoubledErrs += 1;
  }
}
for (const txt of Object.values(zhLocPayload)) {
  if (!cjkRegex.test(txt)) zhScriptErrs += 1;
}
for (const entry of Object.values(zhPhPayload)) {
  for (const txt of [entry.shortDescription, entry.longDescription, entry.location || '']) {
    if (!cjkRegex.test(txt)) zhScriptErrs += 1;
    if (doubledParticleRegex.test(txt)) zhDoubledErrs += 1;
  }
}
assert(zhScriptErrs === 0, `100% of ZH strings contain Simplified Chinese script (errors=${zhScriptErrs})`);
assert(zhDoubledErrs === 0, `Zero doubled Chinese particles (的的) across all ZH copy (errors=${zhDoubledErrs})`);

let srEkavianErrs = 0;
let srCyrillicErrs = 0;
for (const entry of Object.values(srPhPayload)) {
  for (const txt of [entry.shortDescription, entry.longDescription, entry.location || '']) {
    if (ijekavianRegex.test(txt)) srEkavianErrs += 1;
    if (cyrillicRegex.test(txt)) srCyrillicErrs += 1;
  }
}
assert(srEkavianErrs === 0, `100% of SR copy uses consistent Ekavian terminology (errors=${srEkavianErrs})`);
assert(srCyrillicErrs === 0, `100% of SR copy uses consistent Serbian Latin script (errors=${srCyrillicErrs})`);

assert(
  !srPhPayload['103'].longDescription.toLowerCase().includes('homonid'),
  '103 SR does not propagate source "homonid" spelling error'
);
assert(
  !zhCorePayload['151'].longDescription.includes('Osmalija'),
  '151 ZH does not propagate source "Osmalija" spelling error'
);
assert(
  zhCorePayload['152'].longDescription.includes('1826') &&
    zhCorePayload['152'].longDescription.includes('1847'),
  '152 ZH accurately distinguishes Matica Srpska (1826) from Gallery of Matica Srpska (1847)'
);
assert(
  zhCorePayload['154'].longDescription.includes('尼古拉·帕希奇街59号') &&
    !zhCorePayload['154'].longDescription.includes('Stanka') &&
    !zhCorePayload['154'].longDescription.includes('Lešjanina'),
  '154 ZH uses verified official visitor entrance (Nikole Pašića 59) without propagating conflicting addresses'
);

// 3. Static SQL Safeguards
console.log('\n3. SQL Static Safeguards & Read-Only Enforcement');
assert(
  forwardSql.includes('BEGIN;') &&
    forwardSql.includes('COMMIT;') &&
    forwardSql.includes('pg_advisory_xact_lock(2026121506)') &&
    rollbackSql.includes('pg_advisory_xact_lock(2026121506)'),
  'Forward and rollback run atomically and share advisory lock 2026121506'
);
assert(
  forwardSql.includes('CREATE TABLE IF NOT EXISTS public.translation_backfill_wave4_backup_20261215') &&
    forwardSql.includes('ENABLE ROW LEVEL SECURITY') &&
    forwardSql.includes('REVOKE ALL ON TABLE public.translation_backfill_wave4_backup_20261215 FROM PUBLIC, anon, authenticated') &&
    forwardSql.includes('GRANT ALL ON TABLE public.translation_backfill_wave4_backup_20261215 TO service_role') &&
    forwardSql.includes('chk_wave4_backup_prev_value_consistency'),
  'Shared Wave 4 private backup table is RLS-locked, service_role-only, keyed by batch_id with consistency CHECK'
);
assert(
  !/COALESCE\s*\([^)]*country_code/i.test(forwardSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(rollbackSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(precheckSql) &&
    !/COALESCE\s*\([^)]*country_code/i.test(verifySql),
  'Zero COALESCE(country_code, ...) heuristics in any Batch 4C-1 SQL file'
);

const extractUpdateTargets = (sql: string): string[] => {
  const noComments = sql.replace(/--.*$/gm, '');
  return [...noComments.matchAll(/\bUPDATE\s+([\w.]+)\s+SET\s+([\s\S]*?)\bWHERE\b/gi)].map(
    (m) => `${m[1].trim()}::${m[2].replace(/\s+/g, ' ').trim()}`
  );
};
const fwdUpdates = extractUpdateTargets(forwardSql);
const rbUpdates = extractUpdateTargets(rollbackSql);
const expectedSetClause =
  'public.recommendations::translations = v_new_tr, short_description_sr = v_new_sr_short, long_description_sr = v_new_sr_long, location_sr = v_new_sr_loc';
assert(
  fwdUpdates.length === 1 &&
    fwdUpdates[0] === expectedSetClause &&
    rbUpdates.length === 1 &&
    rbUpdates[0] === expectedSetClause,
  'Forward and rollback ONLY update recommendations.(translations, short_description_sr, long_description_sr, location_sr)'
);
assert(
  !/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(precheckSql.replace(/--.*$/gm, '')) &&
    !/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|TRUNCATE)\b/i.test(verifySql.replace(/--.*$/gm, '')),
  'Pre-check and post-verify SQL files are strictly read-only (SELECT only)'
);

// 4. End-to-End Provenance Forward & Rollback Simulation
console.log('\n4. End-to-End Provenance Forward & Rollback Simulation');

// Scenario A: Clean 45-row forward + idempotency + clean full rollback
{
  const rows = buildBaseline45Rows();
  const snapshotBefore = deepClone(rows);
  const backup = new Map<string, Wave4BackupEntry>();

  const run1 = simulateBatch4C1Forward(rows, backup);
  assert(
    run1.rowsUpdated === 45 && run1.jsonbWrites === 179 && run1.columnWrites === 36 && backup.size === 215,
    `Clean forward updates 45 rows with 179 JSONB + 36 mirrored _sr column writes = 215 provenance rows (got rows=${run1.rowsUpdated}, jsonb=${run1.jsonbWrites}, col=${run1.columnWrites}, backup=${backup.size})`
  );

  // Verify G-09 SR JSONB synced without altering G-09 location_sr
  const g09 = rows.find((r) => r.source_id === 'G-09')!;
  assert(
    (g09.translations as any).sr.title === g09.title_sr &&
      (g09.translations as any).sr.location === 'Svrljig / Eastern Serbia' &&
      (g09.translations as any).zh.title === zhCorePayload['G-09'].title,
    'G-09 mirrors authoritative _sr columns into translations->sr and populates ZH without altering location_sr'
  );

  // Verify 126 & 132 ZH titles refined and 125/126/144 SR locations preserved
  const r126 = rows.find((r) => r.source_id === '126')!;
  const r132 = rows.find((r) => r.source_id === '132')!;
  assert(
    (r126.translations as any).zh.title === '从人文故事读懂尼什' &&
      (r132.translations as any).zh.title === PILOT_STOP_MISSING_TRANSLATIONS.zh['132'].title &&
      (r126.translations as any).sr.location === 'Niš' &&
      r126.location_sr === 'Niš',
    '126 & 132 ZH titles updated cleanly while invariant SR location Niš preserved'
  );

  // Idempotent 2nd forward run
  const run2 = simulateBatch4C1Forward(rows, backup);
  assert(
    run2.rowsUpdated === 0 && run2.jsonbWrites === 0 && run2.columnWrites === 0 && backup.size === 215,
    'Forward migration is strictly idempotent on 2nd run'
  );

  // Clean full rollback restores exact byte-for-byte pre-4C-1 state
  const rb1 = simulateBatch4C1Rollback(rows, backup);
  assert(
    rb1.rowsReverted === 45 &&
      rb1.jsonbReverted === 179 &&
      rb1.columnReverted === 36 &&
      rb1.preservedEdits === 0 &&
      rb1.backupDropped === true &&
      backup.size === 0,
    `Clean rollback reverts all 45 rows / 215 physical writes and drops shared backup (jsonb=${rb1.jsonbReverted}, col=${rb1.columnReverted})`
  );
  assert(
    JSON.stringify(rows) === JSON.stringify(snapshotBefore),
    'Byte-for-byte restoration of all 45 rows (JSONB + mirrored _sr columns) after clean rollback'
  );
}

// Scenario B: Pre-existing identical values, null/blank forms, pre-edited placeholder guard,
//             subsequent editorial edits (JSONB + column), and multi-batch backup isolation
{
  const rows = buildBaseline45Rows();
  const r149 = rows.find((r) => r.source_id === '149')!;
  const r150 = rows.find((r) => r.source_id === '150')!;
  const r103 = rows.find((r) => r.source_id === '103')!;
  const r126 = rows.find((r) => r.source_id === '126')!;

  // 1. Pre-existing IDENTICAL zh.title on 149 (must survive rollback!)
  (r149.translations as any).zh = {
    title: zhCorePayload['149'].title,
    shortDescription: null,
    longDescription: '',
    location: '   ',
  };
  // 2. Unrelated DE metadata on 150
  (r150.translations as any).de = { title: 'Preserve DE' };
  // 3. Pre-edited SR shortDescription on 103 (no longer matches EN source -> exact-original-value guard must SKIP!)
  const customPreEdit103Sr = 'Ručno uređeni srpski opis za Lazarev kanjon.';
  (r103.translations as any).sr.shortDescription = customPreEdit103Sr;
  r103.short_description_sr = customPreEdit103Sr;
  // 4. Pre-edited ZH title on 126 -> exact-original-value guard must SKIP!
  const customPreEdit126ZhTitle = '编辑已手动修改的尼什标题';
  (r126.translations as any).zh.title = customPreEdit126ZhTitle;

  // Simulate another Wave 4 batch (4C-2) already having a provenance row in the shared backup table
  const backup = new Map<string, Wave4BackupEntry>();
  backup.set('4C-2::recommendations::149::de::jsonb::title', {
    batch_id: '4C-2',
    target_table: 'recommendations',
    target_row_id: '149',
    country_code: 'RS',
    locale: 'de',
    target_storage: 'jsonb',
    field_path: 'title',
    operation_kind: 'missing_fill',
    row_translations_was_null: false,
    locale_existed_before: false,
    field_existed_before: false,
    previous_value: null,
    promoted_value: 'Museum für zeitgenössische Kunst Belgrad',
  });

  const fwd = simulateBatch4C1Forward(rows, backup);
  // Skipped: 149.zh.title (1 identical) + 103.sr.short JSONB & col (2 pre-edited) + 126.zh.title (1 pre-edited) = 4 skipped -> 211 writes
  assert(
    fwd.jsonbWrites === 176 && fwd.columnWrites === 35,
    `Pre-existing identical & pre-edited values skipped by exact-original-value guards (jsonb=${fwd.jsonbWrites}, col=${fwd.columnWrites})`
  );
  assert(
    (r103.translations as any).sr.shortDescription === customPreEdit103Sr &&
      r103.short_description_sr === customPreEdit103Sr &&
      (r126.translations as any).zh.title === customPreEdit126ZhTitle,
    'Exact-original-value guard protects pre-edited placeholder and title fields'
  );

  // Simulate 2 subsequent human edits AFTER Batch 4C-1 (1 JSONB + 1 mirrored _sr column)
  const postEditZh150 = '人类编辑更新后的柳比察王妃官邸标题';
  const postEditSrCol109 = 'Naknadno uređeni opis Ovčarsko-kablarske klisure.';
  (r150.translations as any).zh.title = postEditZh150;
  const r109 = rows.find((r) => r.source_id === '109')!;
  r109.short_description_sr = postEditSrCol109;

  const rb = simulateBatch4C1Rollback(rows, backup);
  assert(
    rb.preservedEdits === 2 && rb.backupDropped === false && backup.size === 3,
    `Rollback preserves 2 subsequent edits + 1 other-batch (4C-2) provenance row and retains shared backup (preserved=${rb.preservedEdits}, remaining=${backup.size})`
  );
  assert(
    (r149.translations as any).zh.title === zhCorePayload['149'].title &&
      (r149.translations as any).zh.shortDescription === null &&
      (r149.translations as any).zh.longDescription === '' &&
      (r149.translations as any).zh.location === '   ',
    'Rollback preserves pre-existing identical value and restores exact null / "" / "   " forms'
  );
  assert(
    (r150.translations as any).zh.title === postEditZh150 &&
      r109.short_description_sr === postEditSrCol109 &&
      (r150.translations as any).de.title === 'Preserve DE',
    'Rollback preserves subsequent JSONB & column editorial edits and unrelated locale keys'
  );
}

// 5. Fail-Closed Guards
console.log('\n5. Strict Fail-Closed Guards');
function expectAbort(label: string, fn: () => void, substr: string): void {
  try {
    fn();
    assert(false, label, 'Expected abort but succeeded');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    assert(msg.includes(substr), label, `got: ${msg}`);
  }
}

expectAbort(
  'Aborts if target recommendation has NULL country_code',
  () => {
    const rows = buildBaseline45Rows();
    rows[0].country_code = null;
    simulateBatch4C1Forward(rows, new Map());
  },
  'NULL or blank country_code'
);

expectAbort(
  'Aborts if target recommendation is unpublished',
  () => {
    const rows = buildBaseline45Rows();
    rows[0].is_published = false;
    simulateBatch4C1Forward(rows, new Map());
  },
  'Missing explicit RS published'
);

for (const [label, badVal] of [
  ['number', 123],
  ['boolean', false],
  ['array', ['x']],
  ['object', { a: 1 }],
] as const) {
  expectAbort(
    `Aborts on populated non-string ZH leaf (${label})`,
    () => {
      const rows = buildBaseline45Rows();
      const r149 = rows.find((r) => r.source_id === '149')!;
      (r149.translations as any).zh = { title: badVal };
      simulateBatch4C1Forward(rows, new Map());
    },
    'Unexpected JSONB type'
  );
}

expectAbort(
  'Aborts on non-object translations container',
  () => {
    const rows = buildBaseline45Rows();
    rows[0].translations = ['corrupted'];
    simulateBatch4C1Forward(rows, new Map());
  },
  'Unexpected JSONB type'
);

console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
