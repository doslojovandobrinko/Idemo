/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { getLocalizedValue } from './utils';
import { parseLocalCalendarDate } from './plannerDates';

export type SupportedPlannerLang = 'en' | 'sr' | 'de' | 'es' | 'ru' | 'zh';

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
};

export function normalizePlannerLang(lang: string): SupportedPlannerLang {
  if (lang === 'sr' || lang === 'de' || lang === 'es' || lang === 'ru' || lang === 'zh') {
    return lang;
  }
  return 'en';
}

export function getLocalizedPreviewCopy(lang: string): PlannerPreviewLabels {
  return PREVIEW_LABELS[normalizePlannerLang(lang)];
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
};

const DEFAULT_BEST_TIMES: Record<SupportedPlannerLang, string> = {
  en: 'Late afternoon before golden hour',
  sr: 'Kasno popodne pred zalazak sunca',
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
  if (isUsableText(nestedActive)) return nestedActive.trim();

  // 2. Language-matched legacy top-level columns (never let English legacy preempt de/es/ru/zh)
  if (safeLang === 'sr') {
    const srLegacy = field === 'insiderTip' ? item?.insiderTipSr : item?.bestTimeToVisitSr;
    if (isUsableText(srLegacy)) return srLegacy.trim();
  } else if (safeLang === 'en') {
    const enLegacy = field === 'insiderTip' ? item?.insiderTipEn : item?.bestTimeToVisitEn;
    if (isUsableText(enLegacy)) return enLegacy.trim();
    if (isUsableText(item?.[field])) return item[field].trim();
  }

  // 3. Dictionary lookup via getLocalizedValue (respects translation maps)
  const dictVal = getLocalizedValue(item, field, safeLang);
  if (isUsableText(dictVal)) {
    // Only accept dictionary return if it wasn't just echoing English when a specific non-English nested/dict value exists
    // (getLocalizedValue already falls back to English if active lang is missing, which is desired as step 4)
    return dictVal.trim();
  }

  // 4. Explicit English fallback if record only stores English
  const enNested = item?.translations?.en?.[field];
  if (isUsableText(enNested)) return enNested.trim();
  const enLegacy = field === 'insiderTip' ? item?.insiderTipEn : item?.bestTimeToVisitEn;
  if (isUsableText(enLegacy)) return enLegacy.trim();
  if (isUsableText(item?.[field])) return item[field].trim();

  // 5. Clean localized default fallback
  if (field === 'insiderTip') {
    const isGastro = String(item?.category || '').toLowerCase().includes('gastro');
    return isGastro ? DEFAULT_INSIDER_TIPS[safeLang].gastro : DEFAULT_INSIDER_TIPS[safeLang].other;
  }
  return DEFAULT_BEST_TIMES[safeLang];
}

export function getLocalizedCategoryTips(cat: string, lang: string): string[] {
  const safeLang = normalizePlannerLang(lang);
  const norm = String(cat || '').toLowerCase();

  if (norm.includes('gastro') || norm.includes('drink') || norm.includes('food')) {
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
    };
    return map[safeLang];
  }

  if (norm.includes('history') || norm.includes('culture') || norm.includes('place')) {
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
    };
    return map[safeLang];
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
  };
  return fallback[safeLang];
}

