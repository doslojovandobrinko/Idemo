import assert from 'node:assert/strict';
import {
  buildSeasonalGreetingSessionKey,
  getActiveSeasonalHeaderHoliday,
  getBelgradeCalendarDate,
  hasCompletedSeasonalGreeting,
  markSeasonalGreetingCompleted,
  parseIsoCalendarDate,
  resetSeasonalGreetingSessionForTests,
} from '../lib/seasonalHeaderGreeting';
import { en as EN_TRANSLATIONS } from '../data/translations/locales/en';
import { sr as SR_TRANSLATIONS } from '../data/translations/locales/sr';
import { es as ES_TRANSLATIONS } from '../data/translations/locales/es';
import { de as DE_TRANSLATIONS } from '../data/translations/locales/de';
import { ru as RU_TRANSLATIONS } from '../data/translations/locales/ru';
import { zh as ZH_TRANSLATIONS } from '../data/translations/locales/zh';

// 1. Europe/Belgrade calendar date resolution across timezone boundaries
// 2026-10-30T23:30:00Z is ALREADY 2026-10-31 00:30 in Europe/Belgrade (CET = UTC+1 after last Sunday of October)
const belgradeMidnightStart = getBelgradeCalendarDate(new Date('2026-10-30T23:30:00Z'), { allowDevOverride: false });
assert.deepEqual(belgradeMidnightStart, { year: 2026, month: 10, day: 31 });
const activeAtBelgradeStart = getActiveSeasonalHeaderHoliday(new Date('2026-10-30T23:30:00Z'), { allowDevOverride: false });
assert.equal(activeAtBelgradeStart?.id, 'halloween');
assert.equal(activeAtBelgradeStart?.year, 2026);
console.log('PASS [1]: Activates on 31 October immediately at Europe/Belgrade midnight (23:30Z Oct 30)');

// 2026-10-31T23:30:00Z is ALREADY 2026-11-01 00:30 in Europe/Belgrade -> must NOT activate
const belgradeMidnightEnd = getBelgradeCalendarDate(new Date('2026-10-31T23:30:00Z'), { allowDevOverride: false });
assert.deepEqual(belgradeMidnightEnd, { year: 2026, month: 11, day: 1 });
const inactiveAfterBelgradeEnd = getActiveSeasonalHeaderHoliday(new Date('2026-10-31T23:30:00Z'), { allowDevOverride: false });
assert.equal(inactiveAfterBelgradeEnd, null);
console.log('PASS [2]: Deactivates at Europe/Belgrade midnight into 1 November');

// Ordinary date (15 July 2026) -> null
assert.equal(getActiveSeasonalHeaderHoliday(new Date('2026-07-15T12:00:00Z'), { allowDevOverride: false }), null);
console.log('PASS [3]: Ordinary calendar dates return null');

// 2. ISO parser validation
assert.deepEqual(parseIsoCalendarDate('2026-10-31'), { year: 2026, month: 10, day: 31 });
assert.equal(parseIsoCalendarDate('invalid'), null);
assert.equal(parseIsoCalendarDate('2026-13-31'), null);
console.log('PASS [4]: Strict YYYY-MM-DD dev override date parser validates inputs');

// 3. Exact localized strings across all 6 languages
assert.equal(SR_TRANSLATIONS.seasonal_greeting_halloween, 'Srećna Noć veštica!');
assert.equal(EN_TRANSLATIONS.seasonal_greeting_halloween, 'Happy Halloween!');
assert.equal(ES_TRANSLATIONS.seasonal_greeting_halloween, '¡Feliz Halloween!');
assert.equal(DE_TRANSLATIONS.seasonal_greeting_halloween, 'Fröhliches Halloween!');
assert.equal(RU_TRANSLATIONS.seasonal_greeting_halloween, 'С Хэллоуином!');
assert.equal(ZH_TRANSLATIONS.seasonal_greeting_halloween, '万圣节快乐！');
console.log('PASS [5]: All 6 locales define exact Halloween header greetings');

// 4. Session-once behavior per (holiday, year, language)
resetSeasonalGreetingSessionForTests();
assert.equal(buildSeasonalGreetingSessionKey('halloween', 2026, 'DE'), 'halloween:2026:de');
assert.equal(hasCompletedSeasonalGreeting('halloween', 2026, 'de'), false);
markSeasonalGreetingCompleted('halloween', 2026, 'de');
assert.equal(hasCompletedSeasonalGreeting('halloween', 2026, 'de'), true);
assert.equal(hasCompletedSeasonalGreeting('halloween', 2026, 'en'), false);
assert.equal(hasCompletedSeasonalGreeting('halloween', 2027, 'de'), false);
console.log('PASS [6]: Session-once completion tracks independently per (holiday, year, language)');

console.log('ALL HOME HALLOWEEN HEADER GREETING TESTS PASSED');
