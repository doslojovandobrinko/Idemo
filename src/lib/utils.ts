/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';
import { HUNGARY_RECOMMENDATIONS_HU } from '../data/hungaryRecommendationsHu';
import { getPilotStopMissingTranslation } from '../data/translations/serbia/pilotStopTranslations';

const normalizePresentationLang = (lang?: string): string => {
  const code = String(lang || 'en').trim().toLowerCase().slice(0, 2);
  return ['en', 'sr', 'hu', 'de', 'es', 'ru', 'zh'].includes(code) ? code : 'en';
};

const EXACT_DURATION_MAP: Record<string, Record<string, string>> = {
  'half day': {
    en: 'Half day',
    sr: 'Pola dana',
    hu: 'Fél nap',
    de: 'Halbtag',
    es: 'Medio día',
    ru: 'Полдня',
    zh: '半日',
  },
  'full day': {
    en: 'Full day',
    sr: 'Ceo dan',
    hu: 'Egész nap',
    de: 'Ganzer Tag',
    es: 'Día completo',
    ru: 'Полный день',
    zh: '全天',
  },
  weekend: {
    en: 'Weekend',
    sr: 'Vikend',
    hu: 'Hétvége',
    de: 'Wochenende',
    es: 'Fin de semana',
    ru: 'Выходные',
    zh: '周末',
  },
  'half day to weekend': {
    en: 'Half day – Weekend',
    sr: 'Pola dana – Vikend',
    hu: 'Fél nap – Hétvége',
    de: 'Halbtag bis Wochenende',
    es: 'Medio día a fin de semana',
    ru: 'От полудня до выходных',
    zh: '半日至周末',
  },
  'half day to overnight': {
    en: 'Half day – Overnight',
    sr: 'Pola dana – Noćenje',
    hu: 'Fél nap – 1 éjszaka',
    de: 'Halbtag bis Übernachtung',
    es: 'Medio día a una noche',
    ru: 'От полудня до ночёвки',
    zh: '半日至过夜',
  },
  'day trip to weekend': {
    en: 'Day trip – Weekend',
    sr: 'Izlet – Vikend',
    hu: 'Egynapos – Hétvége',
    de: 'Tagesausflug bis Wochenende',
    es: 'Un día a fin de semana',
    ru: 'От одного дня до выходных',
    zh: '一日游至周末',
  },
  'full day to weekend': {
    en: 'Full day – Weekend',
    sr: 'Ceo dan – Vikend',
    hu: 'Egész nap – Hétvége',
    de: 'Ganzer Tag bis Wochenende',
    es: 'Día completo a fin de semana',
    ru: 'От одного дня до выходных',
    zh: '全天至周末',
  },
  'weekend to 4 days': {
    en: 'Weekend – 4 days',
    sr: 'Vikend do 4 dana',
    hu: 'Hétvége – 4 nap',
    de: 'Wochenende bis 4 Tage',
    es: 'Fin de semana a 4 días',
    ru: 'Выходные – 4 дня',
    zh: '周末至 4 天',
  },
  flexible: {
    en: 'Flexible',
    sr: 'Fleksibilno',
    hu: 'Rugalmas',
    de: 'Flexibel',
    es: 'Flexible',
    ru: 'Гибко',
    zh: '灵活安排',
  },
  'evening': {
    en: 'Evening',
    sr: 'Veče',
    hu: 'Este',
    de: 'Abend',
    es: 'Noche',
    ru: 'Вечер',
    zh: '晚间',
  },
  'overnight': {
    en: 'Overnight',
    sr: 'Noćenje',
    hu: '1 éjszaka',
    de: 'Übernachtung',
    es: 'Una noche',
    ru: 'С ночёвкой',
    zh: '过夜',
  },
};

function formatDecimalForLang(numStr: string, lang: string): string {
  if (lang === 'en' || lang === 'zh') return numStr.replace(/,/g, '.');
  return numStr.replace(/\./g, ',');
}

