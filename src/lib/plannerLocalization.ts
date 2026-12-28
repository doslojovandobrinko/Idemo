/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getLocalizedValue, localizeSeasonExpression } from './utils';
import { parseLocalCalendarDate } from './plannerDates';
import { type CountryId, getInvariantBrandName } from '../config/countries';

export type SupportedPlannerLang = 'en' | 'sr' | 'hu' | 'de' | 'es' | 'ru' | 'zh';

export interface PlannerPreviewLabels {
  title: string;
  mastheadEyebrow: string;
  subtitle: string;
  planItem: string;
  ofWord: string;
  curatedDestination: string;
  transitModeLabel: string;
  journeyTimeLabel: string;
  investmentLabel: string;
  gpsLocationLabel: string;
  geolocatedLabel: string;
  serbiaConciergeLabel: string;
  defaultTransport: string;
  defaultInvestment: string;
  curatorBrief: string;
  insiderTipTitle: string;
  bestTimeToVisitTitle: string;
  nearbyTitle: string;
  nearbySubtitle: string;
  nearbyAway: string;
  nearbyFallbackHeading: string;
  noNearbyText: string;
  timeBudget: string;
  gettingThereLabel: string;
  enjoyingVisitLabel: string;
  gettingBackLabel: string;
  totalTimeLabel: string;
  approx: string;
  allowApprox: string;
  notSpecified: string;
  moodOrbContext: string;
  moodOrbSubtitle: string;
  knowBeforeYouGo: string;
  culturalContext: string;
  avgMonthlyTempLabel: string;
  heritageInsightLabel: string;
  typicalConditions: string;
  travelEssentials: string;
  emergencyAssistance: string;
  emergencyDesc: string;
  moneyPayment: string;
  moneyDesc: string;
  usefulPhrases: string;
  phraseGoodDay: string;
  phraseThankYou: string;
  phraseBillPlease: string;
  gettingThere: string;
  transportShortLabel: string;
  travelTimeShortLabel: string;
  afterYourVisitTitle: string;
  afterYourVisitCopy: string;
  footerBrandLine: string;
  archivedTag: string;
  badgeGold: string;
  badgePlatinum: string;
  badgeSilver: string;
  months: string[];
  labelCalm: string;
  labelEnergetic: string;
  labelUrban: string;
  labelNature: string;
  captionUserOrb: string;
  captionDestinationOrb: string;
  minUnit: string;
}

