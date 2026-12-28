/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  type CountryIsoCode,
  type CountryId,
  findCountryConfigStrict,
} from '../config/countries';

export type SupportedUnavailabilityLang = 'en' | 'sr' | 'hu' | 'de' | 'es' | 'ru' | 'zh';

export const UNAVAILABLE_SEEN_SIGNATURE = 'unavailable_seen';

export interface ConciergeUnavailabilityCopy {
  heading: string;
  bodyPrimary: string;
  bodySecondary: string;
  closingLine: string;
  statusBadge: string;
  viewDetailsLabel: string;
  addToPlannerLabel: string;
  savedInPlannerLabel: string;
  directInfoHeading: string;
  directInfoDescription: string;
}

export interface PartnerUnavailabilityInput {
  localStatus?: string | null;
  serverStatus?: string | null;
  visitorStatusLabel?: string | null;
  routingReason?: string | null;
  candidatesCount?: number | null;
  availableServiceLanguages?: Array<{ id: string; code: string; name: string }> | null;
  hasActiveProposal?: boolean;
  isConfirmed?: boolean;
}

const COUNTRY_NAME_BY_LANG: Record<
  SupportedUnavailabilityLang,
  Record<string, string>
> = {
  en: {
    RS: 'Serbia',
    ME: 'Montenegro',
    HR: 'Croatia',
    HU: 'Hungary',
    ES: 'Spain',
    GR: 'Greece',
    IT: 'Italy',
    TR: 'Turkey',
  },
  // Genitive case for "Uživajte u otkrivanju {Country} uz IDEMO."
  sr: {
    RS: 'Srbije',
    ME: 'Crne Gore',
    HR: 'Hrvatske',
    HU: 'Mađarske',
    ES: 'Španije',
    GR: 'Grčke',
    IT: 'Italije',
    TR: 'Turske',
  },
  // Possessor before "felfedezését" in "Élvezze {Country} felfedezését az IDEMO-val."
  hu: {
    RS: 'Szerbia',
    ME: 'Montenegró',
    HR: 'Horvátország',
    HU: 'Magyarország',
    ES: 'Spanyolország',
    GR: 'Görögország',
    IT: 'Olaszország',
    TR: 'Törökország',
  },
  // Dative after "von" in "Viel Freude beim Entdecken von {Country} mit IDEMO."
  de: {
    RS: 'Serbien',
    ME: 'Montenegro',
    HR: 'Kroatien',
    HU: 'Ungarn',
    ES: 'Spanien',
    GR: 'Griechenland',
    IT: 'Italien',
    TR: 'der Türkei',
  },
  // Direct object after "descubriendo" in "Disfrute descubriendo {Country} con IDEMO."
  es: {
    RS: 'Serbia',
    ME: 'Montenegro',
    HR: 'Croacia',
    HU: 'Hungría',
    ES: 'España',
    GR: 'Grecia',
    IT: 'Italia',
    TR: 'Turquía',
  },
  // Genitive case after "открытием" in "Наслаждайтесь открытием {Country} вместе с IDEMO."
  ru: {
    RS: 'Сербии',
    ME: 'Черногории',
    HR: 'Хорватии',
    HU: 'Венгрии',
    ES: 'Испании',
    GR: 'Греции',
    IT: 'Италии',
    TR: 'Турции',
  },
  zh: {
    RS: '塞尔维亚',
    ME: '黑山',
    HR: '克罗地亚',
    HU: '匈牙利',
    ES: '西班牙',
    GR: '希腊',
    IT: '意大利',
    TR: '土耳其',
  },
};

export function normalizeUnavailabilityLang(language?: string | null): SupportedUnavailabilityLang {
  const code = String(language || 'en').trim().toLowerCase().slice(0, 2);
  if (
    code === 'en' ||
    code === 'sr' ||
    code === 'hu' ||
    code === 'de' ||
    code === 'es' ||
    code === 'ru' ||
    code === 'zh'
  ) {
    return code;
  }
  return 'en';
}

export function normalizeUnavailabilityCountryCode(
  country?: CountryId | CountryIsoCode | string | null
): CountryIsoCode {
  const raw = String(country || '').trim();
  if (!raw) return 'RS';
  const upper = raw.toUpperCase();
  if (upper === 'RS' || upper === 'SERBIA') return 'RS';
  if (upper === 'ME' || upper === 'MONTENEGRO') return 'ME';
  if (upper === 'HR' || upper === 'CROATIA') return 'HR';
  if (upper === 'HU' || upper === 'HUNGARY') return 'HU';
  if (upper === 'ES' || upper === 'SPAIN') return 'ES';
  if (upper === 'GR' || upper === 'GREECE') return 'GR';
  if (upper === 'IT' || upper === 'ITALY') return 'IT';
  if (upper === 'TR' || upper === 'TURKEY' || upper === 'TÜRKIYE') return 'TR';
  const cfg = findCountryConfigStrict(raw);
  if (cfg?.countryCode) return cfg.countryCode;
  return (/^[A-Z]{2,8}$/.test(upper) ? upper : 'RS') as CountryIsoCode;
}

