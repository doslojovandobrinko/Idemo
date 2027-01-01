/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Signature Opening Animations Registry & Geometry Helpers
 * Governance Version 1.3
 *
 * Six lightweight, native SVG/CSS launch animations where the original IDEMO
 * letters and photographic country selector wheel transform into a journey
 * vehicle, perform a subtle signature motion, and return cleanly to exact
 * resting IDEMO coordinates before seamless handoff to the existing wheel
 * centering transition.
 */

export const SIGNATURE_OPENING_VARIANTS = [
  'sailboat',
  'racing-car',
  'bicycle',
  'train',
  'aeroplane',
  'hot-air-balloon',
] as const;

export type SignatureOpeningVariant = (typeof SIGNATURE_OPENING_VARIANTS)[number];

/** Maximum allowed duration is 3000ms; 2800ms delivers unhurried elegance within budget. */
export const SIGNATURE_JOURNEY_DURATION_MS = 2800;
export const SIGNATURE_JOURNEY_SAFETY_MS = SIGNATURE_JOURNEY_DURATION_MS + 450;

const LAST_VARIANT_STORAGE_KEY = 'idemo_opening_last_variant_v1';

export interface SignatureVehicleMeta {
  id: SignatureOpeningVariant;
  label: string;
  usesEchoWheels: boolean;
}

export const SIGNATURE_VEHICLE_META: Record<SignatureOpeningVariant, SignatureVehicleMeta> = {
  sailboat: { id: 'sailboat', label: 'Sailboat', usesEchoWheels: false },
  'racing-car': { id: 'racing-car', label: 'Racing car', usesEchoWheels: true },
  bicycle: { id: 'bicycle', label: 'Bicycle', usesEchoWheels: true },
  train: { id: 'train', label: 'Train', usesEchoWheels: true },
  aeroplane: { id: 'aeroplane', label: 'Aeroplane', usesEchoWheels: false },
  'hot-air-balloon': { id: 'hot-air-balloon', label: 'Hot-air balloon', usesEchoWheels: false },
};

export function parseSignatureOpeningVariant(
  raw?: string | null
): SignatureOpeningVariant | null {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return null;
  for (const variant of SIGNATURE_OPENING_VARIANTS) {
    if (variant === clean) return variant;
  }
  return null;
}

/**
 * Selects one of the six signature opening variants on each fresh application launch.
 * - Supports an optional explicit URL query override (`?opening=<variant>`) strictly
 *   for deterministic verification and Creator inspection.
 * - Otherwise picks uniformly at random across all six variants, avoiding an immediate
 *   back-to-back repeat when sessionStorage is available.
 * - Remains 100% offline-safe and never throws when storage is restricted.
 */
export function selectSignatureOpeningVariant(options?: {
  search?: string | null;
  random?: () => number;
  lastVariant?: SignatureOpeningVariant | null;
  persistLast?: boolean;
}): SignatureOpeningVariant {
  const searchStr =
    options?.search !== undefined
      ? options.search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';

  if (searchStr) {
    try {
      const params = new URLSearchParams(searchStr);
      const forced = parseSignatureOpeningVariant(params.get('opening'));
      if (forced) return forced;
    } catch {
      // Ignore malformed query string
    }
  }

  let previous: SignatureOpeningVariant | null = options?.lastVariant ?? null;
  const shouldPersist = options?.persistLast !== false && typeof window !== 'undefined';

  if (previous === null && shouldPersist) {
    try {
      previous = parseSignatureOpeningVariant(window.sessionStorage.getItem(LAST_VARIANT_STORAGE_KEY));
    } catch {
      previous = null;
    }
  }

  const pool: readonly SignatureOpeningVariant[] =
    previous && SIGNATURE_OPENING_VARIANTS.length > 1
      ? SIGNATURE_OPENING_VARIANTS.filter((v) => v !== previous)
      : SIGNATURE_OPENING_VARIANTS;

  const rng = options?.random ?? Math.random;
  const rawIndex = Math.floor(Math.max(0, Math.min(0.999999, rng())) * pool.length);
  const chosen = pool[rawIndex] ?? SIGNATURE_OPENING_VARIANTS[0];

  if (shouldPersist) {
    try {
      window.sessionStorage.setItem(LAST_VARIANT_STORAGE_KEY, chosen);
    } catch {
      // Safe no-op in restricted/private browsing contexts
    }
  }

  return chosen;
}

/**
 * Shared coordinate converter from IdemoLogo tight SVG units (`viewBox="50 46 750 208"`,
 * center `(425, 150)`) to exact S x S stage percentage transform values for the real
 * 600x600 country selector wheel (`visibleDiameter = 416`, resting letter O diameter = 160).
 */
export function computeWheelStageTransform(
  logoCx: number,
  logoCy: number,
  logoOuterDiameter: number
): { txPct: number; tyPct: number; scale: number } {
  const unitPct = 85.4625 / 750; // 0.11395% of stage S per logo unit
  const baseScaleFor160 = ((160 / 750) * 0.854625) / (416 / 600); // 0.262962
  return {
    txPct: Number(((logoCx - 425) * unitPct).toFixed(5)),
    tyPct: Number(((logoCy - 150) * unitPct).toFixed(5)),
    scale: Number((baseScaleFor160 * (logoOuterDiameter / 160)).toFixed(6)),
  };
}