const PREVIEW_LABELS: Record<SupportedPlannerLang, PlannerPreviewLabels> = {
  en: {
    title: 'IDEMO — BESPOKE TRAVEL BRIEF',
    mastheadEyebrow: 'IDEMO BESPOKE TRAVEL BRIEF • PRIVATE CONCIERGE DOSSIER',
    subtitle: 'Curated Single-Destination Itinerary',
    planItem: 'Plan item',
    ofWord: 'OF',
    curatedDestination: 'IDEMO CURATED DESTINATION',
    transitModeLabel: 'Transit Mode:',
    journeyTimeLabel: 'Journey Time:',
    investmentLabel: 'Investment:',
    gpsLocationLabel: 'GPS Location:',
    geolocatedLabel: 'Geolocated',
    serbiaConciergeLabel: 'Serbia Concierge',
    defaultTransport: 'Car / Regional Transit',
    defaultInvestment: 'Curated Experience',
    curatorBrief: "CURATOR'S STORY & AMBIANCE",
    insiderTipTitle: 'INSIDER CONCIERGE TIP',
    bestTimeToVisitTitle: 'OPTIMAL TIMING',
    nearbyTitle: 'NEARBY CONSIDERATION • COMPANION STOP',
    nearbySubtitle: 'Recommended complementary visit within reach',
    nearbyAway: 'AWAY',
    nearbyFallbackHeading: 'Regional Surroundings & Ambiance',
    noNearbyText: 'Allow generous time to fully absorb this signature destination before onward travel.',
    timeBudget: 'TIME BUDGET & VISIT FLOW',
    gettingThereLabel: 'Getting there',
    enjoyingVisitLabel: 'On-site exploration',
    gettingBackLabel: 'Getting back',
    totalTimeLabel: 'Total time envelope',
    approx: 'Approx.',
    allowApprox: 'Allow approx.',
    notSpecified: 'Flexible',
    moodOrbContext: 'MOOD ORB PERSONALIZATION',
    moodOrbSubtitle: 'Personalized spatial resonance matching your travel pace and ambiance.',
    knowBeforeYouGo: 'KNOW BEFORE YOU GO',
    culturalContext: 'CLIMATE & CULTURAL CONTEXT',
    avgMonthlyTempLabel: 'Average monthly temperature:',
    heritageInsightLabel: 'HERITAGE INSIGHT',
    typicalConditions: 'Typical conditions for this month',
    travelEssentials: 'IDEMO CONCIERGE ESSENTIALS',
    emergencyAssistance: 'EMERGENCY',
    emergencyDesc: 'Universal emergency dispatch throughout Serbia.',
    moneyPayment: 'CURRENCY & PAYMENT',
    moneyDesc: 'Serbian Dinar. Cards widely accepted; carry cash for artisan markets.',
    usefulPhrases: 'USEFUL SERBIAN',
    phraseGoodDay: 'Good day',
    phraseThankYou: 'Thank you',
    phraseBillPlease: 'Bill, please',
    gettingThere: 'TRANSIT & ACCESS',
    transportShortLabel: 'Transport:',
    travelTimeShortLabel: 'Travel Time:',
    afterYourVisitTitle: 'AFTER YOUR VISIT',
    afterYourVisitCopy: 'Update your Mood Orb if your preferred pace or ambiance evolved during your visit.',
    footerBrandLine: 'IDEMO BESPOKE TRAVEL DOSSIER • SERBIA PRIVATE CONCIERGE',
    archivedTag: '[Archived]',
    badgeGold: 'GOLD SELECTION',
    badgePlatinum: 'PLATINUM EXCLUSIVE',
    badgeSilver: 'SILVER CURATION',
    months: ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'],
    labelCalm: 'Calm',
    labelEnergetic: 'Energetic',
    labelUrban: 'Urban',
    labelNature: 'Nature',
    captionUserOrb: 'Your Mood Orb',
    captionDestinationOrb: 'Destination',
    minUnit: 'MIN',
  },
  sr: {
    title: 'IDEMO — KUSTOSKI PLAN PUTA',
    mastheadEyebrow: 'IDEMO PRIVATNI IZVEŠTAJ O PUTOVANJU • KUSTOSKI DOSIJE',
    subtitle: 'Vaš kustoski izveštaj o poseti',
    planItem: 'Stavka plana',
    ofWord: 'OD',
    curatedDestination: 'IDEMO ODABRANA DESTINACIJA',
    transitModeLabel: 'Prevoz:',
    journeyTimeLabel: 'Vreme putovanja:',
    investmentLabel: 'Budžet:',
    gpsLocationLabel: 'GPS lokacija:',
    geolocatedLabel: 'Geolocirano',
    serbiaConciergeLabel: 'Srbija Konsijerž',
    defaultTransport: 'Automobil / Gradski prevoz',
    defaultInvestment: 'Kustosko iskustvo',
    curatorBrief: 'KUSTOSKA PRIČA I AMBIJENT',
    insiderTipTitle: 'SAVET LOKALNOG KUSTOSA',
    bestTimeToVisitTitle: 'OPTIMALNO VREME',
    nearbyTitle: 'OBLIŽNJA PREPORUKA • DOPUNSKA POSETA',
    nearbySubtitle: 'Preporučena dopunska poseta u blizini',
    nearbyAway: 'UDALJENO',
    nearbyFallbackHeading: 'Regionalni ambijent i okolina',
    noNearbyText: 'Uživajte u potpunosti u ovom izabranom odredištu pre nastavka rute.',
    timeBudget: 'VREMENSKI BUDŽET I TOK POSETE',
    gettingThereLabel: 'Dolazak',
    enjoyingVisitLabel: 'Boravak na lokaciji',
    gettingBackLabel: 'Povratak',
    totalTimeLabel: 'Ukupno vreme za plan',
    approx: 'Oko',
    allowApprox: 'Planirajte oko',
    notSpecified: 'Fleksibilno',
    moodOrbContext: 'MOOD ORB KALIBRACIJA',
    moodOrbSubtitle: 'Kalibrisano prema vašem profilu putovanja i koordinatama ambijenta.',
    knowBeforeYouGo: 'VAŽNE INFORMACIJE PRE POLASKA',
    culturalContext: 'KLIMA I KULTURNI KONTEKST',
    avgMonthlyTempLabel: 'Prosečna mesečna temperatura:',
    heritageInsightLabel: 'KULTURNI UVID',
    typicalConditions: 'Tipični uslovi za ovaj mesec',
    travelEssentials: 'KUSTOSKE INFORMACIJE ZA PUT',
    emergencyAssistance: 'HITNE SLUŽBE',
    emergencyDesc: 'Univerzalni broj za hitne slučajeve u Srbiji.',
    moneyPayment: 'NOVAC I PLAĆANJE',
    moneyDesc: 'Srpski dinar. Kartice se prihvataju, ponesite keš za pijace i manje lokale.',
    usefulPhrases: 'KORISNE FRAZE',
    phraseGoodDay: 'Dobar dan',
    phraseThankYou: 'Hvala',
    phraseBillPlease: 'Račun, molim',
    gettingThere: 'PREVOZ I NAVIGACIJA',
    transportShortLabel: 'Prevoz:',
    travelTimeShortLabel: 'Vreme puta:',
    afterYourVisitTitle: 'NAKON VAŠE POSETE',
    afterYourVisitCopy: 'Ažurirajte Mood Orb ako su se vaš tempo ili željena atmosfera promenili tokom posete.',
    footerBrandLine: 'IDEMO KUSTOSKI PLAN PUTA • PRIVATNI KONSIJERŽ SRBIJA',
    archivedTag: '[Arhivirano]',
    badgeGold: 'ZLATNA SELEKCIJA',
    badgePlatinum: 'PLATINUM EKSKLUZIV',
    badgeSilver: 'SREBRNA KURACIJA',
    months: ['JANUAR', 'FEBRUAR', 'MART', 'APRIL', 'MAJ', 'JUN', 'JUL', 'AVGUST', 'SEPTEMBAR', 'OKTOBAR', 'NOVEMBAR', 'DECEMBAR'],
    labelCalm: 'Mirno',
    labelEnergetic: 'Aktivno',
    labelUrban: 'Urbano',
    labelNature: 'Priroda',
    captionUserOrb: 'Vaš Mood Orb',
    captionDestinationOrb: 'Odredište',
    minUnit: 'MIN',
  },
  de: {
    title: 'IDEMO — REISEBRIEFING',
    mastheadEyebrow: 'IDEMO PRIVATES REISEBRIEFING • CONCIERGE-DOSSIER',
    subtitle: 'Ihr kuratiertes Besuchs-Briefing',
    planItem: 'Planpunkt',
    ofWord: 'VON',
    curatedDestination: 'IDEMO KURATIERTES REISEZIEL',
    transitModeLabel: 'Anreiseart:',
    journeyTimeLabel: 'Anreisezeit:',
    investmentLabel: 'Budget:',
    gpsLocationLabel: 'GPS-Koordinaten:',
    geolocatedLabel: 'Geolokalisiert',
    serbiaConciergeLabel: 'Serbien Concierge',
    defaultTransport: 'Auto / Nahverkehr',
    defaultInvestment: 'Kuratiertes Erlebnis',
    curatorBrief: 'KURATOREN-STORY & AMBIENTE',
    insiderTipTitle: 'INSIDER-CONCIERGE-TIPP',
    bestTimeToVisitTitle: 'OPTIMALE BESUCHSZEIT',
    nearbyTitle: 'NAHEGELEGENE EMPFEHLUNG • ERGÄNZUNGSZIEL',
    nearbySubtitle: 'Empfohlener Ergänzungsbesuch in der Nähe',
    nearbyAway: 'ENTFERNT',
    nearbyFallbackHeading: 'Regionale Umgebung & Atmosphäre',
    noNearbyText: 'Genießen Sie dieses Ziel in vollem Umfang vor der Weiterreise.',
    timeBudget: 'ZEITBUDGET & ABLAUF',
    gettingThereLabel: 'Anreise',
    enjoyingVisitLabel: 'Aufenthalt vor Ort',
    gettingBackLabel: 'Rückreise',
    totalTimeLabel: 'Gesamtzeit für den Plan',
    approx: 'Ca.',
    allowApprox: 'Planen Sie ca.',
    notSpecified: 'Flexibel',
    moodOrbContext: 'MOOD ORB PERSONALISIERUNG',
    moodOrbSubtitle: 'Abgestimmt auf Ihr Reisetempo und das gewünschte Ambiente.',
    knowBeforeYouGo: 'WISSENSWERTES VORAB',
    culturalContext: 'KLIMA & KULTURELLER KONTEXT',
    avgMonthlyTempLabel: 'Durchschnittliche Monatstemperatur:',
    heritageInsightLabel: 'KULTUR-EINBLICK',
    typicalConditions: 'Typische Bedingungen für diesen Monat',
    travelEssentials: 'CONCIERGE-GRUNDLAGEN',
    emergencyAssistance: 'NOTFALL & HILFE',
    emergencyDesc: 'Einheitlicher Notruf in ganz Serbien.',
    moneyPayment: 'GELD & BEZAHLUNG',
    moneyDesc: 'Serbischer Dinar. Karten weit verbreitet; etwas Bargeld für Märkte mitführen.',
    usefulPhrases: 'SERBISCHE PHRASEN',
    phraseGoodDay: 'Guten Tag',
    phraseThankYou: 'Danke',
    phraseBillPlease: 'Die Rechnung, bitte',
    gettingThere: 'ANREISE & NAVIGATION',
    transportShortLabel: 'Transport:',
    travelTimeShortLabel: 'Fahrzeit:',
    afterYourVisitTitle: 'NACH IHREM BESUCH',
    afterYourVisitCopy: 'Passen Sie das Mood Orb an, wenn sich Ihr Tempo oder die bevorzugte Atmosphäre geändert hat.',
    footerBrandLine: 'IDEMO REISE-DOSSIER • PRIVATER CONCIERGE SERBIEN',
    archivedTag: '[Archiviert]',
    badgeGold: 'GOLD-AUSWAHL',
    badgePlatinum: 'PLATIN-EXKLUSIV',
    badgeSilver: 'SILBER-KURATIERUNG',
    months: ['JANUAR', 'FEBRUAR', 'MÄRZ', 'APRIL', 'MAI', 'JUNI', 'JULI', 'AUGUST', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DEZEMBER'],
    labelCalm: 'Ruhig',
    labelEnergetic: 'Energisch',
    labelUrban: 'Urban',
    labelNature: 'Natur',
    captionUserOrb: 'Ihr Mood Orb',
    captionDestinationOrb: 'Reiseziel',
    minUnit: 'MIN',
  },
  es: {
    title: 'IDEMO — INFORME DE VIAJE',
    mastheadEyebrow: 'IDEMO INFORME PRIVADO DE VIAJE • DOSSIER CONCIERGE',
    subtitle: 'Su informe de visita personalizado',
    planItem: 'Elemento del plan',
    ofWord: 'DE',
    curatedDestination: 'DESTINO CURADO POR IDEMO',
    transitModeLabel: 'Transporte:',
    journeyTimeLabel: 'Tiempo de trayecto:',
    investmentLabel: 'Presupuesto:',
    gpsLocationLabel: 'Ubicación GPS:',
    geolocatedLabel: 'Geolocalizado',
    serbiaConciergeLabel: 'Concierge Serbia',
    defaultTransport: 'Coche / Transporte local',
    defaultInvestment: 'Experiencia curada',
    curatorBrief: 'HISTORIA DEL CURADOR Y AMBIENTE',
    insiderTipTitle: 'CONSEJO EXCLUSIVO DE CONCIERGE',
    bestTimeToVisitTitle: 'MOMENTO ÓPTIMO',
    nearbyTitle: 'CONSIDERACIÓN CERCANA • VISITA COMPLEMENTARIA',
    nearbySubtitle: 'Visita complementaria recomendada en las cercanías',
    nearbyAway: 'DE DISTANCIA',
    nearbyFallbackHeading: 'Entorno regional y ambiente',
    noNearbyText: 'Dedique tiempo completo a este destino exclusivo antes de continuar.',
    timeBudget: 'PRESUPUESTO DE TIEMPO Y FLUJO',
    gettingThereLabel: 'Llegada',
    enjoyingVisitLabel: 'Tiempo en el lugar',
    gettingBackLabel: 'Regreso',
    totalTimeLabel: 'Tiempo total previsto',
    approx: 'Aprox.',
    allowApprox: 'Reserve aprox.',
    notSpecified: 'Flexible',
    moodOrbContext: 'PERSONALIZACIÓN MOOD ORB',
    moodOrbSubtitle: 'Resonancia personalizada según su ritmo de viaje y ambiente deseado.',
    knowBeforeYouGo: 'INFORMACIÓN CLAVE',
    culturalContext: 'CLIMA Y CONTEXTO CULTURAL',
    avgMonthlyTempLabel: 'Temperatura media mensual:',
    heritageInsightLabel: 'APUNTE CULTURAL',
    typicalConditions: 'Condiciones típicas para este mes',
    travelEssentials: 'ESENCIALES DEL CONCIERGE',
    emergencyAssistance: 'EMERGENCIA',
    emergencyDesc: 'Número universal de emergencias en toda Serbia.',
    moneyPayment: 'DINERO Y PAGO',
    moneyDesc: 'Dinar serbio. Tarjetas muy aceptadas; lleve efectivo para mercados locales.',
    usefulPhrases: 'FRASES ÚTILES EN SERBIO',
    phraseGoodDay: 'Buenos días',
    phraseThankYou: 'Gracias',
    phraseBillPlease: 'La cuenta, por favor',
    gettingThere: 'TRANSPORTE Y NAVEGACIÓN',
    transportShortLabel: 'Transporte:',
    travelTimeShortLabel: 'Trayecto:',
    afterYourVisitTitle: 'DESPUÉS DE SU VISITA',
    afterYourVisitCopy: 'Actualice el Mood Orb si su ritmo o la atmósfera preferida evolucionaron.',
    footerBrandLine: 'IDEMO DOSSIER DE VIAJE • CONCIERGE PRIVADO SERBIA',
    archivedTag: '[Archivado]',
    badgeGold: 'SELECCIÓN ORO',
    badgePlatinum: 'EXCLUSIVO PLATINO',
    badgeSilver: 'CURADURÍA PLATA',
    months: ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'],
    labelCalm: 'Calma',
    labelEnergetic: 'Energía',
    labelUrban: 'Urbano',
    labelNature: 'Naturaleza',
    captionUserOrb: 'Su Mood Orb',
    captionDestinationOrb: 'Destino',
    minUnit: 'MIN',
  },
  ru: {
    title: 'IDEMO — ПЕРСОНАЛЬНЫЙ ПЛАН ПОЕЗДКИ',
    mastheadEyebrow: 'IDEMO ПЕРСОНАЛЬНОЕ ДОСЬЕ ПОЕЗДКИ • ЧАСТНЫЙ КОНСЬЕРЖ',
    subtitle: 'Кураторский маршрут по выбранному месту',
    planItem: 'Пункт плана',
    ofWord: 'ИЗ',
    curatedDestination: 'КУРАТОРСКОЕ НАПРАВЛЕНИЕ IDEMO',
    transitModeLabel: 'Транспорт:',
    journeyTimeLabel: 'Время в пути:',
    investmentLabel: 'Бюджет:',
    gpsLocationLabel: 'Координаты GPS:',
    geolocatedLabel: 'Геолокация',
    serbiaConciergeLabel: 'Консьерж Сербии',
    defaultTransport: 'Авто / городской транспорт',
    defaultInvestment: 'Кураторский опыт',
    curatorBrief: 'ИСТОРИЯ КУРАТОРА И АТМОСФЕРА',
    insiderTipTitle: 'СОВЕТ ЛОКАЛЬНОГО КОНСЬЕРЖА',
    bestTimeToVisitTitle: 'ОПТИМАЛЬНОЕ ВРЕМЯ',
    nearbyTitle: 'РЯДОМ • ДОПОЛНИТЕЛЬНАЯ ОСТАНОВКА',
    nearbySubtitle: 'Рекомендуемое место поблизости',
    nearbyAway: 'ОТ ВАС',
    nearbyFallbackHeading: 'Окрестности и атмосфера региона',
    noNearbyText: 'Заложите достаточно времени, чтобы неспешно прочувствовать это место перед дальнейшим маршрутом.',
    timeBudget: 'БЮДЖЕТ ВРЕМЕНИ И ХОД ВИЗИТА',
    gettingThereLabel: 'Дорога туда',
    enjoyingVisitLabel: 'Время на месте',
    gettingBackLabel: 'Обратный путь',
    totalTimeLabel: 'Общее время',
    approx: 'Около',
    allowApprox: 'Заложите около',
    notSpecified: 'Гибко',
    moodOrbContext: 'НАСТРОЙКА MOOD ORB',
    moodOrbSubtitle: 'Подобрано под ваш ритм поездки и желаемую атмосферу.',
    knowBeforeYouGo: 'ПОЛЕЗНО ЗНАТЬ ДО ВИЗИТА',
    culturalContext: 'КЛИМАТ И КУЛЬТУРНЫЙ КОНТЕКСТ',
    avgMonthlyTempLabel: 'Среднемесячная температура:',
    heritageInsightLabel: 'ФАКТ О НАСЛЕДИИ',
    typicalConditions: 'Типичные условия для этого месяца',
    travelEssentials: 'ОСНОВНОЕ ОТ КОНСЬЕРЖА',
    emergencyAssistance: 'ЭКСТРЕННЫЕ СЛУЖБЫ',
    emergencyDesc: 'Единый номер экстренной помощи по всей Сербии.',
    moneyPayment: 'ВАЛЮТА И ОПЛАТА',
    moneyDesc: 'Сербский динар. Карты принимают широко; наличные пригодятся на рынках.',
    usefulPhrases: 'ПОЛЕЗНЫЕ ФРАЗЫ НА СЕРБСКОМ',
    phraseGoodDay: 'Добрый день',
    phraseThankYou: 'Спасибо',
    phraseBillPlease: 'Счёт, пожалуйста',
    gettingThere: 'ТРАНСПОРТ И НАВИГАЦИЯ',
    transportShortLabel: 'Транспорт:',
    travelTimeShortLabel: 'В пути:',
    afterYourVisitTitle: 'ПОСЛЕ ВИЗИТА',
    afterYourVisitCopy: 'Обновите Mood Orb, если ваш желаемый ритм или атмосфера поездки изменились.',
    footerBrandLine: 'IDEMO ПЕРСОНАЛЬНОЕ ДОСЬЕ • ЧАСТНЫЙ КОНСЬЕРЖ СЕРБИИ',
    archivedTag: '[В архиве]',
    badgeGold: 'ЗОЛОТОЙ ВЫБОР',
    badgePlatinum: 'ПЛАТИНОВЫЙ ЭКСКЛЮЗИВ',
    badgeSilver: 'СЕРЕБРЯНАЯ ПОДБОРКА',
    months: ['ЯНВАРЬ', 'ФЕВРАЛЬ', 'МАРТ', 'АПРЕЛЬ', 'МАЙ', 'ИЮНЬ', 'ИЮЛЬ', 'АВГУСТ', 'СЕНТЯБРЬ', 'ОКТЯБРЬ', 'НОЯБРЬ', 'ДЕКАБРЬ'],
    labelCalm: 'Спокойно',
    labelEnergetic: 'Активно',
    labelUrban: 'Город',
    labelNature: 'Природа',
    captionUserOrb: 'Ваш Mood Orb',
    captionDestinationOrb: 'Локация',
    minUnit: 'МИН',
  },
  zh: {
    title: 'IDEMO — 专属旅行简报',
    mastheadEyebrow: 'IDEMO 专属旅行简报 • 私人礼宾档案',
    subtitle: '精选目的地行程单',
    planItem: '行程项',
    ofWord: '/',
    curatedDestination: 'IDEMO 甄选目的地',
    transitModeLabel: '交通方式：',
    journeyTimeLabel: '路程耗时：',
    investmentLabel: '参考预算：',
    gpsLocationLabel: 'GPS 坐标：',
    geolocatedLabel: '已定位',
    serbiaConciergeLabel: '塞尔维亚礼宾',
    defaultTransport: '专车 / 城市交通',
    defaultInvestment: '精选体验',
    curatorBrief: '策展人故事与氛围',
    insiderTipTitle: '本地礼宾贴士',
    bestTimeToVisitTitle: '最佳造访时段',
    nearbyTitle: '周边顺访 • 推荐搭配',
    nearbySubtitle: '附近值得顺道探访的精选地点',
    nearbyAway: '距离',
    nearbyFallbackHeading: '周边环境与在地氛围',
    noNearbyText: '建议预留充裕时间，从容体验此目的地后再前往下一站。',
    timeBudget: '时间预算与行程节奏',
    gettingThereLabel: '前往路程',
    enjoyingVisitLabel: '现场游览',
    gettingBackLabel: '返程预留',
    totalTimeLabel: '建议总时长',
    approx: '约',
    allowApprox: '请预留约',
    notSpecified: '灵活安排',
    moodOrbContext: 'MOOD ORB 氛围匹配',
    moodOrbSubtitle: '根据您的旅行节奏与氛围偏好进行空间校准。',
    knowBeforeYouGo: '行前须知',
    culturalContext: '气候与文化背景',
    avgMonthlyTempLabel: '当月平均气温：',
    heritageInsightLabel: '文化亮点',
    typicalConditions: '当月典型气候特征',
    travelEssentials: 'IDEMO 礼宾实用信息',
    emergencyAssistance: '紧急求助',
    emergencyDesc: '塞尔维亚全国通用紧急救援电话。',
    moneyPayment: '货币与支付',
    moneyDesc: '塞尔维亚第纳尔（RSD）。刷卡普遍，市集与小店建议备少量现金。',
    usefulPhrases: '常用塞尔维亚语',
    phraseGoodDay: '您好',
    phraseThankYou: '谢谢',
    phraseBillPlease: '请结账',
    gettingThere: '交通与导航',
    transportShortLabel: '交通：',
    travelTimeShortLabel: '路程：',
    afterYourVisitTitle: '游览之后',
    afterYourVisitCopy: '若您的旅行节奏或偏好氛围有所变化，可随时重新校准 Mood Orb。',
    footerBrandLine: 'IDEMO 专属旅行档案 • 塞尔维亚私人礼宾',
    archivedTag: '[已归档]',
    badgeGold: '金选推荐',
    badgePlatinum: '铂金臻选',
    badgeSilver: '精选推荐',
    months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
    labelCalm: '静谧',
    labelEnergetic: '活力',
    labelUrban: '都市',
    labelNature: '自然',
    captionUserOrb: '您的 Mood Orb',
    captionDestinationOrb: '目的地',
    minUnit: '分钟',
  },
  hu: {
    title: 'IDEMO — SZEMÉLYRE SZABOTT ÚTITERB',
    mastheadEyebrow: 'IDEMO SZEMÉLYRE SZABOTT ÚTITERB • PRIVÁT CONCIERGE DOSSZIÉ',
    subtitle: 'Válogatott látogatási útiterv',
    planItem: 'Útiterv elem',
    ofWord: '/',
    curatedDestination: 'IDEMO VÁLOGATOTT ÚTI CÉL',
    transitModeLabel: 'Közlekedés:',
    journeyTimeLabel: 'Utazási idő:',
    investmentLabel: 'Költségkeret:',
    gpsLocationLabel: 'GPS-koordináták:',
    geolocatedLabel: 'Geolokalizálva',
    serbiaConciergeLabel: 'Magyarország Concierge',
    defaultTransport: 'Autó / Tömegközlekedés',
    defaultInvestment: 'Válogatott élmény',
    curatorBrief: 'KURÁTORI TÖRTÉNET ÉS HANGULAT',
    insiderTipTitle: 'HELYI CONCIERGE TIPP',
    bestTimeToVisitTitle: 'IDEÁLIS IDŐZÍTÉS',
    nearbyTitle: 'KÖZELI AJÁNLÁS • KIEGÉSZÍTŐ MEGÁLLÓ',
    nearbySubtitle: 'Ajánlott kiegészítő program a közelben',
    nearbyAway: 'TÁVOLSÁGRA',
    nearbyFallbackHeading: 'Regionális környezet és hangulat',
    noNearbyText: 'Szánjon bőséges időt erre a kiemelt úti célra a továbbutazás előtt.',
    timeBudget: 'IDŐKERET ÉS LÁTOGATÁSI ÜTEMTERV',
    gettingThereLabel: 'Odaút',
    enjoyingVisitLabel: 'Helyszíni felfedezés',
    gettingBackLabel: 'Visszaút',
    totalTimeLabel: 'Teljes időkeret',
    approx: 'Kb.',
    allowApprox: 'Szánjon rá kb.',
    notSpecified: 'Rugalmas',
    moodOrbContext: 'MOOD ORB SZEMÉLYRE SZABÁS',
    moodOrbSubtitle: 'Az Ön utazási tempójához és hangulatához hangolt térbeli illeszkedés.',
    knowBeforeYouGo: 'INDULÁS ELŐTTI TUDNIVALÓK',
    culturalContext: 'KLÍMA ÉS KULTURÁLIS KÖRNYEZET',
    avgMonthlyTempLabel: 'Átlagos havi hőmérséklet:',
    heritageInsightLabel: 'KULTURÁLIS BETEKINTÉS',
    typicalConditions: 'Jellemző időjárás ebben a hónapban',
    travelEssentials: 'IDEMO CONCIERGE ALAPINFORMÁCIÓK',
    emergencyAssistance: 'SEGÉLYHÍVÓ',
    emergencyDesc: 'Egységes európai segélyhívó szám Magyarország egész területén (112).',
    moneyPayment: 'PÉNZNEM ÉS FIZETÉS',
    moneyDesc: 'Magyar forint (HUF / Ft). A bankkártyás fizetés szinte mindenhol elérhető; terminálon mindig HUF-ot válasszon.',
    usefulPhrases: 'HASZNOS MAGYAR KIFEJEZÉSEK',
    phraseGoodDay: 'Jó napot',
    phraseThankYou: 'Köszönöm',
    phraseBillPlease: 'A számlát kérem',
    gettingThere: 'KÖZLEKEDÉS ÉS ELÉRHETŐSÉG',
    transportShortLabel: 'Közlekedés:',
    travelTimeShortLabel: 'Menetidő:',
    afterYourVisitTitle: 'A LÁTOGATÁS UTÁN',
    afterYourVisitCopy: 'Frissítse a Mood Orbitot, ha utazás közben megváltozott a kívánt tempó vagy hangulat.',
    footerBrandLine: 'IDEMO SZEMÉLYRE SZABOTT DOSSZIÉ • MAGYARORSZÁG PRIVÁT CONCIERGE',
    archivedTag: '[Archivált]',
    badgeGold: 'ARANY VÁLOGATÁS',
    badgePlatinum: 'PLATINA EXKLUZÍV',
    badgeSilver: 'EZÜST VÁLOGATÁS',
    months: ['JANUÁR', 'FEBRUÁR', 'MÁRCIUS', 'ÁPRILIS', 'MÁJUS', 'JÚNIUS', 'JÚLIUS', 'AUGUSZTUS', 'SZEPTEMBER', 'OKTÓBER', 'NOVEMBER', 'DECEMBER'],
    labelCalm: 'Nyugodt',
    labelEnergetic: 'Aktív',
    labelUrban: 'Városi',
    labelNature: 'Természet',
    captionUserOrb: 'Az Ön Mood Orbitja',
    captionDestinationOrb: 'Úti cél',
    minUnit: 'PERC',
  },
};

export function normalizePlannerLang(lang: string): SupportedPlannerLang {
  if (lang === 'sr' || lang === 'hu' || lang === 'de' || lang === 'es' || lang === 'ru' || lang === 'zh') {
    return lang;
  }
  return 'en';
}

const MONTENEGRO_PREVIEW_OVERRIDES: Record<
  SupportedPlannerLang,
  Partial<PlannerPreviewLabels>
> = {
  en: {
    serbiaConciergeLabel: 'Montenegro Concierge',
    emergencyDesc: 'Universal emergency dispatch throughout Montenegro (112 / 122).',
    moneyDesc: 'Euro (€). Cards widely accepted; carry small Euro notes for konobas and boats.',
    usefulPhrases: 'USEFUL LOCAL PHRASES',
    footerBrandLine: 'IDEMO BESPOKE TRAVEL DOSSIER • MONTENEGRO PRIVATE CONCIERGE',
  },
  sr: {
    serbiaConciergeLabel: 'Crna Gora Konsijerž',
    emergencyDesc: 'Univerzalni broj za hitne slučajeve širom Crne Gore (112 / 122).',
    moneyDesc: 'Evro (€). Kartice se prihvataju; ponesite sitniji keš za konobe i čamce.',
    usefulPhrases: 'KORISNI IZRAZI',
    footerBrandLine: 'IDEMO KUSTOSKI PLAN PUTA • PRIVATNI KONSIJERŽ CRNA GORA',
  },
  de: {
    serbiaConciergeLabel: 'Montenegro Concierge',
    emergencyDesc: 'Einheitlicher Notruf in ganz Montenegro (112 / 122).',
    moneyDesc: 'Euro (€). Karten werden akzeptiert; etwas Bargeld für Konobas & Boote mitnehmen.',
    usefulPhrases: 'NÜTZLICHE AUSDRÜCKE',
    footerBrandLine: 'IDEMO REISE-DOSSIER • PRIVATER CONCIERGE MONTENEGRO',
  },
  es: {
    serbiaConciergeLabel: 'Concierge Montenegro',
    emergencyDesc: 'Número universal de emergencias en todo Montenegro (112 / 122).',
    moneyDesc: 'Euro (€). Se aceptan tarjetas; lleve efectivo pequeño para konobas y barcos.',
    usefulPhrases: 'FRASES LOCALES ÚTILES',
    footerBrandLine: 'IDEMO DOSSIER DE VIAJE • CONCIERGE PRIVADO MONTENEGRO',
  },
  ru: {
    serbiaConciergeLabel: 'Консьерж Черногории',
    emergencyDesc: 'Единый номер экстренных служб по всей Черногории (112 / 122).',
    moneyDesc: 'Евро (€). Карты принимаются широко; возьмите мелкие купюры для коноб и лодок.',
    usefulPhrases: 'ПОЛЕЗНЫЕ ФРАЗЫ',
    footerBrandLine: 'IDEMO ПЕРСОНАЛЬНОЕ ДОСЬЕ • ЧАСТНЫЙ КОНСЬЕРЖ ЧЕРНОГОРИИ',
  },
  zh: {
    serbiaConciergeLabel: '黑山私人礼宾',
    emergencyDesc: '黑山全境通用紧急求助热线（112 / 122）。',
    moneyDesc: '欧元（€）。银行卡普及，建议备少量欧元现金用于家族酒馆与木船。',
    usefulPhrases: '常用当地表达',
    footerBrandLine: 'IDEMO 专属旅行档案 • 黑山私人礼宾',
  },
  hu: {
    serbiaConciergeLabel: 'Montenegró Concierge',
    emergencyDesc: 'Egységes segélyhívó Montenegró egész területén (112 / 122).',
    moneyDesc: 'Euró (€). Kártyát sok helyen elfogadnak; kisebb címletű készpénz hasznos konobákban és csónakoknál.',
    usefulPhrases: 'HASZNOS HELYI KIFEJEZÉSEK',
    footerBrandLine: 'IDEMO SZEMÉLYRE SZABOTT DOSSZIÉ • MONTENEGRÓ PRIVÁT CONCIERGE',
  },
};

const CROATIA_PREVIEW_OVERRIDES: Record<
  SupportedPlannerLang,
  Partial<PlannerPreviewLabels>
> = {
  en: {
    serbiaConciergeLabel: 'Croatia Concierge',
    emergencyDesc: 'Universal EU emergency dispatch throughout Croatia (112; Sea Rescue 195).',
    moneyDesc: 'Euro (€). Cards widely accepted; carry small Euro notes for konobas, island boats, and markets.',
    usefulPhrases: 'USEFUL CROATIAN PHRASES',
    footerBrandLine: 'IDEMO BESPOKE TRAVEL DOSSIER • CROATIA PRIVATE CONCIERGE',
  },
  sr: {
    serbiaConciergeLabel: 'Hrvatska Konsijerž',
    emergencyDesc: 'Jedinstveni europski broj za hitne slučajeve u Hrvatskoj (112; spašavanje na moru 195).',
    moneyDesc: 'Euro (€). Kartice su široko prihvaćene; ponesite sitnije eure za konobe, otočne čamce i tržnice.',
    usefulPhrases: 'KORISNI HRVATSKI IZRAZI',
    footerBrandLine: 'IDEMO KUSTOSKI PLAN PUTA • PRIVATNI KONSIJERŽ HRVATSKA',
    months: ['SIJEČANJ', 'VELJAČA', 'OŽUJAK', 'TRAVANJ', 'SVIBANJ', 'LIPANJ', 'SRPANJ', 'KOLOVOZ', 'RUJAN', 'LISTOPAD', 'STUDENI', 'PROSINAC'],
  },
  de: {
    serbiaConciergeLabel: 'Kroatien Concierge',
    emergencyDesc: 'Einheitlicher EU-Notruf in ganz Kroatien (112; Seenotrettung 195).',
    moneyDesc: 'Euro (€). Karten werden akzeptiert; etwas Bargeld für Konobas, Inselboote & Märkte mitnehmen.',
    usefulPhrases: 'NÜTZLICHE KROATISCHE AUSDRÜCKE',
    footerBrandLine: 'IDEMO REISE-DOSSIER • PRIVATER CONCIERGE KROATIEN',
  },
  es: {
    serbiaConciergeLabel: 'Concierge Croacia',
    emergencyDesc: 'Número universal de emergencias de la UE en Croacia (112; rescate marítimo 195).',
    moneyDesc: 'Euro (€). Se aceptan tarjetas; lleve efectivo pequeño para konobas, barcos e islas.',
    usefulPhrases: 'FRASES ÚTILES EN CROATA',
    footerBrandLine: 'IDEMO DOSSIER DE VIAJE • CONCIERGE PRIVADO CROACIA',
  },
  ru: {
    serbiaConciergeLabel: 'Консьерж Хорватии',
    emergencyDesc: 'Единый номер экстренных служб ЕС по всей Хорватии (112; морская служба 195).',
    moneyDesc: 'Евро (€). Карты принимаются широко; возьмите мелкие купюры для коноб, катеров и рынков.',
    usefulPhrases: 'ПОЛЕЗНЫЕ ФРАЗЫ НА ХОРВАТСКОМ',
    footerBrandLine: 'IDEMO ПЕРСОНАЛЬНОЕ ДОСЬЕ • ЧАСТНЫЙ КОНСЬЕРЖ ХОРВАТИИ',
  },
  zh: {
    serbiaConciergeLabel: '克罗地亚私人礼宾',
    emergencyDesc: '克罗地亚全境通用欧盟紧急求助热线（112；海上救援 195）。',
    moneyDesc: '欧元（€）。银行卡普及，建议备少量欧元现金用于家族小馆、岛屿小船与市集。',
    usefulPhrases: '常用克罗地亚语',
    footerBrandLine: 'IDEMO 专属旅行档案 • 克罗地亚私人礼宾',
  },
  hu: {
    serbiaConciergeLabel: 'Horvátország Concierge',
    emergencyDesc: 'Egységes EU segélyhívó Horvátországban (112; tengeri mentés 195).',
    moneyDesc: 'Euró (€). A bankkártyát széles körben elfogadják; piacokra és hajókra vigyen aprót.',
    usefulPhrases: 'HASZNOS HORVÁT KIFEJEZÉSEK',
    footerBrandLine: 'IDEMO SZEMÉLYRE SZABOTT DOSSZIÉ • HORVÁTORSZÁG PRIVÁT CONCIERGE',
  },
};

const HUNGARY_PREVIEW_OVERRIDES: Record<
  SupportedPlannerLang,
  Partial<PlannerPreviewLabels>
> = {
  en: {
    serbiaConciergeLabel: 'Hungary Concierge',
    emergencyDesc: 'Universal EU emergency dispatch throughout Hungary (112; Police 107, Ambulance 104).',
    moneyDesc: 'Hungarian Forint (HUF / Ft). Contactless cards are legally required at nearly all shops; choose HUF on terminals.',
    usefulPhrases: 'USEFUL HUNGARIAN PHRASES',
    footerBrandLine: 'IDEMO BESPOKE TRAVEL DOSSIER • HUNGARY PRIVATE CONCIERGE',
  },
  sr: {
    serbiaConciergeLabel: 'Mađarska Konsijerž',
    emergencyDesc: 'Jedinstveni evropski broj za hitne slučajeve širom Mađarske (112; Policija 107, Hitna pomoć 104).',
    moneyDesc: 'Mađarska forinta (HUF / Ft). Beskontaktne kartice primaju skoro svi; na terminalu uvek izaberite naplatu u HUF.',
    usefulPhrases: 'KORISNI MAĐARSKI IZRAZI',
    footerBrandLine: 'IDEMO KUSTOSKI PLAN PUTA • PRIVATNI KONSIJERŽ MAĐARSKA',
  },
  de: {
    serbiaConciergeLabel: 'Ungarn Concierge',
    emergencyDesc: 'Einheitlicher EU-Notruf in ganz Ungarn (112; Polizei 107, Rettung 104).',
    moneyDesc: 'Ungarischer Forint (HUF / Ft). Kartenzahlung ist fast überall Pflicht; am Terminal stets in HUF abrechnen.',
    usefulPhrases: 'NÜTZLICHE UNGARISCHE AUSDRÜCKE',
    footerBrandLine: 'IDEMO REISE-DOSSIER • PRIVATER CONCIERGE UNGARN',
  },
  es: {
    serbiaConciergeLabel: 'Concierge Hungría',
    emergencyDesc: 'Número universal de emergencias de la UE en Hungría (112; Policía 107, Ambulancia 104).',
    moneyDesc: 'Florín húngaro (HUF / Ft). Tarjetas aceptadas casi en todas partes; elija siempre cobrar en HUF.',
    usefulPhrases: 'FRASES ÚTILES EN HÚNGARO',
    footerBrandLine: 'IDEMO DOSSIER DE VIAJE • CONCIERGE PRIVADO HUNGRÍA',
  },
  ru: {
    serbiaConciergeLabel: 'Консьерж Венгрии',
    emergencyDesc: 'Единый номер экстренных служб ЕС по всей Венгрии (112; полиция 107, скорая 104).',
    moneyDesc: 'Венгерский форинт (HUF / Ft). Карты принимают почти повсюду; на терминале всегда выбирайте оплату в HUF.',
    usefulPhrases: 'ПОЛЕЗНЫЕ ФРАЗЫ НА ВЕНГЕРСКОМ',
    footerBrandLine: 'IDEMO ПЕРСОНАЛЬНОЕ ДОСЬЕ • ЧАСТНЫЙ КОНСЬЕРЖ ВЕНГРИИ',
  },
  zh: {
    serbiaConciergeLabel: '匈牙利私人礼宾',
    emergencyDesc: '匈牙利全境通用欧盟紧急求助热线（112；报警 107，急救 104）。',
    moneyDesc: '匈牙利福林（HUF / Ft）。几乎所有商户均支持刷卡，刷卡时请务必选择以 HUF 结算。',
    usefulPhrases: '常用匈牙利语',
    footerBrandLine: 'IDEMO 专属旅行档案 • 匈牙利私人礼宾',
  },
  hu: {
    serbiaConciergeLabel: 'Magyarország Concierge',
    emergencyDesc: 'Egységes EU segélyhívó Magyarország egész területén (112; Rendőrség 107, Mentők 104).',
    moneyDesc: 'Magyar forint (HUF / Ft). Az érintéses kártyás fizetés szinte mindenhol kötelező; a terminálon mindig HUF-ot válasszon.',
    usefulPhrases: 'HASZNOS MAGYAR KIFEJEZÉSEK',
    footerBrandLine: 'IDEMO SZEMÉLYRE SZABOTT DOSSZIÉ • MAGYARORSZÁG PRIVÁT CONCIERGE',
  },
};

const TURKEY_PREVIEW_OVERRIDES: Record<SupportedPlannerLang, Partial<PlannerPreviewLabels>> = {
  en: {
    serbiaConciergeLabel: 'Turkey Concierge',
    emergencyDesc: 'Unified nationwide emergency line across Turkey (112 for ambulance, police, and fire).',
    moneyDesc: 'Turkish Lira (TRY / ₺). Cards are widely accepted in cities; carry small TRY notes for bazaars, ferries, and tips.',
    usefulPhrases: 'USEFUL TURKISH',
    footerBrandLine: 'IDEMO BESPOKE TRAVEL DOSSIER • TURKEY PRIVATE CONCIERGE',
  },
  sr: {
    serbiaConciergeLabel: 'Turska Konsijerž',
    emergencyDesc: 'Jedinstveni hitni broj širom Turske (112 za hitnu pomoć, policiju i vatrogasce).',
    moneyDesc: 'Turska lira (TRY / ₺). Kartice su široko prihvaćene u gradovima; ponesite sitnije lire za bazare, trajekte i napojnice.',
    usefulPhrases: 'KORISNI TURSKI IZRAZI',
    footerBrandLine: 'IDEMO PERSONALIZOVANI DOSIJE • TURSKA PRIVATNI KONSIJERŽ',
  },
  de: {
    serbiaConciergeLabel: 'Türkei Concierge',
    emergencyDesc: 'Einheitliche Notrufnummer in der gesamten Türkei (112 für Rettung, Polizei und Feuerwehr).',
    moneyDesc: 'Türkische Lira (TRY / ₺). Karten werden in Städten breit akzeptiert; kleine TRY-Scheine für Basare, Fähren und Trinkgeld mitführen.',
    usefulPhrases: 'NÜTZLICHES TÜRKISCH',
    footerBrandLine: 'IDEMO MASSGESCHNEIDERTES REISEDOSSIER • TÜRKEI PRIVAT-CONCIERGE',
  },
  es: {
    serbiaConciergeLabel: 'Conserjería Turquía',
    emergencyDesc: 'Línea única de emergencias en toda Turquía (112 para ambulancia, policía y bomberos).',
    moneyDesc: 'Lira turca (TRY / ₺). Las tarjetas se aceptan ampliamente en ciudades; lleve billetes pequeños en TRY para bazares, ferris y propinas.',
    usefulPhrases: 'TURCO ÚTIL',
    footerBrandLine: 'DOSIER DE VIAJE A MEDIDA IDEMO • CONSERJERÍA PRIVADA TURQUÍA',
  },
  ru: {
    serbiaConciergeLabel: 'Консьерж Турции',
    emergencyDesc: 'Единый номер экстренных служб по всей Турции (112 — скорая, полиция, пожарная служба).',
    moneyDesc: 'Турецкая лира (TRY / ₺). Карты широко принимаются в городах; держите мелкие наличные в TRY для базаров, паромов и чаевых.',
    usefulPhrases: 'ПОЛЕЗНЫЙ ТУРЕЦКИЙ',
    footerBrandLine: 'ПЕРСОНАЛЬНОЕ ДОСЬЕ IDEMO • ЧАСТНЫЙ КОНСЬЕРЖ ТУРЦИИ',
  },
  zh: {
    serbiaConciergeLabel: '土耳其私人礼宾',
    emergencyDesc: '土耳其全境统一紧急求助热线（112，涵盖急救、报警与消防）。',
    moneyDesc: '土耳其里拉（TRY / ₺）。城市商户普遍支持刷卡，集市、渡轮与小费建议备少量里拉现金。',
    usefulPhrases: '常用土耳其语',
    footerBrandLine: 'IDEMO 专属旅行档案 • 土耳其私人礼宾',
  },
  hu: {
    serbiaConciergeLabel: 'Törökország Concierge',
    emergencyDesc: 'Egységes segélyhívó szám Törökország egész területén (112: mentők, rendőrség, tűzoltóság).',
    moneyDesc: 'Török líra (TRY / ₺). A városokban széles körben elfogadják a kártyát; bazárokhoz, kompokhoz és borravalóhoz tartson kis címletű lírát.',
    usefulPhrases: 'HASZNOS TÖRÖK KIFEJEZÉSEK',
    footerBrandLine: 'IDEMO SZEMÉLYRE SZABOTT DOSSZIÉ • TÖRÖKORSZÁG PRIVÁT CONCIERGE',
  },
};

export function getLocalizedPreviewCopy(
  lang: string,
  countryId: CountryId = 'serbia'
): PlannerPreviewLabels {
  const safeLang = normalizePlannerLang(lang);
  const base = PREVIEW_LABELS[safeLang];
  if (countryId === 'montenegro') {
    return { ...base, ...MONTENEGRO_PREVIEW_OVERRIDES[safeLang] };
  }
  if (countryId === 'croatia') {
    return { ...base, ...CROATIA_PREVIEW_OVERRIDES[safeLang] };
  }
  if (countryId === 'hungary') {
    return { ...base, ...HUNGARY_PREVIEW_OVERRIDES[safeLang] };
  }
  if (countryId === 'turkey') {
    return { ...base, ...TURKEY_PREVIEW_OVERRIDES[safeLang] };
  }
  return base;
}

function isUsableText(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !/^\[[^\]]+\]$/.test(trimmed);
}

