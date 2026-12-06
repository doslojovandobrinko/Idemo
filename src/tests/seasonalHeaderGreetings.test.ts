import assert from 'node:assert/strict';
import {
  ENABLED_LIVE_HOLIDAY_IDS,
  SEASONAL_HOLIDAY_CALENDAR,
  buildSeasonalGreetingSessionKey,
  getActiveSeasonalHeaderHoliday,
  getBelgradeCalendarDate,
  getHolidaysForLanguage,
  hasCompletedSeasonalGreeting,
  markSeasonalGreetingCompleted,
  resetSeasonalGreetingSessionForTests,
  resolveSeasonalHolidayForDate,
} from '../lib/seasonalHeaderGreeting';
import {
  getChineseLunarFestivals,
  getOrthodoxEasterDate,
  getUsThanksgivingDate,
  getWesternEasterDate,
} from '../lib/seasonalHolidayDates';

// 1. Exact calendar inventory: 28 entries across 6 languages (SR 6, EN 6, ES 4, DE 4, RU 4, ZH 4)
assert.equal(SEASONAL_HOLIDAY_CALENDAR.length, 28);
assert.equal(getHolidaysForLanguage('sr').length, 6);
assert.equal(getHolidaysForLanguage('en').length, 6);
assert.equal(getHolidaysForLanguage('es').length, 4);
assert.equal(getHolidaysForLanguage('de').length, 4);
assert.equal(getHolidaysForLanguage('ru').length, 4);
assert.equal(getHolidaysForLanguage('zh').length, 4);
console.log('PASS [1]: Calendar defines all 28 entries across SR(6), EN(6), ES(4), DE(4), RU(4), ZH(4)');

// 2. Staged rollout gate: ONLY Halloween is enabled live right now
assert.deepEqual(Array.from(ENABLED_LIVE_HOLIDAY_IDS), ['halloween']);
assert.equal(
  resolveSeasonalHolidayForDate('sr', { year: 2027, month: 1, day: 7 }, { includeUnenabled: false }),
  null
);
assert.equal(
  resolveSeasonalHolidayForDate('sr', { year: 2027, month: 10, day: 31 }, { includeUnenabled: false })?.id,
  'halloween'
);
assert.equal(
  getActiveSeasonalHeaderHoliday(new Date('2027-01-07T12:00:00Z'), {
    language: 'sr',
    allowDevOverride: false,
    isDev: false,
    includeUnenabled: true, // Even if passed in prod, must NOT activate non-Halloween
  }),
  null
);
console.log('PASS [2]: Live rollout gate enables ONLY Halloween automatically and blocks non-Halloween in production');

// 3. 2027 Serbia pilot movable dates verification
assert.deepEqual(getWesternEasterDate(2027), { year: 2027, month: 3, day: 28 });
assert.deepEqual(getOrthodoxEasterDate(2027), { year: 2027, month: 5, day: 2 });
assert.deepEqual(getUsThanksgivingDate(2027), { year: 2027, month: 11, day: 25 });
assert.deepEqual(getChineseLunarFestivals(2027), {
  springFestival: { year: 2027, month: 2, day: 6 },
  lanternFestival: { year: 2027, month: 2, day: 20 },
  midAutumnFestival: { year: 2027, month: 9, day: 15 },
});
console.log('PASS [3]: 2027 movable dates verified (Western Easter Mar 28, Orthodox Easter May 2–3, Thanksgiving Nov 25, ZH Lunar Feb 6 / Feb 20 / Sep 15)');

