/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Dependency-neutral editorial cost parser and outing budget evaluator (Gate 3C).
 *
 * Design invariants:
 * - Zero circular dependencies (pure TypeScript, no engine/UI/service imports).
 * - Deterministic & offline-only using existing IDEMO reference conversion rates
 *   (1 EUR ≈ 117 RSD, 1 EUR ≈ 395 HUF; no live exchange-rate calls).
 * - Never converts unknown expenditure silently to zero.
 * - Never interprets unrelated numbers, percentages, durations, years, or quantities as prices.
 * - Evaluates budget boundaries on unrounded EUR totals before display rounding.
 */

export const REFERENCE_EUR_CONVERSION_RATES = {
  EUR: 1,
  RSD: 117,
  HUF: 395,
} as const;

export type SupportedCostCurrency = keyof typeof REFERENCE_EUR_CONVERSION_RATES;
export type ParsedCostKind = 'free' | 'exact' | 'range' | 'open_ended' | 'unknown';
export type CostPricingUnit =
  | 'per_person'
  | 'group'
  | 'per_night'
  | 'per_day'
  | 'vehicle_shared'
  | 'unspecified';

export interface ParsedCost {
  /** Original editorial cost string preserved verbatim */
  raw: string;
  kind: ParsedCostKind;
  /** Minimum estimated expenditure in EUR (2-decimal precision, null if unknown) */
  minEur: number | null;
  /** Maximum estimated expenditure in EUR (2-decimal precision, null if unknown or open-ended) */
  maxEur: number | null;
  /** True when upper bound is open-ended (e.g. "€100+", "From €100", "€1800–€6500+") */
  isOpenEnded: boolean;
  /** True only when the complete experience is genuinely free (€0 min & €0 max) */
  isFree: boolean;
  /** True when voluntary donation wording accompanies a Free cost */
  hasVoluntaryDonation: boolean;
  /** Source currency used to derive EUR values */
  sourceCurrency: SupportedCostCurrency | null;
  /** Detected pricing basis */
  pricingUnit: CostPricingUnit;
  /** Preserved upper numeric anchor on open-ended ranges (e.g. 6500 for "€1800–€6500+") */
  statedUpperAnchorEur: number | null;
}

export type BudgetMode = 'preferred' | 'strict';
export type BudgetStatus =
  | 'within_budget'
  | 'may_exceed_budget'
  | 'above_budget'
  | 'requires_confirmation';

export type BudgetTier = 1 | 2 | 3;

export interface OutingTransportCostsInput {
  mobility: 'no_car' | 'with_car';
  /** Outbound transport EUR (0 for walk or own car; null if required taxi fare unknown) */
  outboundEur: number | null;
  /** Inter-stop transport EUR (0 for single-stop, walk, or own car; null if required taxi fare unknown) */
  interStopEur: number | null;
  /** Return transport EUR (0 for walk or own car; null if required taxi fare unknown) */
  returnEur: number | null;
  /** True when all legs are walking */
  isAllWalk?: boolean;
}

export interface OutingBudgetEvaluation {
  budgetEur: number | null;
  /** Known minimum venue spend across stops (single-traveller reference basis; null if no known venue floor) */
  venueMinEur: number | null;
  /** Known maximum venue spend across all stops (null if any stop is unknown or open-ended) */
  venueMaxEur: number | null;
  /** Preserved stated upper anchor across stops when open-ended ranges are present and no stop is unknown */
  venueStatedUpperAnchorEur: number | null;
  /** Sum of outbound + inter-stop + return transport EUR (null if required transport unknown) */
  transportTotalEur: number | null;
  /** Known minimum total outing expenditure in EUR (venue floor + transport; null if completely unknown) */
  totalMinEur: number | null;
  /** Complete known upper total expenditure in EUR (null if any stop/transport is unknown or open-ended) */
  totalMaxEur: number | null;
  /** Preserved upper anchor total (venue anchor + transport) for open-ended display without implying a guaranteed cap */
  totalStatedUpperAnchorEur: number | null;
  hasAnyKnownVenueCost: boolean;
  hasUnknownVenueCost: boolean;
  hasOpenEndedVenueCost: boolean;
  hasUnknownTransportCost: boolean;
  hasGroupPricing: boolean;
  hasVoluntaryDonation: boolean;
  allStopsFree: boolean;
  isAllWalk: boolean;
  excludesFuelAndParking: boolean;
  /** True iff complete upper expenditure is known and finite across all stops and required transport */
  isCompleteUpperKnown: boolean;
  /** Budget classification (null when no active visitor budget ceiling was supplied) */
  status: BudgetStatus | null;
  /** Preferred-mode affordability tier (1 = within budget, 2 = may exceed / confirm, 3 = above budget) */
  tier: BudgetTier;
  /** True iff outing strictly qualifies under Strict mode (known upper total <= budgetEur before display rounding) */
  qualifiesForStrict: boolean;
}

