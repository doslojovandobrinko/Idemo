/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Hungarian (HU) On-Demand Locale Module (12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_HU: HandbookDictionary = {
  lang: 'hu',
  title: 'Partner Kézikönyv',
  subtitle: 'Tömör, illusztrált 12 oldalas útmutató a Műhelyéhez.',
  openAction: 'Kézikönyv megnyitása',
  atelierLinkHint: 'Illusztrált Partner Kézikönyv megnyitása (12 oldal)',
  coverEditionLabel: 'ZSEBKIADÁS · 12 OLDAL',
  welcome: {
    eyebrow: '01 · ÉLŐ UTAZÁSI GALÉRIA',
    title: 'Üdvözöljük az IDEMO-ban',
    philosophyLine1: 'Látogatóink felejthetetlen életélményeket gyűjtenek.',
    philosophyLine2: 'Partnereink és munkatársaink azok a mesterek, akik életre keltik őket.',
    philosophyLine3: 'Az IDEMO a kurátor, aki összeköti őket.',
    note: 'Első belépés: a közösségi PIN feloldja a Partnerek oldalt; válassza a Legyen IDEMO partner gombot saját kódja és 4 számjegyű PIN-je beállításához (felhasználónév nem szükséges), töltse ki a 4 lépéses Partner Útlevelet és küldje be ellenőrzésre. Később a Műhelyem felületen léphet be saját kódjával és PIN-jével (segítség: office@idemo.group). Tizenkét tömör oldal az Útlevélről, ajánlatokról, Nyitott kérésekről és közvetlen foglalásokról (0% jutalék).',
    beginAction: 'Kezdjük →',
    contentsAction: 'Mind a 12 oldal',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · PARTNER ÚTLEVÉL',
      title: 'A Partner Útlevél kitöltése',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/hu/02-passport-overview.webp',
        alt: 'Profil és Útlevél áttekintés a négy kötelező szakasszal',
        width: 360,
        height: 279,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.16, widthPct: 96.67, heightPct: 21.73 },
          { num: 2, leftPct: 1.67, topPct: 75.48, widthPct: 96.67, heightPct: 21.73 },
        ],
      },
      steps: [
        'Válassza a Legyen IDEMO partner opciót, és állítsa be saját kódját és PIN-jét.',
        'Töltse ki a Partner Útlevél 4 lépését: adatok, szolgáltatások, bemutatkozás, ellenőrzés.',
        'Küldje be jóváhagyásra, és kövesse az állapotot a Műhelyem részben.',
      ],
      outcome: 'Később saját kódjával és PIN-jével léphet be a Műhelyem felületre.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · PROFIL ÉS ENGEDÉLYEK',
      title: 'Fotó, bemutatkozás és engedélyek',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/hu/03-intro-photo.webp',
        alt: 'Bemutatkozás és fotó szerkesztő 200 szavas számlálóval',
        width: 356,
        height: 388,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 7.74, widthPct: 97.75, heightPct: 41.24 },
          { num: 2, leftPct: 23.6, topPct: 84.32, widthPct: 32.02, heightPct: 11.34 },
        ],
      },
      steps: [
        'Írjon személyes bemutatkozást (max. 200 szó) elérhetőségek nélkül.',
        'Töltsön fel tiszta portrét (max. 5 MB), és hagyja bepipálva a hozzájárulást.',
        'Adja meg telefonját, e-mailjét és igazolványát a Kapcsolat részben.',
      ],
      warning: 'Soha ne írjon telefonszámot, e-mailt vagy linket a nyilvános szövegbe.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · MŰKÖDÉS',
      title: 'Nyelvek, szállítás és terület',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/hu/04-transport-area.webp',
        alt: 'Beszélt nyelvek listája és Változtatások mentése gomb',
        width: 356,
        height: 350,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 80.66, widthPct: 97.75, heightPct: 14.86 },
        ],
      },
      steps: [
        'Jelölje meg beszélt nyelveit, az előzetes értesítési időt és járműkapacitását.',
        'Válassza az egész országot vagy konkrét régiókat, majd koppintson a Mentésre.',
      ],
      outcome: 'Csak a saját régióihoz és nyelveihez illő megkeresések érkeznek meg.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · PRIORITÁSOK',
      title: 'Szakterület és prioritások',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/hu/05-expertise-priorities.webp',
        alt: '1., 2. és 3. prioritási keretek (egyenként max. 4) és keresőmező',
        width: 356,
        height: 271,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 17.19, widthPct: 85.96, heightPct: 20.76 },
          { num: 2, leftPct: 7.02, topPct: 75.86, widthPct: 85.96, heightPct: 17.71 },
        ],
      },
      steps: [
        'Ellenőrizze 1., 2. és 3. prioritási helyeit (egyenként max. 4, összesen 12).',
        'Keressen a meglévő ajánlások között, és foglalja le erősségeit.',
      ],
      outcome: 'Az 1. prioritású partnerek azonnal kapják a megkeresést; a 2. és 3. válasz hiányában.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · JÓVÁHAGYÁS',
      title: 'Útlevél beküldése ellenőrzésre',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/hu/06-submit-approval.webp',
        alt: 'Piszkozat mentése és Beküldés ellenőrzésre gombok',
        width: 368,
        height: 150,
        callouts: [
          { num: 1, leftPct: 2.72, topPct: 15.19, widthPct: 94.57, heightPct: 33.33 },
          { num: 2, leftPct: 2.72, topPct: 55.19, widthPct: 94.57, heightPct: 32 },
        ],
      },
      steps: [
        'A Piszkozat mentése gombbal privát módon elmentheti módosításait.',
        'Koppintson a Beküldés ellenőrzésre gombra a szerkesztői jóváhagyáshoz.',
      ],
      outcome: 'A gomb zöldre vált. Módosítási kérésnél olvassa el a megjegyzést, és küldje be újra.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · SAJÁT ÖTLETEK',
      title: 'Saját ajánlások javaslása',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/hu/07-propose-experience.webp',
        alt: 'Új javaslat űrlap A opció Új hely és B opció Egynapos csomag választóval',
        width: 356,
        height: 290,
        callouts: [
          { num: 1, leftPct: 8.43, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
          { num: 2, leftPct: 51.12, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
        ],
      },
      steps: [
        'Válassza az A opciót (Új hely) vagy a B opciót (Egynapos csomag).',
        'Adja meg a címet, kategóriát, helyszínt és valódi részleteket, majd küldje el.',
      ],
      outcome: 'Jóváhagyás után a csomagjára érkező vendégkérések közvetlenül Önhöz futnak be.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · PRIVÁT AJÁNLATOK',
      title: 'Ajánlatok és Privát helyek',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/hu/08-private-openings.webp',
        alt: 'Privát ajánlatok sáv a Műhelyemben Közzététel és Kezelés gombokkal',
        width: 356,
        height: 380,
        callouts: [
          { num: 1, leftPct: 37.92, topPct: 15.51, widthPct: 32.3, heightPct: 11.58 },
        ],
      },
      steps: [
        'Jogosult partnerek a + Közzététel gombbal hirdethetnek last-minute helyeket.',
        'Legfeljebb 2 aktív ajánlat futhat egyszerre; a Kezelés gombbal módosíthatja.',
      ],
      outcome: 'Azonnal megjelenik a látogatóknak, 0% IDEMO jutalékkal.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · NYITOTT KÉRÉSEK',
      title: 'A Nyitott kérések táblája',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/hu/09-open-requests.webp',
        alt: 'Nyitott látogatói kérés kártya dátummal, létszámmal, kerettel és Ajánlat készítése gombbal',
        width: 356,
        height: 390,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 84.4, widthPct: 85.96, heightPct: 12.31 },
        ],
      },
      steps: [
        'Ellenőrizze a dátumot, létszámot, nyelvet, keretet és szabad helyeket (max. 3 ajánlat).',
        'Koppintson az Ajánlat készítése gombra, ha valóban meg tudja valósítani.',
      ],
      outcome: 'Megnyitja az űrlapot, amelyhez jóváhagyott Útlevele automatikusan csatolódik.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · AJÁNLATKÜLDÉS',
      title: 'Ajánlat összeállítása és küldése',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/hu/10-prepare-proposal.webp',
        alt: 'Ajánlat űrlap Alternatívát javaslok kapcsolóval és Ajánlat küldése gombbal',
        width: 388,
        height: 885,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 44.84, widthPct: 43.56, heightPct: 4.97 },
          { num: 2, leftPct: 5.41, topPct: 92.77, widthPct: 89.18, heightPct: 5.42 },
        ],
      },
      steps: [
        'Hagyja az Elfogadom opciót, vagy válassza az Alternatívát javaslok gombot.',
        'Írja le a tartalmat és irányárat (elérhetőség nélkül), majd Ajánlat küldése.',
      ],
      warning: 'Telefon, e-mail, link vagy WhatsApp/Viber automatikusan blokkolja a küldést.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · KÖZVETLEN KAPCSOLAT',
      title: 'Vendég visszaigazolása és kapcsolat',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/hu/11-visitor-confirmation.webp',
        alt: 'Visszaigazoló kártya bordó Nyugtázom gombbal',
        width: 356,
        height: 340,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 83.81, widthPct: 85.96, heightPct: 14.12 },
        ],
      },
      steps: [
        'Az elküldött ajánlat csak akkor foglalás, ha a látogató Önt választja.',
        'Koppintson a Nyugtázom gombra a vendég közvetlen elérhetőségéhez.',
      ],
      outcome: 'A találkozót és a fizetést közvetlenül egyeztetik — 100% az Öné, 0% jutalék.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · GYORS ÖSSZEFOGLALÓ',
    title: 'Alapvető szabályok',
    doHeading: 'AJÁNLOTT',
    dos: [
      'A kötelező mezők után küldje be Útlevelét ellenőrzésre.',
      'Válaszoljon a megkeresésekre 30 percen belül.',
      'Adja meg a tartalmat és a teljes vagy fejenkénti árat.',
      'Nyugtázza a foglalást a közvetlen kapcsolat megnyitásához.',
    ],
    dontHeading: 'TILOS',
    donts: [
      'Ne írjon telefont, e-mailt, linket vagy WhatsApp-ot.',
      'Piszkozatot vagy ajánlatot ne tekintsen foglalásnak.',
      'Tartsa be a 200 szavas és 12 prioritási korlátot.',
    ],
    footerNote: 'Minden feltétel és fizetés közvetlenül Ön és a vendég között zajlik.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Üdvözöljük az IDEMO-ban' },
    { pageId: 'page_02', number: '02', title: 'A Partner Útlevél kitöltése' },
    { pageId: 'page_03', number: '03', title: 'Fotó, bemutatkozás és engedélyek' },
    { pageId: 'page_04', number: '04', title: 'Nyelvek, szállítás és terület' },
    { pageId: 'page_05', number: '05', title: 'Szakterület és prioritások' },
    { pageId: 'page_06', number: '06', title: 'Útlevél beküldése ellenőrzésre' },
    { pageId: 'page_07', number: '07', title: 'Saját ajánlások javaslása' },
    { pageId: 'page_08', number: '08', title: 'Ajánlatok és Privát helyek' },
    { pageId: 'page_09', number: '09', title: 'A Nyitott kérések táblája' },
    { pageId: 'page_10', number: '10', title: 'Ajánlat összeállítása és küldése' },
    { pageId: 'page_11', number: '11', title: 'Vendég visszaigazolása és kapcsolat' },
    { pageId: 'page_12', number: '12', title: 'Alapvető szabályok' },
  ],
  labels: {
    outcomePrefix: 'Eredmény',
    warningPrefix: 'Fontos',
    contentsTitle: 'Tartalomjegyzék',
    contentsSubtitle: 'Ugorjon közvetlenül bármelyik oldalra a 12 közül.',
  },
  controls: {
    contents: 'Tartalom',
    close: 'Bezárás',
    previousPage: 'Előző',
    nextPage: 'Következő',
    reducedMotionOn: 'Nyugodt',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Csökkentett mozgású olvasási mód váltása',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: 'Partner Kézikönyv megnyitása',
    dialogAria: 'Partner Kézikönyv',
  },
};

export default HANDBOOK_HU;
