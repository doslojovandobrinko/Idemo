/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — German (DE) On-Demand Locale Module (12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_DE: HandbookDictionary = {
  lang: 'de',
  title: 'Partner-Handbuch',
  subtitle: 'Ein kompakter, illustrierter 12-Seiten-Leitfaden für Ihr Atelier.',
  openAction: 'Handbuch öffnen',
  atelierLinkHint: 'Illustriertes Partner-Handbuch öffnen (12 Seiten)',
  coverEditionLabel: 'TASCHENAUSGABE · 12 SEITEN',
  welcome: {
    eyebrow: '01 · LEBENDIGE REISEGALERIE',
    title: 'Willkommen bei IDEMO',
    philosophyLine1: 'Unsere Gäste sammeln unvergessliche Lebensmomente.',
    philosophyLine2: 'Unsere Partner und Mitarbeiter sind die Handwerker, die sie lebendig machen.',
    philosophyLine3: 'IDEMO ist der Kurator, der beide zusammenführt.',
    note: 'Erster Besuch: Der Gemeinschafts-PIN öffnet den Partnerbereich; wählen Sie IDEMO-Partner werden, um Ihren persönlichen Code und Ihre 4-stellige PIN festzulegen (kein Benutzername nötig), füllen Sie den 4-Schritte-Partner-Pass aus und senden Sie ihn zur Prüfung. Später melden Sie sich in Mein Atelier mit Code und PIN an (Hilfe: office@idemo.group). Zwölf klare Seiten zu Pass, Angeboten, Offenen Anfragen und direkten Buchungen (0 % Provision).',
    beginAction: 'Jetzt starten →',
    contentsAction: 'Alle 12 Seiten',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · PARTNER-PASS',
      title: 'Partner-Pass ausfüllen',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/de/02-passport-overview.webp',
        alt: 'Übersicht Profil & Pass mit den vier Pflichtbereichen',
        width: 360,
        height: 259,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.28, widthPct: 96.67, heightPct: 23.41 },
          { num: 2, leftPct: 1.67, topPct: 73.52, widthPct: 96.67, heightPct: 23.41 },
        ],
      },
      steps: [
        'Wählen Sie IDEMO-Partner werden und legen Sie Ihren persönlichen Code und PIN fest.',
        'Füllen Sie die 4 Pass-Schritte aus: Kontakt, Leistungen, Vorstellung und Prüfung.',
        'Senden Sie ihn zur Prüfung und prüfen Sie den Status in Mein Atelier.',
      ],
      outcome: 'Später melden Sie sich mit Code und PIN an.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · PROFIL & NACHWEISE',
      title: 'Foto, Vorstellung und Lizenzen',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/de/03-intro-photo.webp',
        alt: 'Editor für Vorstellung & Foto mit 200-Wörter-Zähler und Foto-Auswahl',
        width: 356,
        height: 388,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 7.74, widthPct: 97.75, heightPct: 41.24 },
          { num: 2, leftPct: 23.6, topPct: 84.32, widthPct: 31.74, heightPct: 11.34 },
        ],
      },
      steps: [
        'Schreiben Sie eine persönliche Vorstellung (max. 200 Wörter) ohne Kontaktdaten.',
        'Laden Sie ein klares Porträt (max. 5 MB) hoch und lassen Sie die Einwilligung aktiv.',
        'Tragen Sie Telefon, E-Mail und Lizenz unter Kontakt & Lizenzen ein.',
      ],
      warning: 'Nennen Sie im öffentlichen Text niemals Telefon, E-Mail oder Links.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · EINSATZBEREICH',
      title: 'Sprachen, Transport und Region',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/de/04-transport-area.webp',
        alt: 'Sprachauswahl und Schaltfläche Änderungen speichern im Partner-Pass',
        width: 356,
        height: 350,
        callouts: [
          { num: 1, leftPct: 1.12, topPct: 80.66, widthPct: 97.75, heightPct: 14.86 },
        ],
      },
      steps: [
        'Wählen Sie alle Sprachen, Ihre Vorlaufzeit und Ihre Fahrzeugkapazität.',
        'Legen Sie das ganze Land oder einzelne Regionen fest und tippen Sie auf Änderungen speichern.',
      ],
      outcome: 'Nur passende Anfragen für Ihre Regionen und Sprachen erreichen Ihr Atelier.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · PRIORITÄTEN',
      title: 'Fachgebiete und Prioritäten wählen',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/de/05-expertise-priorities.webp',
        alt: 'Prioritätenübersicht für 1., 2. und 3. Priorität (je max. 4) mit Suchfeld',
        width: 356,
        height: 271,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 17.14, widthPct: 85.96, heightPct: 20.76 },
          { num: 2, leftPct: 7.02, topPct: 75.81, widthPct: 85.96, heightPct: 17.71 },
        ],
      },
      steps: [
        'Prüfen Sie Ihre Kontingente für 1., 2. und 3. Priorität (je max. 4, gesamt 12).',
        'Suchen Sie bestehende Empfehlungen und reservieren Sie Ihre stärksten Themen.',
      ],
      outcome: 'Partner mit 1. Priorität erhalten Anfragen sofort; 2. und 3. folgen bei ausbleibender Antwort.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · FREIGABE',
      title: 'Partner-Pass zur Prüfung einreichen',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/de/06-submit-approval.webp',
        alt: 'Schaltflächen Entwurf speichern und Zur Prüfung einreichen',
        width: 368,
        height: 150,
        callouts: [
          { num: 1, leftPct: 2.72, topPct: 15.19, widthPct: 94.57, heightPct: 33.33 },
          { num: 2, leftPct: 2.72, topPct: 55.19, widthPct: 94.57, heightPct: 32 },
        ],
      },
      steps: [
        'Tippen Sie auf Entwurf speichern, um Änderungen privat zwischenzuspeichern.',
        'Tippen Sie auf Zur Prüfung einreichen, damit die IDEMO-Redaktion Ihren Pass freigibt.',
      ],
      outcome: 'Die Taste wird grün. Bei Korrekturwünschen Hinweis lesen, anpassen und erneut einreichen.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · EIGENE IDEEN',
      title: 'Eigene Empfehlungen vorschlagen',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/de/07-propose-experience.webp',
        alt: 'Formular für neue Vorschläge mit Option A Neuer Ort und Option B Tagespaket',
        width: 356,
        height: 290,
        callouts: [
          { num: 1, leftPct: 8.43, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
          { num: 2, leftPct: 51.12, topPct: 5.48, widthPct: 40.45, heightPct: 19.48 },
        ],
      },
      steps: [
        'Wählen Sie Option A: Neuer Ort oder Option B: Tagespaket.',
        'Tragen Sie Titel, Kategorie, Ort und echte Details ein und senden Sie ab.',
      ],
      outcome: 'Nach Freigabe durch IDEMO gehen Anfragen zu Ihrem Paket direkt an Sie.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · PRIVATE ANGEBOTE',
      title: 'Private Angebote erstellen',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/de/08-private-openings.webp',
        alt: 'Bereich Private Angebote in Mein Atelier mit Neu erstellen und Verwalten',
        width: 356,
        height: 357,
        callouts: [
          { num: 1, leftPct: 53.37, topPct: 10.66, widthPct: 37.08, heightPct: 12.32 },
        ],
      },
      steps: [
        'Freigeschaltete Partner tippen unter Private Angebote auf + Neu erstellen.',
        'Bis zu 2 Angebote laufen gleichzeitig; über Verwalten passen Sie Plätze an.',
      ],
      outcome: 'Sofort für Besucher sichtbar — ohne IDEMO-Provision.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · OFFENE ANFRAGEN',
      title: 'Die Tafel Offene Anfragen verstehen',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/de/09-open-requests.webp',
        alt: 'Offene Besucheranfrage mit Datum, Gruppengröße, Budget und Angebot vorbereiten',
        width: 356,
        height: 390,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 84.31, widthPct: 85.96, heightPct: 12.31 },
        ],
      },
      steps: [
        'Prüfen Sie Datum, Gruppengröße, Sprache, Budget und freie Plätze (max. 3 Angebote).',
        'Tippen Sie auf Angebot vorbereiten, wenn Sie das Erlebnis zuverlässig bieten können.',
      ],
      outcome: 'Öffnet das Angebotsformular und verknüpft automatisch Ihren geprüften Pass.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · ANGEBOT SENDEN',
      title: 'Angebot erstellen und absenden',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/de/10-prepare-proposal.webp',
        alt: 'Angebotsformular mit Alternative vorschlagen, Textfeld und Angebot senden',
        width: 388,
        height: 885,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 44.84, widthPct: 43.56, heightPct: 4.97 },
          { num: 2, leftPct: 5.41, topPct: 92.77, widthPct: 89.18, heightPct: 5.42 },
        ],
      },
      steps: [
        'Behalten Sie Wie angefragt annehmen oder wählen Sie Alternative vorschlagen.',
        'Nennen Sie Leistungen und Richtpreis (ohne Kontaktdaten), dann Angebot senden.',
      ],
      warning: 'Telefon, E-Mail, Links oder WhatsApp/Viber blockieren das Absenden automatisch.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · DIREKTE BUCHUNG',
      title: 'Gastbestätigung und Direktkontakt',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/de/11-visitor-confirmation.webp',
        alt: 'Bestätigungskarte mit bordeauxroter Schaltfläche Bestätigen',
        width: 348,
        height: 402,
        callouts: [
          { num: 1, leftPct: 6.03, topPct: 82.84, widthPct: 87.93, heightPct: 11.94 },
        ],
      },
      steps: [
        'Ein gesendetes Angebot ist erst gebucht, wenn der Gast es auswählt.',
        'Tippen Sie auf Bestätigen, um den direkten Kontakt zum Gast freizuschalten.',
      ],
      outcome: 'Treffpunkt und Zahlung klären Sie direkt — 100 % Ihr Umsatz, 0 % Provision.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · KURZÜBERSICHT',
    title: 'Wichtigste Regeln',
    doHeading: 'EMPFOHLEN',
    dos: [
      'Pass nach Ausfüllen aller Pflichtfelder zur Prüfung einreichen.',
      'Auf zugewiesene Anfragen binnen 30 Minuten antworten.',
      'Leistungen sowie Gesamt- oder Personenpreis klar nennen.',
      'Buchungen bestätigen, um Direktkontakt freizuschalten.',
    ],
    dontHeading: 'VERMEIDEN',
    donts: [
      'Keine Telefonnummer, E-Mail, Links oder WhatsApp in Texten.',
      'Entwürfe oder gesendete Angebote nicht als gebucht werten.',
      'Max. 200 Wörter in der Vorstellung und 12 Prioritätsplätze.',
    ],
    footerNote: 'Absprachen und Zahlungen erfolgen direkt zwischen Ihnen und Gästen.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Willkommen bei IDEMO' },
    { pageId: 'page_02', number: '02', title: 'Partner-Pass ausfüllen' },
    { pageId: 'page_03', number: '03', title: 'Foto, Vorstellung und Lizenzen' },
    { pageId: 'page_04', number: '04', title: 'Sprachen, Transport und Region' },
    { pageId: 'page_05', number: '05', title: 'Fachgebiete und Prioritäten wählen' },
    { pageId: 'page_06', number: '06', title: 'Partner-Pass zur Prüfung einreichen' },
    { pageId: 'page_07', number: '07', title: 'Eigene Empfehlungen vorschlagen' },
    { pageId: 'page_08', number: '08', title: 'Private Angebote erstellen' },
    { pageId: 'page_09', number: '09', title: 'Die Tafel Offene Anfragen verstehen' },
    { pageId: 'page_10', number: '10', title: 'Angebot erstellen und absenden' },
    { pageId: 'page_11', number: '11', title: 'Gastbestätigung und Direktkontakt' },
    { pageId: 'page_12', number: '12', title: 'Wichtigste Regeln im Überblick' },
  ],
  labels: {
    outcomePrefix: 'Ergebnis',
    warningPrefix: 'Wichtig',
    contentsTitle: 'Inhalt des Handbuchs',
    contentsSubtitle: 'Springen Sie direkt zu einer der 12 Seiten.',
  },
  controls: {
    contents: 'Inhalt',
    close: 'Schließen',
    previousPage: 'Zurück',
    nextPage: 'Weiter',
    reducedMotionOn: 'Ruhig',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Lesemodus mit reduzierter Bewegung umschalten',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: 'Partner-Handbuch öffnen',
    dialogAria: 'Partner-Handbuch',
  },
};

export default HANDBOOK_DE;