const DEFAULT_INSIDER_TIPS: Record<SupportedPlannerLang, { gastro: string; other: string }> = {
  en: {
    gastro: 'Book in advance and ask the host for seasonal pairing selections.',
    other: 'Morning arrival offers optimal natural lighting and tranquil ambience.',
  },
  sr: {
    gastro: 'Rezervišite sto unapred i pitajte domaćina za sezonske preporuke.',
    other: 'Dolazak u prepodnevnim časovima pruža najprijatniju atmosferu i mirniji obilazak.',
  },
  de: {
    gastro: 'Reservieren Sie vorab und fragen Sie nach saisonalen Empfehlungen.',
    other: 'Ein Besuch am Vormittag bietet ruhige Atmosphäre und angenehmes Licht.',
  },
  es: {
    gastro: 'Reserve con antelación y pregunte al anfitrión por recomendaciones de temporada.',
    other: 'Llegar por la mañana ofrece luz natural óptima y un ambiente tranquilo.',
  },
  ru: {
    gastro: 'Забронируйте столик заранее и уточните у хозяев сезонные позиции.',
    other: 'Утренний визит подарит спокойную атмосферу и комфортный осмотр.',
  },
  zh: {
    gastro: '建议提前预订，并向主理人咨询当季特色推荐。',
    other: '上午前往通常光线柔和、环境更为从容静谧。',
  },
  hu: {
    gastro: 'Foglaljon asztalt előre, és kérje a házigazda szezonális ajánlatát.',
    other: 'A délelőtti érkezés kínálja a legszebb fényeket és a legnyugodtabb hangulatot.',
  },
};

