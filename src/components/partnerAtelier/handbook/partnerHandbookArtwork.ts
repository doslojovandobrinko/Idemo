/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Handbook — Monochromatic Graphite Panoramic Illustration Registry
 *
 * Reuses 3 high-craft 780×360 monochromatic graphite WebPs (~110 KB total)
 * across all 12 Partner Handbook pages (01–12). Zero embedded text, zero
 * numbers, zero overlaid pin markers, zero colour bleed.
 */

import type { HandbookPageId } from './partnerHandbookContent';

export interface PartnerHandbookArtworkSpec {
  src: string;
  alt: string;
  testId: string;
}

const CONCIERGE_WELCOME: PartnerHandbookArtworkSpec = {
  src: '/assets/handbook/illustrations/01_concierge_welcome.webp',
  alt: 'Monochrome graphite sketch of a boutique European hotel reception desk and welcoming concierge',
  testId: 'partner-handbook-illus-concierge',
};

const CURATION_CRAFT: PartnerHandbookArtworkSpec = {
  src: '/assets/handbook/illustrations/02_curation_craft.webp',
  alt: 'Monochrome graphite sketch of a sunlit courtyard table prepared with open folio, cups and olive branch',
  testId: 'partner-handbook-illus-craft',
};

const GUEST_HANDSHAKE: PartnerHandbookArtworkSpec = {
  src: '/assets/handbook/illustrations/03_guest_handshake.webp',
  alt: 'Monochrome graphite sketch of a local host reviewing a folded map with two travellers at a café terrace',
  testId: 'partner-handbook-illus-handshake',
};

export const PARTNER_HANDBOOK_ARTWORK: Record<HandbookPageId, PartnerHandbookArtworkSpec> = {
  page_01: CONCIERGE_WELCOME,
  page_02: CONCIERGE_WELCOME,
  page_03: CONCIERGE_WELCOME,
  page_04: CURATION_CRAFT,
  page_05: CURATION_CRAFT,
  page_06: CONCIERGE_WELCOME,
  page_07: CURATION_CRAFT,
  page_08: CURATION_CRAFT,
  page_09: GUEST_HANDSHAKE,
  page_10: GUEST_HANDSHAKE,
  page_11: GUEST_HANDSHAKE,
  page_12: GUEST_HANDSHAKE,
};
