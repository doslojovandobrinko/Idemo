/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  CanonicalRegionId,
  ServiceCoverageScope,
  TransportArrangement,
  TransportCapacityCategory,
} from './partnerPassportConfig';

export type PartnerPassportLang = 'sr' | 'en' | 'de' | 'es' | 'ru' | 'zh';

export interface PartnerPassportSummaryInput {
  lang: string;
  partnerType: 'Individual' | 'Organisation';
  introText: string;
  hasPhoto: boolean;
  photoConsent: boolean;
  reviewStatus: string;
  reviewNote?: string | null;
  hasUnsavedChanges?: boolean;
  phone: string;
  email: string;
  guideLicence: string;
  website: string;
  pib: string;
  noticeWindow: string;
  languages: string[];
  transportArrangement: TransportArrangement | null;
  transportCapacities: TransportCapacityCategory[];
  canonicalRegion: string;
  serviceCoverageScope: ServiceCoverageScope | null;
  serviceCoverageRegions: CanonicalRegionId[] | null;
}

export interface PartnerPassportOverviewSummaries {
  introPhoto: string;
  contactLicence: string;
  transportNoticeLanguages: string;
  baseCoverage: string;
}

function normalizeLang(lang: string): PartnerPassportLang {
  const code = (lang || 'sr').trim().toLowerCase();
  if (code === 'sr' || code === 'en' || code === 'de' || code === 'es' || code === 'ru' || code === 'zh') {
    return code;
  }
  return 'en';
}

const LANGUAGE_DISPLAY_NAMES: Record<PartnerPassportLang, Record<string, string>> = {
  sr: {
    Serbian: 'srpski',
    English: 'engleski',
    German: 'nemački',
    Russian: 'ruski',
    Italian: 'italijanski',
    French: 'francuski',
    Spanish: 'španski',
    Chinese: 'kineski',
  },
  en: {
    Serbian: 'Serbian',
    English: 'English',
    German: 'German',
    Russian: 'Russian',
    Italian: 'Italian',
    French: 'French',
    Spanish: 'Spanish',
    Chinese: 'Chinese',
  },
  de: {
    Serbian: 'Serbisch',
    English: 'Englisch',
    German: 'Deutsch',
    Russian: 'Russisch',
    Italian: 'Italienisch',
    French: 'Französisch',
    Spanish: 'Spanisch',
    Chinese: 'Chinesisch',
  },
  es: {
    Serbian: 'serbio',
    English: 'inglés',
    German: 'alemán',
    Russian: 'ruso',
    Italian: 'italiano',
    French: 'francés',
    Spanish: 'español',
    Chinese: 'chino',
  },
  ru: {
    Serbian: 'сербский',
    English: 'английский',
    German: 'немецкий',
    Russian: 'русский',
    Italian: 'итальянский',
    French: 'французский',
    Spanish: 'испанский',
    Chinese: 'китайский',
  },
  zh: {
    Serbian: '塞尔维亚语',
    English: '英语',
    German: '德语',
    Russian: '俄语',
    Italian: '意大利语',
    French: '法语',
    Spanish: '西班牙语',
    Chinese: '中文',
  },
};

const SHORT_REGION_NAMES: Record<PartnerPassportLang, Record<string, string>> = {
  sr: {
    'sa-belgrade-001': 'Beograd',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Zapadna Srbija',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Istočna Srbija',
    'sa-south-006': 'Niš',
  },
  en: {
    'sa-belgrade-001': 'Belgrade',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Western Serbia',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Eastern Serbia',
    'sa-south-006': 'Niš',
  },
  de: {
    'sa-belgrade-001': 'Belgrad',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Westserbien',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Ostserbien',
    'sa-south-006': 'Niš',
  },
  es: {
    'sa-belgrade-001': 'Belgrado',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Serbia Occidental',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Serbia Oriental',
    'sa-south-006': 'Niš',
  },
  ru: {
    'sa-belgrade-001': 'Белград',
    'sa-novisad-002': 'Нови-Сад',
    'sa-west-003': 'Западная Сербия',
    'sa-sumadija-004': 'Шумадия',
    'sa-east-005': 'Восточная Сербия',
    'sa-south-006': 'Ниш',
  },
  zh: {
    'sa-belgrade-001': '贝尔格莱德',
    'sa-novisad-002': '诺维萨德',
    'sa-west-003': '塞尔维亚西部',
    'sa-sumadija-004': '舒马迪亚',
    'sa-east-005': '塞尔维亚东部',
    'sa-south-006': '尼什',
  },
};

