#!/usr/bin/env npx tsx
/**
 * Deterministic generator for Phase 2 Supabase SSOT artifacts:
 * 1) src/data/canonicalPrimaryMediaMap.ts (~10 KB lightweight map replacing 740 KB import in recommendationMediaService.ts)
 * 2) supabase/migrations/20261205100000_phase2a_recommendations_ssot_schema_metadata_truth.sql
 * 3) supabase/migrations/20261205100100_phase2b_recommendations_translations_sr_zh.sql
 * 4) supabase/migrations/20261205100200_phase2c_recommendations_translations_de_ru_es.sql
 */

import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_RECOMMENDATIONS } from '../src/data/recommendations/serbia/index';
import { SPECIFIC_TRUTH_DATA } from '../src/lib/antiAdviceEngine';

const ROOT = process.cwd();

function sqlStr(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlJsonb(obj) {
  return `${sqlStr(JSON.stringify(obj))}::jsonb`;
}

// 1. Generate lightweight canonicalPrimaryMediaMap.ts
const mediaEntries = {};
for (const rec of INITIAL_RECOMMENDATIONS) {
  if (rec.id && rec.image) {
    mediaEntries[rec.id] = rec.image;
  }
}

const mediaMapTs = `/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Lightweight Canonical Primary Media Registry (Principle 40 — Human-Only Media Change Authority).
 * Auto-generated from canonical Serbia baseline so recommendationMediaService.ts preserves
 * immutable approved image lookups (~10 KB) without bundling 740 KB of recommendation text/translations.
 */

export const CANONICAL_PRIMARY_MEDIA_MAP: Record<string, string> = ${JSON.stringify(mediaEntries, null, 2)};
`;

fs.writeFileSync(path.join(ROOT, 'src', 'data', 'canonicalPrimaryMediaMap.ts'), mediaMapTs, 'utf8');

// 2. Generate Phase 2A SQL: Schema + Metadata (18 fields) + Truth Curations
const metadataKeys = [
  'badge',
  'equivalents',
  'radius',
  'energy',
  'social',
  'luxury',
  'urbanity',
  'nature',
  'weatherDependency',
  'seasonality',
  'familySuitability',
  'accessibility',
  'premiumLevel',
  'budgetLevel',
  'recommendedVisitDuration',
  'website',
  'phone',
  'conciergePhone',
];

const phase2aLines = [
  '-- Migration: Phase 2A — Recommendations SSOT Schema, Metadata & Truth Curation Backfill',
  '-- Purpose: Add additive JSONB columns (`metadata`, `translations`, `truth_curation`) to `public.recommendations`',
  '--          and deterministically backfill all canonical Serbia recommendation metadata & Anti-Advice truth curations.',
  '-- Governance: Principle 36 (Single Source of Truth in Supabase), additive & idempotent.',
  '',
  'ALTER TABLE public.recommendations',
  "  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,",
  "  ADD COLUMN IF NOT EXISTS translations JSONB DEFAULT '{}'::jsonb,",
  '  ADD COLUMN IF NOT EXISTS truth_curation JSONB DEFAULT NULL;',
  '',
  '-- Backfill rich metadata JSONB for all matching source_id rows',
  'WITH metadata_seed(source_id, metadata) AS (',
  '  VALUES',
];

const metaValueRows = [];
for (const rec of INITIAL_RECOMMENDATIONS) {
  const meta = {};
  for (const key of metadataKeys) {
    const val = rec[key];
    if (val !== undefined && val !== null && val !== '') {
      meta[key] = val;
    }
  }
  if (Object.keys(meta).length > 0) {
    metaValueRows.push(`    (${sqlStr(rec.id)}, ${sqlJsonb(meta)})`);
  }
}

phase2aLines.push(metaValueRows.join(',\n'));
phase2aLines.push(')');
phase2aLines.push('UPDATE public.recommendations AS r');
phase2aLines.push("SET metadata = COALESCE(r.metadata, '{}'::jsonb) || s.metadata");
phase2aLines.push('FROM metadata_seed AS s');
phase2aLines.push('WHERE r.source_id = s.source_id;');
phase2aLines.push('');
phase2aLines.push('-- Backfill Anti-Advice / Truth Curation overrides into public.recommendations.truth_curation');
phase2aLines.push('WITH truth_seed(source_id, truth_curation) AS (');
phase2aLines.push('  VALUES');

const truthValueRows = [];
for (const [id, truthObj] of Object.entries(SPECIFIC_TRUTH_DATA)) {
  truthValueRows.push(`    (${sqlStr(id)}, ${sqlJsonb(truthObj)})`);
}
phase2aLines.push(truthValueRows.join(',\n'));
phase2aLines.push(')');
phase2aLines.push('UPDATE public.recommendations AS r');
phase2aLines.push('SET truth_curation = s.truth_curation');
phase2aLines.push('FROM truth_seed AS s');
phase2aLines.push('WHERE r.source_id = s.source_id');
phase2aLines.push('  AND r.truth_curation IS NULL;');
phase2aLines.push('');

const phase2aPath = path.join(ROOT, 'supabase', 'migrations', '20261205100000_phase2a_recommendations_ssot_schema_metadata_truth.sql');
fs.writeFileSync(phase2aPath, phase2aLines.join('\n'), 'utf8');

// Helper to emit translation batch SQL
function writeTranslationMigration(filename, title, langs) {
  const lines = [
    `-- Migration: ${title}`,
    `-- Purpose: Merge canonical ${langs.join(', ')} translations into public.recommendations.translations JSONB`,
    '-- Governance: Principle 36 (Single Source of Truth in Supabase), idempotent JSONB merge.',
    '',
    'WITH translation_seed(source_id, translations) AS (',
    '  VALUES',
  ];

  const rows = [];
  for (const rec of INITIAL_RECOMMENDATIONS) {
    const subset = {};
    for (const lang of langs) {
      const entry = rec.translations?.[lang];
      if (entry && Object.keys(entry).length > 0) {
        subset[lang] = entry;
      }
    }
    if (Object.keys(subset).length > 0) {
      rows.push(`    (${sqlStr(rec.id)}, ${sqlJsonb(subset)})`);
    }
  }

  lines.push(rows.join(',\n'));
  lines.push(')');
  lines.push('UPDATE public.recommendations AS r');
  lines.push("SET translations = COALESCE(r.translations, '{}'::jsonb) || s.translations");
  lines.push('FROM translation_seed AS s');
  lines.push('WHERE r.source_id = s.source_id;');
  lines.push('');

  const outPath = path.join(ROOT, 'supabase', 'migrations', filename);
  fs.writeFileSync(outPath, lines.join('\n'), 'utf8');
  return { outPath, count: rows.length, bytes: fs.statSync(outPath).size };
}

const p2b = writeTranslationMigration(
  '20261205100100_phase2b_recommendations_translations_sr_zh.sql',
  'Phase 2B — Recommendations SSOT Translations (SR & ZH)',
  ['sr', 'zh']
);
const p2c = writeTranslationMigration(
  '20261205100200_phase2c_recommendations_translations_de_ru_es.sql',
  'Phase 2C — Recommendations SSOT Translations (DE, RU & ES)',
  ['de', 'ru', 'es']
);

console.log('Generated Phase 2 artifacts:');
console.log(`- canonicalPrimaryMediaMap.ts: ${Object.keys(mediaEntries).length} items (${(fs.statSync(path.join(ROOT, 'src', 'data', 'canonicalPrimaryMediaMap.ts')).size / 1024).toFixed(1)} KB)`);
console.log(`- Phase 2A SQL: ${metaValueRows.length} metadata + ${truthValueRows.length} truth rows (${(fs.statSync(phase2aPath).size / 1024).toFixed(1)} KB)`);
console.log(`- Phase 2B SQL (sr, zh): ${p2b.count} rows (${(p2b.bytes / 1024).toFixed(1)} KB)`);
console.log(`- Phase 2C SQL (de, ru, es): ${p2c.count} rows (${(p2c.bytes / 1024).toFixed(1)} KB)`);
