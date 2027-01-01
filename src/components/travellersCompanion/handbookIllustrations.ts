/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Visitor Handbook Monochromatic Graphite Illustration Registry
 *
 * Universal Handbook Design Standard (Governance Version 1.3):
 * - 8 monochromatic black-ink & graphite watercolour panoramic illustrations
 *   (`public/assets/companion/illustrations/*.webp`, 780×360 ≈ 15–20% mobile height).
 * - Light tonal density with soft feathered edges blending into #FAF9F5 ivory.
 * - Zero saturated colours, zero embedded text/numbers, zero overlaid pin markers.
 * - Zero country-specific landmarks (prevents Serbian landmark bleed into ME/HR/HU/ES/IT/GR/TR).
 */

import type { CompanionInstructionalPageId } from './companionContextMap';

export interface HandbookIllustrationSpec {
  id: CompanionInstructionalPageId;
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const HANDBOOK_ILLUSTRATIONS: Record<
  CompanionInstructionalPageId,
  HandbookIllustrationSpec
> = {
  page_01: {
    id: 'page_01',
    src: '/assets/companion/illustrations/01_home_discovery.webp',
    alt: 'Monochromatic graphite illustration of a sunlit European terrace and stone village rooftops.',
    width: 780,
    height: 360,
  },
  page_02: {
    id: 'page_02',
    src: '/assets/companion/illustrations/02_mood_orbit.webp',
    alt: 'Monochromatic graphite illustration of a compass rose over rolling hills and a village path.',
    width: 780,
    height: 360,
  },
  page_03: {
    id: 'page_03',
    src: '/assets/companion/illustrations/03_explore_filters.webp',
    alt: 'Monochromatic graphite illustration of an arched European lane and artisan pottery doorway.',
    width: 780,
    height: 360,
  },
  page_04: {
    id: 'page_04',
    src: '/assets/companion/illustrations/04_saved_places.webp',
    alt: 'Monochromatic graphite illustration of an open travel sketchbook, postcards, and olive sprig.',
    width: 780,
    height: 360,
  },
  page_05: {
    id: 'page_05',
    src: '/assets/companion/illustrations/05_travel_planner.webp',
    alt: 'Monochromatic graphite illustration of a calm European river beside a hillside town and stone arch.',
    width: 780,
    height: 360,
  },
  page_06: {
    id: 'page_06',
    src: '/assets/companion/illustrations/06_personal_requests.webp',
    alt: 'Monochromatic graphite illustration of a local host welcoming travellers along a quiet cobbled lane.',
    width: 780,
    height: 360,
  },
  page_07: {
    id: 'page_07',
    src: '/assets/companion/illustrations/07_proposals_handshake.webp',
    alt: 'Monochromatic graphite illustration of travellers reviewing a map together with a local host at a cafe.',
    width: 780,
    height: 360,
  },
  page_08: {
    id: 'page_08',
    src: '/assets/companion/illustrations/08_useful_tools.webp',
    alt: 'Monochromatic graphite illustration of a folded map, compass, pocket notebook, coffee, and glasses.',
    width: 780,
    height: 360,
  },
};

export const ALL_HANDBOOK_ILLUSTRATION_URLS: readonly string[] = Object.values(
  HANDBOOK_ILLUSTRATIONS
).map((spec) => spec.src);

export function getHandbookIllustration(
  pageId: CompanionInstructionalPageId
): HandbookIllustrationSpec {
  return HANDBOOK_ILLUSTRATIONS[pageId];
}
