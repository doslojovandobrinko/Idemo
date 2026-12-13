/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Reversible Launch Mode Switch — Option 1 (Direct-to-Home Launch).
 *
 * Flip `DIRECT_TO_HOME_LAUNCH` to `false` to immediately restore the classic
 * Landing Screen entry + Home-to-Landing back chevron without touching any
 * screen component code.
 *
 * Live preview override (zero rebuild required for side-by-side testing):
 *   - ?launch=landing -> forces classic Landing card entry
 *   - ?launch=home    -> forces direct-to-Home entry
 */
export const DIRECT_TO_HOME_LAUNCH = false;

export const PREFERRED_LANGUAGE_STORAGE_KEY = 'idemo_preferred_language_v1';

export type SupportedLaunchLanguage = 'en' | 'sr' | 'hu' | 'es' | 'de' | 'ru' | 'zh';

const SUPPORTED_LAUNCH_LANGUAGES: readonly SupportedLaunchLanguage[] = [
  'en',
  'sr',
  'hu',
  'es',
  'de',
  'ru',
  'zh',
];

export function isSupportedLaunchLanguage(code: string | null | undefined): code is SupportedLaunchLanguage {
  if (!code) return false;
  return (SUPPORTED_LAUNCH_LANGUAGES as readonly string[]).includes(code.toLowerCase());
}

export function resolveDirectToHomeLaunch(searchOverride?: string): boolean {
  try {
    const search =
      typeof searchOverride === 'string'
        ? searchOverride
        : typeof window !== 'undefined' && window.location
          ? window.location.search
          : '';
    if (search) {
      const params = new URLSearchParams(search);
      const launchParam = (params.get('launch') || '').trim().toLowerCase();
      if (launchParam === 'landing') return false;
      if (launchParam === 'home') return true;
    }
  } catch {
    // Ignore malformed query string
  }
  return DIRECT_TO_HOME_LAUNCH;
}

export function resolveInitialScreen(searchOverride?: string): 'home' | 'landing' {
  return resolveDirectToHomeLaunch(searchOverride) ? 'home' : 'landing';
}

/**
 * Determines initial visitor language on launch:
 * 1. Saved visitor preference (`idemo_preferred_language_v1`) always wins.
 * 2. Otherwise, auto-detects from device/browser language (`sr`, `es`, `de`, `ru`, `zh`, `en`).
 * 3. Falls back cleanly to `'en'`.
 */
export function resolveInitialLanguage(
  storedLang?: string | null,
  browserLanguages?: readonly string[]
): SupportedLaunchLanguage {
  const cleanStored = (storedLang || '').trim().toLowerCase();
  if (isSupportedLaunchLanguage(cleanStored)) {
    return cleanStored;
  }

  const candidates: string[] = Array.isArray(browserLanguages)
    ? [...browserLanguages]
    : typeof navigator !== 'undefined'
      ? [
          ...(Array.isArray(navigator.languages) ? navigator.languages : []),
          ...(navigator.language ? [navigator.language] : []),
        ]
      : [];

  for (const rawLocale of candidates) {
    const prefix = String(rawLocale || '')
      .trim()
      .toLowerCase()
      .split(/[-_]/)[0];
    if (isSupportedLaunchLanguage(prefix)) {
      return prefix;
    }
  }

  return 'en';
}