const FREE_WORD_RE =
  /(?:^|[\s(/,;–—-])(?:free|besplatno|ingyenes|díjmentes|gratis|kostenlos|kostenfrei)(?=$|[\s)/,;–—-]|$)|бесплатно|免费/i;
const DONATION_WORD_RE =
  /\b(?:donation|donations|donacija|donacije|adomány|spende|donación)\b|пожертвован|捐赠/i;
const OPEN_ENDED_PREFIX_RE =
  /(?:^|[\s(/,;–—-])(?:from|starting\s+(?:at|from)|over|above|min(?:imum)?|od|ab|desde|от)\s*$/i;
const OPEN_ENDED_SUFFIX_RE = /^\s*(?:\+|and\s+up|upwards|or\s+more|-tól|-től|起)/i;
const UP_TO_PREFIX_RE = /(?:^|[\s(/,;–—-])(?:up\s+to|max(?:imum)?|do|bis\s+zu|hasta|до)\s*$/i;
const UNSUPPORTED_CURRENCY_RE =
  /(?:[$£¥₩₽₺]|(?:\b(?:usd|gbp|chf|aud|cad|jpy|bam|czk|pln|ron|bgn|nok|sek|dkk)\b))/i;

const EUR_MARKER_RE = /(?:€|\beur\b)/i;
const RSD_MARKER_RE = /\b(?:rsd|din(?:ar|ara|ars)?)\b/i;
const HUF_MARKER_RE = /(?:(?:\b(?:huf|ft|forint)\b)|ft\.)/i;

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function unknownCost(raw: string, pricingUnit: CostPricingUnit = 'unspecified'): ParsedCost {
  return {
    raw,
    kind: 'unknown',
    minEur: null,
    maxEur: null,
    isOpenEnded: false,
    isFree: false,
    hasVoluntaryDonation: false,
    sourceCurrency: null,
    pricingUnit,
    statedUpperAnchorEur: null,
  };
}

function detectPricingUnit(text: string): CostPricingUnit {
  const lower = text.toLowerCase();
  if (
    /\b(?:per\s+group|for\s+(?:a\s+)?group|group\s+(?:rate|price|of)|private\s+group|per\s+boat|private\s+driver|private\s+transfer|per\s+party)\b/i.test(
      lower
    )
  ) {
    return 'group';
  }
  if (/\b(?:per\s+vehicle|per\s+car|shared\s+taxi|per\s+taxi)\b/i.test(lower)) {
    return 'vehicle_shared';
  }
  if (/\b(?:per\s+night|\/\s*night|po\s+noći|éjszaka)\b/i.test(lower)) {
    return 'per_night';
  }
  if (/\b(?:per\s+day|\/\s*day|po\s+danu|naponta)\b/i.test(lower)) {
    return 'per_day';
  }
  if (/\b(?:per\s+person|\/\s*person|p\.?p\.?|po\s+osobi|főre|\/\s*fő)\b/i.test(lower)) {
    return 'per_person';
  }
  return 'unspecified';
}

/**
 * Parses a localized numeric token handling both US/EN (`1,800.50`, `11,000`)
 * and European (`1.800,50`, `11.000`, `11 000`, `12,50`) separators.
 */
export function parseNumericToken(rawToken: string): number | null {
  const cleaned = String(rawToken || '').trim();
  if (!cleaned || !/^\d[\d\s.,]*$/.test(cleaned)) return null;

  // Reject bare trailing separators
  if (/[.,\s]$/.test(cleaned)) return null;

  // Remove internal whitespace thousands separators (only valid before 3-digit groups)
  if (/\s/.test(cleaned)) {
    if (!/^\d{1,3}(?:\s\d{3})+(?:[.,]\d{1,2})?$/.test(cleaned)) return null;
    const compact = cleaned.replace(/\s+/g, '').replace(',', '.');
    const val = Number(compact);
    return Number.isFinite(val) && val >= 0 ? val : null;
  }

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // Both present: last separator is decimal if followed by 1-2 digits
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      // European: 1.234,56
      if (!/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(cleaned)) return null;
      const val = Number(cleaned.replace(/\./g, '').replace(',', '.'));
      return Number.isFinite(val) && val >= 0 ? val : null;
    } else {
      // English: 1,234.56
      if (!/^\d{1,3}(?:,\d{3})+\.\d{1,2}$/.test(cleaned)) return null;
      const val = Number(cleaned.replace(/,/g, ''));
      return Number.isFinite(val) && val >= 0 ? val : null;
    }
  }

  if (hasComma) {
    if (/^\d{1,3}(?:,\d{3})+$/.test(cleaned)) {
      // Thousands separator: 11,000 or 1,200,000
      const val = Number(cleaned.replace(/,/g, ''));
      return Number.isFinite(val) && val >= 0 ? val : null;
    }
    if (/^\d+,\d{1,2}$/.test(cleaned)) {
      // European decimal: 12,50 or 100,01
      const val = Number(cleaned.replace(',', '.'));
      return Number.isFinite(val) && val >= 0 ? val : null;
    }
    return null;
  }

  if (hasDot) {
    if (/^\d{1,3}(?:\.\d{3})+$/.test(cleaned)) {
      // European thousands separator: 1.800 or 11.000
      const val = Number(cleaned.replace(/\./g, ''));
      return Number.isFinite(val) && val >= 0 ? val : null;
    }
    if (/^\d+\.\d{1,2}$/.test(cleaned)) {
      // Standard decimal: 12.50 or 100.01
      const val = Number(cleaned);
      return Number.isFinite(val) && val >= 0 ? val : null;
    }
    return null;
  }

  const val = Number(cleaned);
  return Number.isFinite(val) && val >= 0 ? val : null;
}

