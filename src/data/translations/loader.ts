/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Lazy UI Locale Loader
 * Keeps English (`en`) eagerly available for instant first paint & safe fallback,
 * while dynamically code-splitting the 5 non-English UI locale packs (`sr`, `es`, `de`, `ru`, `zh`)
 * so visitors only download the language they actually use.
 */

import { en } from './locales/en';

export type SupportedUiLocale = 'en' | 'sr' | 'hu' | 'es' | 'de' | 'ru' | 'zh';

export const UI_TRANSLATIONS: Record<string, any> = {
  en,
};

const inFlightLoads = new Map<string, Promise<boolean>>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // Non-fatal subscriber error
    }
  });
}

export function subscribeUiTranslations(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isUiTranslationLoaded(lang: string): boolean {
  return Boolean(lang && UI_TRANSLATIONS[lang]);
}

export async function ensureUiTranslationLoaded(lang?: string | null): Promise<boolean> {
  if (!lang || lang === 'en') return true;
  if (UI_TRANSLATIONS[lang]) return true;

  const existing = inFlightLoads.get(lang);
  if (existing) return existing;

  const loaderPromise = (async () => {
    try {
      switch (lang) {
        case 'sr': {
          const mod = await import('./locales/sr');
          UI_TRANSLATIONS.sr = mod.sr;
          break;
        }
        case 'hu': {
          const mod = await import('./locales/hu');
          UI_TRANSLATIONS.hu = mod.hu;
          break;
        }
        case 'es': {
          const mod = await import('./locales/es');
          UI_TRANSLATIONS.es = mod.es;
          break;
        }
        case 'de': {
          const mod = await import('./locales/de');
          UI_TRANSLATIONS.de = mod.de;
          break;
        }
        case 'ru': {
          const mod = await import('./locales/ru');
          UI_TRANSLATIONS.ru = mod.ru;
          break;
        }
        case 'zh': {
          const mod = await import('./locales/zh');
          UI_TRANSLATIONS.zh = mod.zh;
          break;
        }
        default:
          return false;
      }
      notifyListeners();
      return true;
    } catch (err) {
      console.warn(`[IDEMO UI Translations] Could not load locale "${lang}", falling back to EN:`, err);
      return false;
    } finally {
      inFlightLoads.delete(lang);
    }
  })();

  inFlightLoads.set(lang, loaderPromise);
  return loaderPromise;
}