export function getLocalizedKnowBeforeYouGoBullets(recItem: any, lang: string): string[] {
  const safeLang = normalizePlannerLang(lang);
  const bullets: string[] = [];
  const tips = getLocalizedCategoryTips(recItem?.category, safeLang);
  if (tips[0]) bullets.push(tips[0]);

  if (recItem?.preferredTransport) {
    const transportPrefixes: Record<SupportedPlannerLang, string> = {
      en: 'Recommended mode of transport:',
      sr: 'Preporučeni prevoz:',
      de: 'Empfohlenes Transportmittel:',
      es: 'Transporte recomendado:',
      ru: 'Рекомендуемый транспорт:',
      zh: '建议交通方式：',
    };
    bullets.push(`${transportPrefixes[safeLang]} ${recItem.preferredTransport}.`);
  } else if (tips[1]) {
    bullets.push(tips[1]);
  }

  const localizedLoc = getLocalizedValue(recItem, 'location', safeLang) || recItem?.location || 'Serbia';
  const locSentences: Record<SupportedPlannerLang, string> = {
    en: `Location: ${localizedLoc}. Plan transfer time accordingly.`,
    sr: `Lokacija: ${localizedLoc}. Planirajte vreme dolaska u skladu sa tim.`,
    de: `Standort: ${localizedLoc}. Planen Sie die Anreise entsprechend ein.`,
    es: `Ubicación: ${localizedLoc}. Planifique el traslado con margen.`,
    ru: `Локация: ${localizedLoc}. Заложите время на дорогу заранее.`,
    zh: `所在区域：${localizedLoc}，请提前预留往返通勤时间。`,
  };
  bullets.push(locSentences[safeLang]);
  return bullets;
}

export function getLocalizedWeatherForecast(month: number, lang: string): {
  tempRange: string;
  advise: string;
  day1: string;
  day2: string;
  day3: string;
} {
  const safeLang = normalizePlannerLang(lang);
  if (month >= 5 && month <= 8) {
    const map: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
      en: { tempRange: '26 – 32 °C (Warm & Sunny)', advise: 'Light breathable clothing, sunglasses, and steady hydration suit warm Serbian afternoons.' },
      sr: { tempRange: '26 – 32 °C (Toplo i sunčano)', advise: 'Preporučuju se lagana odeća, naočare za sunce i dobra hidratacija tokom toplih popodneva.' },
      de: { tempRange: '26 – 32 °C (Warm & sonnig)', advise: 'Leichte Kleidung, Sonnenbrille und ausreichend Wasser sind an warmen Nachmittagen ideal.' },
      es: { tempRange: '26 – 32 °C (Cálido y soleado)', advise: 'Ropa ligera, gafas de sol e hidratación constante son ideales para tardes cálidas.' },
      ru: { tempRange: '26 – 32 °C (Тепло и солнечно)', advise: 'Лёгкая дышащая одежда, солнцезащитные очки и вода комфортны для тёплых дней.' },
      zh: { tempRange: '26 – 32 °C（晴暖）', advise: '建议穿着轻便透气衣物，佩戴太阳镜并注意及时补水。' },
    };
    return { ...map[safeLang], day1: '28 °C', day2: '31 °C', day3: '29 °C' };
  }
  if (month >= 2 && month <= 4) {
    const map: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
      en: { tempRange: '14 – 22 °C (Mild & Breezy)', advise: 'Layered clothing, a light jacket, and a compact umbrella fit changeable spring weather.' },
      sr: { tempRange: '14 – 22 °C (Umereno i prijatno)', advise: 'Slojevito oblačenje, lagana jakna i manji kišobran idealni su za promenljivo prolećno vreme.' },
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
      de: { tempRange: '10 – 18 °C (Frisch & herbstlich)', advise: 'Warme Schichten, Schal und Windjacke sind angenehm für herbstliche Brisen.' },
      es: { tempRange: '10 – 18 °C (Fresco y otoñal)', advise: 'Capas abrigadas, bufanda y cortavientos para las brisas de otoño.' },
      ru: { tempRange: '10 – 18 °C (Свежо, осенняя погода)', advise: 'Тёплые слои, шарф и ветровка обеспечат комфорт при осеннем ветре.' },
      zh: { tempRange: '10 – 18 °C（秋凉）', advise: '建议穿着保暖叠层衣物、围巾和防风外套，应对秋风。' },
    };
    return { ...map[safeLang], day1: '13 °C', day2: '16 °C', day3: '12 °C' };
  }
  const winterMap: Record<SupportedPlannerLang, { tempRange: string; advise: string }> = {
    en: { tempRange: '0 – 6 °C (Cold & Crisp)', advise: 'Warm coat, gloves, and scarf are recommended for winter city walks.' },
    sr: { tempRange: '0 – 6 °C (Hladno i zimsko)', advise: 'Zimski kaput, rukavice i topao šal preporučuju se za zimske šetnje gradom.' },
    de: { tempRange: '0 – 6 °C (Kalt & winterlich)', advise: 'Warmer Mantel, Handschuhe und Schal für winterliche Stadtspaziergänge.' },
    es: { tempRange: '0 – 6 °C (Frío e invernal)', advise: 'Abrigo térmico, guantes y bufanda para pasear cómodamente en invierno.' },
    ru: { tempRange: '0 – 6 °C (Холодно, зима)', advise: 'Тёплое пальто, перчатки и шарф пригодятся для зимних прогулок по городу.' },
    zh: { tempRange: '0 – 6 °C（寒冷）', advise: '冬季出行请备厚外套、手套与围巾。' },
  };
  return { ...winterMap[safeLang], day1: '2 °C', day2: '-1 °C', day3: '3 °C' };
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
  };
  return map[safeLang];
}

