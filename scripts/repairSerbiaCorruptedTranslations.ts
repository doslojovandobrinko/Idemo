/**
 * IDEMO — Serbia Translation ID Misalignment Repair & Supabase SSOT Generator
 *
 * Deterministically updates:
 *   1. src/data/translations/serbia/{sr,zh,de,ru,es}Translations.ts
 *   2. supabase/migrations/20261217020000_serbia_translation_id_misalignment_repair_ssot.sql
 *   3. supabase/migrations/rollbacks/20261217020000_serbia_translation_id_misalignment_repair_ssot_rollback.sql
 *
 * Attribution: Creator (office@idemo.group)
 * Governance: Principle 36 (Supabase SSOT), Principle 40 (Zero media mutations)
 */

import * as fs from 'fs';
import * as path from 'path';
import { INITIAL_RECOMMENDATIONS } from '../src/data/recommendations/serbia';
import { srCanonicalTranslations } from '../src/data/translations/serbia/srTranslations';
import { zhCanonicalTranslations } from '../src/data/translations/serbia/zhTranslations';
import { deCanonicalTranslations } from '../src/data/translations/serbia/deTranslations';
import { ruCanonicalTranslations } from '../src/data/translations/serbia/ruTranslations';
import { esCanonicalTranslations } from '../src/data/translations/serbia/esTranslations';
import { SR_REPAIRS, ZH_REPAIRS, DE_REPAIRS, type TranslationRecord } from './serbiaTranslationRepairsPart1';
import { RU_REPAIRS, ES_REPAIRS } from './serbiaTranslationRepairsPart2';

const REPO_ROOT = process.cwd();

const EXPECTED_47_ALL_LOCALE_IDS = [
  '12', '13', '16', '17', '18', '19', '20', '21', '22', '25', '26', '27', '29', '30',
  '32', '33', '34', '36', '37', '42', '44', '45', '46', '47', '48', '52', '54', '55',
  '56', '57', '58', '62', '63', '67', '70', '72', '75', '76', '77', '78', '79', '80',
  '81', '82', '84', '85', '101',
];

function assertCoverage() {
  const validIds = new Set(INITIAL_RECOMMENDATIONS.map((r) => r.id));

  for (const id of EXPECTED_47_ALL_LOCALE_IDS) {
    if (!validIds.has(id)) throw new Error(`Unknown recommendation ID: ${id}`);
    for (const [lang, map] of [
      ['sr', SR_REPAIRS],
      ['zh', ZH_REPAIRS],
      ['de', DE_REPAIRS],
      ['ru', RU_REPAIRS],
      ['es', ES_REPAIRS],
    ] as const) {
      const entry = map[id];
      if (!entry || !entry.title || !entry.shortDescription || !entry.longDescription || !entry.location) {
        throw new Error(`Missing or incomplete ${lang} repair for ID ${id}`);
      }
    }
  }

  for (const [lang, map] of [
    ['de', DE_REPAIRS],
    ['ru', RU_REPAIRS],
    ['es', ES_REPAIRS],
  ] as const) {
    if (!map['2']?.title) throw new Error(`Missing ID 2 repair for ${lang}`);
  }
  if (!ZH_REPAIRS['41']?.title || !ZH_REPAIRS['83']?.title) {
    throw new Error('Missing ZH typo cleanup for ID 41 or 83');
  }
}

function writeTranslationTsFile(
  relPath: string,
  headerLabel: string,
  exportName: string,
  existing: Record<string, TranslationRecord>,
  repairs: Record<string, TranslationRecord>
) {
  const merged: Record<string, TranslationRecord> = {};
  for (const key of Object.keys(existing)) {
    merged[key] = repairs[key] ? { ...repairs[key] } : { ...existing[key] };
  }
  for (const key of Object.keys(repairs)) {
    if (!merged[key]) {
      merged[key] = { ...repairs[key] };
    }
  }

  const content = `/**
 * IDEMO Canonical Serbia Baseline v2 — ${headerLabel} Translations
 * Work Package: WP-09B (Repaired 2026-12-17: 48-ID Translation Alignment Fix)
 */

export const ${exportName}: Record<string, { title: string; shortDescription: string; longDescription: string; location: string }> = ${JSON.stringify(merged, null, 2)};
`;

  fs.writeFileSync(path.join(REPO_ROOT, relPath), content, 'utf8');
  console.log(`Updated ${relPath} (${Object.keys(repairs).length} entries repaired, ${Object.keys(merged).length} total)`);
}

