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

export interface PartnerOnboardingCopyBundle {
  // Two-path community lobby
  firstTimeTitle: string;
  firstTimeSubtitle: string;
  firstTimeCta: string;
  returningTitle: string;
  returningSubtitle: string;
  returningCta: string;
  // First-time guided activation (Step 1 & Step 2)
  activationStep1Eyebrow: string;
  activationStep1Title: string;
  activationStep1Intro: string;
  activationCodeLabel: string;
  activationPinLabel: string;
  activationContinueBtn: string;
  activationStep2Eyebrow: string;
  activationStep2Title: string;
  activationStep2Intro: string;
  personalCodeLabel: string;
  personalPinLabel: string;
  personalPinConfirmLabel: string;
  activationSubmitBtn: string;
  activationSubmittingBtn: string;
  activationCancelBtn: string;
  // Post-creation outcomes
  accountCreatedReadyTitle: string;
  accountCreatedReadyBody: string;
  accountCreatedAutoLoginFailedTitle: string;
  accountCreatedAutoLoginFailedBody: string;
  accountCreatedOpenLoginCta: string;
  accountCreationUnknownTitle: string;
  accountCreationUnknownBody: string;
  accountCreationCheckLoginCta: string;
  // Returning-partner guidance & neutral assistance
  returningLoginHint: string;
  returningHelpTrigger: string;
  returningHelpBody: string;
  returningEnteredViaActivationNotice: string;
  // RC-9 non-RS containment notice (Stage P1)
  nonRsContainmentTitle: string;
  nonRsContainmentBody: string;
  nonRsContainmentReturningCta: string;
  // Returning incomplete passport banner
  incompletePassportBannerTitle: string;
  incompletePassportBannerBody: string;
  changesRequestedBannerTitle: string;
  completePassportCta: string;
  pendingReviewBannerTitle: string;
  pendingReviewBannerBody: string;
  // Guided 4-step Partner Passport
  passportHeading: string;
  passportProgressLabel: string;
  step1Title: string;
  step2Title: string;
  step3Title: string;
  step4Title: string;
  stepSavedLabel: string;
  stepNeedsAttentionLabel: string;
  stepReadyToSubmitLabel: string;
  stepSubmittedLabel: string;
  saveAndContinueCta: string;
  continueLaterCta: string;
  submitForReviewCta: string;
  submittingForReviewCta: string;
  missingChecklistTitle: string;
  missingContactItem: string;
  missingLanguagesItem: string;
  missingTransportCapacityItem: string;
  missingCoverageRegionsItem: string;
  missingBaseRegionItem: string;
  missingIntroOrPhotoItem: string;
  missingIntroWordLimitItem: string;
  optionalModulesHeading: string;
  // Authoritative 6-state save & submit messages (A–F)
  stateDraftSavedRemote: string;
  stateDraftSavedLocalOnly: string;
  stateSubmissionConfirmedLine1: string;
  stateSubmissionConfirmedLine2: string;
  stateSubmissionConfirmedLine3: string;
  stateSubmissionRejectedPrefix: string;
  stateSubmissionUnknownTitle: string;
  stateSubmissionUnknownBody: string;
  stateSubmissionCheckStatusCta: string;
  stateBackendUnavailableTitle: string;
  stateBackendUnavailableBody: string;
  openAtelierCta: string;
  // Partner context navigation bar
  navPassportLabel: string;
  navAtelierLabel: string;
  navBackToVisitorLabel: string;
  unsavedChangesConfirm: string;
}