function localizedDurationUnit(unit: 'hour' | 'day', lang: string, valueForPlural: number): string {
  if (unit === 'hour') {
    switch (lang) {
      case 'sr':
        return valueForPlural === 1 ? 'sat' : valueForPlural >= 2 && valueForPlural <= 4 ? 'sata' : 'sati';
      case 'hu':
        return 'óra';
      case 'de':
        return valueForPlural === 1 ? 'Stunde' : 'Stunden';
      case 'es':
        return valueForPlural === 1 ? 'hora' : 'horas';
      case 'ru':
        return valueForPlural === 1 ? 'час' : valueForPlural >= 2 && valueForPlural <= 4 ? 'часа' : 'часов';
      case 'zh':
        return '小时';
      default:
        return valueForPlural === 1 ? 'hour' : 'hours';
    }
  }
  switch (lang) {
    case 'sr':
      return valueForPlural === 1 ? 'dan' : 'dana';
    case 'hu':
      return 'nap';
    case 'de':
      return valueForPlural === 1 ? 'Tag' : 'Tage';
    case 'es':
      return valueForPlural === 1 ? 'día' : 'días';
    case 'ru':
      return valueForPlural === 1 ? 'день' : valueForPlural >= 2 && valueForPlural <= 4 ? 'дня' : 'дней';
    case 'zh':
      return '天';
    default:
      return valueForPlural === 1 ? 'day' : 'days';
  }
}

/**
 * Deterministically localizes canonical English duration expressions (e.g.
 * "1 - 2 hours", "Weekend to 4 days", "Half day to weekend", "1.5–2.5 Hours",
 * "5 - 10 days") into all 7 supported IDEMO interface languages without AI.
 */
export function localizeDurationExpression(raw: string | undefined, lang: string = 'en'): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  const code = normalizePresentationLang(lang);
  const normalizedKey = input.toLowerCase().replace(/\s+/g, ' ');

  const exact = EXACT_DURATION_MAP[normalizedKey];
  if (exact) {
    return exact[code] || exact.en || input;
  }

  // Range pattern: "1 - 2 hours", "1.5–2.5 Hours", "5 - 10 days"
  const rangeMatch = input.match(
    /^([~≈]?\s*)(\d+(?:[.,]\d+)?)\s*[-–—]\s*(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|days?)$/i
  );
  if (rangeMatch) {
    const [, prefix, startRaw, endRaw, unitRaw] = rangeMatch;
    const isDay = /^day/i.test(unitRaw);
    const startNum = formatDecimalForLang(startRaw, code);
    const endNum = formatDecimalForLang(endRaw, code);
    const parsedEnd = parseFloat(endRaw.replace(',', '.'));
    const unitLabel = localizedDurationUnit(isDay ? 'day' : 'hour', code, Number.isFinite(parsedEnd) ? parsedEnd : 2);
    const cleanPrefix = prefix.trim() ? (code === 'de' ? 'ca. ' : code === 'zh' ? '约 ' : '~') : '';
    return `${cleanPrefix}${startNum}–${endNum} ${unitLabel}`;
  }

  // Single number pattern: "~4 hours", "2 days", "2+ hours"
  const singleMatch = input.match(/^([~≈]?\s*)(\d+(?:[.,]\d+)?)(\+?)\s*(hours?|hrs?|days?)$/i);
  if (singleMatch) {
    const [, prefix, valRaw, plusSign, unitRaw] = singleMatch;
    const isDay = /^day/i.test(unitRaw);
    const valStr = formatDecimalForLang(valRaw, code);
    const parsedVal = parseFloat(valRaw.replace(',', '.'));
    const unitLabel = localizedDurationUnit(isDay ? 'day' : 'hour', code, Number.isFinite(parsedVal) ? parsedVal : 2);
    const cleanPrefix = prefix.trim() ? (code === 'de' ? 'ca. ' : code === 'zh' ? '约 ' : '~') : '';
    return `${cleanPrefix}${valStr}${plusSign} ${unitLabel}`;
  }

  return input;
}