function buildSupabasePayload(): Record<string, Partial<Record<'sr' | 'zh' | 'de' | 'ru' | 'es', TranslationRecord>>> {
  const allIds = Array.from(
    new Set([
      ...Object.keys(SR_REPAIRS),
      ...Object.keys(ZH_REPAIRS),
      ...Object.keys(DE_REPAIRS),
      ...Object.keys(RU_REPAIRS),
      ...Object.keys(ES_REPAIRS),
    ])
  ).sort((a, b) => Number(a) - Number(b));

  const payload: Record<string, Partial<Record<'sr' | 'zh' | 'de' | 'ru' | 'es', TranslationRecord>>> = {};
  for (const id of allIds) {
    payload[id] = {};
    if (SR_REPAIRS[id]) payload[id].sr = SR_REPAIRS[id];
    if (ZH_REPAIRS[id]) payload[id].zh = ZH_REPAIRS[id];
    if (DE_REPAIRS[id]) payload[id].de = DE_REPAIRS[id];
    if (RU_REPAIRS[id]) payload[id].ru = RU_REPAIRS[id];
    if (ES_REPAIRS[id]) payload[id].es = ES_REPAIRS[id];
  }
  return payload;
}

function generateForwardSql(
  payload: Record<string, Partial<Record<'sr' | 'zh' | 'de' | 'ru' | 'es', TranslationRecord>>>
): string {
  const jsonText = JSON.stringify(payload, null, 2);
  if (jsonText.includes('$repair_payload_20261217$')) {
    throw new Error('Payload collides with SQL dollar-quote delimiter');
  }
  const allIdsList = Object.keys(payload)
    .map((id) => `'${id}'`)
    .join(', ');

  return `-- =============================================================================
-- IDEMO — SERBIA TRANSLATION ID MISALIGNMENT REPAIR (SSOT + LEGACY SR COLUMNS)
-- Migration: 20261217020000_serbia_translation_id_misalignment_repair_ssot.sql
--
-- Root Cause Resolved:
--   Legacy WP-09 / Phase 2B / Phase 2C translations (20261205100100 &
--   20261205100200) assigned wrong-entity translations to 48 Serbia numeric IDs
--   (47 IDs across sr/zh/de/ru/es + ID '2' across de/ru/es), plus 2 ZH stutter
--   typos (IDs '41' & '83'). Batch 4C-1B (20261215065000) then mirrored the
--   corrupted translations->'sr' into top-level title_sr/short_description_sr/
--   long_description_sr/location_sr columns, causing the published iOS app in
--   SR mode to pair valid canonical photos (e.g., Stara Planina, Via Ferrata
--   Kablar, Tara River Rafting) with completely unrelated Serbian text
--   ("Pirotski ćilim", "Homoljski med", "Vršac vinski putevi").
--
-- Scope (50 explicit-RS source_ids total):
--   - 47 RS rows: repair translations->{sr,zh,de,ru,es} AND top-level
--     title_sr, short_description_sr, long_description_sr, location_sr.
--   - 1 RS row ('2' Manasija Monastery): repair translations->{de,ru,es}
--     (sr, zh, hu already aligned).
--   - 2 RS rows ('41', '83'): clean ZH title stutter typos.
--
-- Governance & Safety:
--   - Principle 36 (Supabase SSOT), Principle 40 (ZERO image_url / mediaApproval
--     mutations — all canonical imagery remains 100% untouched).
--   - Atomic transaction (BEGIN ... COMMIT) with pg_advisory_xact_lock.
--   - Explicit country isolation: UPPER(BTRIM(country_code)) = 'RS'.
--   - Preserves all unrelated locales (en, hu, etc.) and nested keys
--     (bestTimeToVisit, insiderTip).
--   - Exact reversible pre-repair snapshot stored in private RLS-locked table:
--       public.translation_misalignment_repair_backup_20261217
--   - Paired Rollback:
--       supabase/migrations/rollbacks/20261217020000_serbia_translation_id_misalignment_repair_ssot_rollback.sql
--   - Approved By: Creator (office@idemo.group)
-- =============================================================================

BEGIN;

-- 1. Private service_role-only backup table for exact 1-step rollback
CREATE TABLE IF NOT EXISTS public.translation_misalignment_repair_backup_20261217 (
  recommendation_id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL,
  previous_translations JSONB,
  previous_title_sr TEXT,
  previous_short_description_sr TEXT,
  previous_long_description_sr TEXT,
  previous_location_sr TEXT,
  backed_up_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.translation_misalignment_repair_backup_20261217 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.translation_misalignment_repair_backup_20261217 FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.translation_misalignment_repair_backup_20261217 TO service_role;

DO $repair_serbia_translations_20261217$
DECLARE
  v_payload CONSTANT JSONB := $repair_payload_20261217$
${jsonText}
$repair_payload_20261217$::jsonb;
  v_source_id TEXT;
  v_locale_bundle JSONB;
  v_locale TEXT;
  v_locale_entry JSONB;
  v_rec RECORD;
  v_merged_translations JSONB;
  v_existing_locale JSONB;
  v_sr_entry JSONB;
  v_updated_rows INTEGER := 0;
BEGIN
  PERFORM pg_advisory_xact_lock(2026121702);

  FOR v_source_id, v_locale_bundle IN
    SELECT key, value FROM jsonb_each(v_payload)
  LOOP
    FOR v_rec IN
      SELECT
        id,
        source_id,
        translations,
        title_sr,
        short_description_sr,
        long_description_sr,
        location_sr
      FROM public.recommendations
      WHERE source_id = v_source_id
        AND UPPER(BTRIM(COALESCE(country_code, ''))) = 'RS'
    LOOP
      -- Snapshot original state once (idempotent on re-run)
      INSERT INTO public.translation_misalignment_repair_backup_20261217 (
        recommendation_id,
        source_id,
        previous_translations,
        previous_title_sr,
        previous_short_description_sr,
        previous_long_description_sr,
        previous_location_sr
      )
      VALUES (
        v_rec.id::text,
        v_rec.source_id,
        v_rec.translations,
        v_rec.title_sr,
        v_rec.short_description_sr,
        v_rec.long_description_sr,
        v_rec.location_sr
      )
      ON CONFLICT (recommendation_id) DO NOTHING;

      v_merged_translations := COALESCE(v_rec.translations, '{}'::jsonb);

      FOR v_locale, v_locale_entry IN
        SELECT key, value FROM jsonb_each(v_locale_bundle)
      LOOP
        v_existing_locale := CASE
          WHEN jsonb_typeof(v_merged_translations -> v_locale) = 'object'
            THEN v_merged_translations -> v_locale
          ELSE '{}'::jsonb
        END;

        v_merged_translations := jsonb_set(
          v_merged_translations,
          ARRAY[v_locale],
          v_existing_locale || v_locale_entry,
          true
        );
      END LOOP;

      v_sr_entry := v_locale_bundle -> 'sr';

      UPDATE public.recommendations
      SET
        translations = v_merged_translations,
        title_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'title'
          ELSE title_sr
        END,
        short_description_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'shortDescription'
          ELSE short_description_sr
        END,
        long_description_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'longDescription'
          ELSE long_description_sr
        END,
        location_sr = CASE
          WHEN v_sr_entry IS NOT NULL THEN v_sr_entry ->> 'location'
          ELSE location_sr
        END
      WHERE id = v_rec.id;

      v_updated_rows := v_updated_rows + 1;
    END LOOP;
  END LOOP;

  RAISE NOTICE '[IDEMO 20261217020000] Repaired % Serbia recommendation row(s) cleanly with zero image mutations.', v_updated_rows;
END
$repair_serbia_translations_20261217$;

COMMIT;

-- Post-Execution Verification Query (confirm EN, SR, DE, ZH & image_url alignment)
SELECT
  source_id,
  title_en,
  title_sr,
  translations -> 'de' ->> 'title' AS title_de,
  translations -> 'zh' ->> 'title' AS title_zh,
  RIGHT(image_url, 48) AS image_tail
FROM public.recommendations
WHERE UPPER(BTRIM(COALESCE(country_code, ''))) = 'RS'
  AND source_id IN (${allIdsList})
ORDER BY CASE WHEN source_id ~ '^[0-9]+$' THEN source_id::integer ELSE 99999 END, source_id;
`;
}

