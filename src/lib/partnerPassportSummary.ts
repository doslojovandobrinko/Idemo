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
    Montenegrin: 'crnogorski',
    Croatian: 'hrvatski',
    Hungarian: 'mađarski',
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
    Montenegrin: 'Montenegrin',
    Croatian: 'Croatian',
    Hungarian: 'Hungarian',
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
    Montenegrin: 'Montenegrinisch',
    Croatian: 'Kroatisch',
    Hungarian: 'Ungarisch',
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
    Montenegrin: 'montenegrino',
    Croatian: 'croata',
    Hungarian: 'húngaro',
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
    Montenegrin: 'черногорский',
    Croatian: 'хорватский',
    Hungarian: 'венгерский',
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
    Montenegrin: '黑山语',
    Croatian: '克罗地亚语',
    Hungarian: '匈牙利语',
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
    'sa-me-boka-kotor': 'Boka i Kotor',
    'sa-me-budva-riviera': 'Budva i Primorje',
    'sa-me-lovcen-cetinje': 'Lovćen i Cetinje',
    'sa-me-durmitor-tara': 'Durmitor i Tara',
    'sa-me-skadar-podgorica': 'Skadar i Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj i Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik i Jug',
    'sa-hr-split-dalmatia': 'Split i Dalmacija',
    'sa-hr-istria-rovinj': 'Istra i Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb i Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner i Opatija',
    'sa-hr-zadar-plitvice': 'Zadar i Plitvice',
    'sa-hu-budapest-danube': 'Budimpešta i Dunav',
    'sa-hu-balaton-tihany': 'Balaton i Tihanj',
    'sa-hu-tokaj-northeast': 'Tokaj i Zemplen',
    'sa-hu-eger-bukk': 'Eger i Bik',
    'sa-hu-pecs-villany': 'Pečuj i Vilanj',
    'sa-hu-gyor-pannonhalma': 'Đer i Panonhalma',
  },
  en: {
    'sa-belgrade-001': 'Belgrade',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Western Serbia',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Eastern Serbia',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Boka & Kotor',
    'sa-me-budva-riviera': 'Budva Riviera',
    'sa-me-lovcen-cetinje': 'Lovćen & Cetinje',
    'sa-me-durmitor-tara': 'Durmitor & Tara',
    'sa-me-skadar-podgorica': 'Skadar & Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj & Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik & South',
    'sa-hr-split-dalmatia': 'Split & Dalmatia',
    'sa-hr-istria-rovinj': 'Istria & Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb & Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner & Opatija',
    'sa-hr-zadar-plitvice': 'Zadar & Plitvice',
    'sa-hu-budapest-danube': 'Budapest & Danube',
    'sa-hu-balaton-tihany': 'Balaton & Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj & Zemplén',
    'sa-hu-eger-bukk': 'Eger & Bükk',
    'sa-hu-pecs-villany': 'Pécs & Villány',
    'sa-hu-gyor-pannonhalma': 'Győr & Pannonhalma',
  },
  de: {
    'sa-belgrade-001': 'Belgrad',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Westserbien',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Ostserbien',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Bucht von Kotor',
    'sa-me-budva-riviera': 'Budva Riviera',
    'sa-me-lovcen-cetinje': 'Lovćen & Cetinje',
    'sa-me-durmitor-tara': 'Durmitor & Tara',
    'sa-me-skadar-podgorica': 'Skutarisee & Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj & Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik & Süden',
    'sa-hr-split-dalmatia': 'Split & Dalmatien',
    'sa-hr-istria-rovinj': 'Istrien & Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb & Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner & Opatija',
    'sa-hr-zadar-plitvice': 'Zadar & Plitvice',
    'sa-hu-budapest-danube': 'Budapest & Donauknie',
    'sa-hu-balaton-tihany': 'Balaton & Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj & Zemplén',
    'sa-hu-eger-bukk': 'Eger & Bükk',
    'sa-hu-pecs-villany': 'Pécs & Villány',
    'sa-hu-gyor-pannonhalma': 'Győr & Pannonhalma',
  },
  es: {
    'sa-belgrade-001': 'Belgrado',
    'sa-novisad-002': 'Novi Sad',
    'sa-west-003': 'Serbia Occidental',
    'sa-sumadija-004': 'Šumadija',
    'sa-east-005': 'Serbia Oriental',
    'sa-south-006': 'Niš',
    'sa-me-boka-kotor': 'Bahía de Kotor',
    'sa-me-budva-riviera': 'Riviera de Budva',
    'sa-me-lovcen-cetinje': 'Lovćen y Cetinje',
    'sa-me-durmitor-tara': 'Durmitor y Tara',
    'sa-me-skadar-podgorica': 'Skadar y Podgorica',
    'sa-me-ulcinj-bar': 'Ulcinj y Bar',
    'sa-hr-dubrovnik-south': 'Dubrovnik y Sur',
    'sa-hr-split-dalmatia': 'Split y Dalmacia',
    'sa-hr-istria-rovinj': 'Istria y Rovinj',
    'sa-hr-zagreb-continental': 'Zagreb y Zagorje',
    'sa-hr-kvarner-opatija': 'Kvarner y Opatija',
    'sa-hr-zadar-plitvice': 'Zadar y Plitvice',
    'sa-hu-budapest-danube': 'Budapest y Danubio',
    'sa-hu-balaton-tihany': 'Balatón y Tihany',
    'sa-hu-tokaj-northeast': 'Tokaj y Zemplén',
    'sa-hu-eger-bukk': 'Eger y Bükk',
    'sa-hu-pecs-villany': 'Pécs y Villány',
    'sa-hu-gyor-pannonhalma': 'Győr y Pannonhalma',
  },
  ru: {
    'sa-belgrade-001': 'Белград',
    'sa-novisad-002': 'Нови-Сад',
    'sa-west-003': 'Западная Сербия',
    'sa-sumadija-004': 'Шумадия',
    'sa-east-005': 'Восточная Сербия',
    'sa-south-006': 'Ниш',
    'sa-me-boka-kotor': 'Бока и Котор',
    'sa-me-budva-riviera': 'Будванская ривьера',
    'sa-me-lovcen-cetinje': 'Ловчен и Цетине',
    'sa-me-durmitor-tara': 'Дурмитор и Тара',
    'sa-me-skadar-podgorica': 'Скадар и Подгорица',
    'sa-me-ulcinj-bar': 'Улцинь и Бар',
    'sa-hr-dubrovnik-south': 'Дубровник и Юг',
    'sa-hr-split-dalmatia': 'Сплит и Далмация',
    'sa-hr-istria-rovinj': 'Истрия и Ровинь',
    'sa-hr-zagreb-continental': 'Загреб и Загорье',
    'sa-hr-kvarner-opatija': 'Кварнер и Опатия',
    'sa-hr-zadar-plitvice': 'Задар и Плитвице',
    'sa-hu-budapest-danube': 'Будапешт и Дунай',
    'sa-hu-balaton-tihany': 'Балатон и Тихань',
    'sa-hu-tokaj-northeast': 'Токай и Земплен',
    'sa-hu-eger-bukk': 'Эгер и Бюкк',
    'sa-hu-pecs-villany': 'Печ и Виллань',
    'sa-hu-gyor-pannonhalma': 'Дьёр и Паннонхальма',
  },
  zh: {
    'sa-belgrade-001': '贝尔格莱德',
    'sa-novisad-002': '诺维萨德',
    'sa-west-003': '塞尔维亚西部',
    'sa-sumadija-004': '舒马迪亚',
    'sa-east-005': '塞尔维亚东部',
    'sa-south-006': '尼什',
    'sa-me-boka-kotor': '科托尔湾',
    'sa-me-budva-riviera': '布德瓦海岸',
    'sa-me-lovcen-cetinje': '洛夫琴与采蒂涅',
    'sa-me-durmitor-tara': '杜米托尔与塔拉',
    'sa-me-skadar-podgorica': '斯库台湖与波德戈里察',
    'sa-me-ulcinj-bar': '乌尔齐尼与巴尔',
    'sa-hr-dubrovnik-south': '杜布罗夫尼克与南部',
    'sa-hr-split-dalmatia': '斯普利特与达尔马提亚',
    'sa-hr-istria-rovinj': '伊斯特拉与罗维尼',
    'sa-hr-zagreb-continental': '萨格勒布与内陆',
    'sa-hr-kvarner-opatija': '克瓦内尔与奥帕蒂亚',
    'sa-hr-zadar-plitvice': '扎达尔与普利特维采',
    'sa-hu-budapest-danube': '布达佩斯与多瑙河',
    'sa-hu-balaton-tihany': '巴拉顿湖与蒂豪尼',
    'sa-hu-tokaj-northeast': '托卡伊与泽姆普伦',
    'sa-hu-eger-bukk': '埃格尔与比克山',
    'sa-hu-pecs-villany': '佩奇与维拉尼',
    'sa-hu-gyor-pannonhalma': '杰尔与潘农哈尔马',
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
    const isMontenegro = String(input.canonicalRegion || '').startsWith('sa-me-');
    const isCroatia = String(input.canonicalRegion || '').startsWith('sa-hr-');
    const isHungary = String(input.canonicalRegion || '').startsWith('sa-hu-');
    const nationwide: Record<PartnerPassportLang, string> = isHungary
      ? {
          sr: 'Cela Mađarska',
          en: 'All of Hungary',
          de: 'Ganz Ungarn',
          es: 'Toda Hungría',
          ru: 'Вся Венгрия',
          zh: '匈牙利全境',
        }
      : isCroatia
        ? {
            sr: 'Cijela Hrvatska',
            en: 'All of Croatia',
            de: 'Ganz Kroatien',
            es: 'Toda Croacia',
            ru: 'Вся Хорватия',
            zh: '克罗地亚全境',
          }
        : isMontenegro
          ? {
              sr: 'Cijela Crna Gora',
              en: 'All of Montenegro',
              de: 'Ganz Montenegro',
              es: 'Todo Montenegro',
              ru: 'Вся Черногория',
              zh: '黑山全境',
            }
          : {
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