/**
 * Localizes indicative recommendation cost strings ("Free", "€60 - €220 per night",
 * "€20 - €60", "Moderate") across all 7 languages while preserving exact EUR amounts.
 */
export function localizeIndicativeCost(raw: string | undefined, lang: string = 'en'): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  const code = normalizePresentationLang(lang);

  const freeLabels: Record<string, string> = {
    en: 'Free',
    sr: 'Besplatno',
    hu: 'Ingyenes',
    de: 'Kostenlos',
    es: 'Gratis',
    ru: 'Бесплатно',
    zh: '免费',
  };
  const moderateLabels: Record<string, string> = {
    en: 'Moderate',
    sr: 'Umereno',
    hu: 'Mérsékelt',
    de: 'Mittel',
    es: 'Moderado',
    ru: 'Умеренно',
    zh: '适中',
  };
  const perNightLabels: Record<string, string> = {
    en: '/ night',
    sr: '/ noć',
    hu: '/ éj',
    de: '/ Nacht',
    es: '/ noche',
    ru: '/ ночь',
    zh: '/ 晚',
  };
  const perDayLabels: Record<string, string> = {
    en: '/ day',
    sr: '/ dan',
    hu: '/ nap',
    de: '/ Tag',
    es: '/ día',
    ru: '/ день',
    zh: '/ 天',
  };
  const perPersonLabels: Record<string, string> = {
    en: '/ person',
    sr: '/ osobi',
    hu: '/ fő',
    de: '/ Person',
    es: '/ persona',
    ru: '/ чел.',
    zh: '/ 人',
  };

  if (/^free$/i.test(input)) return freeLabels[code] || freeLabels.en;
  if (/^moderate$/i.test(input)) return moderateLabels[code] || moderateLabels.en;

  let formatted = input.replace(/\s*-\s*/g, ' – ');
  formatted = formatted.replace(/\bfree\b/gi, freeLabels[code] || freeLabels.en);
  formatted = formatted.replace(/\bmoderate\b/gi, moderateLabels[code] || moderateLabels.en);
  formatted = formatted.replace(/\bper night\b/gi, perNightLabels[code] || perNightLabels.en);
  formatted = formatted.replace(/\bper day\b/gi, perDayLabels[code] || perDayLabels.en);
  formatted = formatted.replace(/\bper person\b/gi, perPersonLabels[code] || perPersonLabels.en);
  return formatted;
}