interface MonetaryClause {
  minEur: number;
  maxEur: number | null;
  isOpenEnded: boolean;
  statedUpperAnchorEur: number | null;
  currency: SupportedCostCurrency;
  startIndex: number;
  endIndex: number;
}

const NUM_PAT = '\\d{1,3}(?:[.,\\s]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?';

function convertToEur(value: number, currency: SupportedCostCurrency): number {
  const rate = REFERENCE_EUR_CONVERSION_RATES[currency];
  return round2(value / rate);
}

/**
 * Extracts all currency-anchored monetary clauses (exact, range, or open-ended)
 * for a specific currency so unrelated numbers (hours, percentages, years, party counts)
 * are never mistaken for prices.
 */
function extractCurrencyClauses(
  text: string,
  currency: SupportedCostCurrency
): MonetaryClause[] {
  const clauses: MonetaryClause[] = [];

  // Build regexes tailored to each currency's notation
  const patterns: Array<{ regex: RegExp; isRange: boolean }> =
    currency === 'EUR'
      ? [
          // Prefix-symbol range: €50–€120, €45-65, €1800 - €6500+, EUR 50 - EUR 120, €20 to €40
          {
            regex: new RegExp(
              `(?:€|EUR\\s*)(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(?:€|EUR\\s*)?(${NUM_PAT})(?!\\s*%)`,
              'gi'
            ),
            isRange: true,
          },
          // Suffix-code range: 50–120 EUR, 50-120€
          {
            regex: new RegExp(
              `(?<![\\d.,])(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(${NUM_PAT})\\s*(?:€|\\bEUR\\b)`,
              'gi'
            ),
            isRange: true,
          },
          // Prefix-symbol single: €15, €100+, EUR 25
          {
            regex: new RegExp(`(?:€|EUR\\s*)(${NUM_PAT})(?!\\s*%)`, 'gi'),
            isRange: false,
          },
          // Suffix-code single: 15 EUR, 100€
          {
            regex: new RegExp(`(?<![\\d.,])(${NUM_PAT})\\s*(?:€|\\bEUR\\b)`, 'gi'),
            isRange: false,
          },
        ]
      : currency === 'RSD'
        ? [
            // Range with RSD/din suffix or prefix: 1,200–2,400 RSD, 1.200-2.400 din, RSD 1000 - 2000
            {
              regex: new RegExp(
                `(?<![\\d.,])(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(${NUM_PAT})\\s*(?:\\+\\s*)?(?:\\b(?:RSD|din(?:ar|ara|ars)?)\\b)`,
                'gi'
              ),
              isRange: true,
            },
            {
              regex: new RegExp(
                `\\b(?:RSD|din(?:ar|ara|ars)?)\\s*(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(?:(?:RSD|din(?:ar|ara|ars)?)\\s*)?(${NUM_PAT})`,
                'gi'
              ),
              isRange: true,
            },
            // Single RSD/din
            {
              regex: new RegExp(
                `(?<![\\d.,])(${NUM_PAT})\\s*(?:\\+\\s*)?(?:\\b(?:RSD|din(?:ar|ara|ars)?)\\b)`,
                'gi'
              ),
              isRange: false,
            },
            {
              regex: new RegExp(`\\b(?:RSD|din(?:ar|ara|ars)?)\\s*(${NUM_PAT})`, 'gi'),
              isRange: false,
            },
          ]
        : [
            // HUF / Ft ranges & singles: 11,000–14,000 Ft, 5 000 - 12 000 HUF, HUF 6000-12000
            {
              regex: new RegExp(
                `(?<![\\d.,])(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(${NUM_PAT})\\s*(?:\\+\\s*)?(?:\\b(?:HUF|Ft|forint)\\b|Ft\\.)`,
                'gi'
              ),
              isRange: true,
            },
            {
              regex: new RegExp(
                `\\b(?:HUF|Ft)\\s*(${NUM_PAT})\\s*(?:[-–—]|\\bto\\b)\\s*(?:(?:HUF|Ft)\\s*)?(${NUM_PAT})`,
                'gi'
              ),
              isRange: true,
            },
            {
              regex: new RegExp(
                `(?<![\\d.,])(${NUM_PAT})\\s*(?:\\+\\s*)?(?:\\b(?:HUF|Ft|forint)\\b|Ft\\.)`,
                'gi'
              ),
              isRange: false,
            },
            {
              regex: new RegExp(`\\b(?:HUF|Ft)\\s*(${NUM_PAT})`, 'gi'),
              isRange: false,
            },
          ];

  const occupied: Array<[number, number]> = [];
  const isOverlapping = (start: number, end: number) =>
    occupied.some(([s, e]) => start < e && end > s);

  for (const { regex, isRange } of patterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const startIndex = match.index;
      const endIndex = startIndex + match[0].length;
      if (isOverlapping(startIndex, endIndex)) continue;

      const prefixWindow = text.slice(Math.max(0, startIndex - 20), startIndex);
      const suffixWindow = text.slice(endIndex, Math.min(text.length, endIndex + 20));
      const matchedHasInternalPlus = match[0].includes('+');

      // Distinguish trailing "+" (open-ended, e.g. "€100+", "€6500+") from additive "+ €5"
      const suffixStartsWithAdditivePrice =
        /^\s*\+\s*(?:€|EUR\b|\d+(?:[.,\s]\d+)*\s*(?:€|EUR|RSD|din|HUF|Ft))/i.test(suffixWindow);
      const hasSuffixOpenEnded =
        !suffixStartsWithAdditivePrice &&
        (matchedHasInternalPlus || OPEN_ENDED_SUFFIX_RE.test(suffixWindow));
      const hasPrefixOpenEnded = OPEN_ENDED_PREFIX_RE.test(prefixWindow);
      const hasUpToPrefix = UP_TO_PREFIX_RE.test(prefixWindow);

      if (isRange) {
        const low = parseNumericToken(match[1]);
        const high = parseNumericToken(match[2]);
        if (low === null || high === null || low > high) continue;

        const minEur = convertToEur(low, currency);
        const highEur = convertToEur(high, currency);
        const isOpenEnded = hasSuffixOpenEnded;

        clauses.push({
          minEur,
          maxEur: isOpenEnded ? null : highEur,
          isOpenEnded,
          statedUpperAnchorEur: highEur,
          currency,
          startIndex,
          endIndex: endIndex + (hasSuffixOpenEnded && suffixWindow.startsWith('+') ? 1 : 0),
        });
        occupied.push([startIndex, endIndex]);
      } else {
        const val = parseNumericToken(match[1]);
        if (val === null) continue;
        const valEur = convertToEur(val, currency);
        const isOpenEnded = hasSuffixOpenEnded || hasPrefixOpenEnded;

        if (hasUpToPrefix && !isOpenEnded) {
          clauses.push({
            minEur: 0,
            maxEur: valEur,
            isOpenEnded: false,
            statedUpperAnchorEur: valEur,
            currency,
            startIndex,
            endIndex,
          });
        } else {
          clauses.push({
            minEur: valEur,
            maxEur: isOpenEnded ? null : valEur,
            isOpenEnded,
            statedUpperAnchorEur: valEur,
            currency,
            startIndex,
            endIndex: endIndex + (hasSuffixOpenEnded && suffixWindow.startsWith('+') ? 1 : 0),
          });
        }
        occupied.push([startIndex, endIndex]);
      }
    }
  }

  clauses.sort((a, b) => a.startIndex - b.startIndex);
  return clauses;
}

