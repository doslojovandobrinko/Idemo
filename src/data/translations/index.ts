/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Full synchronous TRANSLATIONS barrel preserved for backward compatibility
 * with tests and studio utilities. Runtime visitor screens should prefer
 * `src/data/translations/loader.ts` so inactive locales remain code-split.
 */

import { en } from './locales/en';
import { sr } from './locales/sr';
import { hu } from './locales/hu';
import { es } from './locales/es';
import { de } from './locales/de';
import { ru } from './locales/ru';
import { zh } from './locales/zh';

export const TRANSLATIONS: Record<string, any> = {
  en,
  sr,
  hu,
  es,
  de,
  ru,
  zh,
};
