/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Serbian (SR) On-Demand Locale Module (Creator-Approved 12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_SR: HandbookDictionary = {
  lang: 'sr',
  title: 'Partnerski priručnik',
  subtitle: 'Sažet, ilustrovan priručnik u 12 strana za vašu radionicu.',
  openAction: 'Otvorite priručnik',
  atelierLinkHint: 'Otvorite ilustrovani Partnerski priručnik (12 strana)',
  coverEditionLabel: 'DŽEPNO IZDANJE · 12 STRANA',
  welcome: {
    eyebrow: '01 · ŽIVA GALERIJA PUTOVANJA',
    title: 'Dobro došli u IDEMO',
    philosophyLine1: 'Naši posetioci su kolekcionari nezaboravnih životnih trenutaka.',
    philosophyLine2: 'Naši partneri i saradnici su majstori koji tim trenucima daju život.',
    philosophyLine3: 'IDEMO je kustos koji ih povezuje.',
    note: 'Prvi ulazak: PIN zajednice otvara stranicu Partneri; izaberite Postanite IDEMO partner da napravite lični kod i PIN (korisničko ime nije potrebno), popunite 4 koraka Partnerskog pasoša i pošaljite na pregled. Kasnije se prijavljujete u Moju radionicu ličnim kodom i PIN-om (pomoć: office@idemo.group). Dvanaest sažetih strana o pasošu, ponudama, Otvorenim zahtevima i direktnim rezervacijama (0% provizije).',
    beginAction: 'Krenimo →',
    contentsAction: 'Svih 12 strana',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · PARTNERSKI PASOŠ',
      title: 'Popunjavanje Partnerskog pasoša',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/sr/02-passport-overview.webp',
        alt: 'Pregled Profil i pasoš sa četiri obavezna odeljka',
        width: 360,
        height: 265,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.9, widthPct: 96.67, heightPct: 22.88 },
          { num: 2, leftPct: 1.67, topPct: 72.55, widthPct: 96.67, heightPct: 22.88 },
        ],
      },
      steps: [
        'Izaberite Postanite IDEMO partner i postavite lični kod i PIN (bez korisničkog imena).',
        'Popunite 4 koraka Partnerskog pasoša: podatke, usluge i područje, predstavljanje i proveru.',
        'Pošaljite pasoš na pregled i pratite status u Mojoj radionici.',
      ],
      outcome: 'Kasnije se prijavljujete ličnim kodom i PIN-om u Moju radionicu.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · PROFIL PASOŠA',
      title: 'Fotografija, predstavljanje i licence',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/sr/03-intro-photo.webp',
        alt: 'Uređivač predstavljanja i fotografije sa brojačem do 200 reči',
        width: 364,
        height: 372,
        callouts: [
          { num: 1, leftPct: 2.2, topPct: 8.07, widthPct: 95.6, heightPct: 43.01 },
          { num: 2, leftPct: 24.18, topPct: 83.14, widthPct: 47.25, heightPct: 11.83 },
        ],
      },
      steps: [
        'Napišite lično predstavljanje (do 200 reči) bez kontakt podataka.',
        'Dodajte jasan portret (maks. 5 MB) i ostavite potvrđenu saglasnost.',
        'Unesite telefon, imejl i licencu u odeljku Kontakt i licence.',
      ],
      warning: 'Nikada ne unosite telefon, imejl ili linkove u javno predstavljanje.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · OPERATIVA',
      title: 'Jezici, prevoz i područje rada',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/sr/04-transport-area.webp',
        alt: 'Izbor jezika koje govorite i dugme Sačuvaj izmene',
        width: 366,
        height: 350,
        callouts: [
          { num: 1, leftPct: 2.46, topPct: 80.97, widthPct: 95.08, heightPct: 14.86 },
        ],
      },
      steps: [
        'Označite sve jezike koje govorite, rok najave i kapacitet prevoza.',
        'Izaberite celu zemlju ili oblasti rada i dodirnite Sačuvaj izmene.',
      ],
      outcome: 'U vašu radionicu stižu samo upiti za vaše oblasti i jezike.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · PRIORITETI',
      title: 'Izbor stručnosti i prioriteta',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/sr/05-expertise-priorities.webp',
        alt: 'Prijava stručnosti sa brojačima 1., 2. i 3. prioriteta (maks. 4 po rangu) i pretragom',
        width: 360,
        height: 279,
        callouts: [
          { num: 1, leftPct: 7.5, topPct: 17.27, widthPct: 85, heightPct: 20.16 },
          { num: 2, leftPct: 7.5, topPct: 74.26, widthPct: 85, heightPct: 17.2 },
        ],
      },
      steps: [
        'Pratite kvote za 1., 2. i 3. prioritet (maks. 4 po rangu, 12 ukupno).',
        'Pretražite postojeće preporuke i rezervišite svoje najbolje oblasti.',
      ],
      outcome: 'Partneri 1. prioriteta dobijaju upite odmah; 2. i 3. ako ostane bez odgovora.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · UREDNIČKO ODOBRENJE',
      title: 'Slanje pasoša na odobrenje',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/sr/06-submit-approval.webp',
        alt: 'Dugmad Sačuvajte nacrt i Pošaljite na pregled u Partnerskom pasošu',
        width: 364,
        height: 155,
        callouts: [
          { num: 1, leftPct: 2.2, topPct: 15.42, widthPct: 95.6, heightPct: 32.26 },
          { num: 2, leftPct: 2.2, topPct: 54.13, widthPct: 95.6, heightPct: 30.97 },
        ],
      },
      steps: [
        'Dodirnite Sačuvajte nacrt za privatno čuvanje bez objavljivanja.',
        'Dodirnite Pošaljite na pregled da IDEMO urednici odobre vaš pasoš.',
      ],
      outcome: 'Dugme postaje zeleno. Ako se traže izmene, pročitajte napomenu, dopunite i ponovo pošaljite.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · VAŠI PREDLOZI',
      title: 'Predlaganje sopstvenih preporuka',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/sr/07-propose-experience.webp',
        alt: 'Obrazac za predlaganje: Opcija A Nova preporuka i Opcija B Paket tura',
        width: 366,
        height: 302,
        callouts: [
          { num: 1, leftPct: 9.56, topPct: 0, widthPct: 39.34, heightPct: 18.71 },
          { num: 2, leftPct: 51.09, topPct: 0, widthPct: 39.34, heightPct: 18.71 },
        ],
      },
      steps: [
        'Izaberite Opciju A: Nova preporuka ili Opciju B: Paket tura.',
        'Unesite naziv, kategoriju, lokaciju i autentičan opis, pa pošaljite.',
      ],
      outcome: 'Nakon odobrenja urednika, upiti za vaš paket stižu direktno vama.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · KOMERCIJALNE PRILIKE',
      title: 'Kreiranje ponuda i Privatnih termina',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/sr/08-private-openings.webp',
        alt: 'Sekcija Privatni termini u Mojoj radionici sa dugmetom Objavi',
        width: 360,
        height: 370,
        callouts: [
          { num: 1, leftPct: 36.67, topPct: 23.43, widthPct: 37.22, heightPct: 11.89 },
        ],
      },
      steps: [
        'Ovlašćeni partneri mogu dodirnuti + Objavi za slobodne termine u kratkom roku.',
        'Držite do 2 aktivna termina istovremeno; koristite Upravljaj za izmene.',
      ],
      outcome: 'Odmah vidljivo posetiocima, bez ikakve IDEMO provizije.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · OTVORENI ZAHTEVI',
      title: 'Tabla otvorenih zahteva posetilaca',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/sr/09-open-requests.webp',
        alt: 'Kartica otvorenog zahteva sa datumom, brojem gostiju, budžetom i dugmetom Pripremi ponudu',
        width: 356,
        height: 360,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 83, widthPct: 85.96, heightPct: 13.33 },
        ],
      },
      steps: [
        'Proverite datum, broj gostiju, jezik, budžet i preostala mesta (maks. 3 ponude).',
        'Dodirnite Pripremi ponudu kada zaista možete da realizujete iskustvo.',
      ],
      outcome: 'Otvara obrazac za ponudu sa automatski priloženim Partnerskim pasošem.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · SLANJE PONUDE',
      title: 'Priprema i slanje ponude',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/sr/10-prepare-proposal.webp',
        alt: 'Obrazac za ponudu sa izborom alternative, tekstom ponude i dugmetom Pošalji ponudu',
        width: 388,
        height: 485,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 2.48, widthPct: 43.56, heightPct: 9.07 },
          { num: 2, leftPct: 5.41, topPct: 89.94, widthPct: 89.18, heightPct: 9.9 },
        ],
      },
      steps: [
        'Ostavite prihvatanje ili izaberite Predloži alternativu za drugi termin.',
        'Navedite šta je uključeno i cenu (bez kontakta), pa dodirnite Pošalji ponudu.',
      ],
      warning: 'Telefoni, imejlovi, linkovi i WhatsApp/Viber automatski blokiraju slanje.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · DIREKTAN DOGOVOR',
      title: 'Potvrda posetioca i direktan kontakt',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/sr/11-visitor-confirmation.webp',
        alt: 'Kartica potvrde Vaša ponuda je prihvaćena sa bordo dugmetom Potvrdi prijem',
        width: 360,
        height: 251,
        callouts: [
          { num: 1, leftPct: 11.11, topPct: 68.71, widthPct: 77.78, heightPct: 19.12 },
        ],
      },
      steps: [
        'Poslata ponuda nije rezervisana dok je posetilac ne prihvati.',
        'Dodirnite Potvrdi prijem na kartici potvrde da otključate kontakt gosta.',
      ],
      outcome: 'Detalje i plaćanje dogovarate direktno sa gostima — 0% provizije.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · BRZI PODSETNIK',
    title: 'Najvažnija pravila rada',
    doHeading: 'RADITE',
    dos: [
      'Pošaljite pasoš na pregled čim popunite sve obavezne odeljke.',
      'Odgovorite na dodeljene upite u roku od 30 minuta.',
      'Jasno navedite šta je uključeno i ukupnu ili cenu po osobi.',
      'Potvrdite prijem rezervacije da biste otključali kontakt gosta.',
    ],
    dontHeading: 'NE RADITE',
    donts: [
      'Ne unosite telefon, imejl, linkove niti WhatsApp/Viber u opis ili ponude.',
      'Ne smatrajte nacrt ili poslatu ponudu objavljenim ili rezervisanim.',
      'Ne prelazite 200 reči u opisu niti 12 mesta prioriteta.',
    ],
    footerNote: 'Svi komercijalni uslovi i plaćanja ostaju direktno između vas i gostiju.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Dobro došli u IDEMO' },
    { pageId: 'page_02', number: '02', title: 'Popunjavanje Partnerskog pasoša' },
    { pageId: 'page_03', number: '03', title: 'Fotografija, predstavljanje i licence' },
    { pageId: 'page_04', number: '04', title: 'Jezici, prevoz i područje rada' },
    { pageId: 'page_05', number: '05', title: 'Izbor stručnosti i prioriteta' },
    { pageId: 'page_06', number: '06', title: 'Slanje pasoša na odobrenje' },
    { pageId: 'page_07', number: '07', title: 'Predlaganje sopstvenih preporuka i iskustava' },
    { pageId: 'page_08', number: '08', title: 'Kreiranje ponuda i Privatnih termina' },
    { pageId: 'page_09', number: '09', title: 'Tabla otvorenih zahteva posetilaca' },
    { pageId: 'page_10', number: '10', title: 'Priprema i slanje ponude' },
    { pageId: 'page_11', number: '11', title: 'Potvrda posetioca i direktan kontakt' },
    { pageId: 'page_12', number: '12', title: 'Najvažnija pravila rada' },
  ],
  labels: {
    outcomePrefix: 'Rezultat',
    warningPrefix: 'Važno',
    contentsTitle: 'Sadržaj priručnika',
    contentsSubtitle: 'Pređite direktno na bilo koju od 12 strana.',
  },
  controls: {
    contents: 'Sadržaj',
    close: 'Zatvori',
    previousPage: 'Prethodna',
    nextPage: 'Sledeća',
    reducedMotionOn: 'Mirno',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Prebaci režim bez animacije okretanja',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: 'Otvorite Partnerski priručnik',
    dialogAria: 'Partnerski priručnik',
  },
};

export default HANDBOOK_SR;