/**
 * Parses an editorial `estimatedCost` string into a deterministic, typed `ParsedCost`.
 */
export function parseCost(rawCost: string | undefined | null): ParsedCost {
  if (typeof rawCost !== 'string') return unknownCost('');
  const raw = rawCost;
  const trimmed = rawCost.trim();
  if (!trimmed) return unknownCost(raw);

  const pricingUnit = detectPricingUnit(trimmed);
  const hasFreeWord = FREE_WORD_RE.test(trimmed);
  const hasDonationWord = DONATION_WORD_RE.test(trimmed);

  const hasEur = EUR_MARKER_RE.test(trimmed);
  const hasRsd = RSD_MARKER_RE.test(trimmed);
  const hasHuf = HUF_MARKER_RE.test(trimmed);

  // If explicit EUR is present alongside local currency (e.g. "11,000–14,000 Ft (€28–€36)"),
  // prefer the authoritative EUR clauses directly.
  let chosenCurrency: SupportedCostCurrency | null = null;
  let clauses: MonetaryClause[] = [];

  if (hasEur) {
    clauses = extractCurrencyClauses(trimmed, 'EUR');
    if (clauses.length > 0) chosenCurrency = 'EUR';
  }
  if (clauses.length === 0 && hasHuf) {
    clauses = extractCurrencyClauses(trimmed, 'HUF');
    if (clauses.length > 0) chosenCurrency = 'HUF';
  }
  if (clauses.length === 0 && hasRsd) {
    clauses = extractCurrencyClauses(trimmed, 'RSD');
    if (clauses.length > 0) chosenCurrency = 'RSD';
  }

  // Unsupported currency without any supported EUR/RSD/HUF equivalent -> fail conservatively as unknown
  if (clauses.length === 0 && UNSUPPORTED_CURRENCY_RE.test(trimmed)) {
    return unknownCost(raw, pricingUnit);
  }

  // Pure Free / Free with voluntary donation (no paid monetary options)
  if (clauses.length === 0) {
    if (hasFreeWord && !/\d/.test(trimmed)) {
      return {
        raw,
        kind: 'free',
        minEur: 0,
        maxEur: 0,
        isOpenEnded: false,
        isFree: true,
        hasVoluntaryDonation: hasDonationWord,
        sourceCurrency: 'EUR',
        pricingUnit,
        statedUpperAnchorEur: 0,
      };
    }
    // Text like "Free" with unrelated digits? Check if no currency and no price numbers
    if (hasFreeWord && !hasEur && !hasRsd && !hasHuf && !UNSUPPORTED_CURRENCY_RE.test(trimmed)) {
      // E.g. "Free (2h walk)" — no currency marker, genuinely free
      return {
        raw,
        kind: 'free',
        minEur: 0,
        maxEur: 0,
        isOpenEnded: false,
        isFree: true,
        hasVoluntaryDonation: hasDonationWord,
        sourceCurrency: 'EUR',
        pricingUnit,
        statedUpperAnchorEur: 0,
      };
    }
    return unknownCost(raw, pricingUnit);
  }

  // Combine multiple monetary clauses:
  // Clauses joined by an explicit "+" (e.g. "€40–€70 + €5 park", "€5 park entry + €90–€150 guide")
  // are additive; clauses joined by "/", ";", "or" (e.g. "€25 fuel / €120 driver") are alternatives.
  interface CombinedGroup {
    minEur: number;
    maxEur: number | null;
    isOpenEnded: boolean;
    statedUpperAnchorEur: number | null;
  }

  const groups: CombinedGroup[] = [];
  for (let i = 0; i < clauses.length; i += 1) {
    const c = clauses[i];
    if (i === 0) {
      groups.push({
        minEur: c.minEur,
        maxEur: c.maxEur,
        isOpenEnded: c.isOpenEnded,
        statedUpperAnchorEur: c.statedUpperAnchorEur,
      });
      continue;
    }
    const prev = clauses[i - 1];
    const between = trimmed.slice(prev.endIndex, c.startIndex);
    const isAdditiveJoin = /\+/.test(between) && !/[\/;]|\bor\b/i.test(between);
    if (isAdditiveJoin) {
      const currentGroup = groups[groups.length - 1];
      currentGroup.minEur = round2(currentGroup.minEur + c.minEur);
      if (currentGroup.isOpenEnded || c.isOpenEnded) {
        currentGroup.isOpenEnded = true;
        currentGroup.maxEur = null;
        const prevAnchor = currentGroup.statedUpperAnchorEur ?? currentGroup.minEur;
        const nextAnchor = c.statedUpperAnchorEur ?? c.minEur;
        currentGroup.statedUpperAnchorEur = round2(prevAnchor + nextAnchor);
      } else {
        const nextMax = round2((currentGroup.maxEur ?? currentGroup.minEur) + (c.maxEur ?? c.minEur));
        currentGroup.maxEur = nextMax;
        currentGroup.statedUpperAnchorEur = nextMax;
      }
    } else {
      groups.push({
        minEur: c.minEur,
        maxEur: c.maxEur,
        isOpenEnded: c.isOpenEnded,
        statedUpperAnchorEur: c.statedUpperAnchorEur,
      });
    }
  }

  let overallMin = Math.min(...groups.map((g) => g.minEur));
  if (hasFreeWord) {
    overallMin = 0;
  }

  const anyOpenEnded = groups.some((g) => g.isOpenEnded);
  const anchorCandidates = groups
    .map((g) => (g.isOpenEnded ? g.statedUpperAnchorEur : g.maxEur))
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const highestAnchor = anchorCandidates.length > 0 ? Math.max(...anchorCandidates) : null;

  if (anyOpenEnded) {
    return {
      raw,
      kind: 'open_ended',
      minEur: round2(overallMin),
      maxEur: null,
      isOpenEnded: true,
      isFree: false,
      hasVoluntaryDonation: hasDonationWord,
      sourceCurrency: chosenCurrency,
      pricingUnit,
      statedUpperAnchorEur: highestAnchor !== null ? round2(highestAnchor) : null,
    };
  }

  const maxCandidates = groups
    .map((g) => g.maxEur)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (maxCandidates.length === 0) {
    return unknownCost(raw, pricingUnit);
  }
  const overallMax = round2(Math.max(...maxCandidates));
  const cleanMin = round2(overallMin);

  if (cleanMin === 0 && overallMax === 0) {
    return {
      raw,
      kind: 'free',
      minEur: 0,
      maxEur: 0,
      isOpenEnded: false,
      isFree: true,
      hasVoluntaryDonation: hasDonationWord,
      sourceCurrency: chosenCurrency,
      pricingUnit,
      statedUpperAnchorEur: 0,
    };
  }

  if (cleanMin === overallMax) {
    return {
      raw,
      kind: 'exact',
      minEur: cleanMin,
      maxEur: overallMax,
      isOpenEnded: false,
      isFree: false,
      hasVoluntaryDonation: hasDonationWord,
      sourceCurrency: chosenCurrency,
      pricingUnit,
      statedUpperAnchorEur: overallMax,
    };
  }

  return {
    raw,
    kind: 'range',
    minEur: cleanMin,
    maxEur: overallMax,
    isOpenEnded: false,
    isFree: false,
    hasVoluntaryDonation: hasDonationWord,
    sourceCurrency: chosenCurrency,
    pricingUnit,
    statedUpperAnchorEur: overallMax,
  };
}