export function getConciergeUnavailabilityCopy(
  language?: string | null,
  country?: CountryId | CountryIsoCode | string | null
): ConciergeUnavailabilityCopy {
  const lang = normalizeUnavailabilityLang(language);
  const countryCode = normalizeUnavailabilityCountryCode(country);
  const cfg = findCountryConfigStrict(countryCode);
  const countryName =
    COUNTRY_NAME_BY_LANG[lang][countryCode] ||
    cfg?.name?.[lang] ||
    cfg?.name?.en ||
    countryCode;

  switch (lang) {
    case 'sr':
      return {
        heading: 'Lična asistencija trenutno nije dostupna',
        bodyPrimary:
          'Trenutno nismo u mogućnosti da vas povežemo sa lokalnim stručnjakom za ovo iskustvo.',
        bodySecondary:
          'U međuvremenu, naše odabrane preporuke i praktični saveti dostupni su vam da samostalno organizujete posetu.',
        closingLine: `Uživajte u otkrivanju ${countryName} uz IDEMO.`,
        statusBadge: 'Asistencija trenutno nije dostupna',
        viewDetailsLabel: 'Pogledaj detalje iskustva',
        addToPlannerLabel: 'Dodaj u planer',
        savedInPlannerLabel: 'Sačuvano u planeru',
        directInfoHeading: 'DIREKTNE INFORMACIJE I KONTAKT LOKACIJE',
        directInfoDescription:
          'Praktični podaci i direktni kontakti dostupni su vam za samostalno planiranje posete:',
      };

    case 'hu':
      return {
        heading: 'A személyes asszisztencia jelenleg nem elérhető',
        bodyPrimary:
          'Jelenleg nem tudjuk összekapcsolni helyi szakértővel ehhez az élményhez.',
        bodySecondary:
          'Addig is válogatott ajánlásaink és gyakorlati tanácsaink segítenek abban, hogy önállóan megtervezze látogatását.',
        closingLine: `Élvezze ${countryName} felfedezését az IDEMO-val.`,
        statusBadge: 'Az asszisztencia jelenleg nem elérhető',
        viewDetailsLabel: 'Élmény részleteinek megtekintése',
        addToPlannerLabel: 'Hozzáadás a tervezőhöz',
        savedInPlannerLabel: 'Mentve a tervezőbe',
        directInfoHeading: 'KÖZVETLEN HELYSZÍNI INFORMÁCIÓK',
        directInfoDescription:
          'Az alábbi gyakorlati információk és közvetlen elérhetőségek segítik az önálló szervezést:',
      };

    case 'de':
      return {
        heading: 'Persönliche Assistenz ist derzeit nicht verfügbar',
        bodyPrimary:
          'Derzeit können wir Sie für dieses Erlebnis nicht mit einem lokalen Spezialisten verbinden.',
        bodySecondary:
          'In der Zwischenzeit stehen Ihnen unsere kuratierten Empfehlungen und praktischen Hinweise zur Verfügung, damit Sie Ihren Besuch eigenständig gestalten können.',
        closingLine: `Viel Freude beim Entdecken von ${countryName} mit IDEMO.`,
        statusBadge: 'Assistenz derzeit nicht verfügbar',
        viewDetailsLabel: 'Erlebnisdetails ansehen',
        addToPlannerLabel: 'Zum Planer hinzufügen',
        savedInPlannerLabel: 'Im Planer gespeichert',
        directInfoHeading: 'DIREKTER KONTAKT & BESUCHSINFOS',
        directInfoDescription:
          'Für Ihre eigenständige Planung stehen Ihnen die direkten Angaben zum Standort zur Verfügung:',
      };

    case 'es':
      return {
        heading: 'La asistencia personal no está disponible en este momento',
        bodyPrimary:
          'Por el momento no podemos conectarle con un especialista local para esta experiencia.',
        bodySecondary:
          'Mientras tanto, nuestras recomendaciones seleccionadas e información práctica están disponibles para ayudarle a organizar su visita de forma independiente.',
        closingLine: `Disfrute descubriendo ${countryName} con IDEMO.`,
        statusBadge: 'Asistencia no disponible actualmente',
        viewDetailsLabel: 'Ver detalles de la experiencia',
        addToPlannerLabel: 'Añadir al planificador',
        savedInPlannerLabel: 'Guardado en el planificador',
        directInfoHeading: 'INFORMACIÓN DIRECTA DEL LUGAR',
        directInfoDescription:
          'Puede consultar los datos prácticos y el contacto directo para organizar su visita por su cuenta:',
      };

    case 'ru':
      return {
        heading: 'Персональная поддержка сейчас недоступна',
        bodyPrimary:
          'В данный момент мы не можем связать вас с локальным специалистом для этого впечатления.',
        bodySecondary:
          'Тем временем наши отобранные рекомендации и практические советы помогут вам самостоятельно организовать визит.',
        closingLine: `Наслаждайтесь открытием ${countryName} вместе с IDEMO.`,
        statusBadge: 'Поддержка сейчас недоступна',
        viewDetailsLabel: 'Посмотреть детали впечатления',
        addToPlannerLabel: 'Добавить в планировщик',
        savedInPlannerLabel: 'Сохранено в планировщике',
        directInfoHeading: 'ПРЯМЫЕ КОНТАКТЫ И ПРАКТИЧЕСКАЯ ИНФОРМАЦИЯ',
        directInfoDescription:
          'Для самостоятельной организации визита вы можете воспользоваться прямыми контактами площадки:',
      };

    case 'zh':
      return {
        heading: '专属礼宾协助暂不可用',
        bodyPrimary: '目前我们暂时无法为您对接此项体验的当地专家。',
        bodySecondary:
          '在此期间，您可随时查阅我们精选的推荐与实用指南，自主规划您的行程。',
        closingLine: `祝您与 IDEMO 一同尽情探索${countryName}。`,
        statusBadge: '协助暂不可用',
        viewDetailsLabel: '查看体验详情',
        addToPlannerLabel: '添加到行程规划',
        savedInPlannerLabel: '已保存至行程规划',
        directInfoHeading: '场地直接联络与实用信息',
        directInfoDescription: '您可使用以下实用信息与直接联络方式自主安排行程：',
      };

    case 'en':
    default:
      // VERBATIM APPROVED ENGLISH COPY — DO NOT ALTER WORDING OR SPELLING
      return {
        heading: 'Personal assistance is currently unavailable',
        bodyPrimary:
          'We’re unable to connect you with a local specialist for this experience at the moment.',
        bodySecondary:
          'In the meantime, our curated recommendations and practical insights are available to help you organise your visit independently.',
        closingLine: `Enjoy discovering ${countryName} with IDEMO.`,
        statusBadge: 'Assistance currently unavailable',
        viewDetailsLabel: 'View experience details',
        addToPlannerLabel: 'Add to Planner',
        savedInPlannerLabel: 'Saved in Planner',
        directInfoHeading: 'DIRECT VENUE & VISIT INFO',
        directInfoDescription:
          'Practical details and direct venue contacts are available below to help you organise your visit:',
      };
  }
}

