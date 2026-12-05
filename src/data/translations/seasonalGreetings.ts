/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type SeasonalLanguageCode = 'sr' | 'en' | 'es' | 'de' | 'ru' | 'zh';

export type SeasonalHeaderHolidayId =
  | 'halloween'
  // Serbian (SR)
  | 'sr_nova_godina'
  | 'sr_bozic'
  | 'sr_sretenje'
  | 'sr_vaskrs'
  | 'sr_dan_primirja'
  // English (EN)
  | 'en_new_year'
  | 'en_easter'
  | 'en_independence_day'
  | 'en_thanksgiving'
  | 'en_christmas'
  // Spanish (ES)
  | 'es_ano_nuevo'
  | 'es_pascua'
  | 'es_navidad'
  // German (DE)
  | 'de_neujahr'
  | 'de_ostern'
  | 'de_weihnachten'
  // Russian (RU)
  | 'ru_new_year'
  | 'ru_christmas'
  | 'ru_easter'
  // Chinese (ZH)
  | 'zh_spring_festival'
  | 'zh_lantern_festival'
  | 'zh_mid_autumn';

/**
 * Exact localized Home header greetings separated cleanly from holiday definitions,
 * artwork, and playback logic.
 */
export const SEASONAL_HEADER_GREETINGS: Record<
  SeasonalLanguageCode,
  Partial<Record<SeasonalHeaderHolidayId, string>>
> = {
  sr: {
    sr_nova_godina: 'Srećna Nova godina!',
    sr_bozic: 'Hristos se rodi!',
    sr_sretenje: 'Srećan Dan državnosti!',
    sr_vaskrs: 'Hristos vaskrse!',
    halloween: 'Srećna Noć veštica!',
    sr_dan_primirja: 'Dan primirja',
  },
  en: {
    en_new_year: 'Happy New Year!',
    en_easter: 'Happy Easter!',
    en_independence_day: 'Happy Fourth of July!',
    halloween: 'Happy Halloween!',
    en_thanksgiving: 'Happy Thanksgiving!',
    en_christmas: 'Merry Christmas!',
  },
  es: {
    es_ano_nuevo: '¡Feliz Año Nuevo!',
    es_pascua: '¡Felices Pascuas!',
    halloween: '¡Feliz Halloween!',
    es_navidad: '¡Feliz Navidad!',
  },
  de: {
    de_neujahr: 'Frohes neues Jahr!',
    de_ostern: 'Frohe Ostern!',
    halloween: 'Fröhliches Halloween!',
    de_weihnachten: 'Frohe Weihnachten!',
  },
  ru: {
    ru_new_year: 'С Новым годом!',
    ru_christmas: 'С Рождеством!',
    ru_easter: 'Христос воскресе!',
    halloween: 'С Хэллоуином!',
  },
  zh: {
    zh_spring_festival: '新春快乐！',
    zh_lantern_festival: '元宵节快乐！',
    zh_mid_autumn: '中秋快乐！',
    halloween: '万圣节快乐！',
  },
};

export function normalizeSeasonalLanguage(language: string | null | undefined): SeasonalLanguageCode {
  const code = String(language || 'en').trim().toLowerCase();
  if (code === 'sr' || code === 'en' || code === 'es' || code === 'de' || code === 'ru' || code === 'zh') {
    return code;
  }
  return 'en';
}

export function getSeasonalHeaderGreetingText(
  language: string,
  holidayId: SeasonalHeaderHolidayId
): string {
  const lang = normalizeSeasonalLanguage(language);
  const direct = SEASONAL_HEADER_GREETINGS[lang]?.[holidayId];
  if (direct) return direct;
  if (holidayId === 'halloween') {
    return SEASONAL_HEADER_GREETINGS.en.halloween || 'Happy Halloween!';
  }
  return '';
}