const DEFAULT_BEST_TIMES: Record<SupportedPlannerLang, string> = {
  en: 'Late afternoon before golden hour',
  sr: 'Kasno popodne pred zalazak sunca',
  hu: 'Késő délután, aranyóra előtt',
  de: 'Später Nachmittag vor dem Sonnenuntergang',
  es: 'Última hora de la tarde antes del atardecer',
  ru: 'Во второй половине дня перед закатом',
  zh: '傍晚日落前的黄金时段',
};

/**
 * Resolves `insiderTip` or `bestTimeToVisit` with strict active-language precedence:
 * 1) `item.translations[lang][field]`
 * 2) Matching legacy column (`*Sr` for `sr`, `*En` for `en`)
 * 3) `getLocalizedValue` lookup (checks translation dictionaries)
 * 4) English fallback ONLY if the active language genuinely lacks a value
 * 5) Localized generic fallback
 */
export function resolveLocalizedPlanField(
  item: any,
  field: 'insiderTip' | 'bestTimeToVisit',
  lang: string
): string {
  const safeLang = normalizePlannerLang(lang);

  // 1. Direct nested translations record for active language
  const nestedActive = item?.translations?.[safeLang]?.[field];
  if (isUsableText(nestedActive)) {
    return field === 'bestTimeToVisit'
      ? localizeSeasonExpression(nestedActive.trim(), safeLang)
      : nestedActive.trim();
  }

  // 2. Language-matched legacy top-level columns (never let English legacy preempt de/es/ru/zh/hu)
  if (safeLang === 'sr') {
    const srLegacy = field === 'insiderTip' ? item?.insiderTipSr : item?.bestTimeToVisitSr;
    if (isUsableText(srLegacy)) return srLegacy.trim();
  } else if (safeLang === 'en') {
    const enLegacy = field === 'insiderTip' ? item?.insiderTipEn : item?.bestTimeToVisitEn;
    if (isUsableText(enLegacy)) return enLegacy.trim();
    if (isUsableText(item?.[field])) return item[field].trim();
  }

  // 3. Dictionary lookup via getLocalizedValue (respects translation maps + standardized season expressions)
  const dictVal = getLocalizedValue(item, field, safeLang);
  if (isUsableText(dictVal)) {
    return dictVal.trim();
  }

  // 4. Explicit English fallback if record only stores English
  const enNested = item?.translations?.en?.[field];
  if (isUsableText(enNested)) {
    return field === 'bestTimeToVisit'
      ? localizeSeasonExpression(enNested.trim(), safeLang)
      : enNested.trim();
  }
  const enLegacy = field === 'insiderTip' ? item?.insiderTipEn : item?.bestTimeToVisitEn;
  if (isUsableText(enLegacy)) {
    return field === 'bestTimeToVisit'
      ? localizeSeasonExpression(enLegacy.trim(), safeLang)
      : enLegacy.trim();
  }
  if (isUsableText(item?.[field])) {
    return field === 'bestTimeToVisit'
      ? localizeSeasonExpression(item[field].trim(), safeLang)
      : item[field].trim();
  }

  // 5. Clean localized default fallback
  if (field === 'insiderTip') {
    const isGastro = String(item?.category || '').toLowerCase().includes('gastro');
    return isGastro ? DEFAULT_INSIDER_TIPS[safeLang].gastro : DEFAULT_INSIDER_TIPS[safeLang].other;
  }
  return DEFAULT_BEST_TIMES[safeLang];
}