export function buildPublicMapLink(item: any, localizedTitle: string, localizedLocation: string): string {
  const lat = item?.coordinates?.lat;
  const lng = item?.coordinates?.lng;
  if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
  }
  const query = [localizedTitle, localizedLocation, 'Serbia'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

const COPY_HEADER_LABELS: Record<SupportedPlannerLang, { title: string; mapLabel: string; timeLabel: string; durationLabel: string; footer: string }> = {
  en: { title: 'IDEMO Serbia — Itinerary', mapLabel: 'Map', timeLabel: 'Time', durationLabel: 'Typical visit', footer: 'Public map links only. Verify opening hours before departure.' },
  sr: { title: 'IDEMO Srbija — Plan puta', mapLabel: 'Mapa', timeLabel: 'Termin', durationLabel: 'Trajanje posete', footer: 'Samo javni linkovi ka mapama. Proverite radno vreme pre polaska.' },
  de: { title: 'IDEMO Serbien — Reiseplan', mapLabel: 'Karte', timeLabel: 'Zeit', durationLabel: 'Besuchsdauer', footer: 'Nur öffentliche Kartenlinks. Öffnungszeiten vor Abreise prüfen.' },
  es: { title: 'IDEMO Serbia — Itinerario', mapLabel: 'Mapa', timeLabel: 'Horario', durationLabel: 'Duración', footer: 'Solo enlaces públicos de mapas. Verifique horarios antes de salir.' },
  ru: { title: 'IDEMO Сербия — Маршрут', mapLabel: 'Карта', timeLabel: 'Время', durationLabel: 'Длительность', footer: 'Только публичные ссылки на карты. Уточняйте часы работы перед выходом.' },
  zh: { title: 'IDEMO 塞尔维亚 — 行程安排', mapLabel: '地图', timeLabel: '时间', durationLabel: '建议时长', footer: '仅含公开地图链接，出发前请核实开放时间。' },
};

const DATE_LOCALE_BY_LANG: Record<SupportedPlannerLang, string> = {
  en: 'en-GB',
  sr: 'sr-Latn-RS',
  de: 'de-DE',
  es: 'es-ES',
  ru: 'ru-RU',
  zh: 'zh-CN',
};

/**
 * Formats an approved planner itinerary as clean localized plain text.
 * Strictly excludes visitor inputs and partner contact details (Principle 41).
 */
export function formatCopyableItinerary(scheduledItems: any[], lang: string): string {
  const safeLang = normalizePlannerLang(lang);
  const labels = COPY_HEADER_LABELS[safeLang];
  const locale = DATE_LOCALE_BY_LANG[safeLang];

  const lines: string[] = [labels.title, ''];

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
    const mapUrl = buildPublicMapLink(item, title, location);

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