function generateRollbackSql(): string {
  return `-- =============================================================================
-- IDEMO — ROLLBACK: SERBIA TRANSLATION ID MISALIGNMENT REPAIR
-- Rollback for: 20261217020000_serbia_translation_id_misalignment_repair_ssot.sql
-- =============================================================================

BEGIN;

SELECT pg_advisory_xact_lock(2026121702);

UPDATE public.recommendations r
SET
  translations = b.previous_translations,
  title_sr = b.previous_title_sr,
  short_description_sr = b.previous_short_description_sr,
  long_description_sr = b.previous_long_description_sr,
  location_sr = b.previous_location_sr
FROM public.translation_misalignment_repair_backup_20261217 b
WHERE r.id::text = b.recommendation_id
  AND UPPER(BTRIM(COALESCE(r.country_code, ''))) = 'RS';

COMMIT;
`;
}

function main() {
  assertCoverage();

  writeTranslationTsFile(
    'src/data/translations/serbia/srTranslations.ts',
    'Serbian (SR)',
    'srCanonicalTranslations',
    srCanonicalTranslations,
    SR_REPAIRS
  );
  writeTranslationTsFile(
    'src/data/translations/serbia/zhTranslations.ts',
    'Chinese Simplified (ZH)',
    'zhCanonicalTranslations',
    zhCanonicalTranslations,
    ZH_REPAIRS
  );
  writeTranslationTsFile(
    'src/data/translations/serbia/deTranslations.ts',
    'German (DE)',
    'deCanonicalTranslations',
    deCanonicalTranslations,
    DE_REPAIRS
  );
  writeTranslationTsFile(
    'src/data/translations/serbia/ruTranslations.ts',
    'Russian (RU)',
    'ruCanonicalTranslations',
    ruCanonicalTranslations,
    RU_REPAIRS
  );
  writeTranslationTsFile(
    'src/data/translations/serbia/esTranslations.ts',
    'Spanish (ES)',
    'esCanonicalTranslations',
    esCanonicalTranslations,
    ES_REPAIRS
  );

  const payload = buildSupabasePayload();
  const forwardPath = path.join(
    REPO_ROOT,
    'supabase/migrations/20261217020000_serbia_translation_id_misalignment_repair_ssot.sql'
  );
  const rollbackPath = path.join(
    REPO_ROOT,
    'supabase/migrations/rollbacks/20261217020000_serbia_translation_id_misalignment_repair_ssot_rollback.sql'
  );

  fs.writeFileSync(forwardPath, generateForwardSql(payload), 'utf8');
  fs.writeFileSync(rollbackPath, generateRollbackSql(), 'utf8');

  console.log(`Generated forward SQL:  ${forwardPath} (${Object.keys(payload).length} source_ids)`);
  console.log(`Generated rollback SQL: ${rollbackPath}`);
}

main();
