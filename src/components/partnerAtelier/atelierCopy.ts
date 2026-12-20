/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Atelier — 7-Language Editorial Copy Dictionary
 *
 * Natural, approachable everyday language for independent local professionals
 * across all 7 IDEMO languages: en, sr, hu, ru, zh, de, es.
 *
 * Approved Gate 4A Terminology:
 * - EN: Partner Community | My Atelier | Partner Passport
 * - SR: Zajednica partnera | Moja radionica | Partnerski pasoš
 * - HU: Partnerközösség | Műhelyem | Partner Útlevél
 * - DE: Partner-Gemeinschaft | Mein Atelier | Partner-Pass
 * - ES: Comunidad de Socios | Mi Taller | Pasaporte de Socio
 * - RU: Сообщество партнёров | Моя мастерская | Паспорт партнёра
 * - ZH: 合作伙伴社区 | 我的工作室 | 合作伙伴护照
 */

export type AtelierLangCode = 'en' | 'sr' | 'hu' | 'ru' | 'zh' | 'de' | 'es';

export interface AtelierCopyBundle {
  eyebrow: string;
  communityName: string;
  myAtelierLabel: string;
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  signOut: string;
  heroAlt: string;
  counterNeedsAttention: string;
  counterAwaitingVisitor: string;
  counterToAcknowledge: string;
  countersUnavailableNotice: string;
  urgentConfirmOne: string;
  urgentConfirmMany: string;
  urgentConfirmCta: string;
  urgentIncomingOne: string;
  urgentIncomingMany: string;
  urgentIncomingCta: string;
  sectionAssigned: string;
  sectionOpenRequests: string;
  sectionPreparedOffers: string;
  sectionConfirmed: string;
  sectionArchive: string;
  sectionPrivateOpenings: string;
  sectionPassport: string;
  sectionMadeIn: string;
  sectionMessages: string;
  sectionNotices: string;
  navHome: string;
  navRequests: string;
  navPassport: string;
  navArchive: string;
  navMore: string;
  openPassport: string;
  prepareOffer: string;
  viewDetails: string;
  backToAtelier: string;
  backToOpenRequests: string;
  backToLobby: string;
  partnerPassportIncluded: string;
  // Honest Partner Messages disclosure (Creator Instruction #8)
  messagesHeading: string;
  messagesDisclosureLine1: string;
  messagesDisclosureLine2: string;
  messagesOpenEmailCta: string;
  // Calm operational states
  loadingAtelier: string;
  offlineNoticeTitle: string;
  offlineNoticeBody: string;
  emptyAssignedTitle: string;
  emptyAssignedBody: string;
  emptyArchiveTitle: string;
  emptyArchiveBody: string;
  // Entrance, Community & Returning Partner Access
  lobbyTitle: string;
  lobbySubtitle: string;
  lobbyAccessCommunity: string;
  lobbyPartnerSignIn: string;
  lobbyExploreMore: string;
  returningPartnerPrompt: string;
  returningPartnerHint: string;
  loginTitle: string;
  loginSubtitle: string;
  pinChangeTitle: string;
  pinChangeSubtitle: string;
  // Compact Editorial Notices
  readMore: string;
  showLess: string;
  // Open Visitor Requests (Reference Image 2 editorial hierarchy)
  proposalsWelcomeOne: string;
  proposalsWelcomeTwo: string;
  proposalsWelcomeThree: string;
  proposalsWelcomeMany: string;
  proposalsFull: string;
  respondByPrefix: string;
  guestsSingle: string;
  guestsPlural: string;
  totalBudgetSuffix: string;
  perPersonBudgetSuffix: string;
  refPrefix: string;
  openRequestsLoading: string;
  // Brand Philosophy (public Partner Community hero only)
  brandPhilosophyLine1: string;
  brandPhilosophyLine2: string;
  brandPhilosophyLine3: string;
  // Editorial confirmation presentation (Image 4 aligned)
  confirmationHeading: string;
  confirmationBody: string;
  confirmationStatusLabel: string;
  confirmationAcknowledgeCta: string;
  confirmationAcknowledgedLabel: string;
}

