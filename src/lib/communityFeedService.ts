/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { CountryId } from '../config/countries';

export interface CommunityActivityEvent {
  id: string;
  timestamp?: number;
  type:
    | 'NEW_REC'
    | 'UPDATED_REC'
    | 'NEW_PARTNER'
    | 'PACKAGE_RELEASE'
    | 'SEASONAL_NOTICE'
    | 'PARTNER_INVITATION'
    | 'IDEMO_SIGNATURE'
    | 'PARTNER_COLLABORATION';
  badge: Record<string, string>;
  title: Record<string, string>;
  description: Record<string, string>;
}

export interface AuthoritativeEventRow {
  event_id: string;
  event_type: string;
  occurred_at: string;
  entity_type: string;
  entity_id: string;
  destination_id?: string;
  title_en: string;
  title_sr: string;
  summary_en: string;
  summary_sr: string;
  safe_category: string;
}

const SHARED_SIGNATURE_AND_COLLAB_BASE = (countryBrand: Record<string, string>): CommunityActivityEvent[] => [
  {
    id: 'editorial-idemo-signature-experience',
    type: 'IDEMO_SIGNATURE',
    badge: {
      sr: 'IDEMO SIGNATURE',
      hu: 'IDEMO SIGNATURE',
      en: 'IDEMO SIGNATURE',
      de: 'IDEMO SIGNATURE',
      ru: 'IDEMO SIGNATURE',
      es: 'IDEMO SIGNATURE',
      zh: 'IDEMO SIGNATURE',
    },
    title: {
      sr: 'Pretvorite svoje znanje u posebno iskustvo',
      hu: 'Alakítsa szakértelmét különleges élménnyé',
      en: 'Turn your expertise into a distinctive experience',
      de: 'Verwandeln Sie Ihr Wissen in ein besonderes Erlebnis',
      ru: 'Превратите свои знания в особенный опыт',
      es: 'Convierta su conocimiento en una experiencia especial',
      zh: '将您的专业知识转化为独特体验',
    },
    description: {
      sr: 'Šta biste posetiocu pokazali za nekoliko sati, jedan dan ili vikend? Osmislite doživljaj koji spaja vašu stručnost, lokalnu priču i pažljivo odabrane detalje — od lagane šetnje i domaćeg obroka do zanatske radionice. Navedite polazište, trajanje, jezike i šta je uključeno u ponudu.',
      hu: 'Mit mutatna meg egy vendégnek néhány óra, egy teljes nap vagy egy hétvége alatt? Tervezzen olyan élményt, amely ötvözi szakértelmét, a helyi történeteket és az apró részleteket — a könnyed sétától és házias ebédtől a kézműves műhelyig. Adja meg a kiindulópontot, az időtartamot, a nyelveket és a tartalmazott elemeket.',
      en: 'What would you show a visitor in a few hours, a full day, or a weekend? Design an experience that blends your expertise, a local story, and thoughtfully chosen details — from an easygoing walk and a homemade meal to an artisan workshop. Specify the starting point, duration, languages, and what is included in the offer.',
      de: 'Was würden Sie einem Besucher in ein paar Stunden, an einem Tag oder an einem Wochenende zeigen? Gestalten Sie ein Erlebnis, das Ihre Fachkenntnis, eine lokale Geschichte und sorgfältig ausgewählte Details verbindet — vom entspannten Spaziergang über ein hausgemachtes Essen bis hin zum Handwerks-Workshop. Geben Sie Startpunkt, Dauer, Sprachen und enthaltene Leistungen an.',
      ru: 'Что бы вы показали гостю за несколько часов, один день или выходные? Создайте впечатление, объединяющее ваш опыт, местную историю и продуманные детали — от неспешной прогулки и домашнего обеда до ремесленной мастерской. Укажите место начала, продолжительность, языки и что включено в предложение.',
      es: '¿Qué le mostraría a un visitante en unas horas, un día o un fin de semana? Diseñe una vivencia que combine su experiencia, una historia local y detalles cuidadosamente seleccionados — desde un paseo tranquilo y una comida casera hasta un taller artesanal. Indique el punto de partida, la duración, los idiomas y qué incluye la propuesta.',
      zh: '如果有几个小时、一天或一个周末，您会带访客体验什么？设计一段融合您的专业特长、在地故事与精选细节的旅程——从轻松漫步、家常美食到手工技艺工坊。请注明出发地点、时长、服务语言以及包含的内容。',
    },
  },
  {
    id: 'editorial-partner-collaboration',
    type: 'PARTNER_COLLABORATION',
    badge: {
      sr: 'PARTNERSKA SARADNJA',
      hu: 'PARTNERI EGYÜTTMŰKÖDÉS',
      en: 'PARTNER COLLABORATION',
      de: 'PARTNERKOOPERATION',
      ru: 'ПАРТНЕРСКОЕ СОТРУДНИЧЕСТВО',
      es: 'COLABORACIÓN CON SOCIOS',
      zh: '合作伙伴协作',
    },
    title: {
      sr: 'Još jedan put do posetilaca',
      hu: 'Egy újabb út a vendégekhez',
      en: 'Another pathway to visitors',
      de: 'Ein weiterer Weg zu Besuchern',
      ru: 'Еще один путь к гостям',
      es: 'Un camino más hacia los visitantes',
      zh: '连接访客的又一渠道',
    },
    description: {
      sr: `${countryBrand.sr} dopunjuje vaše postojeće kanale i povezuje vas sa posetiocima koji traže iskustva poput vaših. Učešće je besplatno i bez obaveza. Vi kontrolišete svoju ponudu, a komercijalne uslove i plaćanje dogovarate direktno sa posetiocem. Za početne pristupne podatke pišite na office@idemo.group.`,
      hu: `Az ${countryBrand.hu} kiegészíti meglévő csatornáit, és olyan utazókkal köti össze, akik pontosan az Ön által kínált hiteles élményeket keresik. A részvétel díjmentes és kötelezettségmentes. Ön irányítja ajánlatát, a kereskedelmi feltételeket és a fizetést pedig közvetlenül a vendéggel egyezteti. Kezdeti belépési adatokért írjon az office@idemo.group címre.`,
      en: `${countryBrand.en} complements your existing channels and connects you with visitors looking for experiences like yours. Participation is free and without obligation. You control your offering, and you arrange commercial terms and payment directly with the visitor. For initial access credentials, write to office@idemo.group.`,
      de: `${countryBrand.de} ergänzt Ihre bestehenden Kanäle und verbindet Sie mit Besuchern, die nach Erlebnissen wie Ihren suchen. Die Teilnahme ist kostenlos und unverbindlich. Sie behalten die volle Kontrolle über Ihr Angebot und vereinbaren Konditionen sowie Zahlung direkt mit dem Besucher. Für erste Zugangsdaten schreiben Sie an office@idemo.group.`,
      ru: `${countryBrand.ru} дополняет ваши существующие каналы и связывает вас с гостями, которые ищут именно такие впечатления. Участие бесплатное и без обязательств. Вы сами управляете своим предложением, а коммерческие условия и оплату согласовываете напрямую с гостем. Для получения начальных данных доступа напишите на office@idemo.group.`,
      es: `${countryBrand.es} complementa sus canales actuales y le conecta con visitantes que buscan experiencias como las suyas. La participación es gratuita y sin compromiso. Usted controla su oferta y acuerda las condiciones comerciales y el pago directamente con el visitante. Para obtener las credenciales iniciales de acceso, escriba a office@idemo.group.`,
      zh: `${countryBrand.zh} 作为您现有渠道的补充，将您与寻找此类体验的访客连接起来。参与完全免费且无任何强制义务。您自主掌控服务内容，并与访客直接商定商务条款与付款方式。如需获取初始访问凭证，请致信 office@idemo.group。`,
    },
  },
];

