/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Reisebegleiter · German Edition (Gate 3B)
 *
 * Natural, direct German wording (consistent polite "Sie" address).
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const DE_COMPANION: CompanionDictionary = {
  lang: 'de',
  title: 'Reisebegleiter',
  subtitle: 'Die Kunst, Erinnerungen zu sammeln.',
  coverCta: 'Anleitung öffnen',
  controls: {
    dialogAria: 'IDEMO Reisebegleiter',
    contents: 'Inhalt',
    close: 'Schließen',
    previousPage: 'Zurück',
    nextPage: 'Weiter',
    reducedMotionOn: 'Ruhig',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Blätteranimation umschalten',
    coverCounter: 'Titel',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Inhalt',
    contentsSubtitle: '8 kurze Seiten · Kapitel antippen',
    coverEntry: 'Titel · Reisebegleiter',
  },
  moodDemo: {
    replayLabel: 'Taste für Vorschau antippen',
    modeHintMove: 'Stimmung wählen.',
    modeHintResize: 'Budget festlegen.',
    modeHintRotate: 'Verfügbare Zeit wählen.',
    modeHintApply: 'Auswahl anwenden.',
    appliedFeedback: 'Angewendet — Tipps aktualisiert.',
  },
  personalRequests: {
    plaque: 'PERSÖNLICHE ANFRAGEN',
    title: 'Einheimische fragen',
    privacyReminder: 'Geben Sie keine Telefonnummer oder E-Mail im Text an.',
    actionLabel: 'Persönliche Anfrage senden',
    unavailableIntro: 'Persönliche Anfragen sind für dieses Reiseziel derzeit nicht aktiv.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Öffnen Sie ein Erlebnis in Entdecken für lokale Hinweise und Optionen.',
      },
      {
        num: '2',
        text: 'Nutzen Sie den Anfrage-Button auf einer Karte, wenn Hilfe verfügbar ist.',
      },
      {
        num: '3',
        text: 'Bereits gesendete Anfragen bleiben in Ihrem Planer sichtbar.',
      },
    ],
    unavailableNote: 'Alle ausgewählten Erlebnisse lassen sich jederzeit ansehen und merken.',
    unavailableActionLabel: 'Erlebnisse entdecken',
    savedRequestsActionLabel: 'Meine Anfragen ansehen',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'WILLKOMMEN',
      title: 'Auf Start beginnen',
      steps: [
        { num: '1', text: 'Wischen Sie durch Tipps der Kuratoren für handverlesene Orte.' },
        { num: '2', text: 'Tippen Sie eine Karte für Hinweise, Distanz und Anreise an.' },
        { num: '3', text: 'Prüfen Sie Private Angebote, wenn Partner freie Termine teilen.' },
      ],
      note: 'Zum Stöbern und Planen ist kein Nutzerkonto erforderlich.',
      actionId: 'start_exploring',
      actionLabel: 'Entdecken starten',
      screenshot: {
        id: 'tc-de-01-home',
        src: '/assets/companion/de/01_home.webp',
        alt: 'IDEMO Startbildschirm mit Tipps der Kuratoren und Mood-Orbit-Vorschau.',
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
      plaque: 'MEIN PROFIL',
      title: 'Nach Stimmung wählen',
      steps: [
        { num: '1', lead: 'Bewegen', text: 'für Ihre Stimmung.' },
        { num: '2', lead: 'Größe ändern', text: 'für Ihr Budget.' },
        { num: '3', lead: 'Drehen', text: 'für Ihre Zeit.' },
      ],
      note: 'Tippen Sie auf Auswahl anwenden für passende Tipps.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Mood Orbit testen',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'ENTDECKEN',
      title: 'Stöbern und filtern',
      steps: [
        { num: '1', text: 'Wählen Sie eine Kategorie oder Mood Orbit zum Eingrenzen.' },
        { num: '2', text: 'Tippen Sie ein Erlebnis für Details, Karte und lokale Macher an.' },
        { num: '3', text: 'Tippen Sie das Lesezeichen, um Favoriten zu speichern.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Erlebnisse entdecken',
      screenshot: {
        id: 'tc-de-03-explore',
        src: '/assets/companion/de/03_explore.webp',
        alt: 'IDEMO Bildschirm Entdecken mit Suche, Filter und Kategoriekarten.',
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
      plaque: 'GESPEICHERT',
      title: 'Favoriten sammeln',
      steps: [
        { num: '1', text: 'Tippen Sie auf jeder Karte das Lesezeichen zum Speichern.' },
        { num: '2', text: 'Öffnen Sie den Planer und wechseln Sie zum Tab Gespeichert.' },
        { num: '3', text: 'Gemerkte Orte bleiben getrennt von Ihrem Tagesplan.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'Gespeicherte Orte',
      screenshot: {
        id: 'tc-de-04-saved',
        src: '/assets/companion/de/04_saved.webp',
        alt: 'IDEMO Planer mit dem Tab Gespeichert und gemerkter Erlebniskarte.',
        width: 740,
        height: 460,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 34, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'MEIN PLANER',
      title: 'Tag zusammenstellen',
      steps: [
        { num: '1', text: 'Fügen Sie Orte direkt von der Detailseite zum Reiseplan hinzu.' },
        { num: '2', text: 'Ein paar Stunden frei? Nutzen Sie Was tun heute? darunter.' },
        { num: '3', text: 'Ordnen oder entfernen Sie Stationen jederzeit flexibel.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Planer öffnen',
      screenshot: {
        id: 'tc-de-05-planner',
        src: '/assets/companion/de/05_planner.webp',
        alt: 'IDEMO Planer mit Reiseplan-Ansicht und Tagesideen.',
        width: 740,
        height: 462,
        callouts: [
          { num: 1, leftPct: 34, topPct: 8, widthPct: 26, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 68, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'PERSÖNLICHE ANFRAGEN',
      title: 'Einheimische fragen',
      steps: [
        { num: '1', text: 'Beschreiben Sie Wunsch, Gruppengröße, Datum und Sprache.' },
        { num: '2', text: 'Senden Sie Ihre Anfrage an geprüfte lokale Partner.' },
      ],
      note: 'Geben Sie keine Telefonnummer oder E-Mail im Text an.',
      actionId: 'make_personal_request',
      actionLabel: 'Persönliche Anfrage senden',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'MEINE ANFRAGEN',
      title: 'Prüfen und bestätigen',
      steps: [
        { num: '1', text: 'Ein roter Punkt am Planer zeigt neue Partnervorschläge an.' },
        { num: '2', text: 'Lesen Sie zuerst den Vorschlag und den Partner-Pass.' },
        { num: '3', text: 'Bestätigen Sie für direkten Kontakt oder lehnen Sie ab.' },
      ],
      note: 'Bestätigung ermöglicht nur direkte Absprache — keine Zahlung oder IDEMO-Buchung.',
      actionId: 'view_my_requests',
      actionLabel: 'Meine Anfragen ansehen',
      screenshot: {
        id: 'tc-de-07-requests',
        src: '/assets/companion/de/07_requests.webp',
        alt: 'IDEMO Partnervorschlag mit Partner-Pass und Schaltflächen zum Bestätigen oder Ablehnen.',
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
      plaque: 'HILFREICHE TOOLS',
      title: 'Tipps, Travel Pass & Netz',
      steps: [
        { num: '1', text: 'Lesen Sie Kultur-Briefings auf Start für lokale Bräuche.' },
        { num: '2', text: 'Teilen Sie Ihren Stil per IDEMO Travel Pass im Profil.' },
        { num: '3', text: 'Aktivieren Sie den Schwachsignal-Modus im Profil für weniger Daten.' },
      ],
      note: 'Bereits geöffnete Seiten bleiben bei schwachem Empfang leichter abrufbar.',
      actionId: 'view_useful_tips',
      actionLabel: 'Nützliche Tipps ansehen',
      screenshot: {
        id: 'tc-de-08-tips',
        src: '/assets/companion/de/08_tips.webp',
        alt: 'IDEMO Startseite mit Kultur-Briefings und lokalen Etikette-Karten.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 58, heightPct: 20 },
        ],
      },
    },
  },
};

export default DE_COMPANION;