const COPY_BY_LANG: Record<AtelierLangCode, AtelierCopyBundle> = {
  en: {
    eyebrow: 'My Atelier',
    communityName: 'Partner Community',
    myAtelierLabel: 'My Atelier',
    greetingMorning: 'Good morning',
    greetingAfternoon: 'Good afternoon',
    greetingEvening: 'Good evening',
    signOut: 'Sign out',
    heroAlt: 'Three local professionals reviewing a regional map and destination photographs together in a sunlit atelier',
    counterNeedsAttention: 'Needs your attention',
    counterAwaitingVisitor: 'Awaiting visitor',
    counterToAcknowledge: 'To acknowledge',
    countersUnavailableNotice: 'Some activity figures could not be refreshed right now.',
    urgentConfirmOne: '1 visitor confirmation is waiting for your acknowledgement',
    urgentConfirmMany: '{n} visitor confirmations are waiting for your acknowledgement',
    urgentConfirmCta: 'Review & acknowledge',
    urgentIncomingOne: '1 request needs your response',
    urgentIncomingMany: '{n} requests need your response',
    urgentIncomingCta: 'Review requests',
    sectionAssigned: 'Assigned opportunities',
    sectionOpenRequests: 'Open visitor requests',
    sectionPreparedOffers: 'Awaiting visitor reply',
    sectionConfirmed: 'Confirmed arrangements',
    sectionArchive: 'Past opportunities',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Partner Passport',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'Contact IDEMO Office',
    sectionNotices: 'Editorial notices',
    navHome: 'My Atelier',
    navRequests: 'Open requests',
    navPassport: 'Partner Passport',
    navArchive: 'Archive',
    navMore: 'More',
    openPassport: 'Edit Partner Passport',
    prepareOffer: 'Prepare an offer',
    viewDetails: 'Open details',
    backToAtelier: 'Back to My Atelier',
    backToOpenRequests: 'Open visitor requests',
    backToLobby: 'Partner Community',
    partnerPassportIncluded: 'Partner Passport included',
    messagesHeading: 'Contact IDEMO Office',
    messagesDisclosureLine1: 'Your email app will open to complete sending.',
    messagesDisclosureLine2: 'A copy is saved on this device.',
    messagesOpenEmailCta: 'Open in email app',
    loadingAtelier: 'Opening My Atelier…',
    offlineNoticeTitle: 'You are viewing saved workspace data',
    offlineNoticeBody: 'New visitor requests and live confirmations will refresh as soon as your connection returns.',
    emptyAssignedTitle: 'All quiet for now',
    emptyAssignedBody: 'When a traveler matches one of your curated places, their request will appear here.',
    emptyArchiveTitle: 'No archived opportunities yet',
    emptyArchiveBody: 'Acknowledged confirmations, completed arrangements, and released requests appear here.',
    lobbyTitle: 'IDEMO Partner Community',
    lobbySubtitle: 'Where local guides, winemakers, artisans, and hosts craft unforgettable journeys.',
    lobbyAccessCommunity: 'Enter the Partner Community',
    lobbyPartnerSignIn: 'Enter my Atelier',
    lobbyExploreMore: 'Discover the community',
    returningPartnerPrompt: 'Already an IDEMO partner?',
    returningPartnerHint: 'Sign in with your partner code and PIN to open My Atelier, respond to guests, and update your Partner Passport.',
    loginTitle: 'Enter my Atelier',
    loginSubtitle: 'Sign in with your partner code and personal PIN to open your workspace.',
    pinChangeTitle: 'Choose your personal PIN',
    pinChangeSubtitle: 'For your security, please set a new personal PIN before entering My Atelier.',
    readMore: 'Read full notice',
    showLess: 'Show less',
    proposalsWelcomeOne: 'One proposal still welcome',
    proposalsWelcomeTwo: 'Two proposals still welcome',
    proposalsWelcomeThree: 'Three proposals welcome',
    proposalsWelcomeMany: '{n} proposals still welcome',
    proposalsFull: 'Three proposals received',
    respondByPrefix: 'Respond by',
    guestsSingle: '1 guest',
    guestsPlural: '{n} guests',
    totalBudgetSuffix: 'total budget',
    perPersonBudgetSuffix: 'per person',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Loading open visitor requests…',
    brandPhilosophyLine1: 'Our visitors are collectors of life’s rare and unforgettable moments.',
    brandPhilosophyLine2: 'IDEMO partners and associates are the artisans who bring these masterpieces to life.',
    brandPhilosophyLine3: 'IDEMO is the curator that brings them together.',
    confirmationHeading: 'Your offer has been accepted.',
    confirmationBody: 'Your guests have chosen you. You can now contact them directly to arrange the details.',
    confirmationStatusLabel: 'Confirmed',
    confirmationAcknowledgeCta: 'Acknowledge',
    confirmationAcknowledgedLabel: 'Acknowledged',
  },
  sr: {
    eyebrow: 'Moja radionica',
    communityName: 'Zajednica partnera',
    myAtelierLabel: 'Moja radionica',
    greetingMorning: 'Dobro jutro',
    greetingAfternoon: 'Dobar dan',
    greetingEvening: 'Dobro veče',
    signOut: 'Odjava',
    heroAlt: 'Troje lokalnih stručnjaka za stolom sa mapom i fotografijama destinacija u osunčanoj radionici',
    counterNeedsAttention: 'Zahteva vašu pažnju',
    counterAwaitingVisitor: 'Čeka odgovor gosta',
    counterToAcknowledge: 'Za potvrdu prijema',
    countersUnavailableNotice: 'Pojedini brojači trenutno nisu mogli biti osveženi.',
    urgentConfirmOne: '1 potvrda gosta čeka vaše prihvatanje prijema',
    urgentConfirmMany: '{n} potvrde gosta čekaju vaše prihvatanje prijema',
    urgentConfirmCta: 'Pregledaj i potvrdi',
    urgentIncomingOne: '1 upit čeka vaš odgovor',
    urgentIncomingMany: '{n} upita čekaju vaš odgovor',
    urgentIncomingCta: 'Pogledaj upite',
    sectionAssigned: 'Dodeljeni upiti',
    sectionOpenRequests: 'Otvoreni upiti putnika',
    sectionPreparedOffers: 'Poslate ponude',
    sectionConfirmed: 'Potvrđeni dogovori',
    sectionArchive: 'Arhiva upita',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Partnerski pasoš',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'Kontaktirajte IDEMO kancelariju',
    sectionNotices: 'Urednička obaveštenja',
    navHome: 'Moja radionica',
    navRequests: 'Otvoreni upiti',
    navPassport: 'Partnerski pasoš',
    navArchive: 'Arhiva',
    navMore: 'Više',
    openPassport: 'Uredi Partnerski pasoš',
    prepareOffer: 'Pripremi ponudu',
    viewDetails: 'Otvori detalje',
    backToAtelier: 'Nazad u Moju radionicu',
    backToOpenRequests: 'Otvoreni upiti',
    backToLobby: 'Zajednica partnera',
    partnerPassportIncluded: 'Partnerski pasoš uključen',
    messagesHeading: 'Kontaktirajte IDEMO kancelariju',
    messagesDisclosureLine1: 'Vaša aplikacija za e-poštu će se otvoriti da završite slanje.',
    messagesDisclosureLine2: 'Kopija poruke čuva se na ovom uređaju.',
    messagesOpenEmailCta: 'Otvori u e-pošti',
    loadingAtelier: 'Otvaranje Moje radionice…',
    offlineNoticeTitle: 'Prikazuju se sačuvani podaci',
    offlineNoticeBody: 'Novi upiti putnika i potvrde osvežiće se čim se veza vrati.',
    emptyAssignedTitle: 'Trenutno je mirno',
    emptyAssignedBody: 'Kada putnik izabere neko od vaših preporučenih mesta, upit će se pojaviti ovde.',
    emptyArchiveTitle: 'Još nema arhiviranih upita',
    emptyArchiveBody: 'Potvrđeni dogovori i obrađeni upiti čuvaju se na ovom mestu.',
    lobbyTitle: 'IDEMO Zajednica partnera',
    lobbySubtitle: 'Mesto gde lokalni vodiči, vinari, zanatlije i domaćini stvaraju autentična iskustva.',
    lobbyAccessCommunity: 'Uđi u zajednicu partnera',
    lobbyPartnerSignIn: 'Uđi u moju radionicu',
    lobbyExploreMore: 'Upoznajte zajednicu',
    returningPartnerPrompt: 'Već ste IDEMO partner?',
    returningPartnerHint: 'Prijavite se svojim partnerskim kodom i PIN-om da otvorite Moju radionicu, odgovorite gostima i uredite Partnerski pasoš.',
    loginTitle: 'Uđi u moju radionicu',
    loginSubtitle: 'Prijavite se svojim partnerskim kodom i ličnim PIN-om da otvorite svoj radni prostor.',
    pinChangeTitle: 'Postavite svoj lični PIN',
    pinChangeSubtitle: 'Radi vaše bezbednosti, postavite novi lični PIN pre ulaska u Moju radionicu.',
    readMore: 'Pročitaj celu objavu',
    showLess: 'Prikaži manje',
    proposalsWelcomeOne: 'Još jedna ponuda je dobrodošla',
    proposalsWelcomeTwo: 'Još dve ponude su dobrodošle',
    proposalsWelcomeThree: 'Do tri ponude su otvorene',
    proposalsWelcomeMany: 'Još {n} ponuda je otvoreno',
    proposalsFull: 'Primljene su tri ponude',
    respondByPrefix: 'Odgovorite do',
    guestsSingle: '1 gost',
    guestsPlural: '{n} gostiju',
    totalBudgetSuffix: 'ukupni budžet',
    perPersonBudgetSuffix: 'po osobi',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Učitavanje otvorenih upita putnika…',
    brandPhilosophyLine1: 'Naši posetioci su kolekcionari retkih i nezaboravnih životnih trenutaka.',
    brandPhilosophyLine2: 'IDEMO partneri i saradnici su zanatlije koje ta remek-dela oživljavaju.',
    brandPhilosophyLine3: 'IDEMO je kustos koji ih spaja.',
    confirmationHeading: 'Vaša ponuda je prihvaćena.',
    confirmationBody: 'Vaši gosti su vas izabrali. Sada ih možete direktno kontaktirati kako biste dogovorili detalje.',
    confirmationStatusLabel: 'Potvrđeno',
    confirmationAcknowledgeCta: 'Potvrdi prijem',
    confirmationAcknowledgedLabel: 'Prijem potvrđen',
  },
  hu: {
    eyebrow: 'Műhelyem',
    communityName: 'Partnerközösség',
    myAtelierLabel: 'Műhelyem',
    greetingMorning: 'Jó reggelt',
    greetingAfternoon: 'Jó napot',
    greetingEvening: 'Jó estét',
    signOut: 'Kijelentkezés',
    heroAlt: 'Három helyi szakértő térkép és úti cél fotók fölött egy világos műhelyben',
    counterNeedsAttention: 'Figyelmet igényel',
    counterAwaitingVisitor: 'Vendég válaszára vár',
    counterToAcknowledge: 'Visszaigazolandó',
    countersUnavailableNotice: 'Egyes aktivitási adatok jelenleg nem frissíthetők.',
    urgentConfirmOne: '1 vendég-visszaigazolás vár nyugtázásra',
    urgentConfirmMany: '{n} vendég-visszaigazolás vár nyugtázásra',
    urgentConfirmCta: 'Megtekintés és nyugtázás',
    urgentIncomingOne: '1 megkeresés vár válaszra',
    urgentIncomingMany: '{n} megkeresés vár válaszra',
    urgentIncomingCta: 'Megkeresések megtekintése',
    sectionAssigned: 'Hozzád rendelt megkeresések',
    sectionOpenRequests: 'Nyitott vendégkérések',
    sectionPreparedOffers: 'Elküldött ajánlatok',
    sectionConfirmed: 'Véglegesített foglalások',
    sectionArchive: 'Archívum',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Partner Útlevél',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'Kapcsolat az IDEMO irodával',
    sectionNotices: 'Szerkesztői közlemények',
    navHome: 'Műhelyem',
    navRequests: 'Nyitott kérések',
    navPassport: 'Partner Útlevél',
    navArchive: 'Archívum',
    navMore: 'Továbbiak',
    openPassport: 'Partner Útlevél szerkesztése',
    prepareOffer: 'Ajánlat készítése',
    viewDetails: 'Részletek',
    backToAtelier: 'Vissza a Műhelyembe',
    backToOpenRequests: 'Nyitott vendégkérések',
    backToLobby: 'Partnerközösség',
    partnerPassportIncluded: 'Partner Útlevél mellékelve',
    messagesHeading: 'Kapcsolat az IDEMO irodával',
    messagesDisclosureLine1: 'A küldés befejezéséhez megnyílik az e-mail alkalmazásod.',
    messagesDisclosureLine2: 'Egy másolat ezen az eszközön kerül mentésre.',
    messagesOpenEmailCta: 'Megnyitás e-mailben',
    loadingAtelier: 'Műhelyem megnyitása…',
    offlineNoticeTitle: 'Mentett adatok láthatók',
    offlineNoticeBody: 'Az új kérések és visszaigazolások a kapcsolat helyreállásakor frissülnek.',
    emptyAssignedTitle: 'Jelenleg nyugodt az időszak',
    emptyAssignedBody: 'Amint egy utazó a helyeid egyikét választja, a megkeresés itt jelenik meg.',
    emptyArchiveTitle: 'Még nincs archivált megkeresés',
    emptyArchiveBody: 'A nyugtázott visszaigazolások és lezárt kérések itt találhatók.',
    lobbyTitle: 'IDEMO Partnerközösség',
    lobbySubtitle: 'Ahol helyi idegenvezetők, borászok, kézművesek és házigazdák emlékezetes élményeket alkotnak.',
    lobbyAccessCommunity: 'Belépés a partnerközösségbe',
    lobbyPartnerSignIn: 'Belépés a Műhelyembe',
    lobbyExploreMore: 'Ismerd meg a közösséget',
    returningPartnerPrompt: 'Már IDEMO partner vagy?',
    returningPartnerHint: 'Jelentkezz be partnerkódoddal és PIN-kódoddal a Műhelyed megnyitásához és a Partner Útlevél szerkesztéséhez.',
    loginTitle: 'Belépés a Műhelyembe',
    loginSubtitle: 'Jelentkezz be partnerkódoddal és személyes PIN-kódoddal a munkatered megnyitásához.',
    pinChangeTitle: 'Állíts be új saját PIN-kódot',
    pinChangeSubtitle: 'Biztonságod érdekében válassz új PIN-kódot a Műhelyembe való belépés előtt.',
    readMore: 'Teljes közlemény',
    showLess: 'Kevesebb',
    proposalsWelcomeOne: 'Még egy ajánlat beküldhető',
    proposalsWelcomeTwo: 'Még két ajánlat beküldhető',
    proposalsWelcomeThree: 'Három ajánlat várható',
    proposalsWelcomeMany: 'Még {n} ajánlat beküldhető',
    proposalsFull: 'Három ajánlat beérkezett',
    respondByPrefix: 'Válasz határideje:',
    guestsSingle: '1 vendég',
    guestsPlural: '{n} vendég',
    totalBudgetSuffix: 'teljes keret',
    perPersonBudgetSuffix: 'fő / fő',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Nyitott vendégkérések betöltése…',
    brandPhilosophyLine1: 'Látogatóink az élet ritka és felejthetetlen pillanatainak gyűjtői.',
    brandPhilosophyLine2: 'Az IDEMO partnerei és munkatársai azok a mesterek, akik életre keltik ezeket a remekműveket.',
    brandPhilosophyLine3: 'Az IDEMO a kurátor, aki összeköti őket.',
    confirmationHeading: 'Ajánlatodat elfogadták.',
    confirmationBody: 'Vendégeid téged választottak. Most már közvetlenül felveheted velük a kapcsolatot a részletek egyeztetéséhez.',
    confirmationStatusLabel: 'Megerősítve',
    confirmationAcknowledgeCta: 'Nyugtázom',
    confirmationAcknowledgedLabel: 'Nyugtázva',
  },
  ru: {
    eyebrow: 'Моя мастерская',
    communityName: 'Сообщество партнёров',
    myAtelierLabel: 'Моя мастерская',
    greetingMorning: 'Доброе утро',
    greetingAfternoon: 'Добрый день',
    greetingEvening: 'Добрый вечер',
    signOut: 'Выйти',
    heroAlt: 'Трое местных экспертов обсуждают карту региона и фотографии направлений в светлой мастерской',
    counterNeedsAttention: 'Требует внимания',
    counterAwaitingVisitor: 'Ожидает гостя',
    counterToAcknowledge: 'Подтвердить получение',
    countersUnavailableNotice: 'Некоторые показатели активности сейчас не удалось обновить.',
    urgentConfirmOne: '1 подтверждение гостя ждёт вашего отклика',
    urgentConfirmMany: 'Подтверждения гостей ({n}) ждут вашего отклика',
    urgentConfirmCta: 'Открыть и подтвердить',
    urgentIncomingOne: '1 запрос ждёт вашего ответа',
    urgentIncomingMany: 'Запросы ({n}) ждут вашего ответа',
    urgentIncomingCta: 'Посмотреть запросы',
    sectionAssigned: 'Назначенные запросы',
    sectionOpenRequests: 'Открытые запросы гостей',
    sectionPreparedOffers: 'Отправленные предложения',
    sectionConfirmed: 'Подтверждённые встречи',
    sectionArchive: 'Архив запросов',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Паспорт партнёра',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'Связаться с офисом IDEMO',
    sectionNotices: 'Редакционные заметки',
    navHome: 'Моя мастерская',
    navRequests: 'Открытые запросы',
    navPassport: 'Паспорт партнёра',
    navArchive: 'Архив',
    navMore: 'Ещё',
    openPassport: 'Редактировать Паспорт партнёра',
    prepareOffer: 'Подготовить предложение',
    viewDetails: 'Подробнее',
    backToAtelier: 'Назад в Мою мастерскую',
    backToOpenRequests: 'Открытые запросы гостей',
    backToLobby: 'Сообщество партнёров',
    partnerPassportIncluded: 'Паспорт партнёра приложен',
    messagesHeading: 'Связаться с офисом IDEMO',
    messagesDisclosureLine1: 'Для завершения отправки откроется ваше почтовое приложение.',
    messagesDisclosureLine2: 'Копия сохраняется на этом устройстве.',
    messagesOpenEmailCta: 'Открыть в почте',
    loadingAtelier: 'Открываем Мою мастерскую…',
    offlineNoticeTitle: 'Показаны сохранённые данные',
    offlineNoticeBody: 'Новые запросы и подтверждения обновятся, как только вернётся связь.',
    emptyAssignedTitle: 'Пока спокойно',
    emptyAssignedBody: 'Когда путешественник выберет одно из ваших мест, запрос появится здесь.',
    emptyArchiveTitle: 'В архиве пока пусто',
    emptyArchiveBody: 'Здесь хранятся подтверждённые встречи и завершённые запросы.',
    lobbyTitle: 'Сообщество партнёров IDEMO',
    lobbySubtitle: 'Пространство, где местные гиды, виноделы, мастера и хозяева создают незабываемые впечатления.',
    lobbyAccessCommunity: 'Войти в сообщество партнёров',
    lobbyPartnerSignIn: 'Войти в мою мастерскую',
    lobbyExploreMore: 'О сообществе партнёров',
    returningPartnerPrompt: 'Вы уже партнёр IDEMO?',
    returningPartnerHint: 'Войдите с кодом партнёра и PIN-кодом, чтобы открыть Мою мастерскую, отвечать гостям и обновлять Паспорт партнёра.',
    loginTitle: 'Войти в мою мастерскую',
    loginSubtitle: 'Войдите с кодом партнёра и личным PIN-кодом, чтобы открыть ваше пространство.',
    pinChangeTitle: 'Задайте личный PIN-код',
    pinChangeSubtitle: 'В целях безопасности установите новый личный PIN-код перед входом в Мою мастерскую.',
    readMore: 'Читать полностью',
    showLess: 'Свернуть',
    proposalsWelcomeOne: 'Свободно ещё одно предложение',
    proposalsWelcomeTwo: 'Свободно ещё два предложения',
    proposalsWelcomeThree: 'Открыто до трёх предложений',
    proposalsWelcomeMany: 'Свободно ещё {n} предложений',
    proposalsFull: 'Получены три предложения',
    respondByPrefix: 'Откликнуться до',
    guestsSingle: '1 гость',
    guestsPlural: '{n} гостей',
    totalBudgetSuffix: 'общий бюджет',
    perPersonBudgetSuffix: 'за человека',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Загружаем открытые запросы гостей…',
    brandPhilosophyLine1: 'Наши гости — коллекционеры редких и незабываемых мгновений жизни.',
    brandPhilosophyLine2: 'Партнёры и соратники IDEMO — мастера, которые воплощают эти шедевры в жизнь.',
    brandPhilosophyLine3: 'IDEMO — куратор, который соединяет их вместе.',
    confirmationHeading: 'Ваше предложение принято.',
    confirmationBody: 'Гости выбрали именно вас. Теперь вы можете связаться с ними напрямую, чтобы согласовать детали.',
    confirmationStatusLabel: 'Подтверждено',
    confirmationAcknowledgeCta: 'Подтвердить получение',
    confirmationAcknowledgedLabel: 'Получение подтверждено',
  },
  zh: {
    eyebrow: '我的工作室',
    communityName: '合作伙伴社区',
    myAtelierLabel: '我的工作室',
    greetingMorning: '早上好',
    greetingAfternoon: '下午好',
    greetingEvening: '晚上好',
    signOut: '退出登录',
    heroAlt: '三位当地专业人士在阳光明媚的工作室里一起查看地区地图与目的地照片',
    counterNeedsAttention: '待您处理',
    counterAwaitingVisitor: '等待旅客回复',
    counterToAcknowledge: '待确认回执',
    countersUnavailableNotice: '部分动态数据暂时无法刷新。',
    urgentConfirmOne: '有 1 项旅客确认正等待您回执',
    urgentConfirmMany: '有 {n} 项旅客确认正等待您回执',
    urgentConfirmCta: '查看并确认',
    urgentIncomingOne: '有 1 条请求等待您回复',
    urgentIncomingMany: '有 {n} 条请求等待您回复',
    urgentIncomingCta: '查看请求',
    sectionAssigned: '专属指派请求',
    sectionOpenRequests: '开放旅客请求',
    sectionPreparedOffers: '已发送方案',
    sectionConfirmed: '已确认行程',
    sectionArchive: '历史归档',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: '合作伙伴护照',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: '联系 IDEMO 办公室',
    sectionNotices: '编辑部通知',
    navHome: '我的工作室',
    navRequests: '开放请求',
    navPassport: '合作伙伴护照',
    navArchive: '归档',
    navMore: '更多',
    openPassport: '编辑合作伙伴护照',
    prepareOffer: '准备方案',
    viewDetails: '查看详情',
    backToAtelier: '返回我的工作室',
    backToOpenRequests: '开放旅客请求',
    backToLobby: '合作伙伴社区',
    partnerPassportIncluded: '已附合作伙伴护照',
    messagesHeading: '联系 IDEMO 办公室',
    messagesDisclosureLine1: '系统将打开您的邮件应用以完成发送。',
    messagesDisclosureLine2: '副本将保存在当前设备上。',
    messagesOpenEmailCta: '在邮件应用中打开',
    loadingAtelier: '正在打开我的工作室…',
    offlineNoticeTitle: '当前显示已保存的数据',
    offlineNoticeBody: '网络恢复后，新的旅客请求与确认状态将自动更新。',
    emptyAssignedTitle: '目前很安静',
    emptyAssignedBody: '当旅客匹配您推荐的体验地点时，请求将显示在这里。',
    emptyArchiveTitle: '暂无归档记录',
    emptyArchiveBody: '已回执的确认与已处理的请求将保存在此处。',
    lobbyTitle: 'IDEMO 合作伙伴社区',
    lobbySubtitle: '当地向导、酿酒师、匠人与主理人共同打造难忘旅程的专属空间。',
    lobbyAccessCommunity: '进入合作伙伴社区',
    lobbyPartnerSignIn: '进入我的工作室',
    lobbyExploreMore: '了解合作伙伴社区',
    returningPartnerPrompt: '已是 IDEMO 合作伙伴？',
    returningPartnerHint: '使用您的合作伙伴代码与 PIN 码登录，立即进入我的工作室、回复旅客并更新合作伙伴护照。',
    loginTitle: '进入我的工作室',
    loginSubtitle: '输入您的合作伙伴代码与个人 PIN 码以打开专属空间。',
    pinChangeTitle: '设置个人 PIN 码',
    pinChangeSubtitle: '为了账户安全，请在进入我的工作室前设置新的个人 PIN 码。',
    readMore: '阅读全文',
    showLess: '收起',
    proposalsWelcomeOne: '还可提交 1 份方案',
    proposalsWelcomeTwo: '还可提交 2 份方案',
    proposalsWelcomeThree: '欢迎提交最多 3 份方案',
    proposalsWelcomeMany: '还可提交 {n} 份方案',
    proposalsFull: '已收到 3 份方案',
    respondByPrefix: '回复截止',
    guestsSingle: '1 位旅客',
    guestsPlural: '{n} 位旅客',
    totalBudgetSuffix: '总预算',
    perPersonBudgetSuffix: '每人',
    refPrefix: 'Ref.',
    openRequestsLoading: '正在加载开放旅客请求…',
    brandPhilosophyLine1: '我们的旅人是生命中珍稀而难忘瞬间的收藏家。',
    brandPhilosophyLine2: 'IDEMO 的合作伙伴与同行者，是将这些杰作化为现实的匠人。',
    brandPhilosophyLine3: 'IDEMO 则是将彼此相连的策展人。',
    confirmationHeading: '您的方案已被接受。',
    confirmationBody: '旅客已选择您。您现在可以直接与他们联系，商定具体细节。',
    confirmationStatusLabel: '已确认',
    confirmationAcknowledgeCta: '确认回执',
    confirmationAcknowledgedLabel: '已回执',
  },
  de: {
    eyebrow: 'Mein Atelier',
    communityName: 'Partner-Gemeinschaft',
    myAtelierLabel: 'Mein Atelier',
    greetingMorning: 'Guten Morgen',
    greetingAfternoon: 'Guten Tag',
    greetingEvening: 'Guten Abend',
    signOut: 'Abmelden',
    heroAlt: 'Drei lokale Fachleute tauschen im sonnigen Atelier eine Landkarte und Reisefotos aus',
    counterNeedsAttention: 'Erfordert Ihre Antwort',
    counterAwaitingVisitor: 'Wartet auf Gast',
    counterToAcknowledge: 'Zu bestätigen',
    countersUnavailableNotice: 'Einige Aktivitätszahlen konnten gerade nicht aktualisiert werden.',
    urgentConfirmOne: '1 Gastbestätigung wartet auf Ihre Rückbestätigung',
    urgentConfirmMany: '{n} Gastbestätigungen warten auf Ihre Rückbestätigung',
    urgentConfirmCta: 'Prüfen & bestätigen',
    urgentIncomingOne: '1 Anfrage wartet auf Ihre Antwort',
    urgentIncomingMany: '{n} Anfragen warten auf Ihre Antwort',
    urgentIncomingCta: 'Anfragen prüfen',
    sectionAssigned: 'Zugewiesene Anfragen',
    sectionOpenRequests: 'Offene Gästeanfragen',
    sectionPreparedOffers: 'Gesendete Angebote',
    sectionConfirmed: 'Bestätigte Vereinbarungen',
    sectionArchive: 'Archiv',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Partner-Pass',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'IDEMO-Büro kontaktieren',
    sectionNotices: 'Redaktionelle Hinweise',
    navHome: 'Mein Atelier',
    navRequests: 'Offene Anfragen',
    navPassport: 'Partner-Pass',
    navArchive: 'Archiv',
    navMore: 'Mehr',
    openPassport: 'Partner-Pass bearbeiten',
    prepareOffer: 'Angebot vorbereiten',
    viewDetails: 'Details öffnen',
    backToAtelier: 'Zurück zu Mein Atelier',
    backToOpenRequests: 'Offene Gästeanfragen',
    backToLobby: 'Partner-Gemeinschaft',
    partnerPassportIncluded: 'Partner-Pass beigefügt',
    messagesHeading: 'IDEMO-Büro kontaktieren',
    messagesDisclosureLine1: 'Ihre E-Mail-App wird geöffnet, um den Versand abzuschließen.',
    messagesDisclosureLine2: 'Eine Kopie wird auf diesem Gerät gespeichert.',
    messagesOpenEmailCta: 'In E-Mail-App öffnen',
    loadingAtelier: 'Mein Atelier wird geöffnet…',
    offlineNoticeTitle: 'Gespeicherte Atelier-Daten',
    offlineNoticeBody: 'Neue Anfragen und Bestätigungen aktualisieren sich, sobald Sie wieder online sind.',
    emptyAssignedTitle: 'Im Moment ruhig',
    emptyAssignedBody: 'Sobald ein Reisender einen Ihrer Orte anfragt, erscheint die Anfrage hier.',
    emptyArchiveTitle: 'Noch keine archivierten Anfragen',
    emptyArchiveBody: 'Bestätigte Vereinbarungen und abgeschlossene Anfragen werden hier abgelegt.',
    lobbyTitle: 'IDEMO Partner-Gemeinschaft',
    lobbySubtitle: 'Wo lokale Guides, Winzer, Handwerker und Gastgeber unvergessliche Erlebnisse gestalten.',
    lobbyAccessCommunity: 'Zur Partner-Gemeinschaft',
    lobbyPartnerSignIn: 'Mein Atelier öffnen',
    lobbyExploreMore: 'Gemeinschaft entdecken',
    returningPartnerPrompt: 'Bereits IDEMO-Partner?',
    returningPartnerHint: 'Melden Sie sich mit Ihrem Partnercode und Ihrer PIN an, um Mein Atelier und Ihren Partner-Pass zu öffnen.',
    loginTitle: 'Mein Atelier öffnen',
    loginSubtitle: 'Melden Sie sich mit Ihrem Partnercode und Ihrer persönlichen PIN an.',
    pinChangeTitle: 'Persönliche PIN festlegen',
    pinChangeSubtitle: 'Bitte wählen Sie zu Ihrer Sicherheit eine neue persönliche PIN vor dem Eintritt in Mein Atelier.',
    readMore: 'Vollständig lesen',
    showLess: 'Weniger anzeigen',
    proposalsWelcomeOne: 'Noch ein Angebot willkommen',
    proposalsWelcomeTwo: 'Noch zwei Angebote willkommen',
    proposalsWelcomeThree: 'Bis zu drei Angebote willkommen',
    proposalsWelcomeMany: 'Noch {n} Angebote willkommen',
    proposalsFull: 'Drei Angebote eingegangen',
    respondByPrefix: 'Antworten bis',
    guestsSingle: '1 Gast',
    guestsPlural: '{n} Gäste',
    totalBudgetSuffix: 'Gesamtbudget',
    perPersonBudgetSuffix: 'pro Person',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Offene Gästeanfragen werden geladen…',
    brandPhilosophyLine1: 'Unsere Gäste sind Sammler seltener und unvergesslicher Lebensmomente.',
    brandPhilosophyLine2: 'Die Partner und Weggefährten von IDEMO sind die Handwerker, die diese Meisterwerke zum Leben erwecken.',
    brandPhilosophyLine3: 'IDEMO ist der Kurator, der sie zusammenführt.',
    confirmationHeading: 'Ihr Angebot wurde angenommen.',
    confirmationBody: 'Ihre Gäste haben sich für Sie entschieden. Sie können sie nun direkt kontaktieren, um die Details zu vereinbaren.',
    confirmationStatusLabel: 'Bestätigt',
    confirmationAcknowledgeCta: 'Bestätigen',
    confirmationAcknowledgedLabel: 'Bestätigt',
  },
  es: {
    eyebrow: 'Mi Taller',
    communityName: 'Comunidad de Socios',
    myAtelierLabel: 'Mi Taller',
    greetingMorning: 'Buenos días',
    greetingAfternoon: 'Buenas tardes',
    greetingEvening: 'Buenas noches',
    signOut: 'Cerrar sesión',
    heroAlt: 'Tres profesionales locales revisando un mapa regional y fotografías de destinos en un taller soleado',
    counterNeedsAttention: 'Requiere tu atención',
    counterAwaitingVisitor: 'Esperando al viajero',
    counterToAcknowledge: 'Por confirmar recibo',
    countersUnavailableNotice: 'Algunas cifras de actividad no se pudieron actualizar ahora.',
    urgentConfirmOne: '1 confirmación de viajero espera tu acuse de recibo',
    urgentConfirmMany: '{n} confirmaciones de viajeros esperan tu acuse de recibo',
    urgentConfirmCta: 'Revisar y confirmar',
    urgentIncomingOne: '1 solicitud necesita tu respuesta',
    urgentIncomingMany: '{n} solicitudes necesitan tu respuesta',
    urgentIncomingCta: 'Ver solicitudes',
    sectionAssigned: 'Solicitudes asignadas',
    sectionOpenRequests: 'Solicitudes abiertas',
    sectionPreparedOffers: 'Propuestas enviadas',
    sectionConfirmed: 'Acuerdos confirmados',
    sectionArchive: 'Archivo',
    sectionPrivateOpenings: 'Private Openings',
    sectionPassport: 'Pasaporte de Socio',
    sectionMadeIn: 'Made in {country}',
    sectionMessages: 'Contactar con la oficina IDEMO',
    sectionNotices: 'Avisos editoriales',
    navHome: 'Mi Taller',
    navRequests: 'Solicitudes abiertas',
    navPassport: 'Pasaporte de Socio',
    navArchive: 'Archivo',
    navMore: 'Más',
    openPassport: 'Editar Pasaporte de Socio',
    prepareOffer: 'Preparar una propuesta',
    viewDetails: 'Ver detalles',
    backToAtelier: 'Volver a Mi Taller',
    backToOpenRequests: 'Solicitudes abiertas',
    backToLobby: 'Comunidad de Socios',
    partnerPassportIncluded: 'Pasaporte de Socio incluido',
    messagesHeading: 'Contactar con la oficina IDEMO',
    messagesDisclosureLine1: 'Se abrirá tu aplicación de correo para completar el envío.',
    messagesDisclosureLine2: 'Se guarda una copia en este dispositivo.',
    messagesOpenEmailCta: 'Abrir en correo',
    loadingAtelier: 'Abriendo Mi Taller…',
    offlineNoticeTitle: 'Viendo datos guardados',
    offlineNoticeBody: 'Las nuevas solicitudes y confirmaciones se actualizarán al recuperar la conexión.',
    emptyAssignedTitle: 'Todo tranquilo por ahora',
    emptyAssignedBody: 'Cuando un viajero coincida con uno de tus lugares, su solicitud aparecerá aquí.',
    emptyArchiveTitle: 'Aún no hay solicitudes archivadas',
    emptyArchiveBody: 'Las confirmaciones recibidas y solicitudes cerradas aparecen aquí.',
    lobbyTitle: 'Comunidad de Socios IDEMO',
    lobbySubtitle: 'Donde guías locales, bodegueros, artesanos y anfitriones crean experiencias inolvidables.',
    lobbyAccessCommunity: 'Entrar en la Comunidad de Socios',
    lobbyPartnerSignIn: 'Entrar en Mi Taller',
    lobbyExploreMore: 'Descubrir la comunidad',
    returningPartnerPrompt: '¿Ya eres socio de IDEMO?',
    returningPartnerHint: 'Inicia sesión con tu código de socio y PIN para abrir Mi Taller, responder a los viajeros y actualizar tu Pasaporte de Socio.',
    loginTitle: 'Entrar en Mi Taller',
    loginSubtitle: 'Inicia sesión con tu código de socio y PIN personal para abrir tu espacio.',
    pinChangeTitle: 'Elige tu PIN personal',
    pinChangeSubtitle: 'Por tu seguridad, establece un nuevo PIN personal antes de entrar en Mi Taller.',
    readMore: 'Leer aviso completo',
    showLess: 'Mostrar menos',
    proposalsWelcomeOne: 'Aún se acepta una propuesta',
    proposalsWelcomeTwo: 'Aún se aceptan dos propuestas',
    proposalsWelcomeThree: 'Hasta tres propuestas bienvenidas',
    proposalsWelcomeMany: 'Aún se aceptan {n} propuestas',
    proposalsFull: 'Tres propuestas recibidas',
    respondByPrefix: 'Responder antes del',
    guestsSingle: '1 viajero',
    guestsPlural: '{n} viajeros',
    totalBudgetSuffix: 'presupuesto total',
    perPersonBudgetSuffix: 'por persona',
    refPrefix: 'Ref.',
    openRequestsLoading: 'Cargando solicitudes abiertas…',
    brandPhilosophyLine1: 'Nuestros viajeros son coleccionistas de momentos únicos e inolvidables.',
    brandPhilosophyLine2: 'Los socios y colaboradores de IDEMO son los artesanos que dan vida a estas obras maestras.',
    brandPhilosophyLine3: 'IDEMO es el curador que los reúne.',
    confirmationHeading: 'Tu propuesta ha sido aceptada.',
    confirmationBody: 'Tus viajeros te han elegido. Ahora puedes contactarles directamente para coordinar los detalles.',
    confirmationStatusLabel: 'Confirmado',
    confirmationAcknowledgeCta: 'Confirmar recibo',
    confirmationAcknowledgedLabel: 'Recibo confirmado',
  },
};