const SEASON_TERM_MAP: Record<string, Record<string, string>> = {
  'year-round': { en: 'Year-round', sr: 'Tokom cele godine', hu: 'Egész évben', de: 'Ganzjährig', es: 'Todo el año', ru: 'Круглый год', zh: '全年皆宜' },
  'year round': { en: 'Year-round', sr: 'Tokom cele godine', hu: 'Egész évben', de: 'Ganzjährig', es: 'Todo el año', ru: 'Круглый год', zh: '全年皆宜' },
  'all year': { en: 'Year-round', sr: 'Tokom cele godine', hu: 'Egész évben', de: 'Ganzjährig', es: 'Todo el año', ru: 'Круглый год', zh: '全年皆宜' },
  'spring to autumn': { en: 'Spring to Autumn', sr: 'Od proleća do jeseni', hu: 'Tavasztól őszig', de: 'Frühling bis Herbst', es: 'De primavera a otoño', ru: 'С весны до осени', zh: '春季至秋季' },
  'spring – autumn': { en: 'Spring – Autumn', sr: 'Proleće – Jesen', hu: 'Tavasz – Ősz', de: 'Frühling – Herbst', es: 'Primavera – Otoño', ru: 'Весна – Осень', zh: '春季至秋季' },
  'spring - autumn': { en: 'Spring – Autumn', sr: 'Proleće – Jesen', hu: 'Tavasz – Ősz', de: 'Frühling – Herbst', es: 'Primavera – Otoño', ru: 'Весна – Осень', zh: '春季至秋季' },
  'spring to fall': { en: 'Spring to Autumn', sr: 'Od proleća do jeseni', hu: 'Tavasztól őszig', de: 'Frühling bis Herbst', es: 'De primavera a otoño', ru: 'С весны до осени', zh: '春季至秋季' },
  'spring & autumn': { en: 'Spring & Autumn', sr: 'Proleće i jesen', hu: 'Tavasz és ősz', de: 'Frühling & Herbst', es: 'Primavera y otoño', ru: 'Весна и осень', zh: '春季与秋季' },
  'may – september': { en: 'May – September', sr: 'Maj – Septembar', hu: 'Május – Szeptember', de: 'Mai – September', es: 'Mayo – Septiembre', ru: 'Май – Сентябрь', zh: '5月 – 9月' },
  'may - september': { en: 'May – September', sr: 'Maj – Septembar', hu: 'Május – Szeptember', de: 'Mai – September', es: 'Mayo – Septiembre', ru: 'Май – Сентябрь', zh: '5月 – 9月' },
  'may to september': { en: 'May – September', sr: 'Maj – Septembar', hu: 'Május – Szeptember', de: 'Mai – September', es: 'Mayo – Septiembre', ru: 'Май – Сентябрь', zh: '5月 – 9月' },
  'may – october': { en: 'May – October', sr: 'Maj – Oktobar', hu: 'Május – Október', de: 'Mai – Oktober', es: 'Mayo – Octubre', ru: 'Май – Октябрь', zh: '5月 – 10月' },
  'may - october': { en: 'May – October', sr: 'Maj – Oktobar', hu: 'Május – Október', de: 'Mai – Oktober', es: 'Mayo – Octubre', ru: 'Май – Октябрь', zh: '5月 – 10月' },
  'april – october': { en: 'April – October', sr: 'April – Oktobar', hu: 'Április – Október', de: 'April – Oktober', es: 'Abril – Octubre', ru: 'Апрель – Октябрь', zh: '4月 – 10月' },
  'april - october': { en: 'April – October', sr: 'April – Oktobar', hu: 'Április – Október', de: 'April – Oktober', es: 'Abril – Octubre', ru: 'Апрель – Октябрь', zh: '4月 – 10月' },
  'april to october': { en: 'April – October', sr: 'April – Oktobar', hu: 'Április – Október', de: 'April – Oktober', es: 'Abril – Octubre', ru: 'Апрель – Октябрь', zh: '4月 – 10月' },
  'june – september': { en: 'June – September', sr: 'Jun – Septembar', hu: 'Június – Szeptember', de: 'Juni – September', es: 'Junio – Septiembre', ru: 'Июнь – Сентябрь', zh: '6月 – 9月' },
  'june - september': { en: 'June – September', sr: 'Jun – Septembar', hu: 'Június – Szeptember', de: 'Juni – September', es: 'Junio – Septiembre', ru: 'Июнь – Сентябрь', zh: '6月 – 9月' },
  'spring': { en: 'Spring', sr: 'Proleće', hu: 'Tavasz', de: 'Frühling', es: 'Primavera', ru: 'Весна', zh: '春季' },
  'summer': { en: 'Summer', sr: 'Leto', hu: 'Nyár', de: 'Sommer', es: 'Verano', ru: 'Лето', zh: '夏季' },
  'autumn': { en: 'Autumn', sr: 'Jesen', hu: 'Ősz', de: 'Herbst', es: 'Otoño', ru: 'Осень', zh: '秋季' },
  'fall': { en: 'Autumn', sr: 'Jesen', hu: 'Ősz', de: 'Herbst', es: 'Otoño', ru: 'Осень', zh: '秋季' },
  'winter': { en: 'Winter', sr: 'Zima', hu: 'Tél', de: 'Winter', es: 'Invierno', ru: 'Зима', zh: '冬季' },
  'morning': { en: 'Morning', sr: 'Jutro', hu: 'Reggel', de: 'Morgens', es: 'Mañana', ru: 'Утро', zh: '上午' },
  'afternoon': { en: 'Afternoon', sr: 'Popodne', hu: 'Délután', de: 'Nachmittags', es: 'Tarde', ru: 'День', zh: '下午' },
  'evening': { en: 'Evening', sr: 'Veče', hu: 'Este', de: 'Abends', es: 'Noche', ru: 'Вечер', zh: '晚间' },
};