export function getLocalizedCategoryTips(
  cat: string,
  lang: string,
  countryId: CountryId = 'serbia'
): string[] {
  const safeLang = normalizePlannerLang(lang);
  const norm = String(cat || '').toLowerCase();
  const isMontenegro = countryId === 'montenegro';
  const isCroatia = countryId === 'croatia';
  const isHungary = countryId === 'hungary';
  const isTurkey = countryId === 'turkey';

  if (norm.includes('gastro') || norm.includes('drink') || norm.includes('food')) {
    if (isTurkey) {
      const trMap: Record<SupportedPlannerLang, string[]> = {
        en: [
          'Always settle card terminals in Turkish Lira (TRY / ₺), and keep small TRY notes for traditional lokantas, tea houses, and a 5–10% table tip.',
          'Take meals unhurriedly over shared meze and freshly brewed çay; wish your table "Afiyet olsun!" (Bon appétit) or toast with "Şerefe!"',
        ],
        sr: [
          'Na terminalima uvek birajte naplatu u turskim lirama (TRY / ₺) i ponesite sitnije lire za lokante, čajdžinice i 5–10% napojnice.',
          'Uživajte polako uz meze i sveže skuvani čaj (çay); za stolom poželite „Afiyet olsun!“ (Prijatno) ili nazdravite uz „Şerefe!“.',
        ],
        de: [
          'Am Kartenterminal stets in Türkischer Lira (TRY / ₺) zahlen und kleine TRY-Scheine für Lokantas, Teehäuser und 5–10 % Trinkgeld bereithalten.',
          'Genießen Sie Meze und frisch gebrühten Çay ohne Eile; wünschen Sie „Afiyet olsun!“ (Guten Appetit) oder stoßen Sie mit „Şerefe!“ an.',
        ],
        es: [
          'Elija siempre pagar en liras turcas (TRY / ₺) en el datáfono y lleve efectivo pequeño para lokantas tradicionales, teterías y un 5–10 % de propina.',
          'Disfrute sin prisas del meze compartido y el té recién hecho (çay); diga «¡Afiyet olsun!» al comer o brinde con «¡Şerefe!».',
        ],
        ru: [
          'Всегда выбирайте оплату в турецких лирах (TRY / ₺) и держите мелкие наличные для локант, чайных и чаевых 5–10%.',
          'Наслаждайтесь мезе и свежезаваренным чаем (çay) не спеша; желайте «Afiyet olsun!» (Приятного аппетита) или говорите «Şerefe!» за тостом.',
        ],
        zh: [
          '刷卡结算时请始终选择土耳其里拉（TRY / ₺），并在传统小馆（Lokanta）、茶馆及 5–10% 小费场景备少量里拉现金。',
          '放慢节奏品尝拼盘前菜（Meze）与现煮红茶（Çay），用餐可致意“Afiyet olsun!”，举杯可说“Şerefe!”。',
        ],
        hu: [
          'A kártyaterminálon mindig török lírát (TRY / ₺) válasszon, és tartson kis címletű készpénzt lokantákhoz, teázókhoz és 5–10% borravalóhoz.',
          'Élvezze nyugodtan a közös meze fogásokat és a friss teát (çay); jó étvágyhoz mondja: „Afiyet olsun!”, koccintáskor pedig: „Şerefe!”.',
        ],
      };
      return trMap[safeLang];
    }
    if (isHungary) {
      const huMap: Record<SupportedPlannerLang, string[]> = {
        en: [
          'Contactless cards are accepted across Hungary; always select HUF (Forint) on payment terminals and check whether a 10–15% szervizdíj (service fee) is already on the bill.',
          'When toasting with Tokaji Furmint, Egri Bikavér, or Villány Cabernet Franc, make eye contact and say "Egészségedre!"',
        ],
        sr: [
          'Beskontaktne kartice su prihvaćene širom Mađarske; na terminalu uvek izaberite naplatu u HUF i proverite da li je 10–15% naknade za uslugu (szervizdíj) već uračunato.',
          'Pri nazdravljanju uz tokajski Furmint, Egri Bikavér ili vilanjški Kaberne Frank pogledajte sagovornika u oči i recite „Egészségedre!“.',
        ],
        de: [
          'Kartenzahlung ist in ganz Ungarn üblich; am Terminal stets in HUF abrechnen und prüfen, ob 10–15 % Servicegebühr (szervizdíj) bereits auf der Rechnung stehen.',
          'Beim Anstoßen mit Tokajer Furmint, Egri Bikavér oder Villányer Rotwein Blickkontakt halten und „Egészségedre!“ sagen.',
        ],
        es: [
          'Las tarjetas se aceptan en casi toda Hungría; elija siempre cobrar en HUF y revise si el 10–15 % de servicio (szervizdíj) ya está incluido.',
          'Al brindar con Furmint de Tokaj, Egri Bikavér o vino de Villány, mire a los ojos y diga «¡Egészségedre!».',
        ],
        ru: [
          'Карты принимают почти по всей Венгрии; всегда выбирайте оплату в форинтах (HUF) и проверяйте, включён ли сервисный сбор 10–15% (szervizdíj).',
          'Поднимая бокал токайского Фурминта, Эгри Бикавер или вина из Вилланя, смотрите в глаза и говорите «Egészségedre!».',
        ],
        zh: [
          '匈牙利普遍支持非接触式刷卡，结算时请始终选择当地货币 HUF，并留意账单是否已含 10–15% 服务费（szervizdíj）。',
          '举杯品尝托卡伊 Furmint、埃格尔公牛血或维拉尼红酒时，可注视对方并道一声 “Egészségedre!”。',
        ],
        hu: [
          'Az érintéses bankkártyát országszerte elfogadják; a terminálon mindig HUF fizetést válasszon, és ellenőrizze, szerepel-e 10–15% szervizdíj a számlán.',
          'Tokaji Furminttal, Egri Bikavérrel vagy villányi Cabernet Franc-nal koccintva nézzen a másik szemébe, és mondja: „Egészségedre!”.',
        ],
      };
      return huMap[safeLang];
    }
    if (isCroatia) {
      const hrMap: Record<SupportedPlannerLang, string[]> = {
        en: [
          'Small Euro (€) notes are handy at family konobas, island olive mills, and local markets.',
          'Embrace the unhurried coastal pace ("pomalo") and ask hosts for Istrian Malvazija, Pelješac Plavac Mali, or daily Adriatic catch.',
        ],
        sr: [
          'Sitniji euri (€) korisni su u obiteljskim konobama, otočnim uljarama i na lokalnim tržnicama.',
          'Uživajte bez žurbe („pomalo“) i pitajte domaćine za istarsku Malvaziju, pelješki Plavac Mali ili svježi ulov dana.',
        ],
        de: [
          'Kleine Euro-Scheine (€) sind in Familien-Konobas, Ölmühlen und auf Inselmärkten praktisch.',
          'Genießen Sie das entspannte Küstentempo („pomalo“) und fragen Sie nach istrischer Malvazija, Plavac Mali oder Tagesfang.',
        ],
        es: [
          'Llevar billetes pequeños de euro (€) es útil en konobas familiares, almazaras y mercados locales.',
          'Disfrute el ritmo pausado («pomalo») y pregunte por Malvazija de Istria, Plavac Mali o pesca fresca.',
        ],
        ru: [
          'Мелкие купюры евро (€) пригодятся в семейных конобах, маслобойнях и на рынках.',
          'Наслаждайтесь трапезой без спешки («помало») и спрашивайте истрийскую Мальвазию, Плавац Мали или свежий улов.',
        ],
        zh: [
          '在家族小馆（Konoba）、海岛橄榄油坊及市集建议备少量小额欧元（€）现金。',
          '放慢节奏享受海岸时光（Pomalo），不妨询问伊斯特拉 Malvazija 白酒、Plavac Mali 红酒或当日海鲜。',
        ],
        hu: [
          'Kisebb euró (€) bankjegyek hasznosak családi konobákban, szigeti olajmalmokban és piacokon.',
          'Élvezze a nyugodt tengerparti tempót („pomalo”), és kérdezze a házigazdát az isztriai Malvazijáról vagy a napi fogásról.',
        ],
      };
      return hrMap[safeLang];
    }
    if (isMontenegro) {
      const meMap: Record<SupportedPlannerLang, string[]> = {
        en: [
          'Small Euro (€) cash notes are handy at family konobas, village wine cellars, and coastal boat piers.',
          'Take meals unhurriedly ("polako") and ask hosts for house Vranac or seasonal Adriatic catch.',
        ],
        sr: [
          'Sitniji evri (€) su korisni u porodičnim konobama, vinarijama i na pristaništima.',
          'Uživajte bez žurbe („polako“) i pitajte domaćine za domaći Vranac ili svježi ulov dana.',
        ],
        de: [
          'Kleine Euro-Scheine (€) sind in Familien-Konobas, Weinkellern und an Bootsanlegern praktisch.',
          'Genießen Sie Mahlzeiten ganz entspannt („polako“) und fragen Sie nach lokalem Vranac oder Tagesfang.',
        ],
        es: [
          'Llevar billetes pequeños de euro (€) es útil en konobas familiares, bodegas y embarcaderos.',
          'Disfrute la mesa sin prisas («polako») y pregunte por Vranac local o pesca fresca del día.',
        ],
        ru: [
          'Мелкие купюры евро (€) пригодятся в семейных конобах, винодельнях и у лодочных причалов.',
          'Наслаждайтесь трапезой не спеша («полако») и спрашивайте местный Вранац или свежий улов.',
        ],
        zh: [
          '在家族酒馆（Konoba）、村落酒窖及码头建议备少量小额欧元（€）现金。',
          '放慢节奏享受餐桌时光（Polako），不妨向主理人询问自酿 Vranac 红酒或当日海鲜。',
        ],
        hu: [
          'Kisebb euró (€) bankjegyek hasznosak családi konobákban, falusi pincékben és kikötőkben.',
          'Étkezzen nyugodt tempóban („polako”), és kérdezze a házigazdát a házi Vranac borról vagy a napi fogásról.',
        ],
      };
      return meMap[safeLang];
    }
    const map: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Cash in Dinars (RSD) is helpful for smaller traditional kafanas. Cover charge (kuver) may apply.',
        'Lock eyes when toasting with rakia and say "Živeli!"',
      ],
      sr: [
        'Dinarski keš je koristan za manje tradicionalne kafane; ponegde se kuver naplaćuje odvojeno.',
        'Prilikom nazdravljanja pogledajte sagovornika u oči uz pozdrav „Živeli!“.',
      ],
      de: [
        'Etwas Bargeld in Dinar (RSD) ist für kleinere traditionelle Kafanas hilfreich.',
        'Beim Anstoßen mit Rakija Blickkontakt halten und „Živeli!“ sagen.',
      ],
      es: [
        'Llevar algo de efectivo en dinares (RSD) es útil en kafanas tradicionales pequeñas.',
        'Al brindar con rakija, mire a los ojos y diga «¡Živeli!».',
      ],
      ru: [
        'Наличные динары (RSD) пригодятся в небольших традиционных кафанах.',
        'Поднимая бокал с ракией, смотрите собеседнику в глаза и говорите «Живели!».',
      ],
      zh: [
        '部分传统小馆（Kafana）建议备少量第纳尔（RSD）现金。',
        '举杯品尝拉基亚果酒时，注视对方双眼并说一声“Živeli!”（干杯）。',
      ],
      hu: [
        'Kisebb hagyományos kafanákban hasznos a szerb dinár (RSD) készpénz.',
        'Koccintáskor nézzen beszélgetőpartnere szemébe, és mondja: „Živeli!”.',
      ],
    };
    return map[safeLang];
  }

  if (norm.includes('nature') || norm.includes('adventure')) {
    const map: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Carry water and start outdoor trails earlier in the day to avoid midday heat.',
        'Keep offline maps saved before entering mountain gorges where signal can drop.',
      ],
      sr: [
        'Ponesite vodu i planirajte šetnje u prirodi ranije tokom dana pre najjačeg sunca.',
        'Sačuvajte oflajn mape pre ulaska u planinske klisure gde signal može biti slabiji.',
      ],
      de: [
        'Nehmen Sie ausreichend Wasser mit und starten Sie Wanderungen möglichst früh am Tag.',
        'Speichern Sie Offline-Karten vor Berg- und Schluchtstrecken mit schwachem Empfang.',
      ],
      es: [
        'Lleve agua y comience las rutas al aire libre temprano para evitar el calor del mediodía.',
        'Descargue mapas sin conexión antes de entrar en cañones o zonas de montaña.',
      ],
      ru: [
        'Возьмите с собой воду и выходите на природные маршруты пораньше, до полуденной жары.',
        'Сохраните офлайн-карты перед поездкой в горные ущелья со слабой связью.',
      ],
      zh: [
        '请随身携带饮用水，尽量避开正午高温时段开始户外徒步。',
        '进入山区峡谷前建议提前保存离线地图，以防信号减弱。',
      ],
      hu: [
        'Vigyen elegendő vizet, és induljon el kora délelőtt a szabadtéri túrákra a déli hőség előtt.',
        'Mentsen el offline térképet, mielőtt hegyvidéki vagy gyengébb térerővel rendelkező völgyekbe indul.',
      ],
    };
    return map[safeLang];
  }

  if (norm.includes('history') || norm.includes('culture') || norm.includes('place')) {
    if (isTurkey) {
      const trCultureMap: Record<SupportedPlannerLang, string[]> = {
        en: [
          'When visiting active mosques, cover shoulders and knees, remove shoes at the entrance, and bring a light headscarf (for women).',
          'Arrive early at major Ottoman palaces and archaeological sites such as Ephesus or Topkapı to avoid midday sun and tour queues.',
        ],
        sr: [
          'Prilikom posete aktivnim džamijama pokrijte ramena i kolena, izujte obuću na ulazu i ponesite laganu maramu (za žene).',
          'Stignite rano na velike otomanske palate i arheološka nalazišta poput Efesa ili Topkapija radi mira i blažeg sunca.',
        ],
        de: [
          'Beim Besuch aktiver Moscheen Schultern und Knie bedecken, Schuhe am Eingang ausziehen und ein leichtes Kopftuch (für Damen) mitführen.',
          'Besuchen Sie osmanische Paläste und Ausgrabungsstätten wie Ephesos oder Topkapı früh am Morgen vor Mittagshitze und Reisegruppen.',
        ],
        es: [
          'Al visitar mezquitas activas, cubra hombros y rodillas, quítese el calzado en la entrada y lleve un pañuelo ligero para la cabeza (mujeres).',
          'Llegue temprano a palacios otomanos y yacimientos como Éfeso o Topkapı para evitar el calor del mediodía y las colas.',
        ],
        ru: [
          'При посещении действующих мечетей закрывайте плечи и колени, снимайте обувь на входе и берите лёгкий платок на голову (для женщин).',
          'Приходите во дворцы и античные комплексы вроде Эфеса и Топкапы к открытию, до полуденной жары и туристических групп.',
        ],
        zh: [
          '进入清真寺参观时请遮盖肩部与膝盖、入口处脱鞋，女性游客请备一条轻薄头巾。',
          '建议一早前往以弗所、托普卡帕宫等重点古迹，以避开正午烈日与团队高峰。',
        ],
        hu: [
          'Működő mecsetek látogatásakor fedje el a vállát és a térdét, a bejáratnál vegye le a cipőjét, a hölgyek pedig hozzanak könnyű fejkendőt.',
          'Érkezzen korán az oszmán palotákhoz és olyan régészeti helyszínekre, mint Epheszosz vagy a Topkapı, a déli hőség előtt.',
        ],
      };
      return trCultureMap[safeLang];
    }
    const map: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Dress modestly (shoulders and knees covered) when entering churches and monasteries.',
        'Check opening days in advance, as several state museums close on Mondays.',
      ],
      sr: [
        'Obucite se prikladno (pokrivena ramena i kolena) prilikom posete crkvama i manastirima.',
        'Proverite radne dane unapred, jer mnogi muzeji ne rade ponedeljkom.',
      ],
      de: [
        'Achten Sie in Kirchen und Klöstern auf angemessene Kleidung (Schultern und Knie bedeckt).',
        'Prüfen Sie Öffnungstage vorab, da viele Museen montags geschlossen sind.',
      ],
      es: [
        'Vista de forma respetuosa (hombros y rodillas cubiertos) al entrar en iglesias y monasterios.',
        'Verifique los horarios previamente, ya que muchos museos cierran los lunes.',
      ],
      ru: [
        'При посещении храмов и монастырей выбирайте сдержанную одежду (закрытые плечи и колени).',
        'Уточняйте расписание заранее: многие музеи закрыты по понедельникам.',
      ],
      zh: [
        '参观教堂与修道院时请注意着装得体（遮盖肩部与膝盖）。',
        '出发前请确认开放日，部分博物馆周一闭馆。',
      ],
      hu: [
        'Templomok és apátságok látogatásakor öltözzön visszafogottan (fedett váll és térd).',
        'Előre ellenőrizze a nyitvatartást, mert számos magyar múzeum hétfőn zárva tart.',
      ],
    };
    return map[safeLang];
  }

  if (isTurkey) {
    const trFallback: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Use official metered yellow/turquoise taxis (active taksimetre), BiTaksi / Uber, or Istanbulkart for Bosphorus ferries and trams.',
        'Official currency is the Turkish Lira (TRY / ₺); pay in TRY by card and carry small TRY notes for bazaars, ferries, and cafés.',
      ],
      sr: [
        'Koristite zvanične žute/tirkizne taksije sa uključenim taksimetrom, aplikacije BiTaksi / Uber ili Istanbulkart za trajekte i tramvaje.',
        'Zvanična valuta je turska lira (TRY / ₺); plaćajte karticom u TRY i ponesite sitnije lire za bazare, trajekte i čajdžinice.',
      ],
      de: [
        'Nutzen Sie offizielle gelbe/türkise Taxis mit aktivem Taxameter, BiTaksi / Uber oder die Istanbulkart für Bosporus-Fähren und Straßenbahnen.',
        'Landeswährung ist die Türkische Lira (TRY / ₺); per Karte in TRY zahlen und kleine Scheine für Basare, Fähren und Cafés mitführen.',
      ],
      es: [
        'Use taxis oficiales amarillos/turquesas con taxímetro activo, BiTaksi / Uber o la tarjeta Istanbulkart para ferris del Bósforo y tranvías.',
        'La moneda oficial es la lira turca (TRY / ₺); pague con tarjeta en TRY y lleve billetes pequeños para bazares, ferris y cafeterías.',
      ],
      ru: [
        'Пользуйтесь официальными жёлтыми/бирюзовыми такси со счётчиком, BiTaksi / Uber или картой Istanbulkart для паромов и трамваев.',
        'Официальная валюта — турецкая лира (TRY / ₺); оплачивайте картой в TRY и имейте мелкие купюры для базаров и паромов.',
      ],
      zh: [
        '建议使用开启计价器的正规黄色/蓝绿色出租车、BiTaksi / Uber，或在伊斯坦布尔使用 Istanbulkart 搭乘博斯普鲁斯渡轮与有轨电车。',
        '官方货币为土耳其里拉（TRY / ₺）；刷卡请选择 TRY 结算，集市与渡轮建议备少量零钱。',
      ],
      hu: [
        'Használjon hivatalos, taxiórás sárga/türkiz taxit, BiTaksi / Uber alkalmazást, vagy Isztambulban Istanbulkart kártyát kompokhoz és villamosokhoz.',
        'A hivatalos fizetőeszköz a török líra (TRY / ₺); kártyával mindig TRY-ben fizessen, bazárokhoz és kompokhoz tartson kis címletű készpénzt.',
      ],
    };
    return trFallback[safeLang];
  }

  if (isHungary) {
    const huFallback: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Use official yellow Budapest taxis (regulated meter: 1,100 HUF base + 440 HUF/km) or BudapestGO / MÁV rail tickets for regional hops.',
        'Official currency is the Hungarian Forint (HUF); pay in HUF by card and keep small Forint notes for market halls and village cellars.',
      ],
      sr: [
        'Koristite zvanične žute taksije u Budimpešti (regulisana tarifa: 1.100 HUF start + 440 HUF/km) ili BudapestGO / MÁV vozove za regionalne izlete.',
        'Zvanična valuta je mađarska forinta (HUF); plaćajte karticom u HUF i ponesite manju gotovinu za pijace i seoske podrume.',
      ],
      de: [
        'Nutzen Sie offizielle gelbe Budapester Taxis (regulierter Tarif: 1.100 HUF Grundgebühr + 440 HUF/km) oder BudapestGO / MÁV-Züge für Ausflüge.',
        'Landeswährung ist der Ungarische Forint (HUF); per Karte stets in HUF zahlen und etwas Bargeld für Markthallen und Weinkeller mitnehmen.',
      ],
      es: [
        'Use taxis amarillos oficiales en Budapest (tarifa regulada: 1.100 HUF bajada + 440 HUF/km) o billetes BudapestGO / trenes MÁV.',
        'La moneda oficial es el florín húngaro (HUF); pague con tarjeta en HUF y lleve efectivo pequeño para mercados y bodegas.',
      ],
      ru: [
        'Пользуйтесь официальными жёлтыми такси в Будапеште (единый тариф: 1 100 HUF посадка + 440 HUF/км) или поездами MÁV / BudapestGO.',
        'Официальная валюта — форинт (HUF); оплачивайте картой в HUF и держите немного наличных для рынков и сельских погребов.',
      ],
      zh: [
        '布达佩斯建议乘坐官方黄色出租车（统一计价：起步 1,100 HUF + 每公里 440 HUF），跨城可选用 BudapestGO 或 MÁV 铁路。',
        '官方货币为匈牙利福林（HUF）；刷卡请选 HUF 结算，并在大市场与酒窖备少量零钱。',
      ],
      hu: [
        'Budapesten használjon hivatalos sárga taxit (hatósági tarifa: 1 100 Ft alapdíj + 440 Ft/km), vidékre pedig BudapestGO vagy MÁV vonatjegyet.',
        'A hivatalos fizetőeszköz a magyar forint (HUF); kártyával mindig HUF-ban fizessen, piacokra és falusi pincékbe pedig tartson magánál kisebb címletű készpénzt.',
      ],
    };
    return huFallback[safeLang];
  }

  if (isCroatia) {
    const hrFallback: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Use licensed Croatian taxis or book coastal catamarans (Jadrolinija / Krilo) ahead during summer months.',
        'Official currency is the Euro (€); carry small notes for island piers, national park shuttles, and village cafés.',
      ],
      sr: [
        'Koristite licencirani taksi ili na vrijeme rezervirajte katamarane (Jadrolinija / Krilo) u ljetnim mjesecima.',
        'Službena valuta je euro (€); ponesite sitnije novčanice za otočna pristaništa, nacionalne parkove i kafiće.',
      ],
      de: [
        'Nutzen Sie lizenzierte Taxis und buchen Sie Insel-Katamarane (Jadrolinija / Krilo) im Sommer rechtzeitig.',
        'Offizielle Währung ist der Euro (€); etwas Kleingeld für Häfen, Nationalparks und Cafés mitnehmen.',
      ],
      es: [
        'Utilice taxis oficiales y reserve catamaranes insulares (Jadrolinija / Krilo) con antelación en verano.',
        'La moneda oficial es el euro (€); lleve billetes pequeños para embarcaderos, parques nacionales y cafés.',
      ],
      ru: [
        'Пользуйтесь лицензированным такси и заранее бронируйте катамараны на острова (Jadrolinija / Krilo) летом.',
        'Официальная валюта — евро (€); мелкие купюры пригодятся на причалах, в нацпарках и кафе.',
      ],
      zh: [
        '建议使用正规出租车，夏季跨岛出行请提前预订双体快船（Jadrolinija / Krilo）。',
        '官方货币为欧元（€），建议备少量零钱用于海岛码头、国家公园及咖啡馆。',
      ],
      hu: [
        'Használjon engedélyezett taxit, nyáron pedig előre foglaljon katamaránt (Jadrolinija / Krilo).',
        'A hivatalos valuta az euró (€); kisebb címletű készpénz hasznos kikötőkben és nemzeti parkokban.',
      ],
    };
    return hrFallback[safeLang];
  }

  if (isMontenegro) {
    const meFallback: Record<SupportedPlannerLang, string[]> = {
      en: [
        'Agree on metered or fixed transfer fares with licensed coastal/city taxis before departure.',
        'Official currency is the Euro (€); carry small notes for parking, national park gates, and village stops.',
      ],
      sr: [
        'Dogovorite taksimetar ili fiksnu cenu sa licenciranim taksijem pre polaska.',
        'Zvanična valuta je evro (€); ponesite sitnije novčanice za parking, nacionalne parkove i lokalne radnje.',
      ],
      de: [
        'Vereinbaren Sie vor Abfahrt einen Taxameter- oder Festpreis bei lizenzierten Taxis.',
        'Offizielle Währung ist der Euro (€); etwas Kleingeld für Parkplätze, Nationalparks und Dörfer mitnehmen.',
      ],
      es: [
        'Acuerde taxímetro o tarifa fija con taxis oficiales antes de salir.',
        'La moneda oficial es el euro (€); lleve billetes pequeños para estacionamientos, parques y aldeas.',
      ],
      ru: [
        'Заранее уточняйте тариф по счётчику или фиксированную цену у лицензированного такси.',
        'Официальная валюта — евро (€); мелкие купюры пригодятся для парковок, нацпарков и деревень.',
      ],
      zh: [
        '出发前请与正规出租车确认打表或固定车费。',
        '官方货币为欧元（€），建议备少量零钱用于停车、国家公园门票及村落小店。',
      ],
      hu: [
        'Indulás előtt egyeztessen taxaméteres vagy fix viteldíjat engedélyezett taxival.',
        'A hivatalos valuta az euró (€); parkolókhoz és nemzeti parkokhoz tartson magánál kisebb címleteket.',
      ],
    };
    return meFallback[safeLang];
  }

  const fallback: Record<SupportedPlannerLang, string[]> = {
    en: [
      'Use official taxi stands or licensed local taxi apps for transparent city fares.',
      'Local currency is Serbian Dinar (RSD); city exchange offices typically offer better rates than airports.',
    ],
    sr: [
      'Koristite zvanične taksi stanice ili proverene lokalne taksi aplikacije.',
      'Zvanična valuta je srpski dinar (RSD); gradske menjačnice uglavnom nude povoljniji kurs od aerodroma.',
    ],
    de: [
      'Nutzen Sie offizielle Taxistände oder lizenzierte lokale Taxi-Apps.',
      'Landeswährung ist der Serbische Dinar (RSD); Wechselstuben im Zentrum bieten meist bessere Kurse.',
    ],
    es: [
      'Utilice paradas oficiales de taxi o aplicaciones locales autorizadas.',
      'La moneda local es el dinar serbio (RSD); las casas de cambio céntricas suelen dar mejor cambio.',
    ],
    ru: [
      'Пользуйтесь официальными стоянками такси или проверенными городскими приложениями.',
      'Валюта — сербский динар (RSD); в городских обменниках курс обычно выгоднее, чем в аэропорту.',
    ],
    zh: [
      '建议使用正规出租车站点或本地合规打车应用出行。',
      '当地货币为塞尔维亚第纳尔（RSD），市区兑换点汇率通常优于机场。',
    ],
    hu: [
      'Használjon hivatalos taxiállomást vagy megbízható helyi taxialkalmazást.',
      'A helyi pénznem a szerb dinár (RSD); a belvárosi pénzváltók általában kedvezőbb árfolyamot kínálnak.',
    ],
  };
  return fallback[safeLang];
}

