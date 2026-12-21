/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Utazói Kísérő · Hungarian Edition (Gate 3B)
 *
 * Natural, concise Hungarian wording (consistent polite "Ön" address).
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const HU_COMPANION: CompanionDictionary = {
  lang: 'hu',
  title: 'Utazói Kísérő',
  subtitle: 'Az emlékgyűjtés művészete.',
  coverCta: 'Útmutató megnyitása',
  controls: {
    dialogAria: 'IDEMO Utazói Kísérő',
    contents: 'Tartalom',
    close: 'Bezárás',
    previousPage: 'Vissza',
    nextPage: 'Tovább',
    reducedMotionOn: 'Nyugodt',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Lapozási animáció váltása',
    coverCounter: 'Borító',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Tartalom',
    contentsSubtitle: '8 rövid oldal · Érintsen meg egy fejezetet',
    coverEntry: 'Borító · Utazói Kísérő',
  },
  moodDemo: {
    replayLabel: 'Érintsen meg egy gombot',
    modeHintMove: 'Válasszon hangulatot.',
    modeHintResize: 'Állítsa be a keretet.',
    modeHintRotate: 'Állítsa be a szabad időt.',
    modeHintApply: 'Alkalmazza a választást.',
    appliedFeedback: 'Alkalmazva — ajánlatok frissítve.',
  },
  personalRequests: {
    plaque: 'SZEMÉLYES KÉRÉSEK',
    title: 'Kérdezzen helyitől',
    privacyReminder: 'Ne írjon telefonszámot vagy e-mail-címet a kérésbe.',
    actionLabel: 'Személyes kérés küldése',
    unavailableIntro: 'A Személyes kérések jelenleg nem aktívak ezen az úti célon.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Nyisson meg bármely élményt a Felfedezésben helyi tippekért.',
      },
      {
        num: '2',
        text: 'Használja a kártyán lévő érdeklődés gombot, ahol elérhető.',
      },
      {
        num: '3',
        text: 'Korábban elküldött kérései láthatók maradnak a Tervezőben.',
      },
    ],
    unavailableNote: 'Minden válogatott élményt bármikor megnézhet és elmenthet.',
    unavailableActionLabel: 'Élmények felfedezése',
    savedRequestsActionLabel: 'Kéréseim megtekintése',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'ÜDVÖZÖLJÜK',
      title: 'Kezdje a Kezdőlapon',
      steps: [
        { num: '1', text: 'Lapozza a Kurátorok ajánlását válogatott helyekért.' },
        { num: '2', text: 'Érintsen meg egy kártyát a részletekért és távolságért.' },
        { num: '3', text: 'Nézze meg a Privát ajánlatokat szabad helyi időpontokért.' },
      ],
      note: 'A böngészéshez és tervezéshez nincs szükség fiókra.',
      actionId: 'start_exploring',
      actionLabel: 'Felfedezés indítása',
      screenshot: {
        id: 'tc-hu-01-home',
        src: '/assets/companion/hu/01_home.webp',
        alt: 'IDEMO kezdőlap a Kurátorok ajánlása kártyával és Mood Orbit előnézettel.',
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
      plaque: 'PROFILOM',
      title: 'Kövesse hangulatát',
      steps: [
        { num: '1', lead: 'Mozgassa', text: 'a hangulatához.' },
        { num: '2', lead: 'Méretezze', text: 'a költségkeretéhez.' },
        { num: '3', lead: 'Forgassa', text: 'a szabadidejéhez.' },
      ],
      note: 'Érintse meg a Kiválasztás alkalmazása gombot a találatokhoz.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Mood Orbit kipróbálása',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'FELFEDEZÉS',
      title: 'Böngészés és szűrés',
      steps: [
        { num: '1', text: 'Válasszon kategóriát vagy nyissa meg a Mood Orbitot.' },
        { num: '2', text: 'Érintsen meg egy élményt térképért és helyi alkotókért.' },
        { num: '3', text: 'A könyvjelző ikonnal mentheti kedvenceit későbbre.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Élmények felfedezése',
      screenshot: {
        id: 'tc-hu-03-explore',
        src: '/assets/companion/hu/03_explore.webp',
        alt: 'IDEMO Felfedezés képernyő kereséssel, szűrőkkel és kategóriakártyákkal.',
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
      plaque: 'MENTETT HELYEK',
      title: 'Gyűjtse a kedvenceket',
      steps: [
        { num: '1', text: 'Érintse meg a könyvjelző ikont bármelyik kártyán.' },
        { num: '2', text: 'Nyissa meg a Tervezőt és váltson a Mentett fülre.' },
        { num: '3', text: 'A mentett helyek elkülönülnek a napi útitervtől.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'Mentett helyeim',
      screenshot: {
        id: 'tc-hu-04-saved',
        src: '/assets/companion/hu/04_saved.webp',
        alt: 'IDEMO Tervező a Mentett füllel és egy elmentett élménykártyával.',
        width: 740,
        height: 460,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 28, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'TERVEZŐM',
      title: 'Állítsa össze napját',
      steps: [
        { num: '1', text: 'Adjon helyeket az Útitervhez a részletek képernyőről.' },
        { num: '2', text: 'Van pár szabad órája? Használja a Mit tegyek ma? részt.' },
        { num: '3', text: 'Bármikor átrendezheti vagy törölheti a megállókat.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Tervező megnyitása',
      screenshot: {
        id: 'tc-hu-05-planner',
        src: '/assets/companion/hu/05_planner.webp',
        alt: 'IDEMO Tervező Útiterv nézettel és napi programötletekkel.',
        width: 740,
        height: 462,
        callouts: [
          { num: 1, leftPct: 28, topPct: 8, widthPct: 24, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 68, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'SZEMÉLYES KÉRÉSEK',
      title: 'Kérdezzen helyitől',
      steps: [
        { num: '1', text: 'Írja le mit keres, a létszámot, a dátumot és a nyelvet.' },
        { num: '2', text: 'Küldje el kérését ellenőrzött helyi partnereknek.' },
      ],
      note: 'Ne írjon telefonszámot vagy e-mail-címet a kérésbe.',
      actionId: 'make_personal_request',
      actionLabel: 'Személyes kérés küldése',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'KÉRÉSEIM',
      title: 'Áttekintés és megerősítés',
      steps: [
        { num: '1', text: 'Piros pont jelzi a Tervezőn, ha partner válaszolt.' },
        { num: '2', text: 'Olvassa el az ajánlatot és a Partner Passport bemutatkozást.' },
        { num: '3', text: 'Fogadja el közvetlen kapcsolatért, vagy utasítsa el.' },
      ],
      note: 'A megerősítés csak közvetlen egyeztetést ad — nem fizetés és nem IDEMO foglalás.',
      actionId: 'view_my_requests',
      actionLabel: 'Kéréseim megtekintése',
      screenshot: {
        id: 'tc-hu-07-requests',
        src: '/assets/companion/hu/07_requests.webp',
        alt: 'IDEMO partnerajánlat Partner Passport bemutatkozással és elfogadás/elutasítás gombokkal.',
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
      plaque: 'HASZNOS ESZKÖZÖK',
      title: 'Tippek, Travel Pass és térerő',
      steps: [
        { num: '1', text: 'Olvassa el a Kulturális ismertetőket a helyi szokásokról.' },
        { num: '2', text: 'Ossza meg ízlését a Profil IDEMO Travel Pass elemével.' },
        { num: '3', text: 'Kapcsolja be a Gyenge térerő módot kevesebb adatért.' },
      ],
      note: 'A már megnyitott oldalak gyenge térerőnél is könnyebben visszanézhetők.',
      actionId: 'view_useful_tips',
      actionLabel: 'Hasznos tippek',
      screenshot: {
        id: 'tc-hu-08-tips',
        src: '/assets/companion/hu/08_tips.webp',
        alt: 'IDEMO Kezdőlap Kulturális ismertetők szekcióval és helyi szokásokkal.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default HU_COMPANION;
