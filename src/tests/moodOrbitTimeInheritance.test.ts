/**
 * Mood Orbit -> Daily Outing time inheritance verification suite (Governance 1.3).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { register } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PLAN_START_HUBS } from '../lib/timeBoxedPlanEngine';
import type { Recommendation } from '../types';

register(
  'data:text/javascript,' +
    encodeURIComponent(`
      export async function load(url, context, nextLoad) {
        if (url.endsWith('.css')) {
          return { format: 'module', shortCircuit: true, source: 'export default {};' };
        }
        return nextLoad(url, context);
      }
    `)
);

let passed = 0;
function runTest(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

function makeRec(id: string, hubId: keyof typeof PLAN_START_HUBS): Recommendation {
  const hub = PLAN_START_HUBS[hubId];
  return {
    id,
    title: `Heritage Walk ${id}`,
    shortDescription: 'Quiet local walk',
    longDescription: 'Quiet local walk',
    category: 'Culture',
    location: 'Center',
    duration: '60 min',
    recommendedVisitDuration: 60,
    estimatedCost: '€20',
    energy: 4,
    crowdLevel: 3,
    weatherDependency: 2,
    coordinates: { lat: hub.coords.lat + 0.002, lng: hub.coords.lng + 0.002 },
  } as unknown as Recommendation;
}

async function run() {
  const {
    TimeBoxedPlanComposer,
    resolveMoodOrbitTimeWindow,
    resolveInitialOutingHours,
    resetCountryProposalSnapshot,
  } = await import('../components/TimeBoxedPlanComposer');

  const fixedNow = new Date('2026-07-15T10:00:00Z');
  const composerSrc = fs.readFileSync('src/components/TimeBoxedPlanComposer.tsx', 'utf8');
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');

  runTest('MOT-01: resolveMoodOrbitTimeWindow inherits only applied 2/4/6/8h values', () => {
    for (const h of [2, 4, 6, 8] as const) {
      assert.equal(resolveMoodOrbitTimeWindow(h, true), h);
      assert.equal(resolveMoodOrbitTimeWindow(h, false), null);
    }
    for (const unmatched of [0, 1, 3, 5, 7, 9, 12, 24, 48, 240, -4, 4.5, NaN, Infinity, undefined]) {
      assert.equal(resolveMoodOrbitTimeWindow(unmatched as number | undefined, true), null);
    }
  });

  runTest('MOT-02: resolveInitialOutingHours preserves manual overrides and falls back for unmatched values', () => {
    assert.equal(resolveInitialOutingHours({ hours: 4, hasManualHoursOverride: false }, 6, true), 6);
    assert.equal(resolveInitialOutingHours({ hours: 4, hasManualHoursOverride: false }, 12, true), 4);
    assert.equal(resolveInitialOutingHours({ hours: 4, hasManualHoursOverride: false }, 2, false), 4);
    assert.equal(resolveInitialOutingHours({ hours: 8, hasManualHoursOverride: true }, 2, true), 8);
    assert.equal(resolveInitialOutingHours({ hours: 2, hasManualHoursOverride: true }, 24, false), 2);
  });

  runTest('MOT-03: Initial SSR render reflects applied matching Mood Orbit duration & ignores unmatched', () => {
    resetCountryProposalSnapshot('serbia');
    const render = (moodOrbitTime: number, hasAppliedMoodOrbit: boolean, countryId: 'serbia' | 'croatia' = 'serbia') =>
      renderToStaticMarkup(
        React.createElement(TimeBoxedPlanComposer, {
          allRecommendations: [
            countryId === 'croatia'
              ? makeRec('mot-hr-1', 'zagreb_ban_jelacic')
              : makeRec('mot-rs-1', 'new_belgrade'),
          ],
          scheduledItemIds: new Set<string>(),
          language: 'en',
          selectedCountryId: countryId,
          hasAppliedMoodOrbit,
          moodOrbitTime,
          budget: 100,
          onSavePlan: () => true,
          onAskLocalToTailor: () => {},
          now: fixedNow,
        })
      );

    // Applied 6h preselects 6 hours immediately on initial render
    const html6 = render(6, true, 'serbia');
    assert.ok(html6.includes('6 hours · From New Belgrade'), `Expected 6 hours summary in Serbia render`);

    // Unmatched 12h keeps default 4 hours after reset
    resetCountryProposalSnapshot('serbia');
    const html12 = render(12, true, 'serbia');
    assert.ok(html12.includes('4 hours · From New Belgrade'), `Expected 4 hours fallback for unmatched 12h`);

    // Country isolation: Croatia inherits 2 hours cleanly
    resetCountryProposalSnapshot('croatia');
    const htmlHr2 = render(2, true, 'croatia');
    assert.ok(htmlHr2.includes('2 hours · From Zagreb'), `Expected 2 hours summary in Croatia render`);
  });

  runTest('MOT-04: App.tsx wiring, live sync guard, manual override & reset clearing preserved', () => {
    assert.ok(appSrc.includes("moodOrbitTime={typeof time === 'number' ? time : undefined}"));
    assert.ok(appSrc.includes('resetCountryProposalSnapshot()'));
    assert.ok(composerSrc.includes('countryPersistedState.hasManualHoursOverride = true;'));
    assert.ok(composerSrc.includes('if (draftHours !== hours)'));
    assert.ok(composerSrc.includes('if (countryPersistedState.hasManualHoursOverride) return;'));
    assert.ok(composerSrc.includes('target.hasManualHoursOverride = false;'));
    assert.ok(composerSrc.includes('target.hours = 4;'));
  });

  runTest('MOT-05: Localized "Use Mood Orbit time" link & 7-lang Visitor Handbook copy stay in sync', () => {
    const langs = ['en', 'sr', 'de', 'es', 'hu', 'ru', 'zh'] as const;
    assert.ok(composerSrc.includes('data-testid="timeboxed-use-mood-orbit-time-btn"'));
    assert.ok(composerSrc.includes('countryPersistedState.hasManualHoursOverride && matchedMoodOrbitHours !== null'));
    assert.ok(composerSrc.includes('handleRestoreMoodOrbitTime'));
    assert.equal(composerSrc.includes('handlePurgeMemories'), false);

    for (const lang of langs) {
      const trSrc = fs.readFileSync(`src/data/translations/locales/${lang}.ts`, 'utf8');
      const match = trSrc.match(/"planner_today_use_mood_orbit_time":\s*"([^"]+)"/);
      assert.ok(match && match[1].trim().length > 0, `Missing planner_today_use_mood_orbit_time in ${lang}`);
      const handbookSrc = fs.readFileSync(`src/components/travellersCompanion/locales/${lang}.ts`, 'utf8');
      assert.ok(handbookSrc.includes(match[1]), `Visitor Handbook ${lang}.ts must reference exact localized link label "${match[1]}"`);
    }
  });

  console.log(`\nALL ${passed}/${passed} MOOD ORBIT TIME INHERITANCE CHECKS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