/**
 * Returns true when Stage 1B verified language matching found zero partners in the
 * requested service language, while eligible verified partners exist in alternative
 * languages for the visitor's explicit choice (never silently substituted).
 */
export function hasAlternativeLanguageChoice(input: PartnerUnavailabilityInput): boolean {
  return (
    input.routingReason === 'no_language_match' &&
    Array.isArray(input.availableServiceLanguages) &&
    input.availableServiceLanguages.length > 0
  );
}

/**
 * Deterministic classifier distinguishing genuine partner unavailability outcomes
 * from active matching, confirmed arrangements, Stage 1B alternative-language choices,
 * and technical/network/validation failures.
 */
export function isPartnerUnavailabilityOutcome(input: PartnerUnavailabilityInput): boolean {
  if (input.isConfirmed || input.hasActiveProposal) {
    return false;
  }

  const localStatus = String(input.localStatus || '').trim().toLowerCase();
  const serverStatus = String(input.serverStatus || '').trim().toLowerCase();
  const label = String(input.visitorStatusLabel || '').trim().toLowerCase();

  // Technical, validation, draft, or canceled states are NEVER partner unavailability
  if (
    localStatus === 'failed' ||
    localStatus === 'draft' ||
    localStatus === 'canceled' ||
    localStatus === 'cancelled' ||
    serverStatus === 'canceled' ||
    serverStatus === 'cancelled' ||
    serverStatus === 'confirmed' ||
    serverStatus === 'in_progress' ||
    serverStatus === 'completed' ||
    serverStatus === 'awaiting_visitor' ||
    serverStatus === 'matching' ||
    serverStatus === 'new'
  ) {
    return false;
  }

  // Preserve Stage 1B explicit alternative-language chooser when verified alternatives exist
  if (hasAlternativeLanguageChoice(input)) {
    return false;
  }

  // Immediate zero-candidate server routing or delayed exhaustion into needs_assistance / closed
  if (
    serverStatus === 'needs_assistance' ||
    serverStatus === 'closed' ||
    localStatus === 'needs_assistance' ||
    label === 'needs_assistance'
  ) {
    return true;
  }

  if (typeof input.candidatesCount === 'number' && input.candidatesCount === 0) {
    return true;
  }

  const routingReason = String(input.routingReason || '').trim().toLowerCase();
  if (
    routingReason &&
    routingReason !== 'matched' &&
    routingReason !== 'no_language_match'
  ) {
    return true;
  }

  return false;
}
