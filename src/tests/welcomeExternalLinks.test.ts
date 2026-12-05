/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { USEFUL_TIPS } from '../data/constants/index';

const REPO_ROOT = process.cwd();
const APP_TSX_PATH = path.join(REPO_ROOT, 'src', 'App.tsx');

const EXPECTED_EXTERNAL_LINKS: Record<
  string,
  { link?: string; androidLink?: string; iosLink?: string }
> = {
  '1': {
    link: 'https://moovitapp.com',
    androidLink: 'https://play.google.com/store/apps/details?id=com.tranzmate',
    iosLink: 'https://apps.apple.com/app/moovit-bus-transit-tracker/id498477945',
  },
  '5': {
    link: 'https://www.yettel.rs/en/consumer/offer/tariff-packages/prepaid-tariff-package/',
  },
  '6': {
    link: 'https://appcargo.com',
  },
  '7': {
    link: 'https://www.nbs.rs/en/indeks/index.html',
  },
  '11': {
    link: 'https://www.parking-servis.co.rs/eng',
  },
  '12': {
    link: 'https://taxi.yandex.com/en_rs/',
  },
};

const FORBIDDEN_BROKEN_SUBSTRINGS = [
  'id498472935',
  'consumer/prepaid/prepaid-plans',
  'parking-servis.co.rs/en/',
  'nbs.rs/en/index.html',
];

function runTests() {
  let passed = 0;

  // 1. Verify all external links on USEFUL_TIPS match verified official URLs
  const externalTips = USEFUL_TIPS.filter((t) => t.link || t.androidLink || t.iosLink);
  assert.equal(
    externalTips.length,
    Object.keys(EXPECTED_EXTERNAL_LINKS).length,
    `Expected exactly ${Object.keys(EXPECTED_EXTERNAL_LINKS).length} Stories & Customs items with external links, got ${externalTips.length}`
  );
  passed++;

  const collectedUrls: string[] = [];
  for (const tip of externalTips) {
    const expected = EXPECTED_EXTERNAL_LINKS[tip.id];
    assert.ok(expected, `Unexpected external link on tip id="${tip.id}" (${tip.title})`);

    assert.equal(tip.link, expected.link, `Mismatch on tip id="${tip.id}" link`);
    assert.equal(tip.androidLink, expected.androidLink, `Mismatch on tip id="${tip.id}" androidLink`);
    assert.equal(tip.iosLink, expected.iosLink, `Mismatch on tip id="${tip.id}" iosLink`);

    for (const url of [tip.link, tip.androidLink, tip.iosLink].filter(Boolean) as string[]) {
      collectedUrls.push(url);
      const parsed = new URL(url);
      assert.equal(parsed.protocol, 'https:', `External URL must use HTTPS: ${url}`);
      for (const forbidden of FORBIDDEN_BROKEN_SUBSTRINGS) {
        assert.ok(!url.includes(forbidden), `Broken legacy URL fragment "${forbidden}" found in ${url}`);
      }
      assert.notEqual(url, 'https://taxi.yandex.com', 'Yandex Taxi link must target Serbia English (/en_rs/)');
    }
  }
  assert.equal(collectedUrls.length, 8, `Expected 8 verified external URLs across USEFUL_TIPS, got ${collectedUrls.length}`);
  passed++;

  // 2. Verify App.tsx external link handoff & Return-to-IDEMO invariants
  const appSource = fs.readFileSync(APP_TSX_PATH, 'utf8');

  assert.ok(
    appSource.includes('data-idemo-direct-outbound'),
    'App.tsx must allow direct user-gesture outbound anchor inside handoff modal without global click interception'
  );
  assert.ok(
    appSource.includes('data-testid="external-handoff-modal"'),
    'App.tsx must render the external-handoff-modal'
  );
  assert.ok(
    appSource.includes('data-testid="external-open-link"'),
    'App.tsx must render a direct native anchor external-open-link inside the handoff modal'
  );
  assert.ok(
    appSource.includes('data-testid="external-return-to-idemo-btn"'),
    'App.tsx must provide an explicit Return to IDEMO button after launching an external site'
  );
  assert.ok(
    appSource.includes('onOpenExternalLink={handleOpenPendingExternalLink}'),
    'App.tsx must pass handleOpenPendingExternalLink into HomeScreen'
  );
  assert.ok(
    appSource.includes("selectedTip.id === '11' || selectedTip.id === 'belgrade-parking'") &&
      appSource.includes("tip.id === '11' || tip.id === 'belgrade-parking'"),
    'App.tsx must match Public Parking & Zones tip id="11" for the internal Parking Assistant shortcut'
  );
  assert.ok(
    appSource.includes('visibilitychange') && appSource.includes('externalLinkLaunched'),
    'App.tsx must detect tab return after launching an external link'
  );
  assert.ok(
    appSource.includes('registerWebHandoffHandler(handleOpenPendingExternalLink)'),
    'App.tsx must register handleOpenPendingExternalLink with outboundRouter so all WEB actions use the Return-to-IDEMO handoff'
  );
  assert.ok(
    appSource.includes('data-testid="external-top-back-btn"'),
    'App.tsx must render a persistent top Back-to-IDEMO button inside external-handoff-modal'
  );
  passed++;

  // 3. Verify outboundRouter.ts and PlanCard.tsx preserve unified WEB handoff
  const outboundSource = fs.readFileSync(path.join(REPO_ROOT, 'src', 'lib', 'outboundRouter.ts'), 'utf8');
  assert.ok(
    outboundSource.includes('export function registerWebHandoffHandler') &&
      outboundSource.includes('if (!req.bypassHandoff && activeWebHandoffHandler)'),
    'outboundRouter.ts must route WEB links through activeWebHandoffHandler when registered'
  );

  const planCardSource = fs.readFileSync(path.join(REPO_ROOT, 'src', 'components', 'PlanCard.tsx'), 'utf8');
  assert.ok(
    !planCardSource.includes("url: item.practicalInfo!.website!,\n                                type: 'EXTERNAL_INTENT'"),
    'PlanCard.tsx must route practicalInfo.website through WEB handoff rather than bypassing it'
  );
  passed++;

  console.log(`PASS: welcomeExternalLinks.test.ts (${passed} suites, ${collectedUrls.length} verified URLs)`);
}

runTests();
