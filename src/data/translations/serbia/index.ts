/**
 * IDEMO Canonical Serbia Baseline v2 — Combined 6-Language Translation Matrix
 * Work Package: WP-09
 */

import { srCanonicalTranslations } from './srTranslations';
import { zhCanonicalTranslations } from './zhTranslations';
import { deCanonicalTranslations } from './deTranslations';
import { ruCanonicalTranslations } from './ruTranslations';
import { esCanonicalTranslations } from './esTranslations';
import { PILOT_STOP_MISSING_TRANSLATIONS } from './pilotStopTranslations';

export const CANONICAL_SERBIA_TRANSLATIONS: Record<string, Record<string, { title: string; shortDescription: string; longDescription: string; location: string }>> = {
  sr: { ...PILOT_STOP_MISSING_TRANSLATIONS.sr, ...srCanonicalTranslations },
  zh: { ...PILOT_STOP_MISSING_TRANSLATIONS.zh, ...zhCanonicalTranslations },
  de: { ...PILOT_STOP_MISSING_TRANSLATIONS.de, ...deCanonicalTranslations },
  ru: { ...PILOT_STOP_MISSING_TRANSLATIONS.ru, ...ruCanonicalTranslations },
  es: { ...PILOT_STOP_MISSING_TRANSLATIONS.es, ...esCanonicalTranslations },
  hu: { ...PILOT_STOP_MISSING_TRANSLATIONS.hu },
};
