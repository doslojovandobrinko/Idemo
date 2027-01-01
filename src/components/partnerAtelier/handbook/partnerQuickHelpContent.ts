/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Handbook — 7-Language Contextual Quick Help Content
 *
 * Covers ALL 4 existing onboarding topics + 6 authenticated Atelier workflows.
 * Every topic maps directly to its corresponding Partner Handbook chapter
 * (`page_01`–`page_12`) when the partner selects "All topics".
 *
 * Strictly preserves Governance Version 1.3, Principle 41, verified operational
 * limits (200-word intro, 5 MB photo, max 3 proposals, 30-minute window, 12
 * priority slots, zero pre-confirmation WhatsApp/Viber contact sharing), and
 * neutral assistance wording.
 */

import type { HandbookLang, HandbookPageId } from './partnerHandbookContent';
import { PARTNER_ASSISTANCE_EMAIL } from '../../../lib/partnerOnboardingState';

export type PartnerQuickHelpTopicId =
  // 4 Onboarding topics (preserved from PartnerOnboardingGuideModal)
  | 'community_pin'
  | 'first_time_activation'
  | 'returning_login'
  | 'passport_steps'
  // 6 Authenticated Atelier workflow topics
  | 'passport_overview'
  | 'credentials_media'
  | 'propose_recommendation'
  | 'private_openings'
  | 'open_requests'
  | 'proposals_handshake';

export type PartnerLifecycleGuidanceState =
  | 'candidate'
  | 'unverified'
  | 'verified'
  | 'inactive'
  | 'suspended';

export interface PartnerQuickHelpTopic {
  id: PartnerQuickHelpTopicId;
  targetPageId: HandbookPageId;
  title: string;
  benefit: string;
  items: readonly [string, string, string];
  note?: string;
  noteTone?: 'neutral' | 'warning';
}

export interface PartnerQuickHelpUi {
  kicker: string;
  gotIt: string;
  allTopics: string;
  closeAria: string;
  openHandbook: string;
  viewScreenshot: string;
  hideScreenshot: string;
  enlargeScreenshot: string;
  returnToAtelier: string;
  prevLabel: string;
  nextLabel: string;
  contentsTitle: string;
  contentsSubtitle: string;
  lifecycleNotes: Record<PartnerLifecycleGuidanceState, string>;
}