// ── SERBIA (RS) — 100% PRESERVED ──
const CANONICAL_EDITORIAL_ANNOUNCEMENTS: CommunityActivityEvent[] = [
  {
    id: 'editorial-herbal-tourism-invitation',
    type: 'PARTNER_INVITATION',
    badge: {
      sr: 'POZIV PARTNERIMA',
      hu: 'MEGHÍVÁS PARTNEREKNEK',
      en: 'INVITATION TO PARTNERS',
      de: 'EINLADUNG AN PARTNER',
      ru: 'ПРИГЛАШЕНИЕ ПАРТНЕРАМ',
      es: 'INVITACIÓN A SOCIOS',
      zh: '合作伙伴邀请',
    },
    title: {
      sr: 'Biljni turizam: nova inspiracija za vašu ponudu',
      hu: 'Gyógynövény-turizmus: új ihlet az Ön kínálatához',
      en: 'Herbal tourism: fresh inspiration for your offering',
      de: 'Kräutertourismus: neue Inspiration für Ihr Angebot',
      ru: 'Травяной туризм: новое вдохновение для вашего предложения',
      es: 'Turismo botánico y herbolario: nueva inspiración para su oferta',
      zh: '草本植物旅游：为您打造特色体验的新灵感',
    },
    description: {
      sr: 'Tradicija poznavanja bilja ne poznaje granice. Inspirisani nasleđem Vase Pelagića i Jove Mijatovića, pozivamo vodiče, seoska domaćinstva i poznavaoce bilja da razmotre tematske šetnje, radionice pripreme čajeva i susrete sa lokalnim proizvođačima. Povežite prirodu, lokalno znanje i gostoprimstvo u autentično iskustvo koje nosi vaš pečat.',
      hu: 'A gyógynövények ismerete nem ismer határokat. Vasa Pelagić és Jovo Mijatović kulturális örökségéből merítve hívjuk az idegenvezetőket, vidéki vendéglátókat és növényismerőket tematikus séták, teaworkshopok és termelői találkozók kialakítására.',
      en: 'The tradition of botanical knowledge knows no borders. Inspired by the cultural heritage of Vasa Pelagić and Jovo Mijatović, we invite guides, rural households, and botanical experts to consider themed walks, tea-preparation workshops, and meetings with local producers. Connect nature, local knowledge, and hospitality into an authentic experience that bears your personal signature.',
      de: 'Die Tradition der Pflanzenkunde kennt keine Grenzen. Inspiriert vom kulturellen Erbe von Vasa Pelagić und Jovo Mijatović laden wir Guides, ländliche Gastgeber und Pflanzenkenner ein, Themenwanderungen, Tee-Workshops und Begegnungen mit lokalen Erzeugern zu entwickeln. Verbinden Sie Natur, lokales Wissen und Gastfreundschaft zu einem authentischen Erlebnis mit Ihrer persönlichen Handschrift.',
      ru: 'Традиция знания трав не знает границ. Вдохновляясь культурным наследием Васы Пелагича и Йово Миятовича, мы приглашаем гидов, сельские хозяйства и знатоков растений рассмотреть тематические прогулки, мастер-классы по приготовлению чая и встречи с местными производителями. Объедините природу, местные знания и гостеприимство в аутентичный опыт со своим авторским почерком.',
      es: 'La tradición del conocimiento de las plantas no conoce fronteras. Inspirados en el legado cultural de Vasa Pelagić y Jovo Mijatović, invitamos a guías, hogares rurales y conocedores de la botánica a considerar paseos temáticos, talleres de preparación de infusiones y encuentros con productores locales. Conecte la naturaleza, el saber local y la hospitalidad en una experiencia auténtica con su sello personal.',
      zh: '草本植物的传统知识无分国界。受 Vasa Pelagić 与 Jovo Mijatović 文化传承的启发，我们诚邀向导、乡村人家与植物行家构思主题漫步、茶饮制作工坊以及与当地生产者的交流活动。将自然、在地知识与热情好客融合成带有您个人印记的地道体验。',
    },
  },
  ...SHARED_SIGNATURE_AND_COLLAB_BASE({
    sr: 'IDEMO',
    hu: 'IDEMO',
    en: 'IDEMO',
    de: 'IDEMO',
    ru: 'IDEMO',
    es: 'IDEMO',
    zh: 'IDEMO',
  }),
];