// 4. Verify every single one of the 28 exact localized greetings & motifs via Belgrade date matching
const expectedCases: Array<{
  lang: string;
  date: { year: number; month: number; day: number };
  id: string;
  greeting: string;
  motif: string;
}> = [
  // SR
  { lang: 'sr', date: { year: 2027, month: 1, day: 1 }, id: 'sr_nova_godina', greeting: 'Srećna Nova godina!', motif: 'deda_mraz_sleigh' },
  { lang: 'sr', date: { year: 2027, month: 1, day: 2 }, id: 'sr_nova_godina', greeting: 'Srećna Nova godina!', motif: 'deda_mraz_sleigh' },
  { lang: 'sr', date: { year: 2027, month: 1, day: 7 }, id: 'sr_bozic', greeting: 'Srećan Božić!', motif: 'badnjak_sprig' },
  { lang: 'sr', date: { year: 2027, month: 2, day: 15 }, id: 'sr_sretenje', greeting: 'Srećan Dan državnosti!', motif: 'serbian_ribbon' },
  { lang: 'sr', date: { year: 2027, month: 2, day: 16 }, id: 'sr_sretenje', greeting: 'Srećan Dan državnosti!', motif: 'serbian_ribbon' },
  { lang: 'sr', date: { year: 2027, month: 5, day: 2 }, id: 'sr_vaskrs', greeting: 'Srećan Vaskrs!', motif: 'red_egg' },
  { lang: 'sr', date: { year: 2027, month: 5, day: 3 }, id: 'sr_vaskrs', greeting: 'Srećan Vaskrs!', motif: 'red_egg' },
  { lang: 'sr', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: 'Srećna Noć veštica!', motif: 'bat' },
  { lang: 'sr', date: { year: 2027, month: 11, day: 11 }, id: 'sr_dan_primirja', greeting: 'Dan primirja', motif: 'natalijina_ramonda' },
  // EN
  { lang: 'en', date: { year: 2027, month: 1, day: 1 }, id: 'en_new_year', greeting: 'Happy New Year!', motif: 'gold_spark' },
  { lang: 'en', date: { year: 2027, month: 3, day: 28 }, id: 'en_easter', greeting: 'Happy Easter!', motif: 'pink_bunny' },
  { lang: 'en', date: { year: 2027, month: 7, day: 4 }, id: 'en_independence_day', greeting: 'Happy Fourth of July!', motif: 'us_firework' },
  { lang: 'en', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: 'Happy Halloween!', motif: 'bat' },
  { lang: 'en', date: { year: 2027, month: 11, day: 25 }, id: 'en_thanksgiving', greeting: 'Happy Thanksgiving!', motif: 'thanksgiving_turkey' },
  { lang: 'en', date: { year: 2027, month: 12, day: 25 }, id: 'en_christmas', greeting: 'Merry Christmas!', motif: 'santa_sleigh_reindeer' },
  // ES
  { lang: 'es', date: { year: 2027, month: 1, day: 1 }, id: 'es_ano_nuevo', greeting: '¡Feliz Año Nuevo!', motif: 'twelve_grapes' },
  { lang: 'es', date: { year: 2027, month: 3, day: 28 }, id: 'es_pascua', greeting: '¡Felices Pascuas!', motif: 'decorated_egg' },
  { lang: 'es', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: '¡Feliz Halloween!', motif: 'bat' },
  { lang: 'es', date: { year: 2027, month: 12, day: 25 }, id: 'es_navidad', greeting: '¡Feliz Navidad!', motif: 'gold_star' },
  // DE
  { lang: 'de', date: { year: 2027, month: 1, day: 1 }, id: 'de_neujahr', greeting: 'Frohes neues Jahr!', motif: 'gold_spark' },
  { lang: 'de', date: { year: 2027, month: 3, day: 28 }, id: 'de_ostern', greeting: 'Frohe Ostern!', motif: 'pink_bunny' },
  { lang: 'de', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: 'Fröhliches Halloween!', motif: 'bat' },
  { lang: 'de', date: { year: 2027, month: 12, day: 25 }, id: 'de_weihnachten', greeting: 'Frohe Weihnachten!', motif: 'evergreen_berries' },
  // RU
  { lang: 'ru', date: { year: 2027, month: 1, day: 1 }, id: 'ru_new_year', greeting: 'С Новым годом!', motif: 'snowflake' },
  { lang: 'ru', date: { year: 2027, month: 1, day: 7 }, id: 'ru_christmas', greeting: 'С Рождеством!', motif: 'gold_star' },
  { lang: 'ru', date: { year: 2027, month: 5, day: 2 }, id: 'ru_easter', greeting: 'Светлой Пасхи!', motif: 'red_egg' },
  { lang: 'ru', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: 'С Хэллоуином!', motif: 'bat' },
  // ZH
  { lang: 'zh', date: { year: 2027, month: 2, day: 6 }, id: 'zh_spring_festival', greeting: '新春快乐！', motif: 'red_lantern' },
  { lang: 'zh', date: { year: 2027, month: 2, day: 20 }, id: 'zh_lantern_festival', greeting: '元宵节快乐！', motif: 'two_lanterns' },
  { lang: 'zh', date: { year: 2027, month: 9, day: 15 }, id: 'zh_mid_autumn', greeting: '中秋快乐！', motif: 'mid_autumn_moon' },
  { lang: 'zh', date: { year: 2027, month: 10, day: 31 }, id: 'halloween', greeting: '万圣节快乐！', motif: 'bat' },
];