export function getLocalizedKnowBeforeYouGoBullets(
  recItem: any,
  lang: string,
  countryId: CountryId = 'serbia'
): string[] {
  const safeLang = normalizePlannerLang(lang);
  const bullets: string[] = [];
  const tips = getLocalizedCategoryTips(recItem?.category, safeLang, countryId);
  if (tips[0]) bullets.push(tips[0]);

  if (recItem?.preferredTransport) {
    const transportPrefixes: Record<SupportedPlannerLang, string> = {
      en: 'Recommended mode of transport:',
      sr: 'Preporučeni prevoz:',
      hu: 'Ajánlott közlekedési mód:',
      de: 'Empfohlenes Transportmittel:',
      es: 'Transporte recomendado:',
      ru: 'Рекомендуемый транспорт:',
      zh: '建议交通方式：',
    };
    bullets.push(`${transportPrefixes[safeLang]} ${recItem.preferredTransport}.`);
  } else if (tips[1]) {
    bullets.push(tips[1]);
  }

  const fallbackCountryName =
    countryId === 'montenegro'
      ? 'Montenegro'
      : countryId === 'croatia'
        ? 'Croatia'
        : countryId === 'hungary'
          ? 'Hungary'
          : countryId === 'turkey'
            ? 'Turkey'
            : countryId === 'spain'
              ? 'Spain'
              : countryId === 'greece'
                ? 'Greece'
                : countryId === 'italy'
                  ? 'Italy'
                  : 'Serbia';
  const localizedLoc = getLocalizedValue(recItem, 'location', safeLang) || recItem?.location || fallbackCountryName;
  const locSentences: Record<SupportedPlannerLang, string> = {
    en: `Location: ${localizedLoc}. Plan transfer time accordingly.`,
    sr: `Lokacija: ${localizedLoc}. Planirajte vreme dolaska u skladu sa tim.`,
    hu: `Helyszín: ${localizedLoc}. Ennek megfelelően kalkuláljon az utazási idővel.`,
    de: `Standort: ${localizedLoc}. Planen Sie die Anreise entsprechend ein.`,
    es: `Ubicación: ${localizedLoc}. Planifique el traslado con margen.`,
    ru: `Локация: ${localizedLoc}. Заложите время на дорогу заранее.`,
    zh: `所在区域：${localizedLoc}，请提前预留往返通勤时间。`,
  };
  bullets.push(locSentences[safeLang]);
  return bullets;
}