// ── MONTENEGRO (ME) ──
const MONTENEGRO_EDITORIAL_ANNOUNCEMENTS: CommunityActivityEvent[] = [
  {
    id: 'me-editorial-sea-to-summit-invitation',
    type: 'PARTNER_INVITATION',
    badge: {
      sr: 'POZIV PARTNERIMA · CG',
      hu: 'MEGHÍVÁS · MONTENEGRÓ',
      en: 'INVITATION TO PARTNERS · ME',
      de: 'EINLADUNG AN PARTNER · ME',
      ru: 'ПРИГЛАШЕНИЕ ПАРТНЕРАМ · ME',
      es: 'INVITACIÓN A SOCIOS · ME',
      zh: '合作伙伴邀请 · 黑山',
    },
    title: {
      sr: 'Od Boke do Durmitora: autentične priče Crne Gore',
      hu: 'A Kotori-öböltől a Durmitorig: Montenegró hiteles történetei',
      en: 'From Boka Bay to Durmitor: authentic Montenegrin crafts & routes',
      de: 'Von der Bucht von Kotor bis zum Durmitor: authentisches Montenegro',
      ru: 'От Боки Которской до Дурмитора: аутентичные маршруты Черногории',
      es: 'De la Bahía de Kotor a Durmitor: rutas auténticas de Montenegro',
      zh: '从科托尔湾到杜米托尔：黑山在地风土与匠心路线',
    },
    description: {
      sr: 'Pozivamo licencirane vodiče, skipere u Boki, domaćine u Njegušima i na Skadarskom jezeru, kao i planinske vodiče na Lovćenu i Durmitoru da osmisle ture koje spajaju more, planinsko bilje, maslinjake u Baru i porodične vinarije Vranac sorte.',
      hu: 'Várjuk a Kotori-öböl hajóskapitányait, helyi idegenvezetőket, njeguši és Skadari-tavi vendéglátókat, valamint a Lovćen és Durmitor hegyi vezetőit hiteles tengeri, gasztronómiai és borkóstoló élmények kialakítására.',
      en: 'We invite licensed Montenegrin guides, Boka Bay wooden-boat skippers, Skadar Lake and Njeguši hosts, Bar olive growers, and Durmitor mountain guides to curate small-group routes uniting Adriatic heritage, wild mountain herbs, and family Vranac cellars.',
      de: 'Wir laden lizenzierte montenegrinische Guides, Skipper in der Bucht von Kotor, Gastgeber am Skutarisee und in Njeguši sowie Bergführer im Durmitor ein, authentische Routen zwischen Adria, Bergkräutern und Vranac-Weinkellern zu gestalten.',
      ru: 'Приглашаем лицензированных гидов Черногории, капитанов в Боке Которской, виноделов Скадарского озера и горных проводников Дурмитора создавать авторские маршруты, соединяющие Адриатику, горные травы и семейные погреба Вранац.',
      es: 'Invitamos a guías oficiales de Montenegro, patrones en la Bahía de Kotor, anfitriones del Lago Skadar y guías de Durmitor a diseñar rutas de grupos pequeños que unan patrimonio adriático, hierbas de montaña y bodegas familiares de Vranac.',
      zh: '诚邀黑山持证向导、科托尔湾木船船长、斯库台湖与涅古什东道主及杜米托尔山地向导，共同打造融合亚得里亚海遗产、高山草本与家族弗拉纳茨酒窖的小众深度路线。',
    },
  },
  ...SHARED_SIGNATURE_AND_COLLAB_BASE({
    sr: 'IDEMO MONTENEGRO',
    hu: 'IDEMO MONTENEGRO',
    en: 'IDEMO MONTENEGRO',
    de: 'IDEMO MONTENEGRO',
    ru: 'IDEMO MONTENEGRO',
    es: 'IDEMO MONTENEGRO',
    zh: 'IDEMO MONTENEGRO',
  }),
];