export function localizeLanguageName(canonicalLang: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  return LANGUAGE_DISPLAY_NAMES[l][canonicalLang] || canonicalLang;
}

export function formatLocalizedLanguageList(languages: string[], uiLang: string): string {
  const clean = (Array.isArray(languages) ? languages : []).filter((v) => typeof v === 'string' && v.trim().length > 0);
  if (clean.length === 0) return '';
  const l = normalizeLang(uiLang);
  const mapped = clean.map((name) => localizeLanguageName(name, l));
  const visible = mapped.slice(0, 2);
  const rest = mapped.length - visible.length;

  const separator = l === 'zh' ? '、' : ', ';
  let joined = visible.join(separator);
  if ((l === 'sr' || l === 'es' || l === 'ru') && joined.length > 0) {
    joined = joined.charAt(0).toUpperCase() + joined.slice(1);
  }
  return rest > 0 ? `${joined} +${rest}` : joined;
}

export function getShortRegionName(regionId: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  return SHORT_REGION_NAMES[l][regionId] || SHORT_REGION_NAMES.en[regionId] || regionId;
}

export function formatNoticeWindowShort(noticeWindow: string, uiLang: string): string {
  const l = normalizeLang(uiLang);
  const dict: Record<PartnerPassportLang, Record<string, string>> = {
    sr: { same_day: 'Isti dan', '24h': '24 sata', '48h': '48+ sati' },
    en: { same_day: 'Same day', '24h': '24 hours', '48h': '48+ hours' },
    de: { same_day: 'Am selben Tag', '24h': '24 Std.', '48h': '48+ Std.' },
    es: { same_day: 'Mismo día', '24h': '24 horas', '48h': '48+ horas' },
    ru: { same_day: 'В тот же день', '24h': '24 часа', '48h': '48+ часов' },
    zh: { same_day: '当天', '24h': '24小时', '48h': '48小时以上' },
  };
  return dict[l][noticeWindow] || '';
}

export function formatRegionCountLabel(count: number, uiLang: string): string {
  const l = normalizeLang(uiLang);
  if (l === 'sr') {
    if (count === 1) return '1 oblast';
    return `${count} oblasti`;
  }
  if (l === 'de') return count === 1 ? '1 Region' : `${count} Regionen`;
  if (l === 'es') return count === 1 ? '1 región' : `${count} regiones`;
  if (l === 'ru') {
    if (count === 1) return '1 регион';
    if (count >= 2 && count <= 4) return `${count} региона`;
    return `${count} регионов`;
  }
  if (l === 'zh') return `${count}个区域`;
  return count === 1 ? '1 region' : `${count} regions`;
}

export function buildIntroPhotoSummary(input: Pick<PartnerPassportSummaryInput, 'lang' | 'introText' | 'hasPhoto' | 'reviewStatus' | 'hasUnsavedChanges'>): string {
  const l = normalizeLang(input.lang);
  const hasIntro = input.introText.trim().length > 0;

  if (!hasIntro && !input.hasPhoto) {
    const empty: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte predstavljanje i fotografiju',
      en: 'Add introduction and portrait',
      de: 'Vorstellung und Foto hinzufügen',
      es: 'Añade presentación y foto',
      ru: 'Добавьте описание и фото',
      zh: '添加简介和照片',
    };
    return empty[l];
  }

  if (input.reviewStatus === 'approved') {
    const approved: Record<PartnerPassportLang, string> = {
      sr: 'Predstavljanje odobreno',
      en: 'Introduction approved',
      de: 'Vorstellung genehmigt',
      es: 'Presentación aprobada',
      ru: 'Представление одобрено',
      zh: '简介已通过审核',
    };
    return approved[l];
  }
  if (input.reviewStatus === 'pending_review') {
    const pending: Record<PartnerPassportLang, string> = {
      sr: 'Poslato na urednički pregled',
      en: 'Submitted for editorial review',
      de: 'Zur redaktionellen Prüfung eingereicht',
      es: 'Enviado a revisión editorial',
      ru: 'Отправлено на проверку',
      zh: '已提交编辑审核',
    };
    return pending[l];
  }
  if (input.reviewStatus === 'changes_requested') {
    const changes: Record<PartnerPassportLang, string> = {
      sr: 'Zatražene izmene urednika',
      en: 'Editorial changes requested',
      de: 'Änderungen angefordert',
      es: 'Cambios solicitados',
      ru: 'Требуются правки',
      zh: '需要修改',
    };
    return changes[l];
  }

  const draft: Record<PartnerPassportLang, string> = {
    sr: 'Nacrt sačuvan',
    en: 'Draft saved',
    de: 'Entwurf gespeichert',
    es: 'Borrador guardado',
    ru: 'Черновик сохранён',
    zh: '已保存草稿',
  };
  return draft[l];
}