/**
 * Deterministically localizes standardized seasonal and timing expressions
 * ("Year-round", "Spring to Autumn", "May – September", "Evening", etc.)
 * across all 7 IDEMO languages when a record lacks a per-locale DB string.
 */
export function localizeSeasonExpression(raw: string | undefined, lang: string = 'en'): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  const code = normalizePresentationLang(lang);
  if (code === 'en') return input;
  const key = input.toLowerCase().replace(/\s+/g, ' ');
  const exact = SEASON_TERM_MAP[key];
  if (exact) return exact[code] || exact.en || input;
  return input;
}

const applyStandardizedFieldPresentation = (value: string, field: string, lang: string): string => {
  if (!value || typeof value !== 'string') return value;
  if (field === 'duration') return localizeDurationExpression(value, lang);
  if (field === 'estimatedCost') return localizeIndicativeCost(value, lang);
  if (field === 'bestTimeToVisit') return localizeSeasonExpression(value, lang);
  return value;
};

export const getLocalizedValue = (item: any, field: string, lang: string) => {
  if (!item) return '';
  const code = normalizePresentationLang(lang);
  const enReference = String(item.translations?.['en']?.[field] || item[field] || '').trim();
  const pilotFallbackRecord =
    code !== 'en' && (field === 'title' || field === 'shortDescription' || field === 'longDescription' || field === 'location')
      ? getPilotStopMissingTranslation(String(item.id || item.source_id || ''), code)
      : undefined;
  const pilotFallbackVal = pilotFallbackRecord?.[field as 'title' | 'shortDescription' | 'longDescription' | 'location'];

  // Tier 1: Selected Language - Try item translation payload first (Supabase SSOT wins)
  const directVal = item.translations?.[code]?.[field] ?? item.translations?.[lang]?.[field];
  if (typeof directVal === 'string' && directVal.trim()) {
    // If a non-EN DB slot merely echoed the English source verbatim and an approved read-only fallback exists, prefer it
    if (code !== 'en' && enReference && directVal.trim() === enReference && pilotFallbackVal) {
      return pilotFallbackVal;
    }
    return applyStandardizedFieldPresentation(directVal, field, code);
  }

  // Tier 1b: Canonical Hungarian ('hu') pack for Hungary recommendations
  if (code === 'hu') {
    const recKey = String(item.id || item.source_id || '');
    const huRec = (HUNGARY_RECOMMENDATIONS_HU as unknown as Record<string, Record<string, string>>)[recKey];
    if (huRec?.[field]) {
      return applyStandardizedFieldPresentation(huRec[field], field, code);
    }
  }

  // Tier 1c: Consolidated existing approved pilot fallback (read-only, non-destructive; never overrides real DB translations)
  if (pilotFallbackVal) {
    return pilotFallbackVal;
  }

  // Tier 2: Check localStorage translation cache for the selected language
  const originalText = item[field] || item.translations?.['en']?.[field] || '';
  const cacheKey = `tr_${item.id || item.title || 'g'}_${code}_${field}`;
  
  if (code !== 'en') {
    const cachedValue = safeStorage.getItem(cacheKey);
    if (cachedValue) {
      return applyStandardizedFieldPresentation(cachedValue, field, code);
    }
  }

  // Tier 3: Fall back to English hardcoded translation if available
  if (item.translations?.['en']?.[field]) {
    return applyStandardizedFieldPresentation(item.translations['en'][field], field, code);
  }

  // Tier 4: Fall back to base field (English / Primary)
  if (item[field]) {
    return applyStandardizedFieldPresentation(item[field], field, code);
  }

  // Tier 5: Absolute protection against empty text (scan all other translation keys)
  if (item.translations) {
    for (const otherLang of Object.keys(item.translations)) {
      if (item.translations[otherLang]?.[field]) {
        return applyStandardizedFieldPresentation(item.translations[otherLang][field], field, code);
      }
    }
  }

  // Return original text immediately (offline-first, zero tracking / network leakage)
  return originalText ? applyStandardizedFieldPresentation(originalText, field, code) : `[${field}]`;
};

