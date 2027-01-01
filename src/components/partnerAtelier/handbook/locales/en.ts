/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — English (EN) On-Demand Locale Module (Creator-Approved 12 Pages)
 */

import type { HandbookDictionary } from '../partnerHandbookContent';

export const HANDBOOK_EN: HandbookDictionary = {
  lang: 'en',
  title: "The Partner's Handbook",
  subtitle: 'A concise, illustrated 12-page guide to your Atelier.',
  openAction: 'Open your handbook',
  atelierLinkHint: 'Open your 12-page illustrated Partner Handbook',
  coverEditionLabel: 'POCKET EDITION · 12 PAGES',
  welcome: {
    eyebrow: '01 · LIVING TRAVEL GALLERY',
    title: 'Welcome to IDEMO',
    philosophyLine1: "Our visitors collect life's unforgettable moments.",
    philosophyLine2: 'Our partners and associates are the artisans who bring them to life.',
    philosophyLine3: 'IDEMO is the curator who brings them together.',
    note: 'First visit: enter the Community PIN to unlock Partners, select Become an IDEMO Partner to set your personal code and 4-digit PIN (no username needed), complete the 4-step Partner Passport, and submit for review. Return later via My Atelier with your personal code and PIN (assistance: office@idemo.group). Twelve concise pages covering your Passport, offers, Open Requests Board, and direct guest bookings (0% commission).',
    beginAction: 'Begin exploring →',
    contentsAction: 'All 12 pages',
  },
  pages: [
    {
      pageId: 'page_02',
      number: '02',
      eyebrow: '02 · PARTNER PASSPORT',
      title: 'Completing your Partner Passport',
      screenshot: {
        id: '02-passport-overview',
        src: '/assets/handbook/en/02-passport-overview.webp',
        alt: 'Profile & Passport overview showing the four core Passport rows',
        width: 360,
        height: 265,
        callouts: [
          { num: 1, leftPct: 1.67, topPct: 3.99, widthPct: 96.67, heightPct: 22.88 },
          { num: 2, leftPct: 1.67, topPct: 72.64, widthPct: 96.67, heightPct: 22.88 },
        ],
      },
      steps: [
        'Select Become an IDEMO Partner and set your personal code and PIN.',
        'Complete the 4 Passport steps: contact, services and area, introduction, and review.',
        'Submit for review and track approval inside My Atelier.',
      ],
      outcome: 'Return anytime via My Atelier with your personal code and PIN.',
    },
    {
      pageId: 'page_03',
      number: '03',
      eyebrow: '03 · PASSPORT PROFILE',
      title: 'Photograph, introduction and credentials',
      screenshot: {
        id: '03-intro-photo',
        src: '/assets/handbook/en/03-intro-photo.webp',
        alt: 'Introduction & photo editor with 200-word counter and Change photo control',
        width: 364,
        height: 372,
        callouts: [
          { num: 1, leftPct: 2.2, topPct: 8.07, widthPct: 95.6, heightPct: 43.01 },
          { num: 2, leftPct: 24.18, topPct: 83.14, widthPct: 34.89, heightPct: 11.83 },
        ],
      },
      steps: [
        'Write a personal introduction (max 200 words) without contact details.',
        'Upload a clear portrait (max 5 MB) and keep photo consent ticked.',
        'Add your phone, email and licence inside Contact & licences.',
      ],
      warning: 'Never put phone numbers, emails or links in your public intro.',
    },
    {
      pageId: 'page_04',
      number: '04',
      eyebrow: '04 · OPERATIONS',
      title: 'Languages, transport and service area',
      screenshot: {
        id: '04-transport-area',
        src: '/assets/handbook/en/04-transport-area.webp',
        alt: 'Languages offered checklist and Save changes button in Partner Passport',
        width: 366,
        height: 350,
        callouts: [
          { num: 1, leftPct: 2.46, topPct: 80.95, widthPct: 95.08, heightPct: 14.86 },
        ],
      },
      steps: [
        'Tick every language you speak, your notice window and transport capacity.',
        'Choose Nationwide or specific operating regions, then tap Save changes.',
      ],
      outcome: 'Only inquiries matching your regions and languages reach your Atelier.',
    },
    {
      pageId: 'page_05',
      number: '05',
      eyebrow: '05 · PRIORITY ROUTING',
      title: 'Selecting expertise and priorities',
      screenshot: {
        id: '05-expertise-priorities',
        src: '/assets/handbook/en/05-expertise-priorities.webp',
        alt: 'Applied expertise view showing 1st, 2nd and 3rd priority quotas (0/4 each) and search bar',
        width: 360,
        height: 279,
        callouts: [
          { num: 1, leftPct: 7.5, topPct: 17.32, widthPct: 85, heightPct: 20.16 },
          { num: 2, leftPct: 7.5, topPct: 74.31, widthPct: 85, heightPct: 17.2 },
        ],
      },
      steps: [
        'Check your 1st, 2nd and 3rd priority counters (max 4 each, 12 total).',
        'Search existing recommendations and reserve your strongest matches.',
      ],
      outcome: '1st-priority partners receive inquiries immediately; 2nd and 3rd follow if unanswered.',
    },
    {
      pageId: 'page_06',
      number: '06',
      eyebrow: '06 · EDITORIAL APPROVAL',
      title: 'Submitting your Passport for approval',
      screenshot: {
        id: '06-submit-approval',
        src: '/assets/handbook/en/06-submit-approval.webp',
        alt: 'Save draft and Submit for review buttons inside Introduction & photo',
        width: 364,
        height: 155,
        callouts: [
          { num: 1, leftPct: 2.2, topPct: 15.42, widthPct: 95.6, heightPct: 32.26 },
          { num: 2, leftPct: 2.2, topPct: 54.13, widthPct: 95.6, heightPct: 30.97 },
        ],
      },
      steps: [
        'Tap Save draft to store private edits without publishing.',
        'Tap Submit for review so IDEMO editors approve your Passport.',
      ],
      outcome: 'Button turns green (Submitted for review). If changes are requested, read the note, edit and resubmit.',
    },
    {
      pageId: 'page_07',
      number: '07',
      eyebrow: '07 · YOUR IDEAS',
      title: 'Proposing your own recommendations',
      screenshot: {
        id: '07-propose-experience',
        src: '/assets/handbook/en/07-propose-experience.webp',
        alt: 'Propose something new form showing Option A New spot and Option B Day package',
        width: 366,
        height: 280,
        callouts: [
          { num: 1, leftPct: 9.56, topPct: 0, widthPct: 39.34, heightPct: 20.18 },
          { num: 2, leftPct: 51.09, topPct: 0, widthPct: 39.34, heightPct: 20.18 },
        ],
      },
      steps: [
        'Choose Option A: New spot or Option B: Day package.',
        'Enter title, category, location and authentic details, then submit.',
      ],
      outcome: 'IDEMO reviews your proposal; approved packages route guest inquiries directly to you.',
    },
    {
      pageId: 'page_08',
      number: '08',
      eyebrow: '08 · COMMERCIAL OPENINGS',
      title: 'Creating offers and Private Openings',
      screenshot: {
        id: '08-private-openings',
        src: '/assets/handbook/en/08-private-openings.webp',
        alt: 'Private Openings panel in My Atelier with Publish and Manage buttons',
        width: 360,
        height: 357,
        callouts: [
          { num: 1, leftPct: 48.33, topPct: 12.39, widthPct: 26.39, heightPct: 12.32 },
        ],
      },
      steps: [
        'Authorised partners can tap + Publish in Private Openings to announce last-minute dates.',
        'Keep up to 2 live openings active; use Manage to update or close them.',
      ],
      outcome: 'Visible to visitors immediately, with zero IDEMO commission.',
    },
    {
      pageId: 'page_09',
      number: '09',
      eyebrow: '09 · OPEN REQUESTS BOARD',
      title: 'Understanding the Open Requests Board',
      screenshot: {
        id: '09-open-requests',
        src: '/assets/handbook/en/09-open-requests.webp',
        alt: 'Open Visitor Request card showing guest date, group size, budget and Prepare an offer button',
        width: 356,
        height: 360,
        callouts: [
          { num: 1, leftPct: 7.02, topPct: 82.94, widthPct: 85.96, heightPct: 13.33 },
        ],
      },
      steps: [
        'Review guest date, group size, language, budget and remaining slots (max 3 offers).',
        'Tap Prepare an offer when you can genuinely deliver the experience.',
      ],
      outcome: 'Opens the proposal sheet with your approved Passport linked automatically.',
    },
    {
      pageId: 'page_10',
      number: '10',
      eyebrow: '10 · SENDING PROPOSALS',
      title: 'Preparing and submitting a proposal',
      screenshot: {
        id: '10-prepare-proposal',
        src: '/assets/handbook/en/10-prepare-proposal.webp',
        alt: 'Prepare an offer drawer showing Propose alternative toggle, proposal details, Partner Passport included and Send proposal button',
        width: 388,
        height: 485,
        callouts: [
          { num: 1, leftPct: 51.03, topPct: 2.48, widthPct: 43.56, heightPct: 9.07 },
          { num: 2, leftPct: 5.41, topPct: 89.94, widthPct: 89.18, heightPct: 9.9 },
        ],
      },
      steps: [
        'Keep Accept as requested or switch to Propose alternative for another date.',
        'Write inclusions and indicative price (no contact info), then tap Send proposal.',
      ],
      warning: 'Phones, emails, links or WhatsApp/Viber automatically block submission.',
    },
    {
      pageId: 'page_11',
      number: '11',
      eyebrow: '11 · DIRECT BOOKING',
      title: 'Visitor confirmation and direct contact',
      screenshot: {
        id: '11-visitor-confirmation',
        src: '/assets/handbook/en/11-visitor-confirmation.webp',
        alt: 'Visitor confirmation card reading Your offer has been accepted with oxblood Acknowledge button',
        width: 360,
        height: 251,
        callouts: [
          { num: 1, leftPct: 11.11, topPct: 68.7, widthPct: 77.78, heightPct: 19.12 },
        ],
      },
      steps: [
        'A sent proposal is not booked until the visitor chooses your offer.',
        'Tap Acknowledge on the confirmed card to unlock direct guest contact.',
      ],
      outcome: 'Arrange meeting details and payment directly — 100% yours, 0% commission.',
    },
  ],
  dosAndDonts: {
    pageId: 'page_12',
    number: '12',
    eyebrow: '12 · QUICK REFERENCE',
    title: "Essential dos and don'ts",
    doHeading: 'DO',
    dos: [
      'Submit your Passport for review after completing all mandatory fields.',
      'Respond to assigned inquiries within 30 minutes.',
      'State clear inclusions and total or per-person rates.',
      'Tap Acknowledge on visitor confirmations to unlock direct contact.',
    ],
    dontHeading: "DON'T",
    donts: [
      'Never include phone, email, links or WhatsApp/Viber in intros or proposals.',
      'Never treat a draft or sent proposal as published or booked.',
      'Never exceed 200 words in your intro or 12 priority slots.',
    ],
    footerNote: 'All commercial terms and payments remain directly between you and your guests.',
  },
  contents: [
    { pageId: 'page_01', number: '01', title: 'Welcome to IDEMO' },
    { pageId: 'page_02', number: '02', title: 'Completing your Partner Passport' },
    { pageId: 'page_03', number: '03', title: 'Photograph, introduction and credentials' },
    { pageId: 'page_04', number: '04', title: 'Languages, transport and service area' },
    { pageId: 'page_05', number: '05', title: 'Selecting expertise and priorities' },
    { pageId: 'page_06', number: '06', title: 'Submitting your Passport for approval' },
    { pageId: 'page_07', number: '07', title: 'Proposing your own recommendations and experiences' },
    { pageId: 'page_08', number: '08', title: 'Creating offers and Private Openings' },
    { pageId: 'page_09', number: '09', title: 'Understanding the Open Requests Board' },
    { pageId: 'page_10', number: '10', title: 'Preparing and submitting a proposal' },
    { pageId: 'page_11', number: '11', title: 'Visitor confirmation and direct contact' },
    { pageId: 'page_12', number: '12', title: "Essential dos and don'ts" },
  ],
  labels: {
    outcomePrefix: 'Result',
    warningPrefix: 'Important',
    contentsTitle: 'Handbook contents',
    contentsSubtitle: 'Jump directly to any of the 12 pages.',
  },
  controls: {
    contents: 'Contents',
    close: 'Close',
    previousPage: 'Previous',
    nextPage: 'Next',
    reducedMotionOn: 'Calm',
    reducedMotionOff: '3D',
    reducedMotionAria: 'Toggle reduced-motion reading mode',
    pageOf: (current, total) => `${String(current).padStart(2, '0')} / ${String(total).padStart(2, '0')}`,
    openBookAria: "Open The Partner's Handbook",
    dialogAria: "The Partner's Handbook",
  },
};

export default HANDBOOK_EN;