export function buildContactLicenceSummary(
  input: Pick<PartnerPassportSummaryInput, 'lang' | 'partnerType' | 'phone' | 'email' | 'guideLicence' | 'website' | 'pib'>
): string {
  const l = normalizeLang(input.lang);
  const parts: string[] = [];

  if (input.phone.trim()) {
    parts.push(input.phone.trim());
  } else if (input.email.trim()) {
    parts.push(input.email.trim());
  }

  if (input.partnerType === 'Individual') {
    if (input.guideLicence.trim()) {
      parts.push(
        l === 'sr'
          ? `Licenca ${input.guideLicence.trim()}`
          : l === 'de'
            ? `Lizenz ${input.guideLicence.trim()}`
            : `Licence ${input.guideLicence.trim()}`
      );
    }
  } else {
    if (input.pib.trim()) {
      parts.push(`PIB ${input.pib.trim()}`);
    } else if (input.website.trim()) {
      parts.push(input.website.trim().replace(/^https?:\/\//i, '').replace(/\/$/, ''));
    }
  }

  if (parts.length > 0) {
    return parts.join(' · ');
  }

  if (input.partnerType === 'Organisation') {
    const emptyOrg: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte kontakt i podatke agencije',
      en: 'Add contact and agency details',
      de: 'Kontakt- und Agenturdaten hinzufügen',
      es: 'Añade contacto y datos de agencia',
      ru: 'Добавьте контакты и данные агентства',
      zh: '添加联系信息和机构资料',
    };
    return emptyOrg[l];
  }

  const emptyInd: Record<PartnerPassportLang, string> = {
    sr: 'Dodajte kontakt i broj licence',
    en: 'Add contact and guide licence',
    de: 'Kontakt und Führerlizenz hinzufügen',
    es: 'Añade contacto y licencia de guía',
    ru: 'Добавьте контакты и лицензию гида',
    zh: '添加联系信息和导游证',
  };
  return emptyInd[l];
}

export function buildTransportNoticeLanguagesSummary(
  input: Pick<PartnerPassportSummaryInput, 'lang' | 'noticeWindow' | 'languages' | 'transportArrangement'>
): string {
  const l = normalizeLang(input.lang);
  const noticePart = formatNoticeWindowShort(input.noticeWindow, l);
  const langsPart = formatLocalizedLanguageList(input.languages, l);

  if (noticePart && langsPart) {
    return `${noticePart} · ${langsPart}`;
  }
  if (langsPart) {
    return langsPart;
  }
  if (noticePart) {
    const addLangs: Record<PartnerPassportLang, string> = {
      sr: 'Dodajte jezike',
      en: 'Add languages',
      de: 'Sprachen hinzufügen',
      es: 'Añade idiomas',
      ru: 'Добавьте языки',
      zh: '添加语言',
    };
    return `${noticePart} · ${addLangs[l]}`;
  }

  const empty: Record<PartnerPassportLang, string> = {
    sr: 'Dodajte prevoz, najavu i jezike',
    en: 'Add transport, notice, and languages',
    de: 'Transport, Vorlauf und Sprachen hinzufügen',
    es: 'Añade transporte, aviso e idiomas',
    ru: 'Добавьте транспорт, уведомление и языки',
    zh: '添加交通、提前通知和语言',
  };
  return empty[l];
}

export function buildBaseCoverageSummary(
  input: Pick<PartnerPassportSummaryInput, 'lang' | 'canonicalRegion' | 'serviceCoverageScope' | 'serviceCoverageRegions'>
): string {
  const l = normalizeLang(input.lang);
  const base = input.canonicalRegion ? getShortRegionName(input.canonicalRegion, l) : '';

  let coverage = '';
  if (input.serviceCoverageScope === 'nationwide') {
    const nationwide: Record<PartnerPassportLang, string> = {
      sr: 'Cela Srbija',
      en: 'All of Serbia',
      de: 'Ganz Serbien',
      es: 'Toda Serbia',
      ru: 'Вся Сербия',
      zh: '塞尔维亚全境',
    };
    coverage = nationwide[l];
  } else if (
    input.serviceCoverageScope === 'regional' &&
    Array.isArray(input.serviceCoverageRegions) &&
    input.serviceCoverageRegions.length > 0
  ) {
    coverage = formatRegionCountLabel(input.serviceCoverageRegions.length, l);
  } else {
    const pickArea: Record<PartnerPassportLang, string> = {
      sr: 'Izaberite područje rada',
      en: 'Select service area',
      de: 'Einsatzgebiet wählen',
      es: 'Elige área de servicio',
      ru: 'Выберите регион работы',
      zh: '选择服务区域',
    };
    coverage = pickArea[l];
  }

  return base ? `${base} · ${coverage}` : coverage;
}

export function buildMadeInSerbiaSummary(input: {
  lang: string;
  enabledRoles: string[];
  linkedProductsCount: number;
  verifiedCount: number;
  pendingCount: number;
}): string {
  const l = normalizeLang(input.lang);
  if (!input.enabledRoles || input.enabledRoles.length === 0) {
    const optionalText: Record<PartnerPassportLang, string> = {
      sr: 'Opciono · Za proizvođače, prodavnice i domaćine degustacija',
      en: 'Optional · For producers, stockists & tasting hosts',
      de: 'Optional · Für Erzeuger, Händler & Gastgeber',
      es: 'Opcional · Para productores, tiendas y anfitriones',
      ru: 'Опционально · Для производителей, магазинов и дегустаций',
      zh: '选填 · 面向生产者、售卖点与品鉴主办方',
    };
    return optionalText[l];
  }

  const roleLabels: Record<PartnerPassportLang, Record<string, string>> = {
    sr: { producer: 'Proizvođač', retail_stockist: 'Prodajno mesto', tasting_host: 'Degustacije' },
    en: { producer: 'Producer', retail_stockist: 'Stockist', tasting_host: 'Tasting host' },
    de: { producer: 'Erzeuger', retail_stockist: 'Händler', tasting_host: 'Verkostung' },
    es: { producer: 'Productor', retail_stockist: 'Tienda', tasting_host: 'Catas' },
    ru: { producer: 'Производитель', retail_stockist: 'Продажа', tasting_host: 'Дегустации' },
    zh: { producer: '生产者', retail_stockist: '售卖点', tasting_host: '品鉴主办方' },
  };

  const rolesText = input.enabledRoles
    .map((r) => roleLabels[l][r] || r)
    .slice(0, 2)
    .join(', ');

  const statusText =
    input.verifiedCount > 0 && input.pendingCount > 0
      ? l === 'sr'
        ? `${input.verifiedCount} verifikovano · ${input.pendingCount} na pregledu`
        : `${input.verifiedCount} verified · ${input.pendingCount} pending`
      : input.verifiedCount > 0
        ? l === 'sr'
          ? 'Verifikovano'
          : 'Verified'
        : l === 'sr'
          ? 'Na pregledu'
          : 'Pending review';

  return [rolesText, statusText].filter(Boolean).join(' · ');
}

export function buildPartnerPassportOverviewSummaries(
  input: PartnerPassportSummaryInput
): PartnerPassportOverviewSummaries {
  return {
    introPhoto: buildIntroPhotoSummary(input),
    contactLicence: buildContactLicenceSummary(input),
    transportNoticeLanguages: buildTransportNoticeLanguagesSummary(input),
    baseCoverage: buildBaseCoverageSummary(input),
  };
}