export function getLocalizedWeatherForecast(
  month: number,
  lang: string,
  countryId: CountryId = 'serbia'
): {
  tempRange: string;
  advise: string;
  day1: string;
  day2: string;
  day3: string;
} {
  const safeLang = normalizePlannerLang(lang);
  const isMontenegro = countryId === 'montenegro';
  const isCroatia = countryId === 'croatia';
  const isHungary = countryId === 'hungary';
  const isTurkey = countryId === 'turkey';
  if (month >= 5 && month <= 8) {
    const map: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
      en: {
        tempRange: isTurkey ? '27 – 34 °C (Warm & Sun-Drenched)' : '26 – 32 °C (Warm & Sunny)',
        advise: isTurkey
          ? 'Breathable linen, high sun protection, and a light scarf for mosque visits; bring a crisp dawn layer for Cappadocia balloons and Anatolian evenings.'
          : isCroatia
            ? 'Light breathable clothing, sun protection, and an extra layer if heading inland to Plitvice Lakes or Mount Učka.'
            : isMontenegro
              ? 'Light breathable clothing, sun protection, and an extra layer if ascending from the Adriatic coast to Lovćen or Durmitor.'
              : isHungary
                ? 'Light breathable clothing, sun protection for Lake Balaton and Danube promenades, plus swimwear for historic thermal baths.'
                : 'Light breathable clothing, sunglasses, and steady hydration suit warm Serbian afternoons.',
      },
      sr: {
        tempRange: isTurkey ? '27 – 34 °C (Toplo i sunčano)' : '26 – 32 °C (Toplo i sunčano)',
        advise: isTurkey
          ? 'Lagana lanena odeća, zaštita od sunca i tanka marama za džamije; ponesite svež jutarnji sloj za zoru u Kapadokiji.'
          : isCroatia
            ? 'Lagana odjeća i zaštita od sunca za obalu i otoke, uz dodatni sloj za Plitvice ili vrh Učke.'
            : isMontenegro
              ? 'Lagana odeća i zaštita od sunca za primorje, uz dodatni sloj ako idete ka Lovćenu ili Durmitoru.'
              : isHungary
                ? 'Lagana odeća i zaštita od sunca za Balaton i šetališta uz Dunav, uz kupaći kostim za istorijske termalne banje.'
                : 'Preporučuju se lagana odeća, naočare za sunce i dobra hidratacija tokom toplih popodneva.',
      },
      de: {
        tempRange: isTurkey ? '27 – 34 °C (Warm & sonnig)' : '26 – 32 °C (Warm & sonnig)',
        advise: isTurkey
          ? 'Luftiges Leinen, hoher Sonnenschutz und ein leichtes Tuch für Moscheebesuche; morgens in Kappadokien eine leichte Jacke mitnehmen.'
          : isCroatia
            ? 'Leichte Kleidung und Sonnenschutz für Küste und Inseln sowie eine Schicht für die Plitvicer Seen oder den Učka.'
            : isMontenegro
              ? 'Leichte Kleidung und Sonnenschutz für die Adriaküste sowie eine Schicht für kühlere Höhen im Lovćen oder Durmitor.'
              : isHungary
                ? 'Leichte Kleidung und Sonnenschutz für den Balaton und die Donaupromenaden sowie Badekleidung für historische Thermalbäder.'
                : 'Leichte Kleidung, Sonnenbrille und ausreichend Wasser sind an warmen Nachmittagen ideal.',
      },
      es: {
        tempRange: isTurkey ? '27 – 34 °C (Cálido y soleado)' : '26 – 32 °C (Cálido y soleado)',
        advise: isTurkey
          ? 'Ropa fresca de lino, protección solar alta y pañuelo ligero para mezquitas; lleve una capa fina para el amanecer en Capadocia.'
          : isCroatia
            ? 'Ropa ligera y protección solar para la costa y las islas, más una capa extra si visita Plitvice o el monte Učka.'
            : isMontenegro
              ? 'Ropa ligera y protección solar para la costa adriática, más una capa extra si sube a Lovćen o Durmitor.'
              : isHungary
                ? 'Ropa ligera y protección solar para el lago Balatón y el Danubio, además de bañador para los balnearios termales.'
                : 'Ropa ligera, gafas de sol e hidratación constante son ideales para tardes cálidas.',
      },
      ru: {
        tempRange: isTurkey ? '27 – 34 °C (Тепло и солнечно)' : '26 – 32 °C (Тепло и солнечно)',
        advise: isTurkey
          ? 'Лёгкий лён, защита от солнца и тонкий платок для мечетей; для рассвета в Каппадокии пригодится лёгкая кофта.'
          : isCroatia
            ? 'Лёгкая одежда и защита от солнца на побережье и островах, а также кофта для Плитвицких озёр или горы Учка.'
            : isMontenegro
              ? 'Лёгкая одежда и защита от солнца на побережье, а также кофта при подъёме в Ловчен или Дурмитор.'
              : isHungary
                ? 'Лёгкая одежда и защита от солнца для Балатона и набережных Дуная, а также купальник для исторических термальных купален.'
                : 'Лёгкая дышащая одежда, солнцезащитные очки и вода комфортны для тёплых дней.',
      },
      zh: {
        tempRange: isTurkey ? '27 – 34 °C（晴暖灿烂）' : '26 – 32 °C（晴暖）',
        advise: isTurkey
          ? '建议穿着透气亚麻衣物、做好防晒并备轻薄头巾以便进入清真寺；卡帕多奇亚清晨看热气球需多备一件薄外套。'
          : isCroatia
            ? '海岸与岛屿建议穿着轻便透气防晒衣物，如前往普利特维采湖区或乌奇卡山请多备一件外套。'
            : isMontenegro
              ? '亚得里亚海沿岸建议穿着轻便透气防晒衣物，如前往洛夫琴或杜米托尔山区请多备一件外套。'
              : isHungary
                ? '巴拉顿湖与多瑙河畔建议穿着轻便透气防晒衣物，并随身备好泳衣体验历史温泉浴场。'
                : '建议穿着轻便透气衣物，佩戴太阳镜并注意及时补水。',
      },
      hu: {
        tempRange: isTurkey ? '27 – 34 °C (Meleg és napos)' : '26 – 32 °C (Meleg és napos)',
        advise: isTurkey
          ? 'Szellős lenruházat, napvédelem és könnyű kendő mecsetlátogatáshoz; Kappadókia hajnali programjaihoz vigyen plusz réteget.'
          : isCroatia
            ? 'Könnyű, szellős öltözet és napvédelem a tengerparton, valamint egy plusz réteg a Plitvicei-tavakhoz.'
            : isMontenegro
              ? 'Könnyű öltözet és napvédelem a parton, plusz réteg a Lovćen vagy Durmitor hegyeihez.'
              : isHungary
                ? 'Könnyű, szellős ruházat és napvédelem a Balatonhoz és a Duna-partra, valamint fürdőruha a történelmi termálfürdőkhöz.'
                : 'Könnyű, szellős öltözet, napszemüveg és folyamatos folyadékpótlás ajánlott a meleg délutánokon.',
      },
    };
    return { ...map[safeLang], day1: isTurkey ? '29 °C' : '28 °C', day2: isTurkey ? '32 °C' : '31 °C', day3: isTurkey ? '30 °C' : '29 °C' };
  }
  if (month >= 2 && month <= 4) {
    const map: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
      en: { tempRange: '14 – 22 °C (Mild & Breezy)', advise: 'Layered clothing, a light jacket, and a compact umbrella fit changeable spring weather.' },
      sr: { tempRange: '14 – 22 °C (Umereno i prijatno)', advise: 'Slojevito oblačenje, lagana jakna i manji kišobran idealni su za promenljivo prolećno vreme.' },
      hu: { tempRange: '14 – 22 °C (Enyhe és szellős)', advise: 'Réteges öltözködés, könnyű kabát és kis esernyő ideális a változékony tavaszi időjáráshoz.' },
      de: { tempRange: '14 – 22 °C (Mild & luftig)', advise: 'Zwiebellook, eine leichte Jacke und ein kleiner Schirm passen zum wechselhaften Frühling.' },
      es: { tempRange: '14 – 22 °C (Templado y con brisa)', advise: 'Capas ligeras, chaqueta fina y paraguas compacto para el clima primaveral cambiante.' },
      ru: { tempRange: '14 – 22 °C (Мягко и свежо)', advise: 'Многослойная одежда, лёгкая куртка и компактный зонт подойдут для весенней погоды.' },
      zh: { tempRange: '14 – 22 °C（温和微风）', advise: '春季天气多变，建议分层穿搭并随身携带轻便外套与折叠伞。' },
    };
    return { ...map[safeLang], day1: '16 °C', day2: '19 °C', day3: '21 °C' };
  }
  if (month >= 9 && month <= 10) {
    const map: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
      en: { tempRange: '10 – 18 °C (Crisp & Autumnal)', advise: 'Warm layers, a scarf, and a windbreaker are comfortable for autumn breezes.' },
      sr: { tempRange: '10 – 18 °C (Sveže i jesenje)', advise: 'Topla slojevita odeća, šal i vetrovka pružaju udobnost tokom jesenjih šetnji.' },
      hu: { tempRange: '10 – 18 °C (Friss, őszies)', advise: 'Meleg rétegek, sál és széldzseki kényelmes az őszi szellőben és szüreti sétákhoz.' },
      de: { tempRange: '10 – 18 °C (Frisch & herbstlich)', advise: 'Warme Schichten, Schal und Windjacke sind angenehm für herbstliche Brisen.' },
      es: { tempRange: '10 – 18 °C (Fresco y otoñal)', advise: 'Capas abrigadas, bufanda y cortavientos para las brisas de otoño.' },
      ru: { tempRange: '10 – 18 °C (Свежо, осенняя погода)', advise: 'Тёплые слои, шарф и ветровка обеспечат комфорт при осеннем ветре.' },
      zh: { tempRange: '10 – 18 °C（秋凉）', advise: '建议穿着保暖叠层衣物、围巾和防风外套，应对秋风。' },
    };
    return { ...map[safeLang], day1: '13 °C', day2: '16 °C', day3: '12 °C' };
  }
  const isAdriatic = isMontenegro || isCroatia || isTurkey;
  const winterMap: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
    en: {
      tempRange: isTurkey
        ? '7 – 16 °C Coast / Cold Anatolia'
        : isAdriatic
          ? '6 – 14 °C Coast / Cold Inland'
          : '0 – 6 °C (Cold & Crisp)',
      advise: isTurkey
        ? 'Mild windproof jacket for Istanbul, Ephesus, and the Turquoise Coast; warm winter coat and gloves for snowy Cappadocia.'
        : isCroatia
          ? 'Mild waterproof jacket for Dubrovnik, Split, and Istria; warm winter coat for Zagreb and Plitvice Lakes.'
          : isMontenegro
            ? 'Mild waterproof jacket for coastal old towns; alpine roads and mountain passes require winter gear.'
            : 'Warm coat, gloves, and scarf are recommended for winter city walks.',
    },
    sr: {
      tempRange: isTurkey
        ? '7 – 16 °C Obala / Hladna Anadolija'
        : isAdriatic
          ? '6 – 14 °C Obala / Hladno u unutrašnjosti'
          : '0 – 6 °C (Hladno i zimsko)',
      advise: isTurkey
        ? 'Lagana vetrovka za Istanbul, Efes i Tirkiznu obalu; topao zimski kaput za snežnu Kapadokiju.'
        : isCroatia
          ? 'Lagana nepromočiva jakna za obalu; topao zimski kaput za Zagreb i Plitvice.'
          : isMontenegro
            ? 'Lagana nepromočiva jakna za primorje; planinski prevoji zahtevaju zimsku opremu.'
            : 'Zimski kaput, rukavice i topao šal preporučuju se za zimske šetnje gradom.',
    },
    hu: {
      tempRange: isTurkey
        ? '7 – 16 °C Partvidék / Hűvös Anatólia'
        : isAdriatic
          ? '6 – 14 °C Part / Hűvös belső vidék'
          : '0 – 6 °C (Hideg, télies)',
      advise: isTurkey
        ? 'Szélálló dzseki Isztambulba és a partvidékre; meleg télikabát a téli Kappadókiába.'
        : isCroatia
          ? 'Könnyű vízálló dzseki a tengerpartra; meleg télikabát Zágrábhoz és Plitvicéhez.'
          : isMontenegro
            ? 'Könnyű esőkabát a parti óvárosokba; hegyi hágókhoz téli felszerelés szükséges.'
            : 'Meleg télikabát, kesztyű és sál ajánlott a téli városi sétákhoz és szabadtéri termálfürdők előtt.',
    },
    de: {
      tempRange: isTurkey
        ? '7 – 16 °C Küste / Kalt in Anatolien'
        : isAdriatic
          ? '6 – 14 °C Küste / Kalt im Landesinneren'
          : '0 – 6 °C (Kalt & winterlich)',
      advise: isTurkey
        ? 'Windfeste Jacke für Istanbul, Ephesos und die Türkisküste; warmer Wintermantel für das winterliche Kappadokien.'
        : isCroatia
          ? 'Regenfeste Jacke für die Adriaküste; warmer Wintermantel für Zagreb und die Plitvicer Seen.'
          : isMontenegro
            ? 'Regenfeste Jacke für die Küstenstädte; Bergpässe erfordern Winterausrüstung.'
            : 'Warmer Mantel, Handschuhe und Schal für winterliche Stadtspaziergänge.',
    },
    es: {
      tempRange: isTurkey
        ? '7 – 16 °C Costa / Frío en Anatolia'
        : isAdriatic
          ? '6 – 14 °C Costa / Frío interior'
          : '0 – 6 °C (Frío e invernal)',
      advise: isTurkey
        ? 'Chaqueta cortavientos para Estambul, Éfeso y la Costa Turquesa; abrigo de invierno para la meseta de Capadocia.'
        : isCroatia
          ? 'Chaqueta impermeable ligera para la costa; abrigo de invierno para Zagreb y Plitvice.'
          : isMontenegro
            ? 'Chaqueta impermeable ligera para la costa; los puertos de montaña requieren equipo de invierno.'
            : 'Abrigo térmico, guantes y bufanda para pasear cómodamente en invierno.',
    },
    ru: {
      tempRange: isTurkey
        ? '7 – 16 °C Побережье / Холодная Анатолия'
        : isAdriatic
          ? '6 – 14 °C Побережье / Холодно в глубине'
          : '0 – 6 °C (Холодно, зима)',
      advise: isTurkey
        ? 'Ветровка для Стамбула, Эфеса и Бирюзового берега; тёплое зимнее пальто для снежной Каппадокии.'
        : isCroatia
          ? 'Непромокаемая куртка для побережья; тёплое зимнее пальто для Загреба и Плитвицких озёр.'
          : isMontenegro
            ? 'Непромокаемая куртка для побережья; для горных перевалов требуется зимнее снаряжение.'
            : 'Тёплое пальто, перчатки и шарф пригодятся для зимних прогулок по городу.',
    },
    zh: {
      tempRange: isTurkey
        ? '7 – 16 °C 沿海 / 安纳托利亚寒冷'
        : isAdriatic
          ? '6 – 14 °C 沿海 / 内陆寒冷'
          : '0 – 6 °C（寒冷）',
      advise: isTurkey
        ? '伊斯坦布尔与沿海备防风外套；冬季前往卡帕多奇亚高原请备厚羽绒服与手套。'
        : isCroatia
          ? '沿海古城备防风防雨外套；前往萨格勒布或普利特维采湖区请备厚冬装。'
          : isMontenegro
            ? '沿海古城备防风防雨外套；山区垭口冬季请准备防寒装备。'
            : '冬季出行请备厚外套、手套与围巾。',
    },
  };
  return { ...winterMap[safeLang], day1: isTurkey ? '12 °C' : isAdriatic ? '11 °C' : '2 °C', day2: isTurkey ? '14 °C' : isAdriatic ? '12 °C' : '-1 °C', day3: isTurkey ? '11 °C' : isAdriatic ? '10 °C' : '3 °C' };
}

