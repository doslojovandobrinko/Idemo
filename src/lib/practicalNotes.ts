/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SupportedPlannerLang, normalizePlannerLang } from './plannerLocalization';

export interface ParsedVerifiedPracticalBlock {
  verifiedDate: string;
  details: string;
}

export interface ParsedInsiderInsight {
  editorialTip: string;
  practicalNotes: ParsedVerifiedPracticalBlock | null;
}

/**
 * Splits a localized `insiderTip` string into editorial copy and an optional
 * visually distinct, date-stamped verified practical notes block.
 *
 * Supported marker formats (case-insensitive):
 *   1) `[VERIFIED_PRACTICAL:YYYY-MM-DD] ...details...`
 *   2) `Verified practical notes (YYYY-MM-DD): ...details...`
 *   3) `Practical notes (checked YYYY-MM-DD): ...details...`
 *
 * Only strings carrying an explicit YYYY-MM-DD verification stamp are surfaced
 * in the verified practical block; unchecked/unmarked text remains editorial copy.
 */
export function parseInsiderInsightWithPracticalNotes(rawTip: string): ParsedInsiderInsight {
  if (typeof rawTip !== 'string') {
    return { editorialTip: '', practicalNotes: null };
  }
  const trimmed = rawTip.trim();
  if (!trimmed) {
    return { editorialTip: '', practicalNotes: null };
  }

  const markerRegex =
    /(?:\r?\n\s*)?(?:\[VERIFIED_PRACTICAL:(\d{4}-\d{2}-\d{2})\]|(?:verified\s+)?practical\s+notes?\s*\((?:verified|checked)\s+(\d{4}-\d{2}-\d{2})\)\s*:?)\s*([\s\S]+)$/i;

  const match = trimmed.match(markerRegex);
  if (!match) {
    return { editorialTip: trimmed, practicalNotes: null };
  }

  const verifiedDate = (match[1] || match[2] || '').trim();
  const details = (match[3] || '').trim();
  const editorialTip = trimmed.slice(0, match.index ?? 0).trim();

  if (!verifiedDate || !details) {
    return { editorialTip: trimmed, practicalNotes: null };
  }

  return {
    editorialTip,
    practicalNotes: {
      verifiedDate,
      details,
    },
  };
}

export interface DetailsScreenUiLabels {
  insiderEyebrow: string;
  insiderHeading: string;
  verifiedPracticalHeading: string;
  checkedPrefix: string;
  readMoreNotes: string;
  collapseNotes: string;
  conciergeInvitation: string;
  quickFacts: {
    duration: string;
    ambient: string;
    outdoor: string;
    indoor: string;
    bestTime: string;
    yearRound: string;
    maySep: string;
    springSummer: string;
    eveningNight: string;
    reservations: string;
    recommended: string;
    payment: string;
    cashOnly: string;
    cardsCash: string;
    familyFriendly: string;
    yes: string;
    petFriendly: string;
    allowed: string;
  };
}