const ONBOARDING_COPY_BY_LANG: Record<AtelierLangCode, PartnerOnboardingCopyBundle> = {
  sr: {
    firstTimeTitle: 'Prvi put ste ovde?',
    firstTimeSubtitle: 'Kreirajte svoj partnerski profil i pasoš.',
    firstTimeCta: 'Postanite IDEMO partner',
    returningTitle: 'Već ste IDEMO partner?',
    returningSubtitle: 'Pristupite svojoj radionici.',
    returningCta: 'Moja radionica',
    activationStep1Eyebrow: 'KORAK 1 OD 2 · AKTIVACIJA POZIVA',
    activationStep1Title: 'Postanite IDEMO partner',
    activationStep1Intro:
      'Unesite aktivacioni kod i privremeni PIN koje ste dobili od IDEMO tima. Korisničko ime nije potrebno. Pozivni PIN za zajednicu je odvojen od ovih podataka.',
    activationCodeLabel: 'Aktivacioni kod',
    activationPinLabel: 'Privremeni aktivacioni PIN',
    activationContinueBtn: 'Nastavi',
    activationStep2Eyebrow: 'KORAK 2 OD 2 · LIČNI PRISTUP',
    activationStep2Title: 'Kreirajte svoj lični kod i PIN',
    activationStep2Intro:
      'Izaberite svoj lični partnerski kod i četvorocifreni PIN. Sačuvajte ih — koristićete ih svaki put kada ulazite u Moju radionicu.',
    personalCodeLabel: 'Vaš lični partnerski kod (max 16)',
    personalPinLabel: 'Vaš lični PIN (4 cifre)',
    personalPinConfirmLabel: 'Potvrdite lični PIN',
    activationSubmitBtn: 'Kreiraj profil i otvori Partnerski pasoš',
    activationSubmittingBtn: 'Kreiranje profila…',
    activationCancelBtn: 'Odustani',
    accountCreatedReadyTitle: 'Vaš lični pristup je spreman.',
    accountCreatedReadyBody:
      'Sačuvajte svoj lični partnerski kod ({code}) i PIN za buduće prijave u Moju radionicu.',
    accountCreatedAutoLoginFailedTitle: 'Vaš partnerski nalog je već kreiran.',
    accountCreatedAutoLoginFailedBody:
      'Automatska prijava nije uspela zbog veze. Ne morate ponovo kreirati nalog — prijavite se u Moju radionicu sa svojim kodom ({code}) i novim PIN-om.',
    accountCreatedOpenLoginCta: 'Prijavi se u Moju radionicu',
    accountCreationUnknownTitle: 'Proverite status pre ponovnog pokušaja',
    accountCreationUnknownBody:
      'Veza je prekinuta nakon slanja zahteva, pa je moguće da je vaš nalog već kreiran. Prvo pokušajte prijavu u Mojoj radionici sa izabranim kodom ({code}) i PIN-om pre novog pokušaja.',
    accountCreationCheckLoginCta: 'Proveri prijavu u Mojoj radionici',
    returningLoginHint:
      'Prijavite se pomoću svog ličnog partnerskog koda i ličnog četvorocifrenog PIN-a. Korisničko ime nije potrebno.',
    returningHelpTrigger: 'Potrebna vam je pomoć oko koda ili PIN-a?',
    returningHelpBody:
      'Ako ne možete da pronađete svoj lični partnerski kod ili PIN, kontaktirajte IDEMO tim na office@idemo.group radi provere i daljih uputstava.',
    returningEnteredViaActivationNotice:
      'Ovi podaci pripadaju već postojećem partnerskom nalogu — preusmereni ste u Moju radionicu.',
    nonRsContainmentTitle: 'Registracija novih partnera za {country}',
    nonRsContainmentBody:
      'Samostalna prva registracija novih partnera za {country} privremeno se koordinira direktno sa IDEMO timom dok završavamo podešavanje dodele zemlje. Za otvaranje novog partnerskog profila pišite na office@idemo.group. Postojeći partneri nastavljaju normalan rad kroz Moju radionicu.',
    nonRsContainmentReturningCta: 'Već imam nalog · Moja radionica',
    incompletePassportBannerTitle: 'Vaš partnerski pasoš još nije poslat na pregled',
    incompletePassportBannerBody:
      'Dovršite obavezne korake i pošaljite pasoš na pregled IDEMO timu.',
    changesRequestedBannerTitle: 'IDEMO tim je zatražio izmene na pasošu',
    completePassportCta: 'Dovršite partnerski pasoš',
    pendingReviewBannerTitle: 'Vaš partnerski pasoš je na pregledu',
    pendingReviewBannerBody:
      'IDEMO tim pregleda vaš profil. Status možete proveriti u bilo kom trenutku ovde u Mojoj radionici.',
    passportHeading: 'PARTNERSKI PASOŠ',
    passportProgressLabel: 'Završeno {done} od {total} koraka',
    step1Title: '1. Osnovni podaci i kontakt',
    step2Title: '2. Koje usluge pružate i gde radite',
    step3Title: '3. Vaše predstavljanje i fotografija',
    step4Title: '4. Provera i slanje na pregled',
    stepSavedLabel: 'Sačuvano',
    stepNeedsAttentionLabel: 'Potrebno dopuniti',
    stepReadyToSubmitLabel: 'Spremno za slanje',
    stepSubmittedLabel: 'Poslato na pregled',
    saveAndContinueCta: 'Sačuvaj i nastavi',
    continueLaterCta: 'Nastavi kasnije',
    submitForReviewCta: 'Pošalji na pregled',
    submittingForReviewCta: 'Slanje na pregled…',
    missingChecklistTitle: 'Pre slanja proverite sledeće stavke:',
    missingContactItem: 'Dodajte telefon ili e-mail u koraku 1 (Osnovni podaci i kontakt).',
    missingLanguagesItem: 'Izaberite bar jedan jezik rada u koraku 2.',
    missingTransportCapacityItem: 'Izaberite kapacitet prevoza u koraku 2.',
    missingCoverageRegionsItem: 'Izaberite bar jednu oblast rada u koraku 2.',
    missingBaseRegionItem: 'Izaberite matičnu oblast u koraku 2.',
    missingIntroOrPhotoItem: 'Dodajte kratko predstavljanje ili fotografiju u koraku 3.',
    missingIntroWordLimitItem: 'Skratite predstavljanje na najviše 200 reči u koraku 3.',
    optionalModulesHeading: 'Dodatni moduli (opciono)',
    stateDraftSavedRemote: 'Izmene su uspešno sačuvane na serveru.',
    stateDraftSavedLocalOnly:
      'Sačuvano samo lokalno na ovom uređaju (veza sa serverom trenutno nije dostupna). Pasoš još nije poslat na pregled.',
    stateSubmissionConfirmedLine1: 'Hvala vam.',
    stateSubmissionConfirmedLine2: 'Vaš partnerski pasoš je uspešno poslat na pregled.',
    stateSubmissionConfirmedLine3: 'Status možete proveriti u Mojoj radionici.',
    stateSubmissionRejectedPrefix: 'Slanje na pregled nije prihvaćeno:',
    stateSubmissionUnknownTitle: 'Status slanja još nije potvrđen',
    stateSubmissionUnknownBody:
      'Veza je prekinuta nakon slanja zahteva, pa je moguće da je vaš pasoš već primljen na serveru. Proverite status na serveru pre ponovnog slanja.',
    stateSubmissionCheckStatusCta: 'Proveri status na serveru',
    stateBackendUnavailableTitle: 'Server trenutno nije dostupan',
    stateBackendUnavailableBody:
      'Slanje na pregled nije pokrenuto jer veza sa serverom trenutno nije dostupna. Vaš pasoš ostaje sačuvan kao nacrt — pokušajte ponovo kada veza bude dostupna.',
    openAtelierCta: 'Moja radionica',
    navPassportLabel: 'Partnerski pasoš',
    navAtelierLabel: 'Moja radionica',
    navBackToVisitorLabel: 'Povratak na aplikaciju za posetioce',
    unsavedChangesConfirm:
      'Imate nesačuvane izmene u Partnerskom pasošu. Da li želite da napustite bez čuvanja?',
  },
  en: {
    firstTimeTitle: 'First time here?',
    firstTimeSubtitle: 'Create your partner profile and Passport.',
    firstTimeCta: 'Become an IDEMO Partner',
    returningTitle: 'Already an IDEMO Partner?',
    returningSubtitle: 'Access your Atelier.',
    returningCta: 'My Atelier',
    activationStep1Eyebrow: 'STEP 1 OF 2 · INVITATION ACTIVATION',
    activationStep1Title: 'Become an IDEMO Partner',
    activationStep1Intro:
      'Enter the activation code and temporary PIN provided by the IDEMO team. No separate username is required. Your Community invitation PIN is separate from these activation details.',
    activationCodeLabel: 'Activation code',
    activationPinLabel: 'Temporary activation PIN',
    activationContinueBtn: 'Continue',
    activationStep2Eyebrow: 'STEP 2 OF 2 · PERSONAL ACCESS',
    activationStep2Title: 'Create your personal code and PIN',
    activationStep2Intro:
      'Choose your own personal partner code and 4-digit PIN. Save them safely — you will use them every time you sign in to My Atelier.',
    personalCodeLabel: 'Your personal partner code (max 16)',
    personalPinLabel: 'Your personal PIN (4 digits)',
    personalPinConfirmLabel: 'Confirm personal PIN',
    activationSubmitBtn: 'Create profile & open Partner Passport',
    activationSubmittingBtn: 'Creating profile…',
    activationCancelBtn: 'Cancel',
    accountCreatedReadyTitle: 'Your personal access is ready.',
    accountCreatedReadyBody:
      'Please save your personal partner code ({code}) and PIN for future sign-ins to My Atelier.',
    accountCreatedAutoLoginFailedTitle: 'Your partner account has already been created.',
    accountCreatedAutoLoginFailedBody:
      'Automatic sign-in could not complete due to a connection issue. Do not create the account again — sign in to My Atelier using your code ({code}) and new PIN.',
    accountCreatedOpenLoginCta: 'Sign in to My Atelier',
    accountCreationUnknownTitle: 'Check your account before retrying',
    accountCreationUnknownBody:
      'The connection was interrupted after sending your request, so your account may already exist. Try signing in to My Atelier with your chosen code ({code}) and PIN first before retrying.',
    accountCreationCheckLoginCta: 'Try signing in to My Atelier',
    returningLoginHint:
      'Sign in using your personal partner code and personal 4-digit PIN. No separate username is needed.',
    returningHelpTrigger: 'Need help with your partner code or PIN?',
    returningHelpBody:
      'If you need assistance with your personal partner code or PIN, contact the IDEMO team at office@idemo.group.',
    returningEnteredViaActivationNotice:
      'These credentials belong to an existing partner account — signed in to My Atelier.',
    nonRsContainmentTitle: 'New partner registration for {country}',
    nonRsContainmentBody:
      'Self-service first-time partner registration for {country} is temporarily coordinated directly by the IDEMO team while country assignment is finalized. Contact office@idemo.group to open a new profile. Existing partners can sign in normally via My Atelier.',
    nonRsContainmentReturningCta: 'I already have an account · My Atelier',
    incompletePassportBannerTitle: 'Your Partner Passport has not been submitted yet',
    incompletePassportBannerBody:
      'Complete your remaining steps and submit your Passport for IDEMO editorial review.',
    changesRequestedBannerTitle: 'Editorial updates requested on your Passport',
    completePassportCta: 'Complete Partner Passport',
    pendingReviewBannerTitle: 'Your Partner Passport is under review',
    pendingReviewBannerBody:
      'The IDEMO team is reviewing your Passport. You can check your status anytime in My Atelier.',
    passportHeading: 'PARTNER PASSPORT',
    passportProgressLabel: 'Completed {done} of {total} steps',
    step1Title: '1. Basic details & contact',
    step2Title: '2. Services & coverage area',
    step3Title: '3. Introduction & photograph',
    step4Title: '4. Review & submit for review',
    stepSavedLabel: 'Saved',
    stepNeedsAttentionLabel: 'Needs completion',
    stepReadyToSubmitLabel: 'Ready to submit',
    stepSubmittedLabel: 'Submitted for review',
    saveAndContinueCta: 'Save & continue',
    continueLaterCta: 'Continue later',
    submitForReviewCta: 'Submit for review',
    submittingForReviewCta: 'Submitting…',
    missingChecklistTitle: 'Review these items before submitting:',
    missingContactItem: 'Add a phone number or email in Step 1 (Basic details & contact).',
    missingLanguagesItem: 'Select at least one working language in Step 2.',
    missingTransportCapacityItem: 'Select passenger transport capacity in Step 2.',
    missingCoverageRegionsItem: 'Select at least one service region in Step 2.',
    missingBaseRegionItem: 'Select your base region in Step 2.',
    missingIntroOrPhotoItem: 'Add your short introduction or portrait photo in Step 3.',
    missingIntroWordLimitItem: 'Shorten your introduction to 200 words or fewer in Step 3.',
    optionalModulesHeading: 'Additional modules (optional)',
    stateDraftSavedRemote: 'Draft saved on server.',
    stateDraftSavedLocalOnly:
      'Saved locally on this device only (server currently unavailable). Your Passport has not been submitted for review.',
    stateSubmissionConfirmedLine1: 'Thank you.',
    stateSubmissionConfirmedLine2: 'Your Partner Passport has been submitted for review.',
    stateSubmissionConfirmedLine3: 'You can check your status in My Atelier.',
    stateSubmissionRejectedPrefix: 'Submission could not be accepted:',
    stateSubmissionUnknownTitle: 'Submission status not yet confirmed',
    stateSubmissionUnknownBody:
      'The connection was interrupted after sending your request, so the server may have already received your Passport. Please check your status on the server before trying again.',
    stateSubmissionCheckStatusCta: 'Check status on server',
    stateBackendUnavailableTitle: 'Server currently unavailable',
    stateBackendUnavailableBody:
      'Submission was not started because the server could not be reached. Your Passport remains a draft — please try again once connected.',
    openAtelierCta: 'My Atelier',
    navPassportLabel: 'Partner Passport',
    navAtelierLabel: 'My Atelier',
    navBackToVisitorLabel: 'Return to visitor app',
    unsavedChangesConfirm:
      'You have unsaved changes in your Partner Passport. Leave without saving?',
  },
  hu: {
    firstTimeTitle: 'Először jár itt?',
    firstTimeSubtitle: 'Hozza létre partnerprofilját és Partner Útlevelét.',
    firstTimeCta: 'Legyen IDEMO partner',
    returningTitle: 'Már IDEMO partner?',
    returningSubtitle: 'Lépjen be a Műhelyébe.',
    returningCta: 'Műhelyem',
    activationStep1Eyebrow: '1 / 2. LÉPÉS · MEGHÍVÁS AKTIVÁLÁSA',
    activationStep1Title: 'Legyen IDEMO partner',
    activationStep1Intro:
      'Adja meg az IDEMO csapattól kapott aktiválási kódot és ideiglenes PIN-kódot. Külön felhasználónévre nincs szükség. A közösségi meghívó PIN-kód ezektől független.',
    activationCodeLabel: 'Aktiválási kód',
    activationPinLabel: 'Ideiglenes aktiválási PIN',
    activationContinueBtn: 'Tovább',
    activationStep2Eyebrow: '2 / 2. LÉPÉS · SZEMÉLYES BELÉPÉS',
    activationStep2Title: 'Hozza létre személyes kódját és PIN-kódját',
    activationStep2Intro:
      'Válasszon saját személyes partnerkódot és 4 számjegyű PIN-kódot. Őrizze meg őket — minden alkalommal ezekkel lép be a Műhelyembe.',
    personalCodeLabel: 'Személyes partnerkódja (max. 16)',
    personalPinLabel: 'Személyes PIN-kódja (4 számjegy)',
    personalPinConfirmLabel: 'Személyes PIN megerősítése',
    activationSubmitBtn: 'Profil létrehozása és Partner Útlevél megnyitása',
    activationSubmittingBtn: 'Profil létrehozása…',
    activationCancelBtn: 'Mégse',
    accountCreatedReadyTitle: 'Személyes hozzáférése elkészült.',
    accountCreatedReadyBody:
      'Őrizze meg személyes partnerkódját ({code}) és PIN-kódját a későbbi belépésekhez.',
    accountCreatedAutoLoginFailedTitle: 'Partnerfiókja már létrejött.',
    accountCreatedAutoLoginFailedBody:
      'Az automatikus belépés megszakadt. Ne hozza létre újra a fiókot — jelentkezzen be a Műhelyembe a kódjával ({code}) és az új PIN-kódjával.',
    accountCreatedOpenLoginCta: 'Belépés a Műhelyembe',
    accountCreationUnknownTitle: 'Ellenőrizze fiókját újrapróbálás előtt',
    accountCreationUnknownBody:
      'A kapcsolat megszakadt a kérés elküldése után, így a fiókja már létrejöhetett. Először próbáljon belépni a Műhelyembe a választott kóddal ({code}) és PIN-kóddal.',
    accountCreationCheckLoginCta: 'Belépés ellenőrzése',
    returningLoginHint:
      'Lépjen be személyes partnerkódjával és 4 számjegyű PIN-kódjával. Külön felhasználónév nem szükséges.',
    returningHelpTrigger: 'Segítségre van szüksége a kódhoz vagy PIN-kódhoz?',
    returningHelpBody:
      'Ha segítségre van szüksége személyes partnerkódjával vagy PIN-kódjával kapcsolatban, írjon az IDEMO csapatának: office@idemo.group.',
    returningEnteredViaActivationNotice:
      'Ezek az adatok egy meglévő partnerfiókhoz tartoznak — megnyitottuk a Műhelyem felületet.',
    nonRsContainmentTitle: 'Új partnerek regisztrációja — {country}',
    nonRsContainmentBody:
      'Az önálló első partnerregisztrációt {country} esetében átmenetileg közvetlenül az IDEMO csapata intézi az ország-hozzárendelés véglegesítéséig. Új profilhoz írjon az office@idemo.group címre. A meglévő partnerek zavartalanul beléphetnek a Műhelyem felületen.',
    nonRsContainmentReturningCta: 'Már van fiókom · Műhelyem',
    incompletePassportBannerTitle: 'Partner Útlevele még nincs beküldve ellenőrzésre',
    incompletePassportBannerBody:
      'Fejezze be a hiányzó lépéseket, majd küldje be Partner Útlevelét az IDEMO csapatának.',
    changesRequestedBannerTitle: 'Módosítás szükséges a Partner Útlevelében',
    completePassportCta: 'Partner Útlevél befejezése',
    pendingReviewBannerTitle: 'Partner Útlevele ellenőrzés alatt áll',
    pendingReviewBannerBody:
      'Az IDEMO csapata átnézi profilját. Az állapotot bármikor ellenőrizheti itt, a Műhelyemben.',
    passportHeading: 'PARTNER ÚTLEVÉL',
    passportProgressLabel: '{done} / {total} lépés kész',
    step1Title: '1. Alapadatok és elérhetőség',
    step2Title: '2. Szolgáltatások és működési terület',
    step3Title: '3. Bemutatkozás és fénykép',
    step4Title: '4. Ellenőrzés és beküldés',
    stepSavedLabel: 'Mentve',
    stepNeedsAttentionLabel: 'Kiegészítés szükséges',
    stepReadyToSubmitLabel: 'Beküldésre kész',
    stepSubmittedLabel: 'Beküldve ellenőrzésre',
    saveAndContinueCta: 'Mentés és tovább',
    continueLaterCta: 'Folytatás később',
    submitForReviewCta: 'Beküldés ellenőrzésre',
    submittingForReviewCta: 'Beküldés…',
    missingChecklistTitle: 'Beküldés előtt ellenőrizze:',
    missingContactItem: 'Adjon meg telefonszámot vagy e-mail címet az 1. lépésben.',
    missingLanguagesItem: 'Válasszon legalább egy nyelvet a 2. lépésben.',
    missingTransportCapacityItem: 'Válasszon szállítási kapacitást a 2. lépésben.',
    missingCoverageRegionsItem: 'Válasszon legalább egy működési régiót a 2. lépésben.',
    missingBaseRegionItem: 'Válassza ki a kiindulási régióját a 2. lépésben.',
    missingIntroOrPhotoItem: 'Adjon meg rövid bemutatkozást vagy portréfotót a 3. lépésben.',
    missingIntroWordLimitItem: 'Rövidítse bemutatkozását legfeljebb 200 szóra a 3. lépésben.',
    optionalModulesHeading: 'További modulok (opcionális)',
    stateDraftSavedRemote: 'Piszkozat mentve a szerveren.',
    stateDraftSavedLocalOnly:
      'Csak helyben mentve ezen az eszközön (a szerver jelenleg nem elérhető). Az Útlevél még nincs beküldve.',
    stateSubmissionConfirmedLine1: 'Köszönjük.',
    stateSubmissionConfirmedLine2: 'Partner Útlevele sikeresen beküldésre került ellenőrzésre.',
    stateSubmissionConfirmedLine3: 'Az állapotot a Műhelyem felületen ellenőrizheti.',
    stateSubmissionRejectedPrefix: 'A beküldést nem sikerült elfogadni:',
    stateSubmissionUnknownTitle: 'A beküldés állapota még nincs megerősítve',
    stateSubmissionUnknownBody:
      'A kapcsolat megszakadt a kérés elküldése után, ezért a szerver már megkaphatta Útlevelét. Újraküldés előtt ellenőrizze a szerver állapotát.',
    stateSubmissionCheckStatusCta: 'Állapot ellenőrzése a szerveren',
    stateBackendUnavailableTitle: 'A szerver jelenleg nem elérhető',
    stateBackendUnavailableBody:
      'A beküldés nem indult el, mert a szerver nem érhető el. Adatai piszkozatként megmaradtak.',
    openAtelierCta: 'Műhelyem',
    navPassportLabel: 'Partner Útlevél',
    navAtelierLabel: 'Műhelyem',
    navBackToVisitorLabel: 'Vissza a látogatói alkalmazáshoz',
    unsavedChangesConfirm:
      'Nem mentett módosításai vannak a Partner Útlevélben. Kilép mentés nélkül?',
  },
  de: {
    firstTimeTitle: 'Zum ersten Mal hier?',
    firstTimeSubtitle: 'Erstellen Sie Ihr Partnerprofil und Ihren Partner-Pass.',
    firstTimeCta: 'IDEMO-Partner werden',
    returningTitle: 'Bereits IDEMO-Partner?',
    returningSubtitle: 'Zugriff auf Ihr Atelier.',
    returningCta: 'Mein Atelier',
    activationStep1Eyebrow: 'SCHRITT 1 VON 2 · EINLADUNG AKTIVIEREN',
    activationStep1Title: 'IDEMO-Partner werden',
    activationStep1Intro:
      'Geben Sie den Aktivierungscode und die temporäre PIN des IDEMO-Teams ein. Ein Benutzername ist nicht erforderlich. Die Einladungs-PIN der Gemeinschaft ist davon getrennt.',
    activationCodeLabel: 'Aktivierungscode',
    activationPinLabel: 'Temporäre Aktivierungs-PIN',
    activationContinueBtn: 'Weiter',
    activationStep2Eyebrow: 'SCHRITT 2 VON 2 · PERSÖNLICHER ZUGANG',
    activationStep2Title: 'Persönlichen Code und PIN festlegen',
    activationStep2Intro:
      'Wählen Sie Ihren persönlichen Partnercode und Ihre 4-stellige PIN. Bewahren Sie beides auf — Sie nutzen es für jeden Login in Mein Atelier.',
    personalCodeLabel: 'Ihr persönlicher Partnercode (max. 16)',
    personalPinLabel: 'Ihre persönliche PIN (4 Ziffern)',
    personalPinConfirmLabel: 'Persönliche PIN bestätigen',
    activationSubmitBtn: 'Profil erstellen & Partner-Pass öffnen',
    activationSubmittingBtn: 'Profil wird erstellt…',
    activationCancelBtn: 'Abbrechen',
    accountCreatedReadyTitle: 'Ihr persönlicher Zugang ist bereit.',
    accountCreatedReadyBody:
      'Bitte bewahren Sie Ihren Partnercode ({code}) und Ihre PIN für zukünftige Anmeldungen auf.',
    accountCreatedAutoLoginFailedTitle: 'Ihr Partnerkonto wurde bereits erstellt.',
    accountCreatedAutoLoginFailedBody:
      'Die automatische Anmeldung konnte nicht abgeschlossen werden. Erstellen Sie das Konto nicht erneut — melden Sie sich mit Ihrem Code ({code}) und Ihrer neuen PIN an.',
    accountCreatedOpenLoginCta: 'In Mein Atelier anmelden',
    accountCreationUnknownTitle: 'Konto vor erneutem Versuch prüfen',
    accountCreationUnknownBody:
      'Die Verbindung wurde nach dem Senden unterbrochen; Ihr Konto existiert möglicherweise bereits. Versuchen Sie zuerst die Anmeldung mit Ihrem Code ({code}) und Ihrer PIN.',
    accountCreationCheckLoginCta: 'Anmeldung prüfen',
    returningLoginHint:
      'Melden Sie sich mit Ihrem persönlichen Partnercode und Ihrer 4-stelligen PIN an. Kein Benutzername nötig.',
    returningHelpTrigger: 'Hilfe zu Partnercode oder PIN?',
    returningHelpBody:
      'Wenn Sie Unterstützung zu Ihrem persönlichen Partnercode oder Ihrer PIN benötigen, kontaktieren Sie das IDEMO-Team unter office@idemo.group.',
    returningEnteredViaActivationNotice:
      'Diese Zugangsdaten gehören zu einem bestehenden Partnerkonto — weitergeleitet zu Mein Atelier.',
    nonRsContainmentTitle: 'Neuregistrierung für {country}',
    nonRsContainmentBody:
      'Die eigenständige Erstregistrierung für {country} wird vorübergehend direkt über das IDEMO-Team koordiniert, bis die Länderzuordnung abgeschlossen ist. Schreiben Sie für ein neues Profil an office@idemo.group. Bestehende Partner melden sich regulär über Mein Atelier an.',
    nonRsContainmentReturningCta: 'Ich habe bereits ein Konto · Mein Atelier',
    incompletePassportBannerTitle: 'Ihr Partner-Pass wurde noch nicht eingereicht',
    incompletePassportBannerBody:
      'Vervollständigen Sie die offenen Schritte und reichen Sie Ihren Partner-Pass zur Prüfung ein.',
    changesRequestedBannerTitle: 'Änderungen am Partner-Pass angefordert',
    completePassportCta: 'Partner-Pass vervollständigen',
    pendingReviewBannerTitle: 'Ihr Partner-Pass wird geprüft',
    pendingReviewBannerBody:
      'Das IDEMO-Team prüft Ihr Profil. Den aktuellen Status sehen Sie jederzeit in Mein Atelier.',
    passportHeading: 'PARTNER-PASS',
    passportProgressLabel: '{done} von {total} Schritten erledigt',
    step1Title: '1. Basisdaten & Kontakt',
    step2Title: '2. Leistungen & Einsatzgebiet',
    step3Title: '3. Vorstellung & Foto',
    step4Title: '4. Prüfung & Einreichen',
    stepSavedLabel: 'Gespeichert',
    stepNeedsAttentionLabel: 'Noch offen',
    stepReadyToSubmitLabel: 'Bereit zum Einreichen',
    stepSubmittedLabel: 'Zur Prüfung eingereicht',
    saveAndContinueCta: 'Speichern & weiter',
    continueLaterCta: 'Später fortfahren',
    submitForReviewCta: 'Zur Prüfung einreichen',
    submittingForReviewCta: 'Wird eingereicht…',
    missingChecklistTitle: 'Vor dem Einreichen prüfen:',
    missingContactItem: 'Telefonnummer oder E-Mail in Schritt 1 ergänzen.',
    missingLanguagesItem: 'Mindestens eine Arbeitssprache in Schritt 2 wählen.',
    missingTransportCapacityItem: 'Transportkapazität in Schritt 2 auswählen.',
    missingCoverageRegionsItem: 'Mindestens eine Einsatzregion in Schritt 2 wählen.',
    missingBaseRegionItem: 'Basisregion in Schritt 2 auswählen.',
    missingIntroOrPhotoItem: 'Vorstellungstext oder Porträtfoto in Schritt 3 ergänzen.',
    missingIntroWordLimitItem: 'Vorstellung in Schritt 3 auf maximal 200 Wörter kürzen.',
    optionalModulesHeading: 'Zusätzliche Module (optional)',
    stateDraftSavedRemote: 'Entwurf auf dem Server gespeichert.',
    stateDraftSavedLocalOnly:
      'Nur lokal auf diesem Gerät gespeichert (Server derzeit nicht erreichbar). Noch nicht eingereicht.',
    stateSubmissionConfirmedLine1: 'Vielen Dank.',
    stateSubmissionConfirmedLine2: 'Ihr Partner-Pass wurde erfolgreich zur Prüfung eingereicht.',
    stateSubmissionConfirmedLine3: 'Sie können den Status jederzeit in Mein Atelier prüfen.',
    stateSubmissionRejectedPrefix: 'Einreichung nicht akzeptiert:',
    stateSubmissionUnknownTitle: 'Einreichungsstatus noch unbestätigt',
    stateSubmissionUnknownBody:
      'Die Verbindung wurde nach dem Senden unterbrochen; Ihr Pass wurde möglicherweise bereits empfangen. Prüfen Sie zuerst den Status auf dem Server.',
    stateSubmissionCheckStatusCta: 'Status auf Server prüfen',
    stateBackendUnavailableTitle: 'Server derzeit nicht erreichbar',
    stateBackendUnavailableBody:
      'Die Einreichung wurde nicht gestartet, da der Server nicht erreichbar ist. Ihr Entwurf bleibt erhalten.',
    openAtelierCta: 'Mein Atelier',
    navPassportLabel: 'Partner-Pass',
    navAtelierLabel: 'Mein Atelier',
    navBackToVisitorLabel: 'Zurück zur Besucher-App',
    unsavedChangesConfirm:
      'Sie haben ungespeicherte Änderungen im Partner-Pass. Ohne Speichern verlassen?',
  },
  es: {
    firstTimeTitle: '¿Primera vez aquí?',
    firstTimeSubtitle: 'Crea tu perfil de socio y tu Pasaporte.',
    firstTimeCta: 'Convertirse en socio de IDEMO',
    returningTitle: '¿Ya eres socio de IDEMO?',
    returningSubtitle: 'Accede a tu Taller.',
    returningCta: 'Mi Taller',
    activationStep1Eyebrow: 'PASO 1 DE 2 · ACTIVACIÓN DE INVITACIÓN',
    activationStep1Title: 'Convertirse en socio de IDEMO',
    activationStep1Intro:
      'Introduce el código de activación y el PIN temporal enviados por el equipo de IDEMO. No se necesita nombre de usuario. El PIN de invitación de la comunidad es independiente.',
    activationCodeLabel: 'Código de activación',
    activationPinLabel: 'PIN temporal de activación',
    activationContinueBtn: 'Continuar',
    activationStep2Eyebrow: 'PASO 2 DE 2 · ACCESO PERSONAL',
    activationStep2Title: 'Crea tu código personal y PIN',
    activationStep2Intro:
      'Elige tu código personal de socio y un PIN de 4 dígitos. Guárdalos bien: los usarás cada vez que entres en Mi Taller.',
    personalCodeLabel: 'Tu código personal de socio (máx. 16)',
    personalPinLabel: 'Tu PIN personal (4 dígitos)',
    personalPinConfirmLabel: 'Confirmar PIN personal',
    activationSubmitBtn: 'Crear perfil y abrir Pasaporte',
    activationSubmittingBtn: 'Creando perfil…',
    activationCancelBtn: 'Cancelar',
    accountCreatedReadyTitle: 'Tu acceso personal está listo.',
    accountCreatedReadyBody:
      'Guarda tu código personal ({code}) y tu PIN para futuros inicios de sesión en Mi Taller.',
    accountCreatedAutoLoginFailedTitle: 'Tu cuenta de socio ya ha sido creada.',
    accountCreatedAutoLoginFailedBody:
      'No se pudo completar el acceso automático por un problema de conexión. No vuelvas a crear la cuenta: entra en Mi Taller con tu código ({code}) y tu nuevo PIN.',
    accountCreatedOpenLoginCta: 'Entrar a Mi Taller',
    accountCreationUnknownTitle: 'Comprueba tu cuenta antes de reintentar',
    accountCreationUnknownBody:
      'La conexión se interrumpió tras enviar la solicitud, por lo que tu cuenta puede existir ya. Prueba primero a entrar en Mi Taller con el código ({code}) y PIN elegidos.',
    accountCreationCheckLoginCta: 'Comprobar acceso en Mi Taller',
    returningLoginHint:
      'Inicia sesión con tu código personal de socio y tu PIN personal de 4 dígitos. No necesitas nombre de usuario.',
    returningHelpTrigger: '¿Necesitas ayuda con tu código o PIN?',
    returningHelpBody:
      'Si necesitas asistencia con tu código personal de socio o tu PIN, escribe al equipo de IDEMO a office@idemo.group.',
    returningEnteredViaActivationNotice:
      'Estas credenciales corresponden a una cuenta existente — acceso abierto en Mi Taller.',
    nonRsContainmentTitle: 'Registro de nuevos socios para {country}',
    nonRsContainmentBody:
      'El registro inicial para {country} se coordina temporalmente directamente con el equipo de IDEMO mientras finalizamos la asignación de país. Escribe a office@idemo.group para crear un perfil nuevo. Los socios existentes pueden entrar normalmente en Mi Taller.',
    nonRsContainmentReturningCta: 'Ya tengo cuenta · Mi Taller',
    incompletePassportBannerTitle: 'Tu Pasaporte de Socio aún no se ha enviado',
    incompletePassportBannerBody:
      'Completa los pasos pendientes y envía tu Pasaporte a revisión editorial.',
    changesRequestedBannerTitle: 'El equipo solicitó ajustes en tu Pasaporte',
    completePassportCta: 'Completar Pasaporte de Socio',
    pendingReviewBannerTitle: 'Tu Pasaporte de Socio está en revisión',
    pendingReviewBannerBody:
      'El equipo de IDEMO está revisando tu perfil. Puedes consultar el estado en cualquier momento en Mi Taller.',
    passportHeading: 'PASAPORTE DE SOCIO',
    passportProgressLabel: '{done} de {total} pasos completados',
    step1Title: '1. Datos básicos y contacto',
    step2Title: '2. Servicios y zona de trabajo',
    step3Title: '3. Presentación y fotografía',
    step4Title: '4. Revisión y envío',
    stepSavedLabel: 'Guardado',
    stepNeedsAttentionLabel: 'Pendiente',
    stepReadyToSubmitLabel: 'Listo para enviar',
    stepSubmittedLabel: 'Enviado a revisión',
    saveAndContinueCta: 'Guardar y continuar',
    continueLaterCta: 'Continuar más tarde',
    submitForReviewCta: 'Enviar a revisión',
    submittingForReviewCta: 'Enviando…',
    missingChecklistTitle: 'Revisa estos puntos antes de enviar:',
    missingContactItem: 'Añade teléfono o correo en el paso 1.',
    missingLanguagesItem: 'Selecciona al menos un idioma en el paso 2.',
    missingTransportCapacityItem: 'Selecciona la capacidad de transporte en el paso 2.',
    missingCoverageRegionsItem: 'Selecciona al menos una región en el paso 2.',
    missingBaseRegionItem: 'Selecciona tu región base en el paso 2.',
    missingIntroOrPhotoItem: 'Añade tu presentación o fotografía en el paso 3.',
    missingIntroWordLimitItem: 'Reduce tu presentación a 200 palabras o menos en el paso 3.',
    optionalModulesHeading: 'Módulos adicionales (opcional)',
    stateDraftSavedRemote: 'Borrador guardado en el servidor.',
    stateDraftSavedLocalOnly:
      'Guardado solo localmente en este dispositivo (servidor no disponible). Tu Pasaporte aún no ha sido enviado.',
    stateSubmissionConfirmedLine1: 'Gracias.',
    stateSubmissionConfirmedLine2: 'Tu Pasaporte de Socio se ha enviado correctamente a revisión.',
    stateSubmissionConfirmedLine3: 'Puedes consultar el estado en Mi Taller.',
    stateSubmissionRejectedPrefix: 'No se pudo aceptar el envío:',
    stateSubmissionUnknownTitle: 'Estado del envío aún sin confirmar',
    stateSubmissionUnknownBody:
      'La conexión se interrumpió tras enviar la solicitud, por lo que el servidor puede haber recibido tu Pasaporte. Comprueba el estado en el servidor antes de reintentar.',
    stateSubmissionCheckStatusCta: 'Comprobar estado en el servidor',
    stateBackendUnavailableTitle: 'Servidor no disponible actualmente',
    stateBackendUnavailableBody:
      'No se inició el envío porque el servidor no está disponible. Tus datos siguen en borrador.',
    openAtelierCta: 'Mi Taller',
    navPassportLabel: 'Pasaporte de Socio',
    navAtelierLabel: 'Mi Taller',
    navBackToVisitorLabel: 'Volver a la app de visitantes',
    unsavedChangesConfirm:
      'Tienes cambios sin guardar en tu Pasaporte de Socio. ¿Salir sin guardar?',
  },
  ru: {
    firstTimeTitle: 'Вы здесь впервые?',
    firstTimeSubtitle: 'Создайте профиль и Паспорт партнёра.',
    firstTimeCta: 'Стать партнёром IDEMO',
    returningTitle: 'Вы уже партнёр IDEMO?',
    returningSubtitle: 'Войдите в Мою мастерскую.',
    returningCta: 'Моя мастерская',
    activationStep1Eyebrow: 'ШАГ 1 ИЗ 2 · АКТИВАЦИЯ ПРИГЛАШЕНИЯ',
    activationStep1Title: 'Стать партнёром IDEMO',
    activationStep1Intro:
      'Введите код активации и временный PIN от команды IDEMO. Отдельное имя пользователя не требуется. Пригласительный PIN сообщества используется отдельно.',
    activationCodeLabel: 'Код активации',
    activationPinLabel: 'Временный PIN активации',
    activationContinueBtn: 'Продолжить',
    activationStep2Eyebrow: 'ШАГ 2 ИЗ 2 · ЛИЧНЫЙ ДОСТУП',
    activationStep2Title: 'Создайте личный код и PIN',
    activationStep2Intro:
      'Выберите личный код партнёра и 4-значный PIN. Сохраните их — они понадобятся для всех будущих входов в Мою мастерскую.',
    personalCodeLabel: 'Ваш личный код партнёра (макс. 16)',
    personalPinLabel: 'Ваш личный PIN (4 цифры)',
    personalPinConfirmLabel: 'Подтвердите личный PIN',
    activationSubmitBtn: 'Создать профиль и открыть Паспорт',
    activationSubmittingBtn: 'Создание профиля…',
    activationCancelBtn: 'Отмена',
    accountCreatedReadyTitle: 'Ваш личный доступ готов.',
    accountCreatedReadyBody:
      'Сохраните личный код ({code}) и PIN для будущих входов в Мою мастерскую.',
    accountCreatedAutoLoginFailedTitle: 'Ваш аккаунт партнёра уже создан.',
    accountCreatedAutoLoginFailedBody:
      'Автоматический вход не завершился из-за сбоя связи. Не создавайте аккаунт повторно — войдите в Мою мастерскую с вашим кодом ({code}) и новым PIN.',
    accountCreatedOpenLoginCta: 'Войти в Мою мастерскую',
    accountCreationUnknownTitle: 'Проверьте статус перед повтором',
    accountCreationUnknownBody:
      'Связь прервалась после отправки запроса, поэтому аккаунт уже может быть создан. Сначала попробуйте войти в Мою мастерскую с выбранным кодом ({code}) и PIN.',
    accountCreationCheckLoginCta: 'Проверить вход в Мою мастерскую',
    returningLoginHint:
      'Войдите с личным кодом партнёра и 4-значным PIN. Отдельное имя пользователя не нужно.',
    returningHelpTrigger: 'Нужна помощь с кодом или PIN?',
    returningHelpBody:
      'Если вам нужна помощь с личным кодом партнёра или PIN, свяжитесь с командой IDEMO: office@idemo.group.',
    returningEnteredViaActivationNotice:
      'Эти данные относятся к действующему аккаунту — открыта Моя мастерская.',
    nonRsContainmentTitle: 'Регистрация новых партнёров — {country}',
    nonRsContainmentBody:
      'Самостоятельная первичная регистрация для {country} временно координируется напрямую командой IDEMO до завершения настройки привязки страны. Напишите на office@idemo.group для создания профиля. Действующие партнёры входят в Мою мастерскую в обычном режиме.',
    nonRsContainmentReturningCta: 'У меня уже есть аккаунт · Моя мастерская',
    incompletePassportBannerTitle: 'Ваш Паспорт партнёра ещё не отправлен на проверку',
    incompletePassportBannerBody:
      'Завершите оставшиеся шаги и отправьте Паспорт на редакционную проверку.',
    changesRequestedBannerTitle: 'Требуются правки в Паспорте партнёра',
    completePassportCta: 'Завершить Паспорт партнёра',
    pendingReviewBannerTitle: 'Ваш Паспорт партнёра на проверке',
    pendingReviewBannerBody:
      'Команда IDEMO проверяет ваш профиль. Вы можете проверить статус в любой момент в Моей мастерской.',
    passportHeading: 'ПАСПОРТ ПАРТНЁРА',
    passportProgressLabel: 'Завершено {done} из {total} шагов',
    step1Title: '1. Основные данные и контакты',
    step2Title: '2. Услуги и регион работы',
    step3Title: '3. Представление и фотография',
    step4Title: '4. Проверка и отправка',
    stepSavedLabel: 'Сохранено',
    stepNeedsAttentionLabel: 'Нужно заполнить',
    stepReadyToSubmitLabel: 'Готово к отправке',
    stepSubmittedLabel: 'Отправлено на проверку',
    saveAndContinueCta: 'Сохранить и продолжить',
    continueLaterCta: 'Продолжить позже',
    submitForReviewCta: 'Отправить на проверку',
    submittingForReviewCta: 'Отправка…',
    missingChecklistTitle: 'Проверьте перед отправкой:',
    missingContactItem: 'Укажите телефон или e-mail на шаге 1.',
    missingLanguagesItem: 'Выберите хотя бы один язык на шаге 2.',
    missingTransportCapacityItem: 'Выберите вместимость транспорта на шаге 2.',
    missingCoverageRegionsItem: 'Выберите хотя бы один регион на шаге 2.',
    missingBaseRegionItem: 'Выберите базовый регион на шаге 2.',
    missingIntroOrPhotoItem: 'Добавьте описание или портретное фото на шаге 3.',
    missingIntroWordLimitItem: 'Сократите описание до 200 слов или меньше на шаге 3.',
    optionalModulesHeading: 'Дополнительные модули (опционально)',
    stateDraftSavedRemote: 'Черновик сохранён на сервере.',
    stateDraftSavedLocalOnly:
      'Сохранено только локально на устройстве (сервер сейчас недоступен). Паспорт ещё не отправлен на проверку.',
    stateSubmissionConfirmedLine1: 'Спасибо.',
    stateSubmissionConfirmedLine2: 'Ваш Паспорт партнёра успешно отправлен на проверку.',
    stateSubmissionConfirmedLine3: 'Вы можете проверить статус в Моей мастерской.',
    stateSubmissionRejectedPrefix: 'Отправка не принята:',
    stateSubmissionUnknownTitle: 'Статус отправки ещё не подтверждён',
    stateSubmissionUnknownBody:
      'Связь прервалась после отправки запроса — возможно, сервер уже получил ваш Паспорт. Проверьте статус на сервере перед повторной отправкой.',
    stateSubmissionCheckStatusCta: 'Проверить статус на сервере',
    stateBackendUnavailableTitle: 'Сервер временно недоступен',
    stateBackendUnavailableBody:
      'Отправка не выполнена, так как сервер недоступен. Ваши данные сохранены как черновик.',
    openAtelierCta: 'Моя мастерская',
    navPassportLabel: 'Паспорт партнёра',
    navAtelierLabel: 'Моя мастерская',
    navBackToVisitorLabel: 'Вернуться в приложение для гостей',
    unsavedChangesConfirm:
      'В Паспорте партнёра есть несохранённые изменения. Выйти без сохранения?',
  },
  zh: {
    firstTimeTitle: '首次来到这里？',
    firstTimeSubtitle: '创建您的合作伙伴资料与护照。',
    firstTimeCta: '成为 IDEMO 合作伙伴',
    returningTitle: '已经是 IDEMO 合作伙伴？',
    returningSubtitle: '进入您的工作室。',
    returningCta: '我的工作室',
    activationStep1Eyebrow: '第 1 / 2 步 · 邀请激活',
    activationStep1Title: '成为 IDEMO 合作伙伴',
    activationStep1Intro:
      '请输入 IDEMO 团队提供的激活代码和临时 PIN 码。无需单独用户名。社区邀请 PIN 码与此激活信息不同。',
    activationCodeLabel: '激活代码',
    activationPinLabel: '临时激活 PIN 码',
    activationContinueBtn: '继续',
    activationStep2Eyebrow: '第 2 / 2 步 · 个人访问',
    activationStep2Title: '创建您的个人代码与 PIN 码',
    activationStep2Intro:
      '请设置您的个人合作伙伴代码和 4 位 PIN 码并妥善保存，以后每次登录“我的工作室”都将使用它们。',
    personalCodeLabel: '您的个人合作伙伴代码（最多 16 位）',
    personalPinLabel: '您的个人 PIN 码（4 位数字）',
    personalPinConfirmLabel: '确认个人 PIN 码',
    activationSubmitBtn: '创建资料并打开合作伙伴护照',
    activationSubmittingBtn: '正在创建资料…',
    activationCancelBtn: '取消',
    accountCreatedReadyTitle: '您的个人访问已准备就绪。',
    accountCreatedReadyBody: '请妥善保存您的个人代码（{code}）与 PIN 码，用于日后登录“我的工作室”。',
    accountCreatedAutoLoginFailedTitle: '您的合作伙伴账号已创建成功。',
    accountCreatedAutoLoginFailedBody:
      '由于网络原因未能自动登录。请勿重复创建账号，请直接使用您的代码（{code}）与新 PIN 码登录“我的工作室”。',
    accountCreatedOpenLoginCta: '登录我的工作室',
    accountCreationUnknownTitle: '重试前请先核实账号状态',
    accountCreationUnknownBody:
      '发送请求后连接中断，您的账号可能已创建成功。请先尝试使用您设置的代码（{code}）与 PIN 码登录“我的工作室”。',
    accountCreationCheckLoginCta: '尝试登录我的工作室',
    returningLoginHint: '请使用您的个人合作伙伴代码和 4 位个人 PIN 码登录，无需单独用户名。',
    returningHelpTrigger: '需要关于代码或 PIN 码的协助？',
    returningHelpBody: '如需关于个人合作伙伴代码或 PIN 码的协助，请联系 IDEMO 团队：office@idemo.group。',
    returningEnteredViaActivationNotice: '这些凭据属于已有合作伙伴账号，已为您进入“我的工作室”。',
    nonRsContainmentTitle: '{country} 新合作伙伴注册',
    nonRsContainmentBody:
      '在国家归属配置完成前，{country} 的首次合作伙伴注册暂由 IDEMO 团队直接协助办理。请联系 office@idemo.group 创建新资料。现有合作伙伴可正常通过“我的工作室”登录。',
    nonRsContainmentReturningCta: '我已有账号 · 我的工作室',
    incompletePassportBannerTitle: '您的合作伙伴护照尚未提交审核',
    incompletePassportBannerBody: '请完成剩余步骤并提交给 IDEMO 团队审核。',
    changesRequestedBannerTitle: 'IDEMO 团队请您更新护照信息',
    completePassportCta: '完善合作伙伴护照',
    pendingReviewBannerTitle: '您的合作伙伴护照正在审核中',
    pendingReviewBannerBody: 'IDEMO 团队正在审核您的资料。您随时可在“我的工作室”查看进度。',
    passportHeading: '合作伙伴护照',
    passportProgressLabel: '已完成 {done} / {total} 步',
    step1Title: '1. 基本信息与联系方式',
    step2Title: '2. 服务内容与覆盖区域',
    step3Title: '3. 个人介绍与照片',
    step4Title: '4. 核对并提交审核',
    stepSavedLabel: '已保存',
    stepNeedsAttentionLabel: '待补充',
    stepReadyToSubmitLabel: '可以提交',
    stepSubmittedLabel: '已提交审核',
    saveAndContinueCta: '保存并继续',
    continueLaterCta: '稍后继续',
    submitForReviewCta: '提交审核',
    submittingForReviewCta: '正在提交…',
    missingChecklistTitle: '提交前请核对以下项目：',
    missingContactItem: '请在第 1 步填写电话或电子邮箱。',
    missingLanguagesItem: '请在第 2 步至少选择一种工作语言。',
    missingTransportCapacityItem: '请在第 2 步选择交通载客能力。',
    missingCoverageRegionsItem: '请在第 2 步至少选择一个服务区域。',
    missingBaseRegionItem: '请在第 2 步选择您的常驻区域。',
    missingIntroOrPhotoItem: '请在第 3 步添加个人介绍或头像照片。',
    missingIntroWordLimitItem: '请在第 3 步将个人介绍控制在 200 词以内。',
    optionalModulesHeading: '附加模块（选填）',
    stateDraftSavedRemote: '草稿已保存至服务器。',
    stateDraftSavedLocalOnly: '仅保存在本机（服务器暂不可用）。您的护照尚未提交审核。',
    stateSubmissionConfirmedLine1: '谢谢您。',
    stateSubmissionConfirmedLine2: '您的合作伙伴护照已成功提交审核。',
    stateSubmissionConfirmedLine3: '您可以在“我的工作室”查看审核状态。',
    stateSubmissionRejectedPrefix: '提交未被接受：',
    stateSubmissionUnknownTitle: '提交状态尚未确认',
    stateSubmissionUnknownBody:
      '发送请求后连接中断，服务器可能已收到您的护照。请在重新提交前先查询服务器状态。',
    stateSubmissionCheckStatusCta: '查询服务器状态',
    stateBackendUnavailableTitle: '服务器暂不可用',
    stateBackendUnavailableBody: '由于无法连接服务器，提交未启动。您的资料仍保存为草稿。',
    openAtelierCta: '我的工作室',
    navPassportLabel: '合作伙伴护照',
    navAtelierLabel: '我的工作室',
    navBackToVisitorLabel: '返回游客应用',
    unsavedChangesConfirm: '您的合作伙伴护照有未保存的更改，确定不保存离开吗？',
  },
};

export function getPartnerOnboardingCopy(lang?: string | null): PartnerOnboardingCopyBundle {
  return ONBOARDING_COPY_BY_LANG[resolveAtelierLang(lang)];
}

