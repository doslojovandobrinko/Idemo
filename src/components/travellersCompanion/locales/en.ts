/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — The Traveller's Companion · English Edition (Gate 3A)
 *
 * Practical, direct, 1-minute pocket guide.
 * Cover inspires; interior teaches clearly without hype or unsupported claims.
 */

import type { CompanionDictionary } from '../companionContent';

const EN_COMPANION: CompanionDictionary = {
  lang: 'en',
  title: 'The Traveller’s Companion',
  subtitle: 'The art of collecting memories.',
  coverCta: 'Open guide',
  controls: {
    dialogAria: 'The Traveller’s Companion pocket guide',
    contents: 'Contents',
    close: 'Close',
    previousPage: 'Back',
    nextPage: 'Next',
    reducedMotionOn: 'Calm',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Toggle page turn animation',
    coverCounter: 'Cover',
    pageOf: (pageNum, total) =>
      `${String(pageNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
  },
  labels: {
    contentsTitle: 'Contents',
    contentsSubtitle: '8 quick pages · Tap any chapter',
    coverEntry: 'Cover · The Traveller’s Companion',
  },
  moodDemo: {
    replayLabel: 'Tap any control to preview',
    modeHintMove: 'Select your mood.',
    modeHintResize: 'Set your budget.',
    modeHintRotate: 'Set your available time.',
    modeHintApply: 'Apply your selection.',
    appliedFeedback: 'Applied — recommendations update.',
  },
  personalRequests: {
    plaque: 'PERSONAL REQUESTS',
    title: 'Ask a local',
    privacyReminder: 'Keep personal phone numbers and email addresses out of your request.',
    actionLabel: 'Make a personal request',
    unavailableIntro: 'Personal Requests are not currently active in this destination.',
    unavailableSteps: [
      {
        num: '1',
        text: 'Open any curated experience in Explore to read local notes and options.',
      },
      {
        num: '2',
        text: 'Use the inquiry button on an experience card when local assistance is available.',
      },
      {
        num: '3',
        text: 'Any request you already sent stays visible inside your Planner.',
      },
    ],
    unavailableNote: 'You can browse all curated experiences and save favourites anytime.',
    unavailableActionLabel: 'Explore experiences',
    savedRequestsActionLabel: 'View my requests',
  },
  pages: {
    page_01: {
      id: 'page_01',
      number: '01',
      plaque: 'WELCOME',
      title: 'Start with Home',
      steps: [
        { num: '1', text: 'Swipe Curators’ Picks to browse handpicked places.' },
        { num: '2', text: 'Tap any card for local notes, distance, and practical details.' },
        { num: '3', text: 'Check Private Openings when local associates share available spots.' },
      ],
      note: 'No visitor account is needed to browse or plan.',
      actionId: 'start_exploring',
      actionLabel: 'Start exploring',
      screenshot: {
        id: 'tc-en-01-home',
        src: '/assets/companion/en/01_home.webp',
        alt: 'IDEMO Home screen showing Curators’ Picks card and Mood Orbit preview.',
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
      plaque: 'MY PROFILE',
      title: 'Follow your mood',
      steps: [
        { num: '1', lead: 'Move', text: 'to match your mood.' },
        { num: '2', lead: 'Resize', text: 'to set your budget.' },
        { num: '3', lead: 'Rotate', text: 'to set your time.' },
      ],
      note: 'Tap Apply selection to see your matches.',
      actionId: 'try_mood_orbit',
      actionLabel: 'Try Mood Orbit',
    },
    page_03: {
      id: 'page_03',
      number: '03',
      plaque: 'EXPLORE',
      title: 'Browse and filter',
      steps: [
        { num: '1', text: 'Choose a category or open Mood Orbit to narrow the list.' },
        { num: '2', text: 'Tap an experience to inspect details, maps, and local makers.' },
        { num: '3', text: 'Tap the bookmark icon to keep favourites for later.' },
      ],
      actionId: 'explore_experiences',
      actionLabel: 'Explore experiences',
      screenshot: {
        id: 'tc-en-03-explore',
        src: '/assets/companion/en/03_explore.webp',
        alt: 'IDEMO Explore screen with search, filter toggle, and category cards.',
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
      plaque: 'SAVED PLACES',
      title: 'Keep a shortlist',
      steps: [
        { num: '1', text: 'Tap the bookmark icon on any card to save it.' },
        { num: '2', text: 'Open Planner and switch to the Saved tab to review them.' },
        { num: '3', text: 'Saved places stay separate from your scheduled itinerary.' },
      ],
      actionId: 'view_saved_places',
      actionLabel: 'View my saved places',
      screenshot: {
        id: 'tc-en-04-saved',
        src: '/assets/companion/en/04_saved.webp',
        alt: 'IDEMO Planner showing the Saved tab and bookmarked experience card.',
        width: 740,
        height: 470,
        callouts: [
          { num: 1, leftPct: 82, topPct: 35, widthPct: 14, heightPct: 18 },
          { num: 2, leftPct: 2, topPct: 7, widthPct: 22, heightPct: 16 },
        ],
      },
    },
    page_05: {
      id: 'page_05',
      number: '05',
      plaque: 'MY PLANNER',
      title: 'Build your day',
      steps: [
        { num: '1', text: 'Add any place from its detail screen into your Itinerary.' },
        { num: '2', text: 'Have a few free hours? Use What can I do today? below.' },
        { num: '3', text: 'Reorder or remove stops anytime as your plans change.' },
      ],
      actionId: 'open_planner',
      actionLabel: 'Open my planner',
      screenshot: {
        id: 'tc-en-05-planner',
        src: '/assets/companion/en/05_planner.webp',
        alt: 'IDEMO Planner Itinerary view and What can I do today section.',
        width: 740,
        height: 412,
        callouts: [
          { num: 1, leftPct: 27, topPct: 8, widthPct: 20, heightPct: 19 },
          { num: 2, leftPct: 2, topPct: 84, widthPct: 66, heightPct: 15 },
        ],
      },
    },
    page_06: {
      id: 'page_06',
      number: '06',
      plaque: 'PERSONAL REQUESTS',
      title: 'Ask a local',
      steps: [
        { num: '1', text: 'Describe what you want, your group size, date, and language.' },
        { num: '2', text: 'Send your request to vetted local associates.' },
      ],
      note: 'Keep personal phone numbers and email addresses out of your request.',
      actionId: 'make_personal_request',
      actionLabel: 'Make a personal request',
    },
    page_07: {
      id: 'page_07',
      number: '07',
      plaque: 'MY REQUESTS',
      title: 'Review and confirm',
      steps: [
        { num: '1', text: 'A red dot on Planner alerts you when an associate replies.' },
        { num: '2', text: 'Read their proposal and Partner Passport introduction first.' },
        { num: '3', text: 'Accept to confirm together and unlock direct contact, or decline.' },
      ],
      note: 'Confirmation enables direct coordination only — it is not a payment or IDEMO booking.',
      actionId: 'view_my_requests',
      actionLabel: 'View my requests',
      screenshot: {
        id: 'tc-en-07-requests',
        src: '/assets/companion/en/07_requests.webp',
        alt: 'IDEMO Personal Request proposal showing Partner Passport introduction and confirm or decline buttons.',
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
      plaque: 'USEFUL TOOLS',
      title: 'Tips, Travel Pass & signal',
      steps: [
        { num: '1', text: 'Read Cultural Briefings on Home for customs and etiquette.' },
        { num: '2', text: 'Use IDEMO Travel Pass in Profile to share your preferences.' },
        { num: '3', text: 'Switch on Low Signal Mode in Profile to reduce data use.' },
      ],
      note: 'Pages you already opened stay easier to revisit when signal is weak.',
      actionId: 'view_useful_tips',
      actionLabel: 'View useful tips',
      screenshot: {
        id: 'tc-en-08-tips',
        src: '/assets/companion/en/08_tips.webp',
        alt: 'IDEMO Home Cultural Briefings section with Stories & Customs and etiquette cards.',
        width: 732,
        height: 464,
        callouts: [
          { num: 1, leftPct: 2, topPct: 4, widthPct: 55, heightPct: 20 },
        ],
      },
    },
  },
};

export default EN_COMPANION;