export const formatCategory = (categoryStr: string, tDict: any) => {
  if (!categoryStr) return '';
  return categoryStr.split(',').map(c => {
    const term = c.trim();
    return tDict['category_' + term.toLowerCase()] || term;
  }).join(' / ');
};

/**
 * Formats estimated cost / price strings based on user's active language selection.
 * English ('en') -> USD ($)
 * Russian ('ru') -> RUB (₽)
 * Chinese ('zh') -> CNY (¥)
 * German ('de') / Spanish ('es') -> EUR (€)
 * Serbian ('sr') / Hungarian ('hu') / Default -> EUR (€)
 * 
 * Benchmark exchange rates relative to EUR:
 * 1 EUR ≈ 1.08 USD
 * 1 EUR ≈ 100 RUB
 * 1 EUR ≈ 7.8 CNY
 * 1 EUR ≈ 117 RSD
 */
export const formatCurrencyByLanguage = (costStr: string | undefined | null, lang: string): string => {
  if (!costStr || typeof costStr !== 'string') return '';

  const trimmed = costStr.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();

  // Handle Free / Besplatno / Ingyenes cases
  if (lower === 'free' || lower === 'besplatno' || lower.includes('besplatno') || lower.includes('free') || lower.includes('ingyenes')) {
    if (lang === 'hu') return 'Ingyenes';
    if (lang === 'ru') return 'Бесплатно';
    if (lang === 'zh') return '免费';
    if (lang === 'de') return 'Kostenlos';
    if (lang === 'es') return 'Gratis';
    if (lang === 'sr') return 'Besplatno';
    return 'Free';
  }

  // Handle qualitative-only labels ("Moderate") without numbers
  if (!/\d/.test(trimmed)) {
    return localizeIndicativeCost(trimmed, lang);
  }

  // Determine target currency config
  let config: { rate: number; symbol: string; isPrefix: boolean; locale: string } = {
    rate: 1.0,
    symbol: '€',
    isPrefix: true,
    locale: 'de-DE'
  };

  if (lang === 'en') {
    config = { rate: 1.08, symbol: '$', isPrefix: true, locale: 'en-US' };
  } else if (lang === 'ru') {
    config = { rate: 100, symbol: '₽', isPrefix: false, locale: 'ru-RU' };
  } else if (lang === 'zh') {
    config = { rate: 7.8, symbol: '¥', isPrefix: true, locale: 'zh-CN' };
  } else if (lang === 'de' || lang === 'es' || lang === 'sr' || lang === 'hu') {
    config = { rate: 1.0, symbol: '€', isPrefix: true, locale: 'de-DE' };
  }

  // Replace each number sequence inside costStr with converted value
  const isRSD = lower.includes('rsd') || lower.includes('din');
  const baseRate = isRSD ? (1 / 117) * config.rate : config.rate;

  const convertNum = (numStr: string): string => {
    const rawVal = parseFloat(numStr.replace(/,/g, ''));
    if (isNaN(rawVal)) return numStr;
    const converted = Math.round(rawVal * baseRate);
    if (config.isPrefix) {
      return `${config.symbol}${converted.toLocaleString(config.locale)}`;
    }
    return `${converted.toLocaleString(config.locale)} ${config.symbol}`;
  };

  // Strip existing currency markers
  const cleaned = trimmed
    .replace(/€\s*/g, '')
    .replace(/\s*€/g, '')
    .replace(/EUR/gi, '')
    .replace(/RSD/gi, '')
    .trim();

  // Replace numbers and localize any trailing unit words ("per night", "per day", "per person")
  const formattedNumbers = cleaned.replace(/\d+(?:[\.,]\d+)?/g, (match) => convertNum(match));

  return localizeIndicativeCost(formattedNumbers || costStr, lang);
};

