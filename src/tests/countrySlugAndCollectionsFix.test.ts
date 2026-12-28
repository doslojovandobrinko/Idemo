/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Verification Suite — Country Slug Generation Fix & Editorial Collections Reconciliation
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function load(url, context, nextLoad) {
        if (/\\.(css|webp|jpe?g|png|svg)$/i.test(url)) {
          const filename = url.split('/').pop() || 'asset';
          return { format: 'module', shortCircuit: true, source: 'export default ' + JSON.stringify('/assets/' + filename) + ';' };
        }
        return nextLoad(url, context);
      }
    `)
);

let passed = 0;
let failed = 0;

async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

async function main() {
  const { listCountryEditorialCollectionsViaSupabase, slugifyCountryName } = await import(
    '../lib/countryOnboardingSelfService'
  );
  const root = process.cwd();

  await runTest('1. slugifyCountryName preserves leading uppercase initials (ES/GR/IT/TR & multi-word names)', () => {
    assert.equal(slugifyCountryName('Spain', 'ES'), 'spain');
    assert.equal(slugifyCountryName('Greece', 'GR'), 'greece');
    assert.equal(slugifyCountryName('Italy', 'IT'), 'italy');
    assert.equal(slugifyCountryName('Turkey', 'TR'), 'turkey');
    assert.equal(slugifyCountryName('United Kingdom', 'GB'), 'united-kingdom');
    assert.equal(slugifyCountryName('  Montenegro  ', 'ME'), 'montenegro');
    assert.equal(slugifyCountryName('', 'PT'), 'pt');
  });

  await runTest('2. Migration 20261227060000 fixes LOWER-inside-regexp_replace defect and safely repairs ES/GR/IT/TR only', () => {
    const sqlPath = path.join(
      root,
      'supabase/migrations/20261227060000_fix_country_slug_generation_and_repair_es_gr_it_tr.sql'
    );
    const sql = fs.readFileSync(sqlPath, 'utf8');

    assert.ok(
      sql.includes("regexp_replace(\n      LOWER(pg_catalog.btrim(COALESCE(NULLIF(p_country ->> 'slug', ''), v_name_en)))"),
      'Migration must lowercase BEFORE regexp_replace([^a-z0-9]+)'
    );
    const executableSql = sql
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n');
    assert.ok(!executableSql.includes('LOWER(regexp_replace('), 'Executable SQL must not retain broken LOWER(regexp_replace(...)) order');
    assert.ok(sql.includes("('ES'::TEXT, 'pain'::TEXT,  'spain'::TEXT)"));
    assert.ok(sql.includes("('GR'::TEXT, 'reece'::TEXT, 'greece'::TEXT)"));
    assert.ok(sql.includes("('IT'::TEXT, 'taly'::TEXT,  'italy'::TEXT)"));
    assert.ok(sql.includes("('TR'::TEXT, 'urkey'::TEXT, 'turkey'::TEXT)"));
    assert.ok(
      sql.includes("UPPER(pg_catalog.btrim(COALESCE(public_launch_status, ''))) <> 'LIVE'"),
      'Slug repair must strictly guard against modifying LIVE countries'
    );
    assert.ok(
      !sql.includes('UPDATE public.recommendations') &&
        !sql.includes('UPDATE public.recommendation_media_assets') &&
        !sql.includes('DELETE FROM'),
      'Migration must preserve all 120 recommendations, approved media, and translations untouched'
    );
  });

  await runTest('3. StudioAddCountryWizard passes explicit canonical slug via slugifyCountryName', () => {
    const wizardSrc = fs.readFileSync(path.join(root, 'src/components/studio/StudioAddCountryWizard.tsx'), 'utf8');
    assert.ok(wizardSrc.includes('slug: slugifyCountryName(cleanName, cleanCode)'));
  });

  await runTest('4. listCountryEditorialCollectionsViaSupabase fetches country-scoped collections from Supabase SSOT', async () => {
    const mockSupabase = {
      from: (table: string) => {
        assert.equal(table, 'editorial_collections');
        return {
          select: () => ({
            eq: (col: string, val: string) => {
              assert.equal(col, 'country_code');
              assert.equal(val, 'ES');
              return {
                order: async () => ({
                  data: [
                    {
                      id: 'EC-ES-ROOTS',
                      country_code: 'ES',
                      slug: 'es-roots-foundations',
                      category: 'Heritage & Roots',
                      presentation_mode: 'curated_selection',
                      sort_order: 10,
                      hero_image: '/assets/countries/spain.jpg',
                      recommendation_ids: ['ES-01', 'ES-02', 'ES-03', 'ES-04', 'ES-05'],
                      translations: { en: { title: 'Spain Roots — Foundational Heritage', subtitle: 'Roots', introduction: 'Intro' } },
                      is_published: false,
                    },
                  ],
                  error: null,
                }),
              };
            },
          }),
        };
      },
    };

    const res = await listCountryEditorialCollectionsViaSupabase(mockSupabase, 'es');
    assert.equal(res.success, true);
    assert.equal(res.collections.length, 1);
    assert.equal(res.collections[0].id, 'EC-ES-ROOTS');
    assert.equal(res.collections[0].recommendation_ids.length, 5);
  });

  await runTest('5. StudioPublications reconciles countryCollections with Supabase instead of hardcoded [] for non-RS countries', () => {
    const pubSrc = fs.readFileSync(path.join(root, 'src/components/studio/StudioPublications.tsx'), 'utf8');
    assert.ok(
      !pubSrc.includes("return activeCountryCode === 'RS' ? INITIAL_EDITORIAL_COLLECTIONS : [];"),
      'Hardcoded empty collections for non-RS countries must be removed'
    );
    assert.ok(pubSrc.includes('listCountryEditorialCollectionsViaSupabase(sb, activeCountryCode)'));
    assert.ok(pubSrc.includes('setServerCountryCollections('));
  });

  console.log(`\nSlug & Collections Fix Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