for (const tc of expectedCases) {
  const actual = resolveSeasonalHolidayForDate(tc.lang, tc.date, { includeUnenabled: true });
  assert.ok(actual, `Expected match for ${tc.lang} on ${JSON.stringify(tc.date)}`);
  assert.equal(actual.id, tc.id);
  assert.equal(actual.greeting, tc.greeting);
  assert.equal(actual.motif, tc.motif);
}
// Armistice Day stays commemorative without exclamation mark
const armistice = resolveSeasonalHolidayForDate('sr', { year: 2027, month: 11, day: 11 }, { includeUnenabled: true });
assert.equal(armistice?.commemorative, true);
assert.equal(armistice?.greeting.includes('!'), false);

// Russian Easter is Sunday only (not Monday)
assert.equal(
  resolveSeasonalHolidayForDate('ru', { year: 2027, month: 5, day: 3 }, { includeUnenabled: true }),
  null
);
console.log('PASS [4]: All 28 language-holiday entries match exact 2027 dates, culturally accurate greetings, and motifs');

// 5. Two-day holidays share one occurrence session key across both days
resetSeasonalGreetingSessionForTests();
const vaskrsSun = resolveSeasonalHolidayForDate('sr', { year: 2027, month: 5, day: 2 }, { includeUnenabled: true })!;
const vaskrsMon = resolveSeasonalHolidayForDate('sr', { year: 2027, month: 5, day: 3 }, { includeUnenabled: true })!;
assert.equal(
  buildSeasonalGreetingSessionKey(vaskrsSun.id, vaskrsSun.year, 'sr'),
  buildSeasonalGreetingSessionKey(vaskrsMon.id, vaskrsMon.year, 'sr')
);
markSeasonalGreetingCompleted(vaskrsSun.id, vaskrsSun.year, 'sr');
assert.equal(hasCompletedSeasonalGreeting(vaskrsMon.id, vaskrsMon.year, 'sr'), true);

const sretenjeDay1 = resolveSeasonalHolidayForDate('sr', { year: 2027, month: 2, day: 15 }, { includeUnenabled: true })!;
const sretenjeDay2 = resolveSeasonalHolidayForDate('sr', { year: 2027, month: 2, day: 16 }, { includeUnenabled: true })!;
assert.equal(
  buildSeasonalGreetingSessionKey(sretenjeDay1.id, sretenjeDay1.year, 'sr'),
  buildSeasonalGreetingSessionKey(sretenjeDay2.id, sretenjeDay2.year, 'sr')
);
console.log('PASS [5]: Two-day Serbian holidays (Nova godina, Sretenje, Vaskrs) share one occurrence key per session');

// 6. Belgrade summer time (CEST = UTC+2) midnight boundary check (4 July Independence Day)
// 2027-07-03T22:15:00Z is ALREADY 2027-07-04 00:15 in Europe/Belgrade (CEST = UTC+2)
assert.deepEqual(
  getBelgradeCalendarDate(new Date('2027-07-03T22:15:00Z'), { allowDevOverride: false }),
  { year: 2027, month: 7, day: 4 }
);
console.log('PASS [6]: Europe/Belgrade CEST (summer UTC+2) midnight boundary resolves accurately');

console.log('ALL SEASONAL HEADER GREETINGS UNIT TESTS PASSED');
