/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Putnički vodič · Serbian Edition (Gate 3A)
 *
 * Natural, consistent Serbian wording (consistent polite plural "Vi" address).
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const SR_COMPANION: CompanionDictionary = {
  lang: 'sr',
  title: 'Putnički vodič',
  subtitle: 'Umetnost sakupljanja uspomena.',
  coverCta: 'Otvori vodič',
  controls: {
    dialogAria: 'IDEMO Putnički vodič',
    contents: 'Sadržaj',
    close: 'Zatvori',
    previousPage: 'Nazad',
    nextPage: 'Dalje',
    reducedMotionOn: 'Mirno',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Uključi ili isključi animaciju listanja',
    coverCounter: 'Korica',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Sadržaj',
    contentsSubtitle: '8 kratkih strana · Dodirnite poglavlje',
    coverEntry: 'Korica · Putnički vodič',
  },
  moodDemo: {
    replayLabel: 'Dodirnite komandu za prikaz',
    modeHintMove: 'Izaberite raspoloženje.',
    modeHintResize: 'Podesite budžet.',
    modeHintRotate: 'Podesite raspoloživo vreme.',
    modeHintApply: 'Primenite svoj izbor.',
    appliedFeedback: 'Primenjeno — preporuke osvežene.',
  },
  personalRequests: {
    plaque: 'LIČNI ZAHTEVI',
    title: 'Pitajte lokalca',
    privacyReminder: 'Ne unosite broj telefona niti imejl adresu u tekst zahteva.',
    actionLabel: 'Pošalji lični zahtev',
    unavailableIntro: 'Lični zahtevi trenutno nisu aktivni za ovu destinaciju.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Otvorite bilo koje iskustvo u delu Istraži za lokalne savete i opcije.',
      },
      {
        num: '2',
        text: 'Koristite upit na kartici iskustva kada je lokalna pomoć dostupna.',
      },
      {
        num: '3',
        text: 'Ranije poslati zahtevi ostaju vidljivi u vašem Planeru.',
      },
    ],
    unavailableNote: 'Sva odabrana iskustva možete pregledati i sačuvati u bilo kom trenutku.',
    unavailableActionLabel: 'Istraži iskustva',
    savedRequestsActionLabel: 'Pogledaj moje zahteve',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'DOBRODOŠLI',
      title: 'Počnite od Početne',
      steps: [
        { num: '1', text: 'Prelistajte Izbor kustosa za pažljivo odabrana mesta.' },
        { num: '2', text: 'Dodirnite karticu za lokalne beleške, udaljenost i prevoz.' },
        { num: '3', text: 'Proverite Privatne ponude kada lokalni saradnici objave termine.' },
      ],
      note: 'Za pregled i planiranje nije potreban korisnički nalog.',
      actionId: 'start_exploring',
      actionLabel: 'Započni istraživanje',
      screenshot: {
        id: 'tc-sr-01-home',
        src: '/assets/companion/sr/01_home.webp',
        alt: 'IDEMO početni ekran sa karticom Izbor kustosa i prikazom Mood Orbit-a.',
        width: 732,
        height: 480,
        callouts: [
          { num: 1, leftPct: 3, topPct: 12, widthPct: 90, heightPct: 86 },
        ],
      },
    },
    page_02: {
      id: 'page_02',
      number: '02',
      plaque: 'MOJ PROFIL',
      title: 'Pratite raspoloženje',
      steps: [
        { num: '1', lead: 'Pomerite', text: 'za željeno raspoloženje.' },
        { num: '2', lead: 'Podesite veličinu', text: 'za svoj budžet.' },
        { num: '3', lead: 'Rotirajte', text: 'za raspoloživo vreme.' },
      ],
      note: 'Dodirnite Primeni izbor za vaše preporuke.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Isprobaj Mood Orbit',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'ISTRAŽI',
      title: 'Pregledajte i filtrirajte',
      steps: [
        { num: '1', text: 'Izaberite kategoriju ili otvorite Mood Orbit za uži izbor.' },
        { num: '2', text: 'Dodirnite preporuku za detalje, mapu i lokalne stvaraoce.' },
        { num: '3', text: 'Dodirnite obeleživač da sačuvate omiljena mesta.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Istraži iskustva',
      screenshot: {
        id: 'tc-sr-03-explore',
        src: '/assets/companion/sr/03_explore.webp',
        alt: 'IDEMO ekran Istraži sa pretragom, filterima i karticama kategorija.',
        width: 740,
        height: 476,
        callouts: [
          { num: 1, leftPct: 2, topPct: 52, widthPct: 95, heightPct: 28 },
        ],
      },
    },
    page_04: {
      id: 'page_04',
      number: '04',
      plaque: 'SAČUVANO',
      title: 'Napravite uži izbor',
      steps: [
        { num: '1', text: 'Dodirnite ikonicu obeleživača na svakoj kartici koja vam se dopada.' },
        { num: '2', text: 'Otvorite Planer i izaberite karticu Sačuvano.' },
        { num: '3', text: 'Sačuvana mesta ostaju odvojena od vašeg plana puta.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'Pogledaj sačuvana mesta',
      screenshot: {
        id: 'tc-sr-04-saved',
        src: '/assets/companion/sr/04_saved.webp',
        alt: 'IDEMO Planer sa karticom Sačuvano i obeleženim iskustvom.',
        width: 740,
        height: 470,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 28, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'MOJ PLANER',
      title: 'Složite svoj dan',
      steps: [
        { num: '1', text: 'Dodajte izabrano mesto u Plan puta direktno sa njegove strane.' },
        { num: '2', text: 'Imate nekoliko slobodnih sati? Koristite Šta mogu danas? ispod.' },
        { num: '3', text: 'Raspored možete menjati ili brisati kad god poželite.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Otvori moj planer',
      screenshot: {
        id: 'tc-sr-05-planner',
        src: '/assets/companion/sr/05_planner.webp',
        alt: 'IDEMO Planer sa prikazom Plana puta i sekcijom Šta mogu danas.',
        width: 740,
        height: 412,
        callouts: [
          { num: 1, leftPct: 30, topPct: 8, widthPct: 26, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 66, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'LIČNI ZAHTEVI',
      title: 'Pitajte lokalca',
      steps: [
        { num: '1', text: 'Opišite šta želite, broj gostiju, datum i jezik.' },
        { num: '2', text: 'Pošaljite zahtev proverenim lokalnim saradnicima.' },
      ],
      note: 'Ne unosite broj telefona niti imejl adresu u tekst zahteva.',
      actionId: 'make_personal_request',
      actionLabel: 'Pošalji lični zahtev',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'MOJI ZAHTEVI',
      title: 'Pregled i potvrda',
      steps: [
        { num: '1', text: 'Crvena tačka na Planeru javlja kada stigne predlog saradnika.' },
        { num: '2', text: 'Prvo pročitajte predlog i Partner Pasoš sa predstavljanjem.' },
        { num: '3', text: 'Prihvatite za zajedničku potvrdu i direktan kontakt, ili odbijte.' },
      ],
      note: 'Potvrda omogućava samo direktan dogovor — nije plaćanje niti IDEMO rezervacija.',
      actionId: 'view_my_requests',
      actionLabel: 'Pogledaj moje zahteve',
      screenshot: {
        id: 'tc-sr-07-requests',
        src: '/assets/companion/sr/07_requests.webp',
        alt: 'IDEMO predlog partnera sa Partner Pasoš predstavljanjem i dugmadima za potvrdu ili odbijanje.',
        width: 732,
        height: 648,
        callouts: [
          { num: 2, leftPct: 7, topPct: 25, widthPct: 86, heightPct: 32 },
          { num: 3, leftPct: 7, topPct: 78, widthPct: 60, heightPct: 16 },
        ],
      },
    },
    page_08: {
      id: 'page_08',
      number: '08',
      plaque: 'KORISNI ALATI',
      title: 'Saveti, Travel Pass i signal',
      steps: [
        { num: '1', text: 'Otvorite Kulturne brifinge na Početnoj za običaje i bonton.' },
        { num: '2', text: 'Podelite svoj ukus pomoću IDEMO Travel Pass opcije u Profilu.' },
        { num: '3', text: 'Uključite Režim slabog signala u Profilu za manju potrošnju podataka.' },
      ],
      note: 'Već otvorene strane lakše ostaju dostupne kada je signal slab.',
      actionId: 'view_useful_tips',
      actionLabel: 'Pogledaj korisne savete',
      screenshot: {
        id: 'tc-sr-08-tips',
        src: '/assets/companion/sr/08_tips.webp',
        alt: 'IDEMO Početna sa sekcijom Kulturni brifinzi i savetima za putnike.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default SR_COMPANION;