// ── CROATIA (HR) ──
const CROATIA_EDITORIAL_ANNOUNCEMENTS: CommunityActivityEvent[] = [
  {
    id: 'hr-editorial-adriatic-heritage-invitation',
    type: 'PARTNER_INVITATION',
    badge: {
      sr: 'POZIV PARTNERIMA · HR',
      hu: 'MEGHÍVÁS · HORVÁTORSZÁG',
      en: 'INVITATION TO PARTNERS · HR',
      de: 'EINLADUNG AN PARTNER · HR',
      ru: 'ПРИГЛАШЕНИЕ ПАРТНЕРАМ · HR',
      es: 'INVITACIÓN A SOCIOS · HR',
      zh: '合作伙伴邀请 · 克罗地亚',
    },
    title: {
      sr: 'Od Zagreba i Istre do Dalmacije: baština s vašim potpisom',
      hu: 'Zágrábtól és Isztriától Dalmáciáig: hiteles horvát élmények',
      en: 'From Zagreb & Istria to Dalmatia: heritage with your signature',
      de: 'Von Zagreb & Istrien bis Dalmatien: Kulturerbe mit Ihrer Handschrift',
      ru: 'От Загреба и Истрии до Далмации: наследие с вашим почерком',
      es: 'De Zagreb e Istria a Dalmacia: patrimonio con su sello personal',
      zh: '从萨格勒布、伊斯特拉到尔马提亚：打造您的专属克罗地亚体验',
    },
    description: {
      sr: 'Pozivamo licencirane hrvatske vodiče, skipere, istarske tartufare, dalmatinske vinare (Dingač, Plavac Mali, Žlahtina) i zagrebačke kulturne domaćine da kreiraju probrane doživljaje — od jutarnjih šetnji baštinom i otočkih uvala do obiteljskih konoba.',
      hu: 'Várjuk a horvát idegenvezetőket, hajóskapitányokat, isztriai szarvasgombászokat, dalmát borászokat és zágrábi kulturális házigazdákat egyedi, kiscsoportos élmények megalkotására.',
      en: 'We invite licensed Croatian guides, island skippers, Istrian truffle hunters, Pelješac & Krk winemakers, and Zagreb cultural hosts to craft thoughtful small-group experiences — from dawn heritage walks and quiet coves to family konoba tastings.',
      de: 'Wir laden lizenzierte kroatische Guides, Insel-Skipper, istrische Trüffelsucher, Winzer auf Pelješac und Krk sowie Zagreber Kulturgastgeber ein, persönliche Erlebnisse abseits der Massen zu gestalten.',
      ru: 'Приглашаем лицензированных гидов Хорватии, капитанов, искателей трюфелей в Истрии, виноделов Пельешаца и Крка, а также культурных знатоков Загреба создавать камерные авторские маршруты.',
      es: 'Invitamos a guías oficiales de Croacia, patrones de isla, buscadores de trufas en Istria, bodegueros de Pelješac y Krk y anfitriones culturales de Zagreb a diseñar vivencias auténticas en grupos reducidos.',
      zh: '诚邀克罗地亚持证向导、海岛船长、伊斯特拉松露猎人、佩列沙茨与克尔克岛酿酒师及萨格勒布文化主理人，共同设计避开人潮的精品深度体验。',
    },
  },
  ...SHARED_SIGNATURE_AND_COLLAB_BASE({
    sr: 'IDEMO CROATIA',
    hu: 'IDEMO CROATIA',
    en: 'IDEMO CROATIA',
    de: 'IDEMO CROATIA',
    ru: 'IDEMO CROATIA',
    es: 'IDEMO CROATIA',
    zh: 'IDEMO CROATIA',
  }),
];