export function resolveAtelierLang(lang?: string | null): AtelierLangCode {
  const clean = (lang || 'en').trim().toLowerCase().slice(0, 2);
  if (clean === 'hr' || clean === 'me' || clean === 'bs') return 'sr';
  if (clean in COPY_BY_LANG) return clean as AtelierLangCode;
  return 'en';
}

export function getAtelierCopy(lang?: string | null): AtelierCopyBundle {
  return COPY_BY_LANG[resolveAtelierLang(lang)];
}

export function formatAtelierGreeting(
  lang: string | null | undefined,
  partnerName?: string | null,
  date: Date = new Date()
): string {
  const copy = getAtelierCopy(lang);
  const hour = date.getHours();
  const salutation =
    hour < 12
      ? copy.greetingMorning
      : hour < 18
        ? copy.greetingAfternoon
        : copy.greetingEvening;

  const firstName = (partnerName || '').trim().split(/\s+/)[0] || '';
  if (!firstName) return salutation;
  return `${salutation}, ${firstName}`;
}

export function interpolateAtelierCount(template: string, count: number): string {
  return template.replace('{n}', String(count));
}

export function formatAtelierProposalsAvailability(
  lang: string | null | undefined,
  remainingSlots: number
): string {
  const copy = getAtelierCopy(lang);
  const n = Math.max(0, Math.floor(Number(remainingSlots) || 0));
  if (n <= 0) return copy.proposalsFull;
  if (n === 1) return copy.proposalsWelcomeOne;
  if (n === 2) return copy.proposalsWelcomeTwo;
  if (n === 3) return copy.proposalsWelcomeThree;
  return interpolateAtelierCount(copy.proposalsWelcomeMany, n);
}

export function formatAtelierGuestCount(
  lang: string | null | undefined,
  partySize: number
): string {
  const copy = getAtelierCopy(lang);
  const n = Math.max(1, Math.floor(Number(partySize) || 1));
  if (n === 1) return copy.guestsSingle;
  return interpolateAtelierCount(copy.guestsPlural, n);
}
