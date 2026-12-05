/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { safeStorage } from './safeStorage';

export const EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY = 'idemo_flag_explore_category_carousel';

export const FEATURE_FLAGS = {
  /**
   * Controls photographic 3:4 category carousel presentation on ExploreScreen.
   * Disabled by default to preserve the validated horizontal pill selector until approved.
   */
  EXPLORE_CATEGORY_CAROUSEL_ENABLED: false,
} as const;

export function isDevelopmentPreviewEnvironment(): boolean {
  try {
    if (typeof import.meta !== 'undefined' && Boolean((import.meta as any).env?.DEV)) {
      return true;
    }
    if (typeof window !== 'undefined' && window.location?.hostname) {
      const host = window.location.hostname;
      if (
        host.includes('ais-dev-') ||
        host.includes('ais-pre-') ||
        host === 'localhost' ||
        host === '127.0.0.1'
      ) {
        return true;
      }
    }
  } catch {
    // Fail safe to non-dev
  }
  return false;
}

export function isExploreCategoryCarouselEnabled(): boolean {
  try {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      const paramValue = params.get('exploreCategoryCarousel');
      if (paramValue === '1' || paramValue === 'true') return true;
      if (paramValue === '0' || paramValue === 'false') return false;
    }
    const stored = safeStorage.getItem(EXPLORE_CATEGORY_CAROUSEL_STORAGE_KEY);
    if (stored === 'true' || stored === '1') return true;
    if (stored === 'false' || stored === '0') return false;
  } catch {
    // Fail safe to default constant
  }
  if (isDevelopmentPreviewEnvironment()) {
    return true;
  }
  return FEATURE_FLAGS.EXPLORE_CATEGORY_CAROUSEL_ENABLED;
}