/**
 * Backward-compatible adapter returning legacy `{ min, max, isFree } | null`
 * for callers expecting integer EUR ranges. Returns null for unknown/unbounded costs
 * unless both bounds are known (never fabricates spend).
 */
export function toLegacySpendEur(
  parsed: ParsedCost
): { min: number; max: number; isFree: boolean } | null {
  if (parsed.kind === 'unknown') return null;
  if (parsed.kind === 'free') return { min: 0, max: 0, isFree: true };
  if (parsed.minEur === null) return null;
  if (parsed.kind === 'open_ended') {
    const anchor = parsed.statedUpperAnchorEur ?? parsed.minEur;
    return {
      min: Math.round(parsed.minEur),
      max: Math.max(Math.round(parsed.minEur), Math.round(anchor)),
      isFree: false,
    };
  }
  if (parsed.maxEur === null) return null;
  return {
    min: Math.round(parsed.minEur),
    max: Math.max(Math.round(parsed.minEur), Math.round(parsed.maxEur)),
    isFree: false,
  };
}

function isValidNonNegativeFare(val: number | null | undefined): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

/**
 * Evaluates complete outing expenditure (Stop 1 + optional Stop 2 + outbound + inter-stop + return)
 * against a visitor's budget ceiling using the approved single-traveller reference basis.
 *
 * Boundary precision:
 * - Compares exact 2-decimal EUR upper bound against `budgetEur` BEFORE display rounding:
 *   €100.00 <= €100 qualifies; €100.01 <= €100 does NOT qualify.
 */