export const PARTNER_QUICK_HELP_UI: Record<HandbookLang, PartnerQuickHelpUi> = {
  en: {
    kicker: 'PARTNER HANDBOOK',
    gotIt: 'Got it',
    allTopics: 'All topics',
    closeAria: 'Close help',
    openHandbook: 'Partner Handbook',
    viewScreenshot: 'View screen reference',
    hideScreenshot: 'Hide screen reference',
    enlargeScreenshot: 'Tap image to enlarge',
    returnToAtelier: 'Return to Atelier',
    prevLabel: 'Back',
    nextLabel: 'Next',
    contentsTitle: "The Partner's Handbook",
    contentsSubtitle: '12 concise chapters for your Atelier workflow.',
    lifecycleNotes: {
      candidate: 'Your profile is currently a candidate draft. Complete your Passport and submit it for IDEMO team review.',
      unverified: 'Your profile is registered and awaiting verification. Routing and Private Openings unlock only after approval.',
      verified: 'Your verified Partner profile is eligible for assigned requests and proposals according to your service area.',
      inactive: 'Your profile is currently inactive and paused from new visitor requests.',
      suspended: 'Your profile is currently suspended. Contact the IDEMO team before taking new requests.',
    },
  },
  sr: {
    kicker: 'PARTNERSKI PRIRUČNIK',
    gotIt: 'Razumem',
    allTopics: 'Sve teme',
    closeAria: 'Zatvori pomoć',
    openHandbook: 'Partnerski priručnik',
    viewScreenshot: 'Prikaži primer ekrana',
    hideScreenshot: 'Sakrij primer ekrana',
    enlargeScreenshot: 'Dodirnite sliku za uvećanje',
    returnToAtelier: 'Nazad u radionicu',
    prevLabel: 'Nazad',
    nextLabel: 'Dalje',
    contentsTitle: 'Partnerski priručnik',
    contentsSubtitle: '12 kratkih poglavlja za rad u vašoj radionici.',
    lifecycleNotes: {
      candidate: 'Vaš profil je trenutno u pripremi. Popunite Pasoš i pošaljite ga na pregled IDEMO timu.',
      unverified: 'Vaš profil je registrovan i čeka proveru. Upiti i Privatna otvaranja dostupni su tek nakon odobrenja.',
      verified: 'Vaš provereni profil prima upite i ponude u skladu sa vašim područjem rada.',
      inactive: 'Vaš profil je trenutno neaktivan i pauziran za nove upite posetilaca.',
      suspended: 'Vaš profil je trenutno suspendovan. Obratite se IDEMO timu pre prihvatanja novih upita.',
    },
  },
  de: {
    kicker: 'PARTNER-HANDBUCH',
    gotIt: 'Verstanden',
    allTopics: 'Alle Themen',
    closeAria: 'Hilfe schließen',
    openHandbook: 'Partner-Handbuch',
    viewScreenshot: 'Bildschirmreferenz anzeigen',
    hideScreenshot: 'Bildschirmreferenz ausblenden',
    enlargeScreenshot: 'Bild zum Vergrößern antippen',
    returnToAtelier: 'Zurück zum Atelier',
    prevLabel: 'Zurück',
    nextLabel: 'Weiter',
    contentsTitle: 'Partner-Handbuch',
    contentsSubtitle: '12 kompakte Kapitel für Ihren Atelier-Alltag.',
    lifecycleNotes: {
      candidate: 'Ihr Profil ist derzeit ein Entwurf. Füllen Sie den Passport aus und reichen Sie ihn zur Prüfung ein.',
      unverified: 'Ihr Profil wartet auf die Freigabe. Anfragen und Private Öffnungen sind erst nach Prüfung verfügbar.',
      verified: 'Ihr geprüfter Partner-Account kann Anfragen passend zu Ihrem Einsatzgebiet beantworten.',
      inactive: 'Ihr Profil ist derzeit inaktiv und für neue Anfragen pausiert.',
      suspended: 'Ihr Profil ist derzeit gesperrt. Wenden Sie sich bei Fragen an das IDEMO-Team.',
    },
  },
  es: {
    kicker: 'MANUAL DEL SOCIO',
    gotIt: 'Entendido',
    allTopics: 'Todos los temas',
    closeAria: 'Cerrar ayuda',
    openHandbook: 'Manual del Socio',
    viewScreenshot: 'Ver referencia de pantalla',
    hideScreenshot: 'Ocultar referencia',
    enlargeScreenshot: 'Toca la imagen para ampliar',
    returnToAtelier: 'Volver al Atelier',
    prevLabel: 'Atrás',
    nextLabel: 'Siguiente',
    contentsTitle: 'Manual del Socio',
    contentsSubtitle: '12 capítulos breves para tu trabajo en el Atelier.',
    lifecycleNotes: {
      candidate: 'Tu perfil es un borrador. Completa tu Pasaporte y envíalo a revisión del equipo IDEMO.',
      unverified: 'Tu perfil está pendiente de verificación. Las solicitudes y Aperturas Privadas se activan tras la aprobación.',
      verified: 'Tu perfil verificado puede recibir solicitudes y enviar propuestas según tu zona.',
      inactive: 'Tu perfil está inactivo y en pausa para nuevas solicitudes.',
      suspended: 'Tu perfil está suspendido. Contacta con el equipo IDEMO antes de gestionar solicitudes.',
    },
  },
  hu: {
    kicker: 'PARTNER KÉZIKÖNYV',
    gotIt: 'Rendben',
    allTopics: 'Minden téma',
    closeAria: 'Súgó bezárása',
    openHandbook: 'Partner Kézikönyv',
    viewScreenshot: 'Képernyőminta megtekintése',
    hideScreenshot: 'Képernyőminta elrejtése',
    enlargeScreenshot: 'Érintse meg a képet a nagyításhoz',
    returnToAtelier: 'Vissza az Atelier-be',
    prevLabel: 'Vissza',
    nextLabel: 'Tovább',
    contentsTitle: 'Partner Kézikönyv',
    contentsSubtitle: '12 rövid fejezet a mindennapi munkához.',
    lifecycleNotes: {
      candidate: 'Profilja jelenleg piszkozat. Töltse ki az Útlevelet, és küldje be az IDEMO csapatának.',
      unverified: 'Profilja ellenőrzésre vár. A megkeresések és Privát megnyitások jóváhagyás után aktiválódnak.',
      verified: 'Ellenőrzött profilja jogosult megkeresések és ajánlatok fogadására a választott területen.',
      inactive: 'Profilja jelenleg inaktív, az új megkeresések szünetelnek.',
      suspended: 'Profilja jelenleg fel van függesztve. Vegye fel a kapcsolatot az IDEMO csapatával.',
    },
  },
  ru: {
    kicker: 'СПРАВОЧНИК ПАРТНЁРА',
    gotIt: 'Понятно',
    allTopics: 'Все темы',
    closeAria: 'Закрыть справку',
    openHandbook: 'Справочник партнёра',
    viewScreenshot: 'Показать пример экрана',
    hideScreenshot: 'Скрыть пример экрана',
    enlargeScreenshot: 'Нажмите на изображение для увеличения',
    returnToAtelier: 'Вернуться в Ателье',
    prevLabel: 'Назад',
    nextLabel: 'Далее',
    contentsTitle: 'Справочник партнёра',
    contentsSubtitle: '12 кратких глав для работы в Ателье.',
    lifecycleNotes: {
      candidate: 'Ваш профиль пока черновик. Заполните Паспорт и отправьте его на проверку команде IDEMO.',
      unverified: 'Ваш профиль ожидает проверки. Запросы и Частные открытия станут доступны после одобрения.',
      verified: 'Ваш подтверждённый профиль может получать запросы и отправлять предложения в вашем регионе.',
      inactive: 'Ваш профиль сейчас неактивен — новые запросы приостановлены.',
      suspended: 'Ваш профиль временно приостановлен. Свяжитесь с командой IDEMO.',
    },
  },
  zh: {
    kicker: '伙伴手册',
    gotIt: '知道了',
    allTopics: '全部主题',
    closeAria: '关闭帮助',
    openHandbook: '伙伴手册',
    viewScreenshot: '查看界面参考图',
    hideScreenshot: '隐藏参考图',
    enlargeScreenshot: '点击图片放大查看',
    returnToAtelier: '返回工作室',
    prevLabel: '上一页',
    nextLabel: '下一页',
    contentsTitle: '伙伴手册',
    contentsSubtitle: '12 个简明章节，覆盖全部工作室流程。',
    lifecycleNotes: {
      candidate: '您的资料目前为草稿状态。请完善护照信息并提交审核。',
      unverified: '您的资料已登记，正在等待审核。审核通过后方可接收请求与开放私人时段。',
      verified: '您的已认证资料可按服务区域接收游客请求并提交方案。',
      inactive: '您的资料当前未启用，已暂停接收新请求。',
      suspended: '您的资料当前已被暂停，请联系 IDEMO 团队确认。',
    },
  },
};

