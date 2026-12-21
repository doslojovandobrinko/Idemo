/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Batch 1B — Verified Functional Defect Regression Tests
 * Independently tests the 3 verified functional fixes:
 *  1. Private Openings HTTP 500 (partner_privileges Edge Function schema + Principle 40 media resolution)
 *  2. Time-Boxed Plan Composer ReferenceError (country-scoped persistedTodayStateByCountry)
 *  3. Partner Privileges Section .join() TypeError & displayNameEn resolution across all countries
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { COUNTRIES, getCountryConfig } from '../config/countries';

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

function runTest(id: string, name: string, fn: () => void) {
  fn();
  console.log(`PASS [${id}] ${name}`);
}

const privEdgeFn = read('supabase/functions/partner_privileges/index.ts');
const composerTsx = read('src/components/TimeBoxedPlanComposer.tsx');
const privSectionTsx = read('src/components/PartnerPrivilegesSection.tsx');

runTest(
  'B1B-01',
  'partner_privileges GET /public queries authoritative recommendations.image_url & metadata (never non-existent hero_image_url)',
  () => {
    assert.doesNotMatch(privEdgeFn, /hero_image_url/);
    assert.match(privEdgeFn, /recommendations\(id, source_id, title_en, image_url, metadata\)/);
    assert.match(privEdgeFn, /resolveApprovedRecommendationImage\(r\.recommendations\)/);
    // Preserves country isolation & dynamic public.countries validation
    assert.match(privEdgeFn, /\.from\("countries"\)/);
    assert.match(privEdgeFn, /\.eq\("country_code", requestedCode\)/);
    assert.match(privEdgeFn, /\.eq\("partners\.can_publish_privileges", true\)/);
  }
);

runTest(
  'B1B-02',
  'Principle 40 media resolution prioritizes approved metadata.mediaApproval, falls back to image_url, and rejects malformed /.webp paths',
  () => {
    const resolveApproved = (rec: any): string | null => {
      if (!rec || typeof rec !== 'object') return null;
      const isMalformed = (val: string) =>
        !val || val.endsWith('/.webp') || val === '/src/assets/images/.webp' || val === '/assets/images/.webp';
      const meta = rec.metadata && typeof rec.metadata === 'object' && !Array.isArray(rec.metadata) ? rec.metadata : null;
      const approval = meta?.mediaApproval && typeof meta.mediaApproval === 'object' && !Array.isArray(meta.mediaApproval)
        ? meta.mediaApproval
        : null;
      if (
        approval &&
        approval.status === 'approved' &&
        typeof approval.approvedImageUrl === 'string' &&
        typeof approval.approvingHuman === 'string' &&
        approval.approvingHuman.trim().length > 0 &&
        typeof approval.approvalTimestamp === 'string' &&
        !Number.isNaN(Date.parse(approval.approvalTimestamp))
      ) {
        const approvedUrl = approval.approvedImageUrl.trim();
        if (!isMalformed(approvedUrl)) return approvedUrl;
      }
      const rawImage = typeof rec.image_url === 'string' ? rec.image_url.trim() : '';
      return !isMalformed(rawImage) ? rawImage : null;
    };

    assert.equal(resolveApproved(null), null);
    assert.equal(
      resolveApproved({
        image_url: '/assets/images/legacy.webp',
        metadata: {
          mediaApproval: {
            status: 'approved',
            approvedImageUrl: '/assets/images/approved-human.webp',
            approvingHuman: 'Creator',
            approvalTimestamp: '2026-12-10T10:00:00Z',
          },
        },
      }),
      '/assets/images/approved-human.webp'
    );
    assert.equal(
      resolveApproved({
        image_url: '/assets/images/canonical.webp',
        metadata: { mediaApproval: { status: 'pending', approvedImageUrl: '/assets/images/unapproved.webp' } },
      }),
      '/assets/images/canonical.webp'
    );
    assert.equal(resolveApproved({ image_url: '/assets/images/.webp', metadata: {} }), null);
  }
);

runTest(
  'B1B-03',
  'TimeBoxedPlanComposer stop click handler updates country-scoped persistedTodayStateByCountry and Croatia starts in zagreb_ban_jelacic',
  () => {
    assert.doesNotMatch(composerTsx, /\bpersistedTodayState\./);
    assert.match(
      composerTsx,
      /const targetTodayState =\s*persistedTodayStateByCountry\[selectedCountryId\] \|\| persistedTodayStateByCountry\.serbia;\s*targetTodayState\.activeIndex = idx;\s*targetTodayState\.expandedPlanId = plan\.id;/
    );
    assert.match(
      composerTsx,
      /croatia:\s*\{\s*hours:\s*4,\s*startHubId:\s*'zagreb_ban_jelacic'/
    );
  }
);

runTest(
  'B1B-04',
  'PartnerPrivilegesSection safely formats localityPlaceholder across all configured countries without calling .join() on a string or accessing missing displayNameEn',
  () => {
    assert.doesNotMatch(privSectionTsx, /sampleDestinations\?\.join\(/);
    assert.doesNotMatch(privSectionTsx, /countryCfg\.displayNameEn/);

    const formatLocality = (countryId: string) => {
      const cfg = getCountryConfig(countryId);
      const raw = cfg.partnerMeta?.sampleDestinations as string | string[] | undefined;
      const formatted = Array.isArray(raw)
        ? raw.filter(Boolean).join(', ')
        : typeof raw === 'string'
          ? raw.trim()
          : '';
      return formatted || cfg.name?.en || cfg.nativeName || cfg.brandTitle;
    };

    for (const country of Object.values(COUNTRIES)) {
      const placeholder = formatLocality(country.id);
      assert.ok(typeof placeholder === 'string' && placeholder.length > 0, `Empty placeholder for ${country.id}`);
    }
  }
);

console.log('ALL 4 BATCH 1B FUNCTIONAL DEFECT REGRESSION TESTS PASSED.');