export function getPdfEnglishFallbackDisclosure(lang: string): {
  title: string;
  body: string;
} | null {
  if (lang === 'ru') {
    return {
      title: 'PDF-файл сейчас формируется на английском языке',
      body: 'Обе кнопки ниже («Скачать PDF» и «Поделиться PDF» на мобильных устройствах) создают английскую версию PDF. Чтобы поделиться маршрутом на русском языке со ссылками на карты, используйте «Скопировать маршрут» или читайте локализованный просмотр выше.',
    };
  }
  if (lang === 'zh') {
    return {
      title: 'PDF 导出文件当前为英文版',
      body: '下方「下载 PDF」与移动端的「分享 PDF」均生成英文版 PDF 文件。如需发送中文行程与公开地图链接，请使用「复制行程」，或直接查看上方完整中文预览。',
    };
  }
  return null;
}

export function getCopyItineraryUiLabels(lang: string): {
  buttonLabel: string;
  copiedToast: string;
  fallbackModalTitle: string;
  fallbackModalHint: string;
  selectAllLabel: string;
  closeLabel: string;
  retryCopyLabel: string;
} {
  const safeLang = normalizePlannerLang(lang);
  const map: Record<SupportedPlannerLang, ReturnType<typeof getCopyItineraryUiLabels>> = {
    en: {
      buttonLabel: 'Copy itinerary',
      copiedToast: 'Itinerary copied with times and public map links.',
      fallbackModalTitle: 'Copy your itinerary',
      fallbackModalHint: 'Clipboard access is unavailable here. Select and copy the text below.',
      selectAllLabel: 'Select all',
      closeLabel: 'Close',
      retryCopyLabel: 'Copy text',
    },
    sr: {
      buttonLabel: 'Kopiraj plan puta',
      copiedToast: 'Plan puta je kopiran sa terminima i javnim linkovima za mape.',
      fallbackModalTitle: 'Kopirajte plan puta',
      fallbackModalHint: 'Pristup privremenoj memoriji nije dostupan. Izaberite i kopirajte tekst ispod.',
      selectAllLabel: 'Izaberi sve',
      closeLabel: 'Zatvori',
      retryCopyLabel: 'Kopiraj tekst',
    },
    de: {
      buttonLabel: 'Reiseplan kopieren',
      copiedToast: 'Reiseplan mit Zeiten und öffentlichen Kartenlinks kopiert.',
      fallbackModalTitle: 'Reiseplan kopieren',
      fallbackModalHint: 'Kein Zugriff auf die Zwischenablage. Markieren und kopieren Sie den Text unten.',
      selectAllLabel: 'Alles auswählen',
      closeLabel: 'Schließen',
      retryCopyLabel: 'Text kopieren',
    },
    es: {
      buttonLabel: 'Copiar itinerario',
      copiedToast: 'Itinerario copiado con horarios y enlaces públicos de mapa.',
      fallbackModalTitle: 'Copiar itinerario',
      fallbackModalHint: 'El portapapeles no está disponible. Seleccione y copie el texto de abajo.',
      selectAllLabel: 'Seleccionar todo',
      closeLabel: 'Cerrar',
      retryCopyLabel: 'Copiar texto',
    },
    ru: {
      buttonLabel: 'Скопировать маршрут',
      copiedToast: 'Маршрут скопирован с временем и публичными ссылками на карты.',
      fallbackModalTitle: 'Скопируйте маршрут',
      fallbackModalHint: 'Доступ к буферу обмена недоступен. Выделите и скопируйте текст ниже.',
      selectAllLabel: 'Выделить всё',
      closeLabel: 'Закрыть',
      retryCopyLabel: 'Копировать',
    },
    zh: {
      buttonLabel: '复制行程',
      copiedToast: '已复制含时间与公开地图链接的行程文本。',
      fallbackModalTitle: '复制您的行程',
      fallbackModalHint: '当前无法直接写入剪贴板，请全选并复制下方文字。',
      selectAllLabel: '全选',
      closeLabel: '关闭',
      retryCopyLabel: '复制文字',
    },
    hu: {
      buttonLabel: 'Útiterv másolása',
      copiedToast: 'Az útiterv időpontokkal és nyilvános térkép-hivatkozásokkal másolva.',
      fallbackModalTitle: 'Útiterv másolása',
      fallbackModalHint: 'A vágólap itt nem érhető el. Jelölje ki és másolja az alábbi szöveget.',
      selectAllLabel: 'Összes kijelölése',
      closeLabel: 'Bezárás',
      retryCopyLabel: 'Szöveg másolása',
    },
  };
  return map[safeLang];
}

export function buildPublicMapLink(
  item: any,
  localizedTitle: string,
  localizedLocation: string,
  countryId: CountryId = 'serbia'
): string {
  const lat = item?.coordinates?.lat;
  const lng = item?.coordinates?.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
  }
  const countryLabel =
    countryId === 'montenegro'
      ? 'Montenegro'
      : countryId === 'croatia'
        ? 'Croatia'
        : countryId === 'hungary'
          ? 'Hungary'
          : countryId === 'turkey'
            ? 'Turkey'
            : countryId === 'spain'
              ? 'Spain'
              : countryId === 'greece'
                ? 'Greece'
                : countryId === 'italy'
                  ? 'Italy'
                  : 'Serbia';
  const query = [localizedTitle, localizedLocation, countryLabel].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const COPY_HEADER_LABELS: Record<SupportedPlannerLang, { itineraryLabel: string; mapLabel: string; timeLabel: string; durationLabel: string; footer: string }> = {
  en: { itineraryLabel: 'Itinerary', mapLabel: 'Map', timeLabel: 'Time', durationLabel: 'Typical visit', footer: 'Public map links only. Verify opening hours before departure.' },
  sr: { itineraryLabel: 'Plan puta', mapLabel: 'Mapa', timeLabel: 'Termin', durationLabel: 'Trajanje posete', footer: 'Samo javni linkovi ka mapama. Proverite radno vreme pre polaska.' },
  hu: { itineraryLabel: 'Útiterv', mapLabel: 'Térkép', timeLabel: 'Időpont', durationLabel: 'Becsült időtartam', footer: 'Csak nyilvános térképlinkek. Indulás előtt ellenőrizze a nyitvatartást.' },
  de: { itineraryLabel: 'Reiseplan', mapLabel: 'Karte', timeLabel: 'Zeit', durationLabel: 'Besuchsdauer', footer: 'Nur öffentliche Kartenlinks. Öffnungszeiten vor Abreise prüfen.' },
  es: { itineraryLabel: 'Itinerario', mapLabel: 'Mapa', timeLabel: 'Horario', durationLabel: 'Duración', footer: 'Solo enlaces públicos de mapas. Verifique horarios antes de salir.' },
  ru: { itineraryLabel: 'Маршрут', mapLabel: 'Карта', timeLabel: 'Время', durationLabel: 'Длительность', footer: 'Только публичные ссылки на карты. Уточняйте часы работы перед выходом.' },
  zh: { itineraryLabel: '行程安排', mapLabel: '地图', timeLabel: '时间', durationLabel: '建议时长', footer: '仅含公开地图链接，出发前请核实开放时间。' },
};

const DATE_LOCALE_BY_LANG: Record<SupportedPlannerLang, string> = {
  en: 'en-GB',
  sr: 'sr-Latn-RS',
  hu: 'hu-HU',
  de: 'de-DE',
  es: 'es-ES',
  ru: 'ru-RU',
  zh: 'zh-CN',
};

/**
 * Formats an approved planner itinerary as clean localized plain text.
 * Strictly excludes visitor inputs and partner contact details (Principle 41).
 */
export function formatCopyableItinerary(
  scheduledItems: any[],
  lang: string,
  countryId: CountryId = 'serbia'
): string {
  const safeLang = normalizePlannerLang(lang);
  const labels = COPY_HEADER_LABELS[safeLang];
  const headerTitle = `${getInvariantBrandName(countryId)} — ${labels.itineraryLabel}`;
  const locale = countryId === 'croatia' && safeLang === 'sr' ? 'hr-HR' : DATE_LOCALE_BY_LANG[safeLang];

  const lines: string[] = [headerTitle, ''];

  (scheduledItems || []).forEach((item, idx) => {
    const title = getLocalizedValue(item, 'title', safeLang) || item?.title || `Stop ${idx + 1}`;
    const location = getLocalizedValue(item, 'location', safeLang) || item?.location || '';
    const duration = getLocalizedValue(item, 'duration', safeLang) || item?.duration || '';
    const parsedDate = parseLocalCalendarDate(item?.scheduledDate);

    let dateTimePart = '';
    if (parsedDate) {
      try {
        dateTimePart = new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }).format(parsedDate);
      } catch {
        dateTimePart = String(item?.scheduledDate || '');
      }
    }
    const rawTime = typeof item?.scheduledTime === 'string' ? item.scheduledTime.trim() : '';
    const timeSummary = [dateTimePart, rawTime].filter(Boolean).join(' · ');
    const mapUrl = buildPublicMapLink(item, title, location, countryId);

    lines.push(`${idx + 1}. ${title}${location ? ` (${location})` : ''}`);
    if (timeSummary) {
      lines.push(`   ${labels.timeLabel}: ${timeSummary}`);
    }
    if (duration) {
      lines.push(`   ${labels.durationLabel}: ${duration}`);
    }
    lines.push(`   ${labels.mapLabel}: ${mapUrl}`);
    lines.push('');
  });

  lines.push(labels.footer);
  return lines.join('\n').trim();
}