export const PARTNER_QUICK_HELP_TOPICS: Record<
  HandbookLang,
  Record<PartnerQuickHelpTopicId, PartnerQuickHelpTopic>
> = {
  en: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'Community invitation PIN',
      benefit: 'Opens the Partner Community for this country.',
      items: [
        'Use the invitation PIN shared by the IDEMO team for this destination.',
        'It is not your personal sign-in PIN for My Atelier.',
        'Create your own code and 4-digit PIN after selecting “Become an IDEMO Partner”.',
      ],
      note: `Need help with your invitation PIN? Contact ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'First-time activation',
      benefit: 'Set up your personal Atelier access in two steps.',
      items: [
        'No separate username or email password is required.',
        'Enter the activation details shared by the IDEMO team first.',
        'Choose your own partner code and 4-digit PIN for future sign-ins.',
      ],
      note: `For activation assistance, write to ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Returning Partner sign-in',
      benefit: 'Return directly to your saved Passport and requests.',
      items: [
        'Enter your personal partner code and 4-digit PIN.',
        'The shared Community invitation PIN does not open My Atelier.',
        'First time here? Choose “Become an IDEMO Partner” instead.',
      ],
      note: `Forgot your code or PIN? Contact ${PARTNER_ASSISTANCE_EMAIL} for verification.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Partner Passport overview',
      benefit: 'Travellers read this introduction before confirming you.',
      items: [
        'Fill in contact details, languages, transport and service area.',
        'Save progress anytime and continue later in My Atelier.',
        'Submit for review when ready — activation requires IDEMO approval.',
      ],
      note: `For Passport support, contact ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Completing your Passport',
      benefit: 'Keep every field accurate so visitors can trust your profile.',
      items: [
        'Complete credentials, languages, transport and service regions.',
        'Select your expertise and up to 12 priority slots.',
        'Save draft edits anytime; submit when ready for human review.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Photo & introduction',
      benefit: 'Your personal introduction shapes first impressions.',
      items: [
        'Write a clear introduction in up to 200 words.',
        'Upload a clear portrait photo (maximum 5 MB).',
        'Add licence and tax details truthfully for team review.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Propose a recommendation',
      benefit: 'Suggest remarkable local places for editorial review.',
      items: [
        'Share accurate location details and why visitors will value it.',
        'Avoid promotional wording; keep notes factual and calm.',
        'Submitted ideas stay drafts until reviewed by curators.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Private Openings',
      benefit: 'Offer real upcoming availability from your hospitality venue.',
      items: [
        'Include dates, capacity, inclusions and honest availability.',
        'Keep updates current so travellers never see expired offers.',
        'Private Openings require an approved, verified Partner profile.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Open Requests Board',
      benefit: 'Respond quickly to traveller requests matching your area.',
      items: [
        'Read all guest details — timing, party size, mobility and budget.',
        'Assigned inquiries have a 30-minute response window.',
        'Up to 3 proposals may appear together on the Open Requests Board.',
      ],
      note: 'Do not include phone numbers, emails, WhatsApp or Viber before visitor confirmation.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Proposals & confirmation',
      benefit: 'Arrangements lock only after explicit visitor confirmation.',
      items: [
        'Send a clear proposal with timing, scope and honest pricing.',
        'Wait for the traveller to review your Passport and confirm.',
        'Direct contact unlocks once confirmed — acknowledge to clear your alert.',
      ],
      note: 'Never share WhatsApp, Viber, phone or email inside a proposal before confirmation.',
      noteTone: 'warning',
    },
  },
  sr: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'Pozivni PIN za zajednicu',
      benefit: 'Otvara IDEMO zajednicu partnera za ovu zemlju.',
      items: [
        'Unesite pozivni PIN koji ste dobili od IDEMO tima.',
        'Pozivni PIN nije vaša lična lozinka za Moju radionicu.',
        'Lični kod i četvorocifreni PIN birate nakon „Postanite IDEMO partner“.',
      ],
      note: `Ako vam je potrebna pomoć oko pozivnog PIN-a, pišite na ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'Prva aktivacija naloga',
      benefit: 'Kreirajte lični pristup u dva jednostavna koraka.',
      items: [
        'Korisničko ime ili lozinka putem e-pošte nisu potrebni.',
        'Prvo unesite aktivacione podatke iz IDEMO poziva.',
        'Zatim izaberite svoj partnerski kod i četvorocifreni PIN.',
      ],
      note: `Za pomoć oko aktivacije obratite se na ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Prijava postojećih partnera',
      benefit: 'Vratite se direktno na svoj sačuvani Pasoš i upite.',
      items: [
        'Koristite svoj lični partnerski kod i četvorocifreni PIN.',
        'Zajednički pozivni PIN ne služi za prijavu u Moju radionicu.',
        'Ako ste prvi put ovde, izaberite „Postanite IDEMO partner“.',
      ],
      note: `Zaboravili ste kod ili PIN? Pišite na ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Partnerski pasoš',
      benefit: 'Posetioci čitaju vaše predstavljanje pre potvrde saradnje.',
      items: [
        'Popunite kontakte, jezike, prevoz i područje rada.',
        'Izmene možete sačuvati u bilo kom trenutku i nastaviti kasnije.',
        'Pošaljite na pregled — profil se aktivira tek nakon odobrenja tima.',
      ],
      note: `Podrška za pasoš: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Popunjavanje Pasoša',
      benefit: 'Tačni podaci grade poverenje pre svakog dogovora.',
      items: [
        'Popunite licence, jezike, prevoz i regije koje pokrivate.',
        'Izaberite oblasti stručnosti i do 12 prioritetnih mesta.',
        'Sačuvajte nacrt kad god želite; pošaljite kad je spreman.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Fotografija i predstavljanje',
      benefit: 'Vaše lično predstavljanje ostavlja prvi utisak.',
      items: [
        'Napišite jasno predstavljanje do 200 reči.',
        'Dodajte jasnu portretnu fotografiju (najviše 5 MB).',
        'Unesite tačne podatke o licenci i porezu za proveru.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Predložite preporuku',
      benefit: 'Podelite autentična lokalna mesta sa kustosima.',
      items: [
        'Navedite tačnu lokaciju i razlog zašto je mesto posebno.',
        'Koristite smiren, činjeničan ton bez reklame.',
        'Predlozi ostaju nacrti dok ih kustosi ne pregledaju.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Privatna otvaranja',
      benefit: 'Objavite stvarnu dostupnost vaše ponude ili prostora.',
      items: [
        'Navedite datume, kapacitet i tačne detalje ponude.',
        'Redovno ažurirajte termine da posetioci vide samo aktuelno.',
        'Privatna otvaranja su dostupna samo proverenim partnerima.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Tabla otvorenih upita',
      benefit: 'Brzo odgovorite na zahteve u vašem području.',
      items: [
        'Proverite vreme, broj gostiju, kretanje i budžet gosta.',
        'Dodeljeni upiti imaju rok odgovora od 30 minuta.',
        'Na tabli se može prikazati najviše 3 predloga po upitu.',
      ],
      note: 'Ne unosite telefon, e-poštu, WhatsApp ili Viber pre potvrde posetioca.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Ponude i potvrda',
      benefit: 'Dogovor se zaključava tek kada ga posetilac potvrdi.',
      items: [
        'Pošaljite jasnu ponudu sa terminom, obimom i cenom.',
        'Sačekajte da posetilac pročita vaš Pasoš i potvrdi izbor.',
        'Direktan kontakt se otključava posle potvrde — potvrdite prijem.',
      ],
      note: 'Nikada ne delite WhatsApp, Viber, telefon ili e-poštu pre potvrde.',
      noteTone: 'warning',
    },
  },
  de: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'Einladungs-PIN',
      benefit: 'Öffnet die Partner-Community für dieses Land.',
      items: [
        'Geben Sie die Einladungs-PIN vom IDEMO-Team ein.',
        'Sie ersetzt nicht Ihre persönliche Atelier-PIN.',
        'Eigenen Code und 4-stellige PIN wählen Sie nach dem Klick auf Registrieren.',
      ],
      note: `Hilfe zur Einladungs-PIN: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'Erste Aktivierung',
      benefit: 'Richten Sie Ihren Zugang in zwei Schritten ein.',
      items: [
        'Kein zusätzliches E-Mail-Passwort erforderlich.',
        'Geben Sie zuerst die Aktivierungsdaten von IDEMO ein.',
        'Wählen Sie dann Ihren persönlichen Code und Ihre 4-stellige PIN.',
      ],
      note: `Bei Fragen schreiben Sie an ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Anmeldung für Partner',
      benefit: 'Öffnen Sie direkt Ihren Passport und Ihre Anfragen.',
      items: [
        'Nutzen Sie Ihren persönlichen Code und Ihre 4-stellige PIN.',
        'Die Community-PIN öffnet nicht Mein Atelier.',
        'Neu hier? Wählen Sie „IDEMO-Partner werden“.',
      ],
      note: `Code oder PIN vergessen? Kontakt: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Partner Passport',
      benefit: 'Reisende lesen Ihr Profil vor der Bestätigung.',
      items: [
        'Kontaktdaten, Sprachen, Transport und Region ergänzen.',
        'Änderungen jederzeit speichern und später fortfahren.',
        'Zur Prüfung einreichen — Freigabe erfolgt durch das IDEMO-Team.',
      ],
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Passport vervollständigen',
      benefit: 'Vollständige Angaben schaffen Vertrauen bei Gästen.',
      items: [
        'Nachweise, Sprachen, Transport und Einsatzgebiet pflegen.',
        'Fachgebiete und bis zu 12 Prioritätsplätze wählen.',
        'Entwurf jederzeit speichern und zur Prüfung einreichen.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Foto & Vorstellung',
      benefit: 'Ihre persönliche Vorstellung zählt zuerst.',
      items: [
        'Vorstellung klar und sachlich formulieren (max. 200 Wörter).',
        'Klares Porträtfoto hochladen (max. 5 MB).',
        'Lizenz- und Steuerdaten wahrheitsgemäß angeben.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Empfehlung vorschlagen',
      benefit: 'Schlagen Sie besondere Orte für die Redaktion vor.',
      items: [
        'Genauen Ort und kurzen, sachlichen Grund eintragen.',
        'Werbesprache vermeiden und ruhig beschreiben.',
        'Vorschläge bleiben Entwürfe bis zur Prüfung durch Kuratoren.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Private Öffnungen',
      benefit: 'Teilen Sie reale freie Termine Ihres Angebots.',
      items: [
        'Termine, Kapazität und Leistungen klar angeben.',
        'Verfügbarkeiten aktuell halten.',
        'Nur für geprüfte, aktive Partner verfügbar.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Offene Anfragen',
      benefit: 'Antworten Sie gezielt auf passende Gästeanfragen.',
      items: [
        'Datum, Gruppengröße, Mobilität und Budget prüfen.',
        'Zugewiesene Anfragen haben ein 30-Minuten-Zeitfenster.',
        'Maximal 3 Vorschläge auf dem offenen Board.',
      ],
      note: 'Vor Bestätigung keine Telefonnummer, E-Mail, WhatsApp oder Viber senden.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Vorschläge & Bestätigung',
      benefit: 'Eine Vereinbarung gilt erst nach Zustimmung des Gastes.',
      items: [
        'Klares Angebot mit Zeit, Leistung und Preis senden.',
        'Warten, bis der Gast Ihren Passport prüft und bestätigt.',
        'Danach wird der Direktkontakt freigeschaltet — bitte bestätigen.',
      ],
      note: 'Teilen Sie WhatsApp, Viber, Telefon oder E-Mail erst nach Bestätigung.',
      noteTone: 'warning',
    },
  },
  es: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'PIN de invitación',
      benefit: 'Abre la Comunidad de Socios de este país.',
      items: [
        'Usa el PIN compartido por el equipo de IDEMO.',
        'No es tu PIN personal para Mi Atelier.',
        'Crearás tu código y PIN de 4 dígitos al registrarte.',
      ],
      note: `¿Necesitas ayuda? Escribe a ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'Primera activación',
      benefit: 'Crea tu acceso personal en dos pasos.',
      items: [
        'No necesitas contraseña de correo electrónico.',
        'Introduce primero los datos de activación de IDEMO.',
        'Elige tu código personal y PIN de 4 dígitos.',
      ],
      note: `Soporte de activación: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Acceso de socios',
      benefit: 'Vuelve directamente a tu Pasaporte y solicitudes.',
      items: [
        'Usa tu código personal y PIN de 4 dígitos.',
        'El PIN de la Comunidad no inicia sesión en Mi Atelier.',
        'Si es tu primera vez, elige “Convertirse en socio IDEMO”.',
      ],
      note: `¿Olvidaste tu código o PIN? Contacta con ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Pasaporte de Socio',
      benefit: 'Los viajeros leen tu perfil antes de confirmarte.',
      items: [
        'Completa contacto, idiomas, transporte y zona de servicio.',
        'Guarda cambios en cualquier momento y sigue luego.',
        'Envía a revisión; la activación requiere aprobación de IDEMO.',
      ],
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Completar tu Pasaporte',
      benefit: 'Datos claros generan confianza desde el primer momento.',
      items: [
        'Añade credenciales, idiomas, transporte y regiones.',
        'Selecciona tus especialidades y hasta 12 plazas prioritarias.',
        'Guarda borrador cuando quieras y envía al terminar.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Foto y presentación',
      benefit: 'Tu presentación define la primera impresión.',
      items: [
        'Escribe una presentación breve de hasta 200 palabras.',
        'Sube un retrato claro (máximo 5 MB).',
        'Añade licencia y datos fiscales con precisión.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Proponer recomendación',
      benefit: 'Sugiere lugares locales valiosos para el equipo editorial.',
      items: [
        'Indica ubicación exacta y por qué aporta valor.',
        'Mantén un tono sereno, objetivo y sin publicidad.',
        'Las ideas quedan como borrador hasta su revisión.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Aperturas Privadas',
      benefit: 'Comparte disponibilidad real de tu espacio u oferta.',
      items: [
        'Incluye fechas, capacidad y condiciones claras.',
        'Actualiza la disponibilidad para evitar fechas vencidas.',
        'Solo disponible para socios verificados y activos.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Tablón de solicitudes',
      benefit: 'Responde rápido a peticiones en tu zona.',
      items: [
        'Revisa fecha, tamaño del grupo, movilidad y presupuesto.',
        'Las solicitudes asignadas tienen una ventana de 30 minutos.',
        'Máximo 3 propuestas en el tablón abierto.',
      ],
      note: 'No incluyas teléfono, correo, WhatsApp ni Viber antes de la confirmación.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Propuestas y confirmación',
      benefit: 'El acuerdo se cierra solo tras la confirmación del viajero.',
      items: [
        'Envía horario, alcance y precio con total claridad.',
        'Espera a que el viajero lea tu Pasaporte y confirme.',
        'El contacto directo se abre tras confirmar; acusa recibo.',
      ],
      note: 'Nunca compartas WhatsApp, Viber, teléfono ni correo antes de confirmar.',
      noteTone: 'warning',
    },
  },
  hu: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'Meghívó PIN-kód',
      benefit: 'Megnyitja az adott ország Partnerközösségét.',
      items: [
        'Használja az IDEMO csapattól kapott meghívó PIN-kódot.',
        'Ez nem az Ön személyes Atelier-belépőkódja.',
        'Saját kódot és 4 számjegyű PIN-t a regisztrációkor választ.',
      ],
      note: `Segítség: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'Első aktiválás',
      benefit: 'Két lépésben hozhatja létre saját hozzáférését.',
      items: [
        'Nincs szükség külön e-mail jelszóra.',
        'Először adja meg az IDEMO aktiválási adatait.',
        'Ezután válasszon saját kódot és 4 számjegyű PIN-t.',
      ],
      note: `Aktiválási segítség: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Bejelentkezés partnereknek',
      benefit: 'Térjen vissza közvetlenül Útleveléhez és kéréseihez.',
      items: [
        'Adja meg személyes partnerkódját és 4 számjegyű PIN-kódját.',
        'A közösségi meghívó PIN nem nyitja meg az Atelier-t.',
        'Első alkalommal válassza az „IDEMO partner leszek” opciót.',
      ],
      note: `Elfelejtett kód vagy PIN esetén írjon ide: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Partner Útlevél',
      benefit: 'Az utazók a jóváhagyás előtt ezt a bemutatkozást olvassák.',
      items: [
        'Töltse ki az elérhetőséget, nyelveket, közlekedést és régiót.',
        'Bármikor mentheti a módosításokat, és később folytathatja.',
        'Kész állapotban küldje be az IDEMO csapatának ellenőrzésre.',
      ],
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Útlevél kitöltése',
      benefit: 'A pontos adatok bizalmat építenek a vendégeknél.',
      items: [
        'Töltse ki a jogosítványokat, nyelveket és szolgáltatási területet.',
        'Válassza ki szakterületeit és legfeljebb 12 kiemelt helyet.',
        'Mentse piszkozatként bármikor; küldje el, ha kész.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Fotó és bemutatkozás',
      benefit: 'Az első benyomást az Ön bemutatkozása alakítja.',
      items: [
        'Írjon világos bemutatkozást legfeljebb 200 szóban.',
        'Töltsön fel tiszta portréfotót (legfeljebb 5 MB).',
        'Adja meg valós engedély- és adóadatait.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Ajánlás beküldése',
      benefit: 'Javasoljon értékes helyi élményeket a kurátoroknak.',
      items: [
        'Adja meg a pontos helyszínt és a rövid indoklást.',
        'Kerülje a reklámszöveget; maradjon tárgyilagos.',
        'A javaslatok kurátori ellenőrzésig piszkozatban maradnak.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Privát megnyitások',
      benefit: 'Osztson meg valós, szabad időpontokat.',
      items: [
        'Adja meg a dátumot, létszámot és feltételeket.',
        'Tartsa naprakészen az elérhetőséget.',
        'Csak ellenőrzött, aktív partnerek használhatják.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Nyitott kérések táblája',
      benefit: 'Válaszoljon gyorsan a területéhez illő kérésekre.',
      items: [
        'Ellenőrizze az időpontot, létszámot, közlekedést és keretet.',
        'A kiosztott kérésekre 30 perc áll rendelkezésre.',
        'Legfeljebb 3 ajánlat jelenhet meg a táblán.',
      ],
      note: 'Megerősítés előtt ne adjon meg telefonszámot, e-mailt, WhatsAppot vagy Vibert.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Ajánlatok és megerősítés',
      benefit: 'A megállapodás csak a vendég jóváhagyásával véglegesül.',
      items: [
        'Küldjön pontos időzítést, tartalmat és árat.',
        'Várja meg, amíg a vendég elolvassa az Útlevelet és jóváhagyja.',
        'A közvetlen kapcsolat ezután nyílik meg — nyugtázza a visszaigazolást.',
      ],
      note: 'Soha ne ossza meg WhatsApp, Viber, telefon vagy e-mail adatait megerősítés előtt.',
      noteTone: 'warning',
    },
  },
  ru: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: 'PIN-код приглашения',
      benefit: 'Открывает Сообщество партнёров для этой страны.',
      items: [
        'Введите PIN-код приглашения от команды IDEMO.',
        'Это не ваш личный PIN для входа в Ателье.',
        'Личный код и 4-значный PIN вы создаёте при регистрации.',
      ],
      note: `Нужна помощь? Напишите на ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: 'Первая активация',
      benefit: 'Настройте личный доступ за два шага.',
      items: [
        'Пароль электронной почты не требуется.',
        'Сначала введите данные активации от IDEMO.',
        'Затем выберите личный код и 4-значный PIN.',
      ],
      note: `По вопросам активации: ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: 'Вход для партнёров',
      benefit: 'Вернитесь к сохранённому Паспорту и запросам.',
      items: [
        'Используйте личный код партнёра и 4-значный PIN.',
        'Общий PIN сообщества не подходит для входа в Ателье.',
        'Если вы впервые здесь, выберите «Стать партнёром IDEMO».',
      ],
      note: `Забыли код или PIN? Напишите на ${PARTNER_ASSISTANCE_EMAIL}.`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: 'Паспорт партнёра',
      benefit: 'Путешественники читают ваш профиль перед подтверждением.',
      items: [
        'Заполните контакты, языки, транспорт и регион работы.',
        'Сохраняйте прогресс в любой момент.',
        'Отправьте на проверку — активация только после одобрения IDEMO.',
      ],
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: 'Заполнение Паспорта',
      benefit: 'Точные данные формируют доверие гостей.',
      items: [
        'Укажите лицензии, языки, транспорт и зоны обслуживания.',
        'Выберите специализации и до 12 приоритетных мест.',
        'Сохраняйте черновик и отправляйте, когда всё готово.',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: 'Фото и представление',
      benefit: 'Ваше описание формирует первое впечатление.',
      items: [
        'Напишите ясное представление объёмом до 200 слов.',
        'Загрузите чёткий портрет (максимум 5 МБ).',
        'Укажите достоверные данные лицензий и налогов.',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: 'Предложить рекомендацию',
      benefit: 'Делитесь ценными местными местами с кураторами.',
      items: [
        'Укажите точное место и коротко объясните его ценность.',
        'Пишите спокойно и по фактам, без рекламы.',
        'Идеи остаются черновиками до проверки редакторами.',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: 'Частные открытия',
      benefit: 'Публикуйте реальные свободные даты вашей площадки.',
      items: [
        'Укажите даты, вместимость и условия посещения.',
        'Следите за актуальностью расписания.',
        'Доступно только подтверждённым активным партнёрам.',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: 'Доска открытых запросов',
      benefit: 'Оперативно отвечайте на запросы в вашем регионе.',
      items: [
        'Проверьте даты, размер группы, мобильность и бюджет.',
        'На назначенные запросы отводится 30 минут.',
        'На доске отображается не более 3 предложений.',
      ],
      note: 'Не указывайте телефон, email, WhatsApp или Viber до подтверждения гостя.',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: 'Предложения и подтверждение',
      benefit: 'Договорённость фиксируется только после согласия гостя.',
      items: [
        'Укажите время, формат и честную стоимость.',
        'Дождитесь, пока гость изучит ваш Паспорт и подтвердит.',
        'Прямые контакты откроются после подтверждения — отметьте получение.',
      ],
      note: 'Никогда не передавайте WhatsApp, Viber, телефон или email до подтверждения.',
      noteTone: 'warning',
    },
  },
  zh: {
    community_pin: {
      id: 'community_pin',
      targetPageId: 'page_01',
      title: '社区邀请 PIN',
      benefit: '用于开启该国家的伙伴社区入口。',
      items: [
        '请输入 IDEMO 团队提供的邀请 PIN。',
        '该 PIN 不是您登录“我的工作室”的个人密码。',
        '点击“成为 IDEMO 伙伴”后可设置个人代码和 4 位 PIN。',
      ],
      note: `如需帮助，请联系 ${PARTNER_ASSISTANCE_EMAIL}。`,
    },
    first_time_activation: {
      id: 'first_time_activation',
      targetPageId: 'page_01',
      title: '首次激活账户',
      benefit: '两步即可创建您的个人工作室访问权限。',
      items: [
        '无需额外邮箱用户名或密码。',
        '先输入 IDEMO 提供的激活信息。',
        '再设置个人伙伴代码与 4 位数字 PIN。',
      ],
      note: `激活协助：${PARTNER_ASSISTANCE_EMAIL}。`,
    },
    returning_login: {
      id: 'returning_login',
      targetPageId: 'page_01',
      title: '现有伙伴登录',
      benefit: '直接返回您保存的护照与游客请求。',
      items: [
        '使用您的个人伙伴代码和 4 位数字 PIN 登录。',
        '公共社区邀请 PIN 无法登录“我的工作室”。',
        '首次使用请选择“成为 IDEMO 伙伴”。',
      ],
      note: `忘记代码或 PIN？请联系 ${PARTNER_ASSISTANCE_EMAIL}。`,
    },
    passport_steps: {
      id: 'passport_steps',
      targetPageId: 'page_02',
      title: '伙伴护照概览',
      benefit: '游客在确认合作前会先阅读您的介绍。',
      items: [
        '填写联系方式、语言、交通方式及服务区域。',
        '可随时保存进度并稍后继续填写。',
        '准备好后提交审核，获批后方可正式启用。',
      ],
    },
    passport_overview: {
      id: 'passport_overview',
      targetPageId: 'page_02',
      title: '完善伙伴护照',
      benefit: '完整真实的资料能赢得游客信任。',
      items: [
        '补全资质、语言、交通工具及服务地区。',
        '选择专业领域及最多 12 个优先推荐位。',
        '随时保存草稿，核对无误后提交审核。',
      ],
    },
    credentials_media: {
      id: 'credentials_media',
      targetPageId: 'page_03',
      title: '头像与个人介绍',
      benefit: '您的自我介绍决定了游客的第一印象。',
      items: [
        '用简洁真诚的语言撰写介绍（不超过 200 字/词）。',
        '上传清晰肖像照片（最大 5 MB）。',
        '如实填写执业证件及税务信息供审核。',
      ],
    },
    propose_recommendation: {
      id: 'propose_recommendation',
      targetPageId: 'page_07',
      title: '提议新推荐',
      benefit: '向策展团队推荐真正值得体验的本地去处。',
      items: [
        '提供准确位置与推荐理由。',
        '保持克制客观的表达，避免宣传口吻。',
        '所有提议在策展审核前均保留为草稿。',
      ],
    },
    private_openings: {
      id: 'private_openings',
      targetPageId: 'page_08',
      title: '私人开放时段',
      benefit: '发布您场馆真实的近期可约时段。',
      items: [
        '注明日期、接待人数与包含内容。',
        '及时更新档期，避免过期信息。',
        '仅限已通过审核的正式伙伴使用。',
      ],
    },
    open_requests: {
      id: 'open_requests',
      targetPageId: 'page_09',
      title: '公开请求看板',
      benefit: '快速响应与您区域匹配的游客需求。',
      items: [
        '核对时间、人数、出行方式与预算要求。',
        '指派给您的请求需在 30 分钟内响应。',
        '公开看板每个请求最多显示 3 份方案。',
      ],
      note: '游客确认前，请勿填写电话、邮箱、WhatsApp 或 Viber。',
      noteTone: 'warning',
    },
    proposals_handshake: {
      id: 'proposals_handshake',
      targetPageId: 'page_10',
      title: '提交方案与确认',
      benefit: '唯有游客明确确认后，安排才会锁定。',
      items: [
        '清晰列出时间安排、服务内容与真实报价。',
        '等待游客阅读您的护照并作出确认。',
        '确认后自动解锁直接联系，请及时点击已阅确认。',
      ],
      note: '确认前严禁在方案中包含 WhatsApp、Viber、电话或邮箱。',
      noteTone: 'warning',
    },
  },
};