export function evaluateOutingBudget(params: {
  stopCosts: readonly ParsedCost[];
  transport: OutingTransportCostsInput;
  budgetEur?: number | null;
}): OutingBudgetEvaluation {
  const { stopCosts, transport } = params;
  const budgetEur =
    typeof params.budgetEur === 'number' && Number.isFinite(params.budgetEur) && params.budgetEur > 0
      ? round2(params.budgetEur)
      : null;

  let venueMinAcc = 0;
  let venueMaxAcc = 0;
  let venueAnchorAcc = 0;
  let hasAnyKnownVenueCost = false;
  let hasUnknownVenueCost = false;
  let hasOpenEndedVenueCost = false;
  let hasGroupPricing = false;
  let hasVoluntaryDonation = false;
  let allStopsFree = stopCosts.length > 0;

  for (const cost of stopCosts) {
    if (cost.pricingUnit === 'group') hasGroupPricing = true;
    if (cost.hasVoluntaryDonation) hasVoluntaryDonation = true;

    if (cost.kind === 'unknown' || cost.minEur === null) {
      hasUnknownVenueCost = true;
      allStopsFree = false;
      continue;
    }

    hasAnyKnownVenueCost = true;
    venueMinAcc += cost.minEur;

    if (cost.kind !== 'free') {
      allStopsFree = false;
    }

    if (cost.isOpenEnded || cost.maxEur === null) {
      hasOpenEndedVenueCost = true;
      venueAnchorAcc += cost.statedUpperAnchorEur ?? cost.minEur;
    } else {
      venueMaxAcc += cost.maxEur;
      venueAnchorAcc += cost.maxEur;
    }
  }

  const isAllWalk = Boolean(transport.isAllWalk);
  const excludesFuelAndParking = transport.mobility === 'with_car' && !isAllWalk;

  let hasUnknownTransportCost = false;
  let transportTotalEur: number | null = 0;

  if (excludesFuelAndParking || isAllWalk) {
    transportTotalEur = 0;
  } else {
    const legs = [transport.outboundEur, transport.interStopEur, transport.returnEur];
    if (legs.some((leg) => !isValidNonNegativeFare(leg))) {
      hasUnknownTransportCost = true;
      transportTotalEur = null;
    } else {
      transportTotalEur = round2(
        (transport.outboundEur as number) +
          (transport.interStopEur as number) +
          (transport.returnEur as number)
      );
    }
  }

  const venueMinEur = hasAnyKnownVenueCost ? round2(venueMinAcc) : null;
  const venueMaxEur =
    hasAnyKnownVenueCost && !hasUnknownVenueCost && !hasOpenEndedVenueCost
      ? round2(venueMaxAcc)
      : null;
  const venueStatedUpperAnchorEur =
    hasAnyKnownVenueCost && !hasUnknownVenueCost ? round2(venueAnchorAcc) : null;

  const isCompleteUpperKnown =
    stopCosts.length > 0 &&
    !hasUnknownVenueCost &&
    !hasOpenEndedVenueCost &&
    !hasUnknownTransportCost &&
    venueMaxEur !== null &&
    transportTotalEur !== null;

  const totalMinEur =
    transportTotalEur === null
      ? venueMinEur
      : venueMinEur !== null
        ? round2(venueMinEur + transportTotalEur)
        : transportTotalEur > 0
          ? transportTotalEur
          : null;

  const totalMaxEur =
    isCompleteUpperKnown && venueMaxEur !== null && transportTotalEur !== null
      ? round2(venueMaxEur + transportTotalEur)
      : null;

  const totalStatedUpperAnchorEur =
    venueStatedUpperAnchorEur !== null && transportTotalEur !== null
      ? round2(venueStatedUpperAnchorEur + transportTotalEur)
      : null;

  if (budgetEur === null) {
    return {
      budgetEur: null,
      venueMinEur,
      venueMaxEur,
      venueStatedUpperAnchorEur,
      transportTotalEur,
      totalMinEur,
      totalMaxEur,
      totalStatedUpperAnchorEur,
      hasAnyKnownVenueCost,
      hasUnknownVenueCost,
      hasOpenEndedVenueCost,
      hasUnknownTransportCost,
      hasGroupPricing,
      hasVoluntaryDonation,
      allStopsFree,
      isAllWalk,
      excludesFuelAndParking,
      isCompleteUpperKnown,
      status: null,
      tier: 1,
      qualifiesForStrict: isCompleteUpperKnown,
    };
  }

  // Exact pre-rounding boundary checks (small epsilon guards IEEE-754 noise, never relaxes 100.01 -> 100)
  const EPS = 1e-9;

  // 1. Even known minimum expenditure already exceeds budget -> Above budget (Tier 3)
  if (totalMinEur !== null && totalMinEur > budgetEur + EPS) {
    return {
      budgetEur,
      venueMinEur,
      venueMaxEur,
      venueStatedUpperAnchorEur,
      transportTotalEur,
      totalMinEur,
      totalMaxEur,
      totalStatedUpperAnchorEur,
      hasAnyKnownVenueCost,
      hasUnknownVenueCost,
      hasOpenEndedVenueCost,
      hasUnknownTransportCost,
      hasGroupPricing,
      hasVoluntaryDonation,
      allStopsFree,
      isAllWalk,
      excludesFuelAndParking,
      isCompleteUpperKnown,
      status: 'above_budget',
      tier: 3,
      qualifiesForStrict: false,
    };
  }

  // 2. Complete upper bound known & within budget -> Within estimated budget (Tier 1, Strict eligible)
  if (isCompleteUpperKnown && totalMaxEur !== null && totalMaxEur <= budgetEur + EPS) {
    return {
      budgetEur,
      venueMinEur,
      venueMaxEur,
      venueStatedUpperAnchorEur,
      transportTotalEur,
      totalMinEur,
      totalMaxEur,
      totalStatedUpperAnchorEur,
      hasAnyKnownVenueCost,
      hasUnknownVenueCost,
      hasOpenEndedVenueCost,
      hasUnknownTransportCost,
      hasGroupPricing,
      hasVoluntaryDonation,
      allStopsFree,
      isAllWalk,
      excludesFuelAndParking,
      isCompleteUpperKnown,
      status: 'within_budget',
      tier: 1,
      qualifiesForStrict: true,
    };
  }

  // 3. Unknown venue or required transport expenditure (with floor <= budget) -> Cost requires confirmation (Tier 2)
  if (hasUnknownVenueCost || hasUnknownTransportCost) {
    return {
      budgetEur,
      venueMinEur,
      venueMaxEur,
      venueStatedUpperAnchorEur,
      transportTotalEur,
      totalMinEur,
      totalMaxEur,
      totalStatedUpperAnchorEur,
      hasAnyKnownVenueCost,
      hasUnknownVenueCost,
      hasOpenEndedVenueCost,
      hasUnknownTransportCost,
      hasGroupPricing,
      hasVoluntaryDonation,
      allStopsFree,
      isAllWalk,
      excludesFuelAndParking,
      isCompleteUpperKnown,
      status: 'requires_confirmation',
      tier: 2,
      qualifiesForStrict: false,
    };
  }

  // 4. Floor <= budget, but known upper bound exceeds budget OR open-ended -> May exceed budget (Tier 2)
  return {
    budgetEur,
    venueMinEur,
    venueMaxEur,
    venueStatedUpperAnchorEur,
    transportTotalEur,
    totalMinEur,
    totalMaxEur,
    totalStatedUpperAnchorEur,
    hasAnyKnownVenueCost,
    hasUnknownVenueCost,
    hasOpenEndedVenueCost,
    hasUnknownTransportCost,
    hasGroupPricing,
    hasVoluntaryDonation,
    allStopsFree,
    isAllWalk,
    excludesFuelAndParking,
    isCompleteUpperKnown,
    status: 'may_exceed_budget',
    tier: 2,
    qualifiesForStrict: false,
  };
}