const DETAILS_UI_LABELS: Record<SupportedPlannerLang, DetailsScreenUiLabels> = {
  en: {
    insiderEyebrow: 'IDEMO • LOCAL INTELLIGENCE',
    insiderHeading: 'Insider Insight',
    verifiedPracticalHeading: 'Verified Practical Notes',
    checkedPrefix: 'Checked',
    readMoreNotes: 'Read Full Curator Notes',
    collapseNotes: 'Collapse Notes',
    conciergeInvitation:
      'Need help deciding? Your IDEMO Concierge can assist with timing, transport, reservations and creating a personalised itinerary.',
    quickFacts: {
      duration: 'Typical Duration',
      ambient: 'Indoor/Outdoor',
      outdoor: 'Outdoor',
      indoor: 'Indoor',
      bestTime: 'Best Time',
      yearRound: 'Year-round',
      maySep: 'May – September',
      springSummer: 'Spring / Summer',
      eveningNight: 'Evening / Night',
      reservations: 'Reservations',
      recommended: 'Recommended',
      payment: 'Payment',
      cashOnly: 'Cash Only',
      cardsCash: 'Cards & Cash',
      familyFriendly: 'Family Friendly',
      yes: 'Yes',
      petFriendly: 'Pet Friendly',
      allowed: 'Allowed',
    },
  },
  sr: {
    insiderEyebrow: 'IDEMO • LOKALNI UVID',
    insiderHeading: 'Savet kustosa',
    verifiedPracticalHeading: 'Proverene praktične informacije',
    checkedPrefix: 'Provereno',
    readMoreNotes: 'Pročitaj cele kustoske beleške',
    collapseNotes: 'Prikaži manje',
    conciergeInvitation:
      'Treba vam pomoć pri odluci? Vaš IDEMO konsijerž vam može pomoći oko usklađivanja vremena, prevoza, rezervacija i kreiranja personalizovanog plana puta.',
    quickFacts: {
      duration: 'Trajanje',
      ambient: 'Ambijent',
      outdoor: 'Na otvorenom',
      indoor: 'Zatvoren prostor',
      bestTime: 'Najbolje vreme',
      yearRound: 'Tokom cele godine',
      maySep: 'Maj – Septembar',
      springSummer: 'Proleće / Leto',
      eveningNight: 'Kasno popodne / Veče',
      reservations: 'Rezervacija',
      recommended: 'Preporučuje se',
      payment: 'Plaćanje',
      cashOnly: 'Samo keš',
      cardsCash: 'Kartica / Keš',
      familyFriendly: 'Porodično',
      yes: 'Da',
      petFriendly: 'Ljubimci',
      allowed: 'Dozvoljeno',
    },
  },
  hu: {
    insiderEyebrow: 'IDEMO • HELYI BENNFENTES TIPP',
    insiderHeading: 'Kurátori tanács',
    verifiedPracticalHeading: 'Ellenőrzött gyakorlati információk',
    checkedPrefix: 'Ellenőrizve',
    readMoreNotes: 'Teljes kurátori jegyzetek megnyitása',
    collapseNotes: 'Jegyzetek bezárása',
    conciergeInvitation:
      'Segítségre van szüksége a döntéshez? Az IDEMO Concierge segít az időzítésben, a közlekedésben, a foglalásokban és a személyre szabott útiterv összeállításában.',
    quickFacts: {
      duration: 'Javasolt időtartam',
      ambient: 'Beltéri / Kültéri',
      outdoor: 'Szabadtéri',
      indoor: 'Beltéri',
      bestTime: 'Legjobb időszak',
      yearRound: 'Egész évben',
      maySep: 'Május – Szeptember',
      springSummer: 'Tavasz / Nyár',
      eveningNight: 'Este / Éjszaka',
      reservations: 'Foglalás',
      recommended: 'Ajánlott',
      payment: 'Fizetés',
      cashOnly: 'Csak készpénz',
      cardsCash: 'Kártya és készpénz',
      familyFriendly: 'Családbarát',
      yes: 'Igen',
      petFriendly: 'Állatbarát',
      allowed: 'Engedélyezett',
    },
  },
  de: {
    insiderEyebrow: 'IDEMO • LOKALE HINWEISE',
    insiderHeading: 'Insider-Tipp',
    verifiedPracticalHeading: 'Geprüfte praktische Hinweise',
    checkedPrefix: 'Geprüft',
    readMoreNotes: 'Vollständige Kuratorennotizen lesen',
    collapseNotes: 'Weniger anzeigen',
    conciergeInvitation:
      'Brauchen Sie Entscheidungshilfe? Ihr IDEMO Concierge unterstützt Sie bei Zeitplanung, Transfer, Reservierungen und einem persönlichen Ablauf.',
    quickFacts: {
      duration: 'Typische Dauer',
      ambient: 'Innen/Außen',
      outdoor: 'Im Freien',
      indoor: 'Innenbereich',
      bestTime: 'Beste Zeit',
      yearRound: 'Ganzjährig',
      maySep: 'Mai – September',
      springSummer: 'Frühling / Sommer',
      eveningNight: 'Abend / Nacht',
      reservations: 'Reservierung',
      recommended: 'Empfohlen',
      payment: 'Bezahlung',
      cashOnly: 'Nur Barzahlung',
      cardsCash: 'Karte & Bar',
      familyFriendly: 'Familienfreundlich',
      yes: 'Ja',
      petFriendly: 'Haustiere',
      allowed: 'Erlaubt',
    },
  },
  es: {
    insiderEyebrow: 'IDEMO • CONTEXTO LOCAL',
    insiderHeading: 'Consejo local',
    verifiedPracticalHeading: 'Notas prácticas verificadas',
    checkedPrefix: 'Verificado',
    readMoreNotes: 'Leer notas completas del curador',
    collapseNotes: 'Ocultar notas',
    conciergeInvitation:
      '¿Necesita ayuda para decidir? Su Concierge IDEMO puede ayudarle con horarios, traslados, reservas y un itinerario personalizado.',
    quickFacts: {
      duration: 'Duración habitual',
      ambient: 'Interior/Exterior',
      outdoor: 'Al aire libre',
      indoor: 'Interior',
      bestTime: 'Mejor momento',
      yearRound: 'Todo el año',
      maySep: 'Mayo – Septiembre',
      springSummer: 'Primavera / Verano',
      eveningNight: 'Tarde / Noche',
      reservations: 'Reservas',
      recommended: 'Recomendado',
      payment: 'Pago',
      cashOnly: 'Solo efectivo',
      cardsCash: 'Tarjeta y efectivo',
      familyFriendly: 'Familiar',
      yes: 'Sí',
      petFriendly: 'Mascotas',
      allowed: 'Permitido',
    },
  },
  ru: {
    insiderEyebrow: 'IDEMO • ЛОКАЛЬНЫЙ ВЗГЛЯД',
    insiderHeading: 'Совет куратора',
    verifiedPracticalHeading: 'Проверенные практические детали',
    checkedPrefix: 'Проверено',
    readMoreNotes: 'Читать заметки куратора полностью',
    collapseNotes: 'Свернуть заметки',
    conciergeInvitation:
      'Нужна помощь с выбором? Ваш консьерж IDEMO поможет с расписанием, транспортом, бронированием и личным маршрутом.',
    quickFacts: {
      duration: 'Длительность',
      ambient: 'Формат',
      outdoor: 'На воздухе',
      indoor: 'В помещении',
      bestTime: 'Лучшее время',
      yearRound: 'Круглый год',
      maySep: 'Май – сентябрь',
      springSummer: 'Весна / Лето',
      eveningNight: 'Вечер / Ночь',
      reservations: 'Бронирование',
      recommended: 'Рекомендуется',
      payment: 'Оплата',
      cashOnly: 'Только наличные',
      cardsCash: 'Карты и наличные',
      familyFriendly: 'Для семей',
      yes: 'Да',
      petFriendly: 'С питомцами',
      allowed: 'Разрешено',
    },
  },
  zh: {
    insiderEyebrow: 'IDEMO • 本地洞察',
    insiderHeading: '行家贴士',
    verifiedPracticalHeading: '已核实实用信息',
    checkedPrefix: '核实日期',
    readMoreNotes: '阅读完整策展笔记',
    collapseNotes: '收起策展笔记',
    conciergeInvitation:
      '需要决策帮助吗？您的 IDEMO 私人礼宾可为您协助安排时间、交通、预订并量身定制专属行程。',
    quickFacts: {
      duration: '建议时长',
      ambient: '环境',
      outdoor: '户外环境',
      indoor: '室内空间',
      bestTime: '最佳时间',
      yearRound: '全年皆宜',
      maySep: '5月至9月',
      springSummer: '春季与夏季',
      eveningNight: '傍晚或夜间',
      reservations: '预订要求',
      recommended: '建议预订',
      payment: '支付方式',
      cashOnly: '仅限现金',
      cardsCash: '刷卡/现金',
      familyFriendly: '家庭友好',
      yes: '适合家庭',
      petFriendly: '宠物友好',
      allowed: '欢迎',
    },
  },
};

export function getDetailsScreenUiLabels(lang: string): DetailsScreenUiLabels {
  return DETAILS_UI_LABELS[normalizePlannerLang(lang)];
}
