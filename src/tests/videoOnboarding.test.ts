/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Verification tests for IDEMO Serbia Premium Video Onboarding:
 * - Local media asset integrity (MP4 + WebP posters)
 * - 6-language static localization completeness
 * - MoodOrbit & ProfileScreen backward-compatibility keys
 * - Service Worker Range (206) & conservative cache rules
 * - Privacy / zero external media / zero AI call guarantees
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { ONBOARDING_TRANSLATIONS, ONBOARDING_MEDIA_ASSETS } from '../components/OnboardingOverlay';

const REQUIRED_LANGS = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;

function runTests() {
  const root = process.cwd();
  const mediaDir = path.join(root, 'public/media/onboarding');

  // 1. Verify all local WebP poster assets exist and bulky MP4s are offloaded to Supabase Storage
  const expectedPosters = [
    '01-discover-poster.webp',
    '02-plan-poster.webp',
    '03-connect-poster.webp',
  ];
  const offloadedMp4s = [
    '01-discover.mp4',
    '02-plan.mp4',
    '03-connect.mp4',
  ];

  for (const filename of expectedPosters) {
    const filePath = path.join(mediaDir, filename);
    assert.ok(fs.existsSync(filePath), `Missing expected local poster asset: ${filename}`);
    const stat = fs.statSync(filePath);
    assert.ok(stat.size > 1000, `Poster asset appears empty or corrupt: ${filename}`);
  }
  for (const filename of offloadedMp4s) {
    const filePath = path.join(mediaDir, filename);
    assert.ok(!fs.existsSync(filePath), `Onboarding MP4 should be offloaded to Supabase Storage (not bundled locally): ${filename}`);
  }

  // 2. Verify ONBOARDING_MEDIA_ASSETS contract (MP4 on Supabase CDN or Principle 41 remediated local MP4; WebP poster local)
  assert.equal(ONBOARDING_MEDIA_ASSETS.length, 3);
  for (const asset of ONBOARDING_MEDIA_ASSETS) {
    assert.equal(asset.width, 512);
    assert.equal(asset.height, 988);
    if (asset.id === 'connect') {
      assert.ok(
        (asset.videoSrc === '/media/onboarding/03-connect-v2.mp4' ||
          asset.videoSrc.includes('/storage/v1/object/public/onboarding/')) &&
          asset.videoSrc.endsWith('.mp4'),
        `Expected verified Principle 41 onboarding video URL, got: ${asset.videoSrc}`
      );
      if (asset.videoSrc === '/media/onboarding/03-connect-v2.mp4') {
        const v2Path = path.join(mediaDir, '03-connect-v2.mp4');
        assert.ok(fs.existsSync(v2Path), 'Missing Principle 41 remediated 03-connect-v2.mp4 asset');
        assert.ok(fs.statSync(v2Path).size > 50_000, '03-connect-v2.mp4 appears empty or corrupt');
      }
    } else {
      assert.ok(
        asset.videoSrc.includes('/storage/v1/object/public/onboarding/') && asset.videoSrc.endsWith('.mp4'),
        `Expected Supabase Storage onboarding CDN URL, got: ${asset.videoSrc}`
      );
    }
    assert.ok(asset.posterSrc.startsWith('/media/onboarding/'));
  }

  // 3. Verify 6-language completeness & MoodOrbit / ProfileScreen compatibility
  for (const lang of REQUIRED_LANGS) {
    const entry = ONBOARDING_TRANSLATIONS[lang];
    assert.ok(entry, `Missing translations for language: ${lang}`);
    assert.ok(Array.isArray(entry.cards) && entry.cards.length === 3, `Expected 3 cards for ${lang}`);

    for (const key of ['start', 'next', 'back', 'skip', 'play', 'pause', 'replay', 'trust_line', 'demo_disclosure', 'expo_disclosure', 'step_label', 'step_of', 'go_to_card']) {
      assert.ok(typeof entry[key] === 'string' && entry[key].trim().length > 0, `Missing top-level key '${key}' in ${lang}`);
    }

    // MoodOrbit & ProfileScreen backward compatibility on cards[0]
    const card0 = entry.cards[0];
    for (const axisKey of ['axis_urban', 'axis_nature', 'axis_hedonist', 'axis_adventurer']) {
      assert.ok(typeof card0[axisKey] === 'string' && card0[axisKey].length > 0, `Missing MoodOrbit key '${axisKey}' in ${lang}`);
    }
    assert.ok(Array.isArray(card0.actions) && card0.actions.length === 3, `ProfileScreen expects cards[0].actions[0..2] in ${lang}`);
    assert.equal(card0.actions[0].icon, 'Move');
    assert.equal(card0.actions[1].icon, 'Maximize2');
    assert.equal(card0.actions[2].icon, 'RotateCw');

    entry.cards.forEach((card: any, idx: number) => {
      for (const field of ['title', 'description', 'core_message', 'service_note', 'media_alt']) {
        assert.ok(
          typeof card[field] === 'string' && card[field].trim().length > 0,
          `Missing card[${idx}].${field} in ${lang}`
        );
      }
    });
  }

  // 4. Verify component implementation invariants
  const componentSrc = fs.readFileSync(path.join(root, 'src/components/OnboardingOverlay.tsx'), 'utf8');
  assert.match(componentSrc, /aspect-\[512\/988\]/);
  assert.match(componentSrc, /object-contain/);
  assert.match(componentSrc, /playsInline/);
  assert.match(componentSrc, /muted/);
  assert.match(componentSrc, /loop/);
  assert.match(componentSrc, /preload="auto"/);
  assert.match(componentSrc, /visibilitychange/);
  assert.match(componentSrc, /useReducedMotion/);
  assert.match(componentSrc, /playFromUserGesture/);
  assert.match(componentSrc, /isOnboardingDiagEnabled/);
  assert.match(componentSrc, /\[container-type:size\]/);
  assert.match(componentSrc, /isRunningInIframe/);
  assert.match(componentSrc, /loadLocalMp4BlobUrl/);
  assert.match(componentSrc, /!isTrustedOnboardingVideoUrl\(assetUrl\)/);
  assert.match(componentSrc, /boxType !== 'ftyp'/);
  assert.match(componentSrc, /URL\.revokeObjectURL/);
  assert.doesNotMatch(componentSrc, /opacity-0/, 'Video element must remain opacity-100 so mobile GPUs never defer decoding');
  assert.doesNotMatch(componentSrc, /https?:\/\//i, 'No hardcoded external media or tracking URLs allowed in OnboardingOverlay');
  assert.doesNotMatch(componentSrc, /@google\/genai|\/api\//i, 'No runtime AI or backend API calls allowed in OnboardingOverlay');

  // Verify Section 7 & 8 master English copy and Edge-to-Edge Device Window invariants
  assert.match(componentSrc, /data-testid="onboarding-device-frame"/);
  assert.doesNotMatch(componentSrc, /data-testid="onboarding-back-cta"/, 'Back belongs in the header; do not duplicate in footer');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[0].title, 'Discover Serbia. Your way.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[0].description, 'Discover hand-picked experiences that match your preferences.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[1].title, 'Make it your journey.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[1].description, 'Save your favourites and request local assistance.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[2].title, 'Meet your local expert.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.cards[2].description, 'Review the proposal, confirm together and connect directly.');
  assert.equal(ONBOARDING_TRANSLATIONS.en.trust_line, 'Free to use. Private. No visitor registration. No tracking.');

  // 5. Verify Service Worker offline video & Range 206 support
  const swSrc = fs.readFileSync(path.join(root, 'public/sw.js'), 'utf8');
  assert.match(swSrc, /ONBOARDING_MEDIA_CACHE/);
  assert.match(swSrc, /buildVideoRangeResponse/);
  assert.match(swSrc, /status:\s*206/);
  assert.match(swSrc, /Content-Range/);
  assert.match(swSrc, /Accept-Ranges/);
  assert.match(swSrc, /allowedCaches = \[STATIC_CACHE, IMAGE_CACHE, FONT_CACHE, ONBOARDING_MEDIA_CACHE\]/);
  // Ensure PRECACHE_ASSETS does not bulk-download MP4s
  const precacheMatch = swSrc.match(/const PRECACHE_ASSETS =[\s\S]*?\[([\s\S]*?)\];/);
  assert.ok(precacheMatch && !precacheMatch[1].includes('.mp4'), 'PRECACHE_ASSETS must not prefetch MP4 videos');

  // 6. Verify restored intro card usage schedule (1st, 2nd, and 4th usage only, after selecting landing card)
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.match(appSrc, /ONBOARDING_DISPLAY_USAGES\s*=\s*\[1,\s*2,\s*4\]/);
  assert.match(appSrc, /showOnboarding\s*&&\s*currentScreen\s*!==\s*'landing'/);
  assert.doesNotMatch(appSrc, /setShowOnboarding\(true\);\s*setOnboardingKey\(prev => prev \+ 1\);\s*navigateToScreen\('home'\);/);
  assert.doesNotMatch(appSrc, /videoDiag/);
  assert.doesNotMatch(appSrc, /openCount === 1 \|\| openCount === 3 \|\| openCount === 7/);

  console.log('VIDEO_ONBOARDING_CHECKS_PASSED (MP4s offloaded to Supabase Storage CDN; local WebP posters preserved)');
}

runTests();
