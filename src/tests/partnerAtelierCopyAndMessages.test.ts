/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Unit & contract tests for Partner Atelier 7-language copy dictionary
 * and honest Partner Messages disclosure (Creator Instruction #8).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getAtelierCopy,
  resolveAtelierLang,
  formatAtelierGreeting,
  formatAtelierProposalsAvailability,
  interpolateAtelierCount,
  type AtelierLangCode,
} from '../components/partnerAtelier/atelierCopy';
import { getPersonalRequestsUiCopy } from '../lib/personalRequestsApi';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}`);
    console.error(err);
    failed++;
  }
}

const ALL_SEVEN_LANGS: AtelierLangCode[] = ['en', 'sr', 'hu', 'ru', 'zh', 'de', 'es'];

test('ACM-01: All 7 IDEMO languages resolve cleanly and expose non-empty greetings, Option B counters, and honest Messages disclosure', () => {
  for (const lang of ALL_SEVEN_LANGS) {
    assert.equal(resolveAtelierLang(lang), lang, `Expected ${lang} to resolve directly`);
    const copy = getAtelierCopy(lang);
    assert.ok(copy.eyebrow.trim().length > 0, `${lang}: eyebrow missing`);
    assert.ok(copy.greetingMorning.trim().length > 0, `${lang}: greetingMorning missing`);
    assert.ok(copy.greetingAfternoon.trim().length > 0, `${lang}: greetingAfternoon missing`);
    assert.ok(copy.greetingEvening.trim().length > 0, `${lang}: greetingEvening missing`);
    assert.ok(copy.counterNeedsAttention.trim().length > 0, `${lang}: counterNeedsAttention missing`);
    assert.ok(copy.counterAwaitingVisitor.trim().length > 0, `${lang}: counterAwaitingVisitor missing`);
    assert.ok(copy.counterToAcknowledge.trim().length > 0, `${lang}: counterToAcknowledge missing`);
    assert.ok(copy.messagesHeading.trim().length > 0, `${lang}: messagesHeading missing`);
    assert.ok(copy.messagesDisclosureLine1.trim().length > 0, `${lang}: messagesDisclosureLine1 missing`);
    assert.ok(copy.messagesDisclosureLine2.trim().length > 0, `${lang}: messagesDisclosureLine2 missing`);
    assert.ok(copy.messagesOpenEmailCta.trim().length > 0, `${lang}: messagesOpenEmailCta missing`);
  }
});

test('ACM-02: Regional variants (hr, me, bs) map cleanly to sr and unknown codes fall back to en', () => {
  assert.equal(resolveAtelierLang('hr'), 'sr');
  assert.equal(resolveAtelierLang('me'), 'sr');
  assert.equal(resolveAtelierLang('bs'), 'sr');
  assert.equal(resolveAtelierLang('fr'), 'en');
  assert.equal(resolveAtelierLang(undefined), 'en');
});

test('ACM-03: English Messages copy uses honest email-app handoff wording and avoids misleading secure-chat claims', () => {
  const en = getAtelierCopy('en');
  assert.equal(en.messagesHeading, 'Contact IDEMO Office');
  assert.equal(en.messagesDisclosureLine1, 'Your email app will open to complete sending.');
  assert.equal(en.messagesDisclosureLine2, 'A copy is saved on this device.');
  assert.doesNotMatch(
    `${en.messagesHeading} ${en.messagesDisclosureLine1} ${en.messagesDisclosureLine2}`.toLowerCase(),
    /secure thread|end-to-end|live chat|cloud synced/
  );
});

test('ACM-04: PartnersScreen renders honest Messages disclosure and removes legacy "Secure Thread" label', () => {
  const src = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf-8');
  assert.ok(
    src.includes('data-testid="partner-messages-honest-disclosure"'),
    'PartnersScreen must render honest disclosure container in Messages view'
  );
  assert.ok(
    src.includes('atelierCopy.messagesDisclosureLine1') &&
      src.includes('atelierCopy.messagesDisclosureLine2'),
    'PartnersScreen must render 7-language honest disclosure copy'
  );
  assert.ok(
    !src.includes('Secure Thread • office@idemo.group'),
    'Legacy misleading "Secure Thread" banner must be removed'
  );
  assert.ok(
    !src.includes('Type secure reply to IDEMO team...'),
    'Legacy misleading "Type secure reply" placeholder must be removed'
  );
});

test('ACM-05: Greeting formatter respects time of day and interpolates partner first name cleanly', () => {
  const morning = new Date('2026-12-19T09:00:00');
  const afternoon = new Date('2026-12-19T14:00:00');
  const evening = new Date('2026-12-19T20:00:00');

  assert.equal(formatAtelierGreeting('en', 'Marko Petrović', morning), 'Good morning, Marko');
  assert.equal(formatAtelierGreeting('sr', 'Jelena Jovanović', afternoon), 'Dobar dan, Jelena');
  assert.equal(formatAtelierGreeting('de', 'Lukas Weber', evening), 'Guten Abend, Lukas');
  assert.equal(formatAtelierGreeting('en', '', morning), 'Good morning');
  assert.equal(interpolateAtelierCount('{n} requests need your response', 3), '3 requests need your response');
});

test('ACM-06: Zero Workstream B (Professional Workshop) references introduced into Partner Atelier code', () => {
  const files = [
    'src/components/partnerAtelier/atelierCopy.ts',
    'src/components/partnerAtelier/AtelierPrimitives.tsx',
    'src/utils/partnerAtelierMedia.ts',
    'src/utils/partnerAtelierCounters.ts',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.resolve(rel), 'utf-8');
    assert.doesNotMatch(
      content,
      /professional_workshop|workshop_rooms|workstream_b|collaboration_room/i,
      `${rel} must not contain Workstream B placeholders or flags`
    );
  }
});

test('ACM-07: Brand Philosophy statement is present in all 7 languages and placed exclusively beneath the public Partner Community hero', () => {
  for (const lang of ALL_SEVEN_LANGS) {
    const copy = getAtelierCopy(lang);
    assert.ok(copy.brandPhilosophyLine1.trim().length > 0, `${lang}: brandPhilosophyLine1 missing`);
    assert.ok(copy.brandPhilosophyLine2.trim().length > 0, `${lang}: brandPhilosophyLine2 missing`);
    assert.ok(copy.brandPhilosophyLine3.trim().length > 0, `${lang}: brandPhilosophyLine3 missing`);
  }
  const en = getAtelierCopy('en');
  assert.equal(en.brandPhilosophyLine1, 'Our visitors are collectors of life’s rare and unforgettable moments.');
  assert.equal(en.brandPhilosophyLine2, 'IDEMO partners and associates are the artisans who bring these masterpieces to life.');
  assert.equal(en.brandPhilosophyLine3, 'IDEMO is the curator that brings them together.');

  const src = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf-8');
  const matches = src.match(/data-testid="partner-community-brand-philosophy"/g) || [];
  assert.equal(matches.length, 1, 'Brand Philosophy must appear once beneath public Partner Community hero only');
  const philosophyIdx = src.indexOf('data-testid="partner-community-brand-philosophy"');
  const authHubIdx = src.indexOf('data-testid="authenticated-associate-hub"');
  assert.ok(philosophyIdx > 0 && authHubIdx > philosophyIdx, 'Brand Philosophy must appear in public Community block before authenticated workspace');
});

test('ACM-08: Confirmation surface uses Ivory/Sage/Oxblood editorial design and natural wording across all 7 languages', () => {
  for (const lang of ALL_SEVEN_LANGS) {
    const copy = getAtelierCopy(lang);
    assert.ok(copy.confirmationHeading.trim().length > 0, `${lang}: confirmationHeading missing`);
    assert.ok(copy.confirmationBody.trim().length > 0, `${lang}: confirmationBody missing`);
    assert.ok(copy.confirmationStatusLabel.trim().length > 0, `${lang}: confirmationStatusLabel missing`);
    assert.ok(copy.confirmationAcknowledgeCta.trim().length > 0, `${lang}: confirmationAcknowledgeCta missing`);
    assert.ok(copy.confirmationAcknowledgedLabel.trim().length > 0, `${lang}: confirmationAcknowledgedLabel missing`);
  }
  const en = getAtelierCopy('en');
  assert.equal(en.confirmationHeading, 'Your offer has been accepted.');
  assert.equal(en.confirmationBody, 'Your guests have chosen you. You can now contact them directly to arrange the details.');

  const src = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf-8');
  assert.ok(
    src.includes('data-testid="partner-confirmation-editorial-surface"'),
    'PartnersScreen must render the editorial confirmation surface'
  );
  assert.ok(!src.includes('bg-[#223528]'), 'Dark-green #223528 confirmation banner must be removed');
  assert.ok(!src.includes('NEW TRAVELER CONFIRMATION — ARRANGEMENT LOCKED!'), 'Obsolete uppercase confirmation headline must be removed');
});

test('ACM-09: Gate 4A approved 7-language terminology and non-bureaucratic entrance copy verified', () => {
  const expected: Record<
    AtelierLangCode,
    { community: string; atelier: string; passport: string; enterCommunity: string; enterAtelier: string }
  > = {
    en: {
      community: 'Partner Community',
      atelier: 'My Atelier',
      passport: 'Partner Passport',
      enterCommunity: 'Enter the Partner Community',
      enterAtelier: 'Enter my Atelier',
    },
    sr: {
      community: 'Zajednica partnera',
      atelier: 'Moja radionica',
      passport: 'Partnerski pasoš',
      enterCommunity: 'Uđi u zajednicu partnera',
      enterAtelier: 'Uđi u moju radionicu',
    },
    hu: {
      community: 'Partnerközösség',
      atelier: 'Műhelyem',
      passport: 'Partner Útlevél',
      enterCommunity: 'Belépés a partnerközösségbe',
      enterAtelier: 'Belépés a Műhelyembe',
    },
    de: {
      community: 'Partner-Gemeinschaft',
      atelier: 'Mein Atelier',
      passport: 'Partner-Pass',
      enterCommunity: 'Zur Partner-Gemeinschaft',
      enterAtelier: 'Mein Atelier öffnen',
    },
    es: {
      community: 'Comunidad de Socios',
      atelier: 'Mi Taller',
      passport: 'Pasaporte de Socio',
      enterCommunity: 'Entrar en la Comunidad de Socios',
      enterAtelier: 'Entrar en Mi Taller',
    },
    ru: {
      community: 'Сообщество партнёров',
      atelier: 'Моя мастерская',
      passport: 'Паспорт партнёра',
      enterCommunity: 'Войти в сообщество партнёров',
      enterAtelier: 'Войти в мою мастерскую',
    },
    zh: {
      community: '合作伙伴社区',
      atelier: '我的工作室',
      passport: '合作伙伴护照',
      enterCommunity: '进入合作伙伴社区',
      enterAtelier: '进入我的工作室',
    },
  };

  for (const lang of ALL_SEVEN_LANGS) {
    const copy = getAtelierCopy(lang);
    assert.equal(copy.communityName, expected[lang].community, `${lang}: communityName mismatch`);
    assert.equal(copy.myAtelierLabel, expected[lang].atelier, `${lang}: myAtelierLabel mismatch`);
    assert.equal(copy.eyebrow, expected[lang].atelier, `${lang}: eyebrow mismatch`);
    assert.equal(copy.sectionPassport, expected[lang].passport, `${lang}: sectionPassport mismatch`);
    assert.equal(copy.lobbyAccessCommunity, expected[lang].enterCommunity, `${lang}: lobbyAccessCommunity mismatch`);
    assert.equal(copy.lobbyPartnerSignIn, expected[lang].enterAtelier, `${lang}: lobbyPartnerSignIn mismatch`);
  }
});

test('ACM-10: Zero FIFO jargon in user-facing Open Visitor Requests copy across all 7 languages', () => {
  for (const lang of ALL_SEVEN_LANGS) {
    const uiCopy = getPersonalRequestsUiCopy(lang);
    assert.doesNotMatch(
      `${uiCopy.whiteboardTitle} ${uiCopy.whiteboardSubtitle}`,
      /fifo|先到先得|po redosledu/i,
      `${lang}: technical FIFO wording must not appear in user-facing copy`
    );
  }
  assert.equal(formatAtelierProposalsAvailability('en', 2), 'Two proposals still welcome');
  assert.equal(formatAtelierProposalsAvailability('en', 1), 'One proposal still welcome');
  assert.equal(formatAtelierProposalsAvailability('en', 3), 'Three proposals welcome');
  assert.equal(formatAtelierProposalsAvailability('en', 0), 'Three proposals received');
});

test('ACM-11: Returning Partner Access sits near top above Editorial Notices and Open Requests, with compact notices and monogram-free Open Requests', () => {
  const partnersSrc = fs.readFileSync(path.resolve('src/components/PartnersScreen.tsx'), 'utf-8');
  const philosophyIdx = partnersSrc.indexOf('data-testid="partner-community-brand-philosophy"');
  const quickAccessIdx = partnersSrc.indexOf('data-testid="returning-partner-quick-access"');
  const noticesIdx = partnersSrc.indexOf('data-testid="partner-community-editorial-notices"');
  const publicWhiteboardIdx = partnersSrc.indexOf('<OpenRequestsWhiteboard');

  assert.ok(philosophyIdx > 0, 'Brand Philosophy must exist');
  assert.ok(quickAccessIdx > philosophyIdx, 'Returning Partner Access must appear right beneath Brand Philosophy');
  assert.ok(noticesIdx > quickAccessIdx, 'Editorial Notices must appear below Returning Partner Access');
  assert.ok(publicWhiteboardIdx > noticesIdx, 'Open Visitor Requests must appear below Editorial Notices');
  assert.ok(partnersSrc.includes('line-clamp-2'), 'Editorial Notices must render compact 2-line preview when collapsed');
  assert.ok(!partnersSrc.includes('Verify Network Authorization'), 'Bureaucratic entrance CTA must be removed');
  assert.ok(!partnersSrc.includes('Open Personal Atelier'), 'Legacy login CTA must be replaced with Enter my Atelier');

  const whiteboardSrc = fs.readFileSync(path.resolve('src/components/OpenRequestsWhiteboard.tsx'), 'utf-8');
  assert.ok(
    whiteboardSrc.includes('resolveAtelierOpenRequestMedia'),
    'OpenRequestsWhiteboard must use Principle 40-safe resolveAtelierOpenRequestMedia'
  );
  const thumbMatches = whiteboardSrc.match(/<AtelierThumbnail/g) || [];
  assert.equal(
    thumbMatches.length,
    1,
    'AtelierThumbnail must appear ONLY once (for partner portrait in proposal sheet), never as decorative destination monograms on request cards'
  );
});

console.log(`\nPartner Atelier Copy & Messages Tests: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
