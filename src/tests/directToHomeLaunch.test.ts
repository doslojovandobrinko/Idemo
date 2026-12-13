import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DIRECT_TO_HOME_LAUNCH,
  resolveDirectToHomeLaunch,
  resolveInitialLanguage,
  resolveInitialScreen,
} from '../lib/launchModeConfig';

console.log('--- DIRECT-TO-HOME LAUNCH & REVERSIBILITY TEST SUITE ---');

// 1. Default launch restores the classic Landing screen
assert.equal(DIRECT_TO_HOME_LAUNCH, false, 'DIRECT_TO_HOME_LAUNCH should be false (classic Landing page restored)');
assert.equal(resolveDirectToHomeLaunch(''), false);
assert.equal(resolveInitialScreen(''), 'landing');

// 2. Explicit query overrides still work cleanly
assert.equal(resolveDirectToHomeLaunch('?launch=landing'), false);
assert.equal(resolveInitialScreen('?launch=landing'), 'landing');
assert.equal(resolveDirectToHomeLaunch('?launch=home'), true);
assert.equal(resolveInitialScreen('?launch=home'), 'home');
console.log('✅ PASS: Classic Landing screen default and query overrides verified.');

// 3. Initial language resolution: saved preference wins, otherwise auto-detects device locale
assert.equal(resolveInitialLanguage('sr', ['en-US']), 'sr');
assert.equal(resolveInitialLanguage('de', ['ru-RU']), 'de');
assert.equal(resolveInitialLanguage(null, ['sr-Latn-RS', 'en-US']), 'sr');
assert.equal(resolveInitialLanguage(null, ['es-ES']), 'es');
assert.equal(resolveInitialLanguage(null, ['de-AT']), 'de');
assert.equal(resolveInitialLanguage(null, ['ru-RU']), 'ru');
assert.equal(resolveInitialLanguage(null, ['zh-CN']), 'zh');
assert.equal(resolveInitialLanguage(null, ['hu-HU']), 'hu');
assert.equal(resolveInitialLanguage(null, ['fr-FR']), 'en');
assert.equal(resolveInitialLanguage(null, []), 'en');
console.log('✅ PASS: First-visit device language auto-detection & saved preference precedence verified.');

// 4. Verify LandingScreen remains preserved in App.tsx and ProfileScreen exposes discreet intro-cards link
const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
assert.match(appSrc, /function LandingScreen\(/, 'LandingScreen must remain intact for instant reversibility');
assert.match(appSrc, /useState<AppScreen>\(\(\) => resolveInitialScreen\(\)\)/);
assert.match(appSrc, /resolveDirectToHomeLaunch\(\)\s*\?\s*false\s*:\s*determineShowOnboarding\(\)/);
assert.match(appSrc, /onBackToLanding=\{\(\)\s*=>\s*\{\s*triggerHaptic\(8\);\s*navigateToScreen\('country-selector'\);\s*\}\}/);

const profileSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/ProfileScreen.tsx'), 'utf8');
assert.match(profileSrc, /data-testid="profile-open-intro-cards"/);
assert.match(profileSrc, /EXPO 2027/);
assert.doesNotMatch(profileSrc, /alert\(getResetSuccessMessage\(\)\)/);
console.log('✅ PASS: LandingScreen preserved, Profile intro-cards link & EXPO notice verified.');
console.log('--- ALL DIRECT-TO-HOME LAUNCH TESTS PASSED ---');