// ── HUNGARY (HU) ──
const HUNGARY_EDITORIAL_ANNOUNCEMENTS: CommunityActivityEvent[] = [
  {
    id: 'hu-editorial-pannonian-craft-invitation',
    type: 'PARTNER_INVITATION',
    badge: {
      sr: 'POZIV PARTNERIMA · HU',
      hu: 'MEGHÍVÁS PARTNEREKNEK · HU',
      en: 'INVITATION TO PARTNERS · HU',
      de: 'EINLADUNG AN PARTNER · HU',
      ru: 'ПРИГЛАШЕНИЕ ПАРТНЕРАМ · HU',
      es: 'INVITACIÓN A SOCIOS · HU',
      zh: '合作伙伴邀请 · 匈牙利',
    },
    title: {
      sr: 'Od Budimpešte i Balatona do Tokaja: panonsko gostoprimstvo',
      hu: 'Budapesttől a Balatonon át Tokajig: kézműves és borvidéki élmények',
      en: 'From Budapest & Lake Balaton to Tokaj: Pannonian craft & terroir',
      de: 'Von Budapest & Balaton bis Tokaj: pannonisches Handwerk & Terroir',
      ru: 'От Будапешта и Балатона до Токая: паннонское гостеприимство',
      es: 'De Budapest y Balatón a Tokaj: artesanía y terruño de Panonia',
      zh: '从布达佩斯、巴拉顿湖到托卡伊：潘诺尼亚匠心与风土',
    },
    description: {
      sr: 'Pozivamo licencirane mađarske vodiče, domaćine istorijskih vinskih podruma u Tokaju, Egeru i Vilanju, stručnjake za termalne banje Budimpešte i čuvare zanatske tradicije u Panonhalmi i Pečuju da osmisle autentične posete sa ličnim pečatom.',
      hu: 'Hívjuk az engedéllyel rendelkező magyar idegenvezetőket, tokaji, egri és villányi borászokat, a budapesti fürdőkultúra szakértőit, valamint a pannonhalmi és pécsi kézműves műhelyeket, hogy tervezzenek személyes hangvételű, kis létszámú programokat.',
      en: 'We invite licensed Hungarian guides, historic cellar hosts in Tokaj, Eger, and Villány, Budapest thermal-bath connoisseurs, and Pannonhalma lavender & Pécs porcelain artisans to design intimate experiences that carry your personal signature.',
      de: 'Wir laden lizenzierte ungarische Guides, historische Weingüter in Tokaj, Eger und Villány, Kenner der Budapester Bäderkultur sowie Handwerksmeister in Pannonhalma und Pécs ein, persönliche Erlebnisse zu gestalten.',
      ru: 'Приглашаем лицензированных гидов Венгрии, хозяев винных погребов Токая, Эгера и Виланя, знатоков термальных купален Будапешта и мастеров Паннонхальмы и Печа создавать авторские программы.',
      es: 'Invitamos a guías oficiales de Hungría, bodegas históricas de Tokaj, Eger y Villány, expertos en baños termales de Budapest y artesanos de Pannonhalma y Pécs a crear experiencias con sello personal.',
      zh: '诚邀匈牙利持证向导、托卡伊、埃格尔与维拉尼百年酒窖主理人、布达佩斯温泉文化行家以及潘农哈尔马与佩奇手工艺人，共同构思富有个人印记的私享体验。',
    },
  },
  ...SHARED_SIGNATURE_AND_COLLAB_BASE({
    sr: 'IDEMO HUNGARY',
    hu: 'IDEMO HUNGARY',
    en: 'IDEMO HUNGARY',
    de: 'IDEMO HUNGARY',
    ru: 'IDEMO HUNGARY',
    es: 'IDEMO HUNGARY',
    zh: 'IDEMO HUNGARY',
  }),
];

const EDITORIAL_ANNOUNCEMENTS_BY_COUNTRY: Record<CountryId, CommunityActivityEvent[]> = {
  serbia: CANONICAL_EDITORIAL_ANNOUNCEMENTS,
  montenegro: MONTENEGRO_EDITORIAL_ANNOUNCEMENTS,
  croatia: CROATIA_EDITORIAL_ANNOUNCEMENTS,
  hungary: HUNGARY_EDITORIAL_ANNOUNCEMENTS,
};

export const getFallbackCommunityEvents = (
  countryId: CountryId = 'serbia'
): CommunityActivityEvent[] => {
  const source = EDITORIAL_ANNOUNCEMENTS_BY_COUNTRY[countryId] || CANONICAL_EDITORIAL_ANNOUNCEMENTS;
  return source.map((item) => ({
    ...item,
    badge: { ...item.badge },
    title: { ...item.title },
    description: { ...item.description },
  }));
};

export const loadAuthoritativeCommunityEvents = async (
  countryId: CountryId = 'serbia'
): Promise<CommunityActivityEvent[]> => {
  return getFallbackCommunityEvents(countryId);
};
