/**
 * IDEMO Serbia — Multi-Country Destination Isolation Guard
 *
 * Ensures that when multiple national IDEMO applications (Serbia, Montenegro,
 * Croatia, North Macedonia, Bulgaria, etc.) share a single Supabase backend or
 * OneSignal project, foreign destination rows (recommendations, editorial
 * collections, partners, and service areas) can never bleed into IDEMO Serbia.
 */

import {
  CountryConfig,
  CountryId,
  findCountryConfigStrict,
  getAllRegisteredCountries,
} from '../config/countries';

export const ACTIVE_DESTINATION_ID = 'serbia';

/** Valid destination_id / country_code identifiers for IDEMO Serbia */
const SERBIA_IDENTIFIERS = new Set([
  'serbia',
  'srbija',
  'rs',
  'srb',
  'idemo-serbia',
  'idemo_serbia',
]);

/**
 * Prefixes used on source_id, collection id, or partner public_code
 * by other IDEMO country instances (Montenegro, Croatia, Hungary, Spain, etc.)
 */
const FOREIGN_ID_PREFIX_REGEX =
  /^(?:sa-)?(mne|me|cg|hr|cro|hrv|mk|mkd|mac|bg|bgr|bul|ba|bih|si|svn|slo|al|alb|gr|grc|ro|rou|hu|hun|es|esp|it|ita|fr|fra|pt|prt|at|aut|ch|che|tr|tur|de|deu|pl|pol|cz|cze|sk|svk|zz)(?:[-_]|o?\d)/i;

/**
 * Explicit geographic, regional, and city markers for non-Serbia IDEMO destinations:
 * - Montenegro (ME / MNE / Crna Gora)
 * - Croatia (HR / CRO / Hrvatska)
 * - North Macedonia (MK / MKD / Severna Makedonija)
 * - Bulgaria (BG / BGR / България)
 * - Adjacent regional destinations
 */
const FOREIGN_GEOGRAPHIC_MARKERS: readonly string[] = [
  // Montenegro
  'montenegro',
  'crna gora',
  'kotor',
  'budva',
  'tivat',
  'podgorica',
  'herceg novi',
  'durmitor',
  'lovćen',
  'lovcen',
  'boka kotorska',
  'perast',
  'sveti stefan',
  'ulcinj',
  'cetinje',
  'ostrog',
  'skadar',
  'žabljak',
  'zabljak',
  'kolašin',
  'kolasin',

  // Croatia
  'croatia',
  'hrvatska',
  'zagreb',
  'dubrovnik',
  'split',
  'zadar',
  'rijeka',
  'rovinj',
  'pula',
  'istra',
  'istria',
  'dalmatia',
  'dalmacija',
  'hvar',
  'korčula',
  'korcula',
  'brač',
  'brac',
  'plitvice',
  'plitvička',
  'plitvicka',
  'šibenik',
  'sibenik',
  'trogir',
  'opatija',
  'makarska',
  'pelješac',
  'peljesac',
  'motovun',

  // North Macedonia
  'macedonia',
  'north macedonia',
  'makedonija',
  'severna makedonija',
  'skopje',
  'ohrid',
  'bitola',
  'kruševo',
  'krusevo',
  'mavrovo',
  'kanjon matka',
  'canyon matka',
  'tikveš',
  'tikves',
  'strumica',
  'tetovo',
  'prilep',
  'dojran',
  'prespa',
  'stobi',
  'galičnik',
  'galicnik',

  // Bulgaria
  'bulgaria',
  'blgarija',
  'българия',
  'sofia',
  'plovdiv',
  'varna',
  'burgas',
  'bansko',
  'rila monastery',
  'rila lakes',
  'veliko tarnovo',
  'veliko trnovo',
  'nessebar',
  'nesebar',
  'sozopol',
  'borovets',
  'borovec',
  'pirin',
  'rhodope',
  'rodopi',
  'koprivshtitsa',
  'melnik',
  'belogradchik',
  'buzludzha',

  // Hungary
  'hungary',
  'magyarország',
  'magyarorszag',
  'mađarska',
  'madjarska',
  'budapest',
  'balaton',
  'tihany',
  'tokaj',
  'hortobágy',
  'hortobagy',
  'pécs',
  'villány',
  'villany',
  'pannonhalma',
  'sopron',
  'győr',
  'gyor',
  'szentendre',
  'visegrád',
  'visegrad',
  'esztergom',
  'badacsony',
  'hévíz',
  'heviz',
  'keszthely',
  'fertőd',
  'fertod',

  // Other adjacent non-Serbia countries
  'slovenia',
  'slovenija',
  'ljubljana',
  'albania',
  'shqipëria',
  'tirana',
];

/**
 * Checks whether an explicit destination/country field belongs to a foreign destination.
 * Returns:
 * - `true` if explicitly Serbia (`serbia`, `rs`, `srb`, `srbija`)
 * - `false` if explicitly another destination (`montenegro`, `croatia`, `macedonia`, `bulgaria`, `me`, `hr`, `mk`, `bg`, etc.)
 * - `null` if no explicit destination/country field is populated on the row
 */
export function checkExplicitSerbiaDestination(row: Record<string, any>): boolean | null {
  const rawDest = String(
    row.destination_id ||
      row.destinationId ||
      row.destination ||
      row.country_code ||
      row.countryCode ||
      row.country ||
      row.country_id ||
      row.countryId ||
      ''
  )
    .trim()
    .toLowerCase();

  if (!rawDest) return null;
  return SERBIA_IDENTIFIERS.has(rawDest);
}

/**
 * Returns true if an ID or code carries a foreign country prefix
 * (e.g., `MNE-001`, `HR-012`, `MK-005`, `BG-008`).
 */
export function hasForeignDestinationIdPrefix(idOrCode: string | null | undefined): boolean {
  if (!idOrCode) return false;
  return FOREIGN_ID_PREFIX_REGEX.test(String(idOrCode).trim());
}

/**
 * Returns true if a text string (such as location, geographic_scope, or region)
 * contains any foreign destination marker (Montenegro, Croatia, Macedonia, Bulgaria, etc.).
 */
export function containsForeignGeographicMarker(text: string | null | undefined): boolean {
  if (!text) return false;
  const normalized = String(text).toLowerCase();
  return FOREIGN_GEOGRAPHIC_MARKERS.some((marker) => {
    // Use word-boundary-aware check for short tokens like "split" or "sofia" to avoid false positives
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zčćžšđа-я])${escaped}($|[^a-zčćžšđа-я])`, 'i');
    return regex.test(normalized);
  });
}

/**
 * Evaluates whether a dynamic Supabase record (recommendation, editorial collection,
 * or partner) belongs to IDEMO Serbia.
 *
 * @param row Raw Supabase row object
 * @param options.isKnownCanonicalSerbiaRecord True if the record ID exists in IDEMO Serbia's static baseline
 * @param options.idCandidates ID / code strings to check for foreign country prefixes
 * @param options.textCandidates Location / region / scope strings to inspect for foreign geography
 */
export function isSerbiaDestinationRecord(
  row: Record<string, any>,
  options: {
    isKnownCanonicalSerbiaRecord?: boolean;
    idCandidates?: Array<string | null | undefined>;
    textCandidates?: Array<string | null | undefined>;
  } = {}
): boolean {
  // 1. Canonical Serbia static baseline items are always trusted
  if (options.isKnownCanonicalSerbiaRecord) {
    return true;
  }

  // 2. If the row has an explicit destination_id / country_code, enforce Serbia match
  const explicitMatch = checkExplicitSerbiaDestination(row);
  if (explicitMatch === false) {
    return false;
  }

  // 3. Check ID / code prefixes (MNE-, HR-, MK-, BG-, etc.)
  if (options.idCandidates?.some((id) => hasForeignDestinationIdPrefix(id))) {
    return false;
  }

  // 4. Check location / region / title text for foreign destination markers
  if (options.textCandidates?.some((txt) => containsForeignGeographicMarker(txt))) {
    return false;
  }

  return true;
}

/**
 * Canonical 6 Serbia service area UUIDs and codes (SSOT: 20260823000000 + 20261214050000).
 * No 7th Serbian region exists: sa-vojvodina* is strictly a legacy alias for sa-novisad-002,
 * and sa-macva* is strictly a legacy alias for sa-west-003.
 */
export const CANONICAL_SERBIA_SERVICE_AREA_CODES = [
  'sa-belgrade-001',
  'sa-novisad-002',
  'sa-west-003',
  'sa-sumadija-004',
  'sa-east-005',
  'sa-south-006',
] as const;

const SERBIA_CANONICAL_SERVICE_AREA_UUIDS = new Set([
  '43ce68cc-5f50-42ba-b3ed-0116adf47b98',
  'a1000000-0000-0000-0000-000000000002',
  'a1000000-0000-0000-0000-000000000003',
  'a1000000-0000-0000-0000-000000000004',
  'a1000000-0000-0000-0000-000000000005',
  'a1000000-0000-0000-0000-000000000006',
]);

const SERBIA_LEGACY_CODE_PREFIXES = new Set([
  'belgrade',
  'novisad',
  'vojvodina',
  'west',
  'western',
  'macva',
  'sumadija',
  'east',
  'eastern',
  'south',
  'southern',
]);

/**
 * Country-scoped legacy alias -> canonical service area code map.
 * Applied ONLY when the caller's authoritative countryCode matches the outer key
 * so no alias can ever resolve across country boundaries.
 */
const COUNTRY_SCOPED_SERVICE_AREA_ALIASES: Record<string, Record<string, string>> = {
  RS: {
    'sa-belgrade-001': 'sa-belgrade-001',
    'sa-belgrade': 'sa-belgrade-001',
    belgrade: 'sa-belgrade-001',
    'sa-novisad-002': 'sa-novisad-002',
    'sa-novisad': 'sa-novisad-002',
    'sa-vojvodina': 'sa-novisad-002',
    'sa-vojvodina-002': 'sa-novisad-002',
    vojvodina: 'sa-novisad-002',
    'sa-west-003': 'sa-west-003',
    'sa-west': 'sa-west-003',
    'sa-western': 'sa-west-003',
    'sa-macva': 'sa-west-003',
    'sa-macva-003': 'sa-west-003',
    west_serbia: 'sa-west-003',
    'sa-sumadija-004': 'sa-sumadija-004',
    'sa-sumadija': 'sa-sumadija-004',
    sumadija: 'sa-sumadija-004',
    'sa-east-005': 'sa-east-005',
    'sa-east': 'sa-east-005',
    'sa-eastern': 'sa-east-005',
    east_serbia: 'sa-east-005',
    'sa-south-006': 'sa-south-006',
    'sa-south': 'sa-south-006',
    'sa-southern': 'sa-south-006',
    south_serbia: 'sa-south-006',
  },
  HR: {
    'sa-hr-dubrovnik-south': 'sa-hr-dubrovnik-south',
    'sa-hr-split-islands': 'sa-hr-split-islands',
    'sa-hr-split-dalmatia': 'sa-hr-split-islands',
    'sa-hr-istria': 'sa-hr-istria',
    'sa-hr-istria-rovinj': 'sa-hr-istria',
    'sa-hr-zagreb-continental': 'sa-hr-zagreb-continental',
    'sa-hr-kvarner': 'sa-hr-kvarner',
    'sa-hr-kvarner-opatija': 'sa-hr-kvarner',
    'sa-hr-zadar-plitvice': 'sa-hr-zadar-plitvice',
  },
};

export type CountryIdentityFailureReason =
  | 'MISSING_COUNTRY'
  | 'UNKNOWN_COUNTRY'
  | 'CONFLICTING_COUNTRY'
  | 'INACTIVE_OR_NON_PUBLIC_COUNTRY'
  | 'TEST_COUNTRY_BLOCKED_PUBLIC';

export type RegisteredCountryResolution =
  | {
      ok: true;
      countryId: CountryId;
      countryCode: string;
      config: CountryConfig;
    }
  | {
      ok: false;
      reason: CountryIdentityFailureReason;
      message: string;
    };

/**
 * Resolves a country identity strictly against the unified country registry
 * (built-in operational countries + dynamically registered franchises/test configs).
 * Never defaults unknown, missing, conflicting, inactive, suspended, or public test countries to 'RS'.
 */
export function resolveRegisteredCountryIdentity(params: {
  countryCode?: string | null;
  countryId?: string | null;
  requirePublicLive?: boolean;
  allowAuthorizedNonPublic?: boolean;
}): RegisteredCountryResolution {
  const rawCode = typeof params.countryCode === 'string' ? params.countryCode.trim() : '';
  const rawId = typeof params.countryId === 'string' ? params.countryId.trim() : '';

  if (!rawCode && !rawId) {
    return {
      ok: false,
      reason: 'MISSING_COUNTRY',
      message: 'Country identity is missing.',
    };
  }

  const fromCode = rawCode ? findCountryConfigStrict(rawCode) : null;
  const fromId = rawId ? findCountryConfigStrict(rawId) : null;

  if (rawCode && !fromCode) {
    return {
      ok: false,
      reason: 'UNKNOWN_COUNTRY',
      message: `Unregistered country code: ${rawCode}`,
    };
  }
  if (rawId && !fromId) {
    return {
      ok: false,
      reason: 'UNKNOWN_COUNTRY',
      message: `Unregistered country identifier: ${rawId}`,
    };
  }
  if (fromCode && fromId && fromCode.countryCode !== fromId.countryCode) {
    return {
      ok: false,
      reason: 'CONFLICTING_COUNTRY',
      message: `Conflicting country identities: ${fromCode.countryCode} vs ${fromId.countryCode}`,
    };
  }

  const config = (fromCode || fromId)!;
  const status = String(config.publicLaunchStatus || '').toUpperCase();

  if (status === 'SUSPENDED') {
    return {
      ok: false,
      reason: 'INACTIVE_OR_NON_PUBLIC_COUNTRY',
      message: `Country ${config.countryCode} is suspended.`,
    };
  }

  const enforcePublicLive = params.requirePublicLive === true && params.allowAuthorizedNonPublic !== true;
  if (enforcePublicLive) {
    if (config.isTestCountry === true) {
      return {
        ok: false,
        reason: 'TEST_COUNTRY_BLOCKED_PUBLIC',
        message: `Test country ${config.countryCode} is blocked from public visitor routing.`,
      };
    }
    if (status !== 'LIVE') {
      return {
        ok: false,
        reason: 'INACTIVE_OR_NON_PUBLIC_COUNTRY',
        message: `Country ${config.countryCode} is not publicly LIVE (status: ${status || 'UNKNOWN'}).`,
      };
    }
  }

  return {
    ok: true,
    countryId: config.id,
    countryCode: config.countryCode,
    config,
  };
}

/**
 * Normalizes a service area code or country-scoped legacy alias strictly within `countryCode`.
 * Returns null if `rawCode` is empty or carries a conflicting foreign `sa-<other>-` prefix.
 */
export function normalizeCanonicalServiceAreaCodeForCountry(
  countryCode: string | null | undefined,
  rawCode: string | null | undefined
): string | null {
  const cc = typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  const code = typeof rawCode === 'string' ? rawCode.trim().toLowerCase() : '';
  if (!cc || !code) return null;

  // Reject any code whose explicit `sa-<prefix>-` belongs to a different country
  const saPrefixMatch = code.match(/^sa-([a-z]{2,12})(?:-|$)/);
  if (saPrefixMatch) {
    const seg = saPrefixMatch[1];
    if (SERBIA_LEGACY_CODE_PREFIXES.has(seg) || seg === 'rs') {
      if (cc !== 'RS') return null;
    } else if (/^[a-z]{2}$/.test(seg)) {
      if (seg.toUpperCase() !== cc) return null;
    }
  }

  const countryAliases = COUNTRY_SCOPED_SERVICE_AREA_ALIASES[cc];
  if (countryAliases && countryAliases[code]) {
    return countryAliases[code];
  }

  // Also reject any RS-only bare slug alias when invoked for a non-RS country
  if (cc !== 'RS' && COUNTRY_SCOPED_SERVICE_AREA_ALIASES.RS[code]) {
    return null;
  }

  return code;
}

/**
 * Evaluates whether a `service_areas` row in Supabase belongs to a foreign
 * IDEMO destination (Montenegro, Croatia, Hungary, Spain, Italy, Greece, Turkey,
 * synthetic ZZ Zedland, or any dynamically registered non-RS country).
 */
export function isForeignServiceAreaRow(row: Record<string, any>): boolean {
  const explicitMatch = checkExplicitSerbiaDestination(row);
  if (explicitMatch === false) return true;
  if (explicitMatch === true) return false;

  const rawCode = String(row.country_code || row.code || row.slug || '').trim();
  const codeUpper = rawCode.toUpperCase();
  const codeLower = rawCode.toLowerCase();

  if (codeUpper && codeUpper !== 'RS' && codeUpper !== 'SRB') {
    const registered = findCountryConfigStrict(codeUpper);
    if (registered && registered.countryCode !== 'RS') {
      return true;
    }
    if (/^[A-Z]{2,3}$/.test(codeUpper)) {
      return true;
    }
  }

  // Dynamic `sa-<cc>-*` detection for ANY non-RS country (including ES, IT, GR, TR, ZZ, ZQ, PT, XA)
  const saPrefix = codeLower.match(/^sa-([a-z]{2,12})(?:-|$)/);
  if (saPrefix) {
    const seg = saPrefix[1];
    if (seg === 'rs' || SERBIA_LEGACY_CODE_PREFIXES.has(seg)) {
      return false;
    }
    if (/^[a-z]{2,3}$/.test(seg)) {
      return true;
    }
  }

  if (hasForeignDestinationIdPrefix(row.code) || hasForeignDestinationIdPrefix(row.id)) {
    return true;
  }

  const label = `${row.name_en || ''} ${row.name_sr || ''} ${row.name || ''} ${row.slug || ''} ${row.title || ''} ${row.region || ''}`;
  return containsForeignGeographicMarker(label);
}

/**
 * Evaluates whether a `service_areas` row in Supabase explicitly matches Serbia
 * across all 6 canonical Serbian service areas and their legacy aliases.
 */
export function isSerbiaServiceAreaRow(row: Record<string, any>): boolean {
  const explicitMatch = checkExplicitSerbiaDestination(row);
  if (explicitMatch === false) return false;
  if (explicitMatch === true) return true;

  const idLower = String(row.id || '').trim().toLowerCase();
  if (SERBIA_CANONICAL_SERVICE_AREA_UUIDS.has(idLower)) return true;

  const codeRaw = String(row.country_code || row.code || '').trim();
  const codeUpper = codeRaw.toUpperCase();
  const codeLower = codeRaw.toLowerCase();
  if (codeUpper === 'RS' || codeUpper === 'SRB') return true;

  if (codeLower) {
    if (normalizeCanonicalServiceAreaCodeForCountry('RS', codeLower) && COUNTRY_SCOPED_SERVICE_AREA_ALIASES.RS[codeLower]) {
      return true;
    }
    const saPrefix = codeLower.match(/^sa-([a-z]{2,12})(?:-|$)/);
    if (saPrefix && (saPrefix[1] === 'rs' || SERBIA_LEGACY_CODE_PREFIXES.has(saPrefix[1]))) {
      return true;
    }
  }

  if (isForeignServiceAreaRow(row)) return false;

  const label = `${row.name_en || ''} ${row.name_sr || ''} ${row.name || ''} ${row.slug || ''} ${row.title || ''}`.toLowerCase();
  return (
    label.includes('serbia') ||
    label.includes('srbija') ||
    label.includes('belgrade') ||
    label.includes('beograd') ||
    label.includes('novi sad') ||
    label.includes('vojvodina') ||
    label.includes('šumadija') ||
    label.includes('sumadija') ||
    label.includes('central serbia') ||
    label.includes('western serbia') ||
    label.includes('zapadna srbija') ||
    label.includes('west_serbia') ||
    label.includes('podrinje') ||
    label.includes('mačva') ||
    label.includes('macva') ||
    label.includes('zlatibor') ||
    label.includes('eastern serbia') ||
    label.includes('istočna srbija') ||
    label.includes('istocna srbija') ||
    label.includes('east_serbia') ||
    label.includes('lower danube') ||
    label.includes('donje podunavlje') ||
    label.includes('đerdap') ||
    label.includes('djerdap') ||
    label.includes('southern serbia') ||
    label.includes('južna srbija') ||
    label.includes('juzna srbija') ||
    label.includes('south_serbia') ||
    /(^|[^a-zčćžšđ])ni[šs]($|[^a-zčćžšđ])/i.test(label)
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// MULTI-COUNTRY GENERALIZATION (IDEMO Group: Serbia, Montenegro, Croatia)
// ─────────────────────────────────────────────────────────────────────────────

const COUNTRY_IDENTIFIERS: Record<'serbia' | 'montenegro' | 'croatia' | 'hungary', ReadonlySet<string>> = {
  serbia: SERBIA_IDENTIFIERS,
  montenegro: new Set(['montenegro', 'crna gora', 'me', 'mne', 'cg', 'idemo-montenegro', 'idemo_montenegro']),
  croatia: new Set(['croatia', 'hrvatska', 'hr', 'hrv', 'cro', 'idemo-croatia', 'idemo_croatia']),
  hungary: new Set(['hungary', 'magyarország', 'magyarorszag', 'mađarska', 'madjarska', 'hu', 'hun', 'idemo-hungary', 'idemo_hungary']),
};

const COUNTRY_ID_PREFIXES: Record<'serbia' | 'montenegro' | 'croatia' | 'hungary', RegExp> = {
  serbia: /^(?:sa-)?(rs|srb)(?:[-_]|o?\d)/i,
  montenegro: /^(?:sa-)?(me|mne|cg)(?:[-_]|o?\d)/i,
  croatia: /^(?:sa-)?(hr|cro|hrv)(?:[-_]|o?\d)/i,
  hungary: /^(?:sa-)?(hu|hun)(?:[-_]|o?\d)/i,
};

const MONTENEGRO_MARKERS: readonly string[] = [
  'montenegro', 'crna gora', 'kotor', 'budva', 'tivat', 'podgorica',
  'herceg novi', 'durmitor', 'lovćen', 'lovcen', 'boka', 'perast',
  'sveti stefan', 'ulcinj', 'cetinje', 'ostrog', 'skadar', 'žabljak', 'zabljak', 'kolašin', 'kolasin', 'bar coast',
];

const CROATIA_MARKERS: readonly string[] = [
  'croatia', 'hrvatska', 'zagreb', 'dubrovnik', 'split', 'zadar', 'rijeka',
  'rovinj', 'pula', 'istra', 'istria', 'dalmatia', 'dalmacija', 'hvar',
  'korčula', 'korcula', 'brač', 'brac', 'plitvice', 'plitvička', 'plitvicka',
  'šibenik', 'sibenik', 'opatija', 'kvarner', 'motovun',
];

const HUNGARY_MARKERS: readonly string[] = [
  'hungary', 'magyarország', 'magyarorszag', 'mađarska', 'madjarska', 'budapest',
  'balaton', 'tihany', 'badacsony', 'hévíz', 'heviz', 'keszthely', 'tokaj',
  'zemplén', 'zemplen', 'sárospatak', 'sarospatak', 'eger', 'bükk', 'bukk',
  'hortobágy', 'hortobagy', 'pécs', 'villány', 'villany', 'győr', 'gyor',
  'pannonhalma', 'sopron', 'fertőd', 'fertod', 'szentendre', 'visegrád', 'visegrad', 'esztergom',
];

function matchesMarkerList(text: string | null | undefined, markers: readonly string[]): boolean {
  if (!text) return false;
  const normalized = String(text).toLowerCase();
  return markers.some((marker) => {
    const escaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-zčćžšđа-яáéíóöőúüű])${escaped}($|[^a-zčćžšđа-яáéíóöőúüű])`, 'i');
    return regex.test(normalized);
  });
}

/**
 * Checks explicit country_code / destination_id field against a target country.
 * Returns true if explicitly matching targetCountry, false if explicitly another country, or null if absent.
 */
export function checkExplicitCountryDestination(
  targetCountry: string,
  row: Record<string, any>
): boolean | null {
  const rawDest = String(
    row.country_code ||
      row.countryCode ||
      row.destination_id ||
      row.destinationId ||
      row.destination ||
      row.country ||
      row.country_id ||
      row.countryId ||
      ''
  )
    .trim()
    .toLowerCase();

  if (!rawDest) return null;
  const targetCfg = findCountryConfigStrict(targetCountry);
  const builtInSet = COUNTRY_IDENTIFIERS[targetCountry as keyof typeof COUNTRY_IDENTIFIERS];
  if (builtInSet && builtInSet.has(rawDest)) return true;

  if (targetCfg) {
    const dynamicTokens = new Set([
      targetCfg.id.toLowerCase(),
      targetCfg.countryCode.toLowerCase(),
      targetCfg.nativeName.toLowerCase(),
      `idemo-${targetCfg.id.toLowerCase()}`,
      `idemo_${targetCfg.id.toLowerCase()}`,
    ]);
    if (dynamicTokens.has(rawDest)) return true;
  }

  // Explicitly another country (built-in or dynamically registered)
  for (const [country, idSet] of Object.entries(COUNTRY_IDENTIFIERS)) {
    if (country !== targetCountry && idSet.has(rawDest)) {
      return false;
    }
  }
  const resolvedDest = findCountryConfigStrict(rawDest);
  if (resolvedDest && targetCfg) {
    return resolvedDest.countryCode === targetCfg.countryCode;
  }
  return false;
}

/**
 * Country-scoped record isolation check across Serbia, Montenegro, Croatia, and Hungary.
 * For 'serbia', delegates directly to isSerbiaDestinationRecord for 100% parity.
 * For 'montenegro' / 'croatia' / 'hungary', fails CLOSED (requires explicit country match,
 * prefix match, or clear country geographic marker — never leaks Serbia rows).
 */
export function isRecordForCountry(
  targetCountry: string,
  row: Record<string, any>,
  options: {
    isKnownCanonicalSerbiaRecord?: boolean;
    idCandidates?: Array<string | null | undefined>;
    textCandidates?: Array<string | null | undefined>;
  } = {}
): boolean {
  if (targetCountry === 'serbia') {
    return isSerbiaDestinationRecord(row, options);
  }

  const targetCfg = findCountryConfigStrict(targetCountry);
  if (!targetCfg) {
    return false;
  }

  if (options.isKnownCanonicalSerbiaRecord) {
    return false;
  }

  const explicit = checkExplicitCountryDestination(targetCfg.id, row);
  if (explicit === true) return true;
  if (explicit === false) return false;

  const builtInPrefix = COUNTRY_ID_PREFIXES[targetCfg.id as keyof typeof COUNTRY_ID_PREFIXES];
  const dynamicPrefix = new RegExp(`^(?:sa-)?${targetCfg.countryCode.toLowerCase()}(?:[-_]|o?\\d)`, 'i');
  const prefixRegex = builtInPrefix || dynamicPrefix;
  if (options.idCandidates?.some((id) => Boolean(id && prefixRegex.test(String(id).trim())))) {
    return true;
  }

  const markers =
    targetCfg.id === 'montenegro'
      ? MONTENEGRO_MARKERS
      : targetCfg.id === 'croatia'
        ? CROATIA_MARKERS
        : targetCfg.id === 'hungary'
          ? HUNGARY_MARKERS
          : null;
  if (markers && options.textCandidates?.some((txt) => matchesMarkerList(txt, markers))) {
    return true;
  }

  // Fail closed for non-Serbia / dynamic countries so untagged legacy Serbia rows never bleed in
  return false;
}

/**
 * Country-scoped service_areas filter.
 * Dynamically supports all registered countries and fails closed on unregistered targets.
 */
export function isServiceAreaForCountry(
  targetCountry: string,
  row: Record<string, any>
): boolean {
  const targetCfg = findCountryConfigStrict(targetCountry);
  if (!targetCfg) return false;
  if (targetCfg.id === 'serbia') {
    return !isForeignServiceAreaRow(row);
  }
  const label = `${row.name_en || ''} ${row.name_sr || ''} ${row.name || ''} ${row.slug || ''} ${row.title || ''}`;
  return isRecordForCountry(targetCfg.id, row, {
    idCandidates: [row.code, row.id, row.slug],
    textCandidates: [label],
  });
}

/**
 * SSOT country isolation guard for Recommendation objects (camelCase or snake_case).
 * Dynamically supports all registered countries (RS, ME, HR, HU, ES, IT, GR, TR, ZZ, and arbitrary franchises).
 */
export function isRecommendationForCountry(
  targetCountry: CountryId,
  rec: Record<string, any> | null | undefined
): boolean {
  if (!rec || typeof rec !== 'object') return false;
  const targetCfg = findCountryConfigStrict(targetCountry);
  if (!targetCfg) return false;
  return isRecordForCountry(targetCfg.id, rec, {
    idCandidates: [rec.id, rec.source_id, rec.slug, rec.dbId, rec.serviceAreaId, rec.service_area_id],
    textCandidates: [
      rec.location,
      rec.locationEn,
      rec.location_en,
      rec.locationSr,
      rec.location_sr,
      rec.title,
      rec.titleEn,
      rec.title_en,
    ],
  });
}

/**
 * SSOT country isolation guard for Made-in-Country products across all registered countries.
 * Inspects explicit country_code / countryCode, dynamic slug prefix (mis-<cc>-),
 * origin_region_code prefix (sa-<cc>-), and geographic locality markers.
 */
export function isMadeInProductForCountry(
  targetCountry: CountryId,
  product: Record<string, any> | null | undefined
): boolean {
  if (!product || typeof product !== 'object') return false;
  const targetCfg = findCountryConfigStrict(targetCountry);
  if (!targetCfg) return false;
  const targetId = targetCfg.id;

  const explicit = checkExplicitCountryDestination(targetId, product);
  if (explicit === true) return true;
  if (explicit === false) return false;

  const slugOrId = `${String(product.slug || '')} ${String(product.id || '')}`.toLowerCase();
  if (/(^|\s)(mim[-_]|(mis[-_])?(me|mne|cg)[-_])/i.test(slugOrId)) {
    return targetId === 'montenegro';
  }
  if (/(^|\s)(mic[-_]|(mis[-_])?(hr|cro|hrv)[-_])/i.test(slugOrId)) {
    return targetId === 'croatia';
  }
  if (/(^|\s)(mih[-_]|(mis[-_])?(hu|hun)[-_])/i.test(slugOrId)) {
    return targetId === 'hungary';
  }
  if (/(^|\s)(mis[-_](rs|srb)[-_])/i.test(slugOrId)) {
    return targetId === 'serbia';
  }
  const dynMisPrefix = slugOrId.match(/(?:^|\s)mis[-_]([a-z]{2})[-_]/i);
  if (dynMisPrefix) {
    const dynCfg = findCountryConfigStrict(dynMisPrefix[1]);
    return dynCfg ? dynCfg.id === targetId : false;
  }
  if (/(^|\s)mis[-_]/i.test(slugOrId)) {
    return targetId === 'serbia';
  }

  const regionCode = String(product.origin_region_code || product.originRegionId || '')
    .trim()
    .toLowerCase();
  if (regionCode) {
    const inferredRegionCountry = inferCountryFromCanonicalRegion(regionCode);
    if (inferredRegionCountry) {
      return inferredRegionCountry === targetId;
    }
  }

  return isRecordForCountry(targetId, product, {
    idCandidates: [product.slug, product.id],
    textCandidates: [
      product.origin_locality,
      product.originPlace,
      product.product_name_en,
      product.productName,
    ],
  });
}

/**
 * Infers the canonical IDEMO CountryId for a visitor inquiry or partner portal inquiry.
 * Dynamically supports ALL registered countries, fails closed on cross-field conflicts,
 * and NEVER defaults unknown explicit or prefixed foreign countries to Serbia.
 */
export function inferCountryFromInquiry(
  inquiry: Record<string, any> | null | undefined
): CountryId | null {
  if (!inquiry || typeof inquiry !== 'object') return null;

  // 1. Cross-source explicit country consistency check (country_code / countryCode vs country_id / destination_id)
  const explicitRawCandidates = [
    inquiry.country_code,
    inquiry.countryCode,
    inquiry.destination_id,
    inquiry.destinationId,
    inquiry.country,
    inquiry.country_id,
    inquiry.countryId,
  ]
    .filter((v) => typeof v === 'string' && v.trim().length > 0)
    .map((v) => String(v).trim());

  const resolvedExplicitIds = new Set<string>();
  for (const rawVal of explicitRawCandidates) {
    const matched = findCountryConfigStrict(rawVal);
    if (matched) {
      resolvedExplicitIds.add(matched.id);
    } else if (/^[A-Za-z]{2,8}$/.test(rawVal)) {
      resolvedExplicitIds.add(rawVal.toLowerCase());
    } else {
      return null;
    }
  }

  // Conflicting explicit country fields fail closed
  if (resolvedExplicitIds.size > 1) {
    return null;
  }

  const singleExplicit = resolvedExplicitIds.size === 1 ? Array.from(resolvedExplicitIds)[0] : null;

  // Verify explicit country does not conflict with an explicit canonical service_area_id country prefix
  const rawServiceArea = String(inquiry.service_area_id || inquiry.serviceAreaId || '').trim();
  const inferredServiceAreaCountry = rawServiceArea ? inferCountryFromCanonicalRegion(rawServiceArea) : null;
  if (singleExplicit && inferredServiceAreaCountry && singleExplicit !== inferredServiceAreaCountry) {
    return null;
  }

  if (singleExplicit) {
    return singleExplicit;
  }

  for (const cfg of getAllRegisteredCountries()) {
    if (checkExplicitCountryDestination(cfg.id, inquiry) === true) {
      return cfg.id;
    }
  }

  const idCandidates = [
    inquiry.recommendation_id,
    inquiry.recId,
    inquiry.recommendation_db_id,
    inquiry.service_area_id,
    inquiry.serviceAreaId,
    inquiry.slug,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());

  for (const id of idCandidates) {
    if (/^(me|mne|cg|mim)[-_]|^mis[-_](me|mne)[-_]/i.test(id)) return 'montenegro';
    if (/^(hr|cro|hrv|mic)[-_]|^mis[-_](hr|cro)[-_]/i.test(id)) return 'croatia';
    if (/^(hu|hun|mih)[-_]|^mis[-_](hu|hun)[-_]/i.test(id)) return 'hungary';
    if (/^(rs|srb)[-_]|^mis[-_](rs|srb)[-_]/i.test(id)) return 'serbia';

    // Dynamic country ID prefix (e.g., ES-01, PT-05, sa-es-andalusia, sa-zz-north)
    const dynSaMatch = id.match(/^sa-([a-z]{2,8})-/i);
    if (dynSaMatch) {
      const cfg = findCountryConfigStrict(dynSaMatch[1]);
      return cfg ? cfg.id : dynSaMatch[1].toLowerCase();
    }
    const dynPrefixMatch = id.match(/^([a-z]{2})[-_](?:\d|[a-z0-9]+)/i);
    if (dynPrefixMatch && dynPrefixMatch[1] !== 'ec' && dynPrefixMatch[1] !== 'sa') {
      const prefix = dynPrefixMatch[1].toLowerCase();
      const cfg = findCountryConfigStrict(prefix);
      if (cfg) return cfg.id;
      if (prefix !== 'rs') return prefix;
    }
  }

  const textCandidates = [
    inquiry.recommendation_title,
    inquiry.recTitle,
    inquiry.location,
    inquiry.geography,
  ].filter(Boolean);

  if (textCandidates.some((txt) => matchesMarkerList(String(txt), MONTENEGRO_MARKERS))) {
    return 'montenegro';
  }
  if (textCandidates.some((txt) => matchesMarkerList(String(txt), CROATIA_MARKERS))) {
    return 'croatia';
  }
  if (textCandidates.some((txt) => matchesMarkerList(String(txt), HUNGARY_MARKERS))) {
    return 'hungary';
  }

  // Legacy untagged Serbia catalog IDs (numeric or single-letter G-/H-/N-/W- legacy IDs)
  if (idCandidates.some((id) => /^\d+$/.test(id) || /^[a-z]-\d+$/i.test(id))) {
    return 'serbia';
  }

  return null;
}

/**
 * SSOT country isolation guard for visitor & partner inquiries / notification badges.
 * Guarantees inquiries or partner offers from one country NEVER trigger red dots in another country.
 */
export function isInquiryForCountry(
  targetCountry: CountryId,
  inquiry: Record<string, any> | null | undefined
): boolean {
  if (!inquiry || typeof inquiry !== 'object') return false;
  const targetCfg = findCountryConfigStrict(targetCountry);
  const normalizedTarget = targetCfg ? targetCfg.id : String(targetCountry || '').trim().toLowerCase();
  const inferred = inferCountryFromInquiry(inquiry);
  if (!inferred) return false;
  return inferred === normalizedTarget || (targetCfg != null && inferred === targetCfg.countryCode.toLowerCase());
}

/**
 * Deterministically maps canonical service-area / region IDs (and country-scoped legacy aliases)
 * to their IDEMO CountryId. Serbia has 6 canonical regions; sa-vojvodina* and sa-macva* are
 * legacy aliases for sa-novisad-002 and sa-west-003 respectively (not separate regions).
 */
export function inferCountryFromCanonicalRegion(
  region: unknown
): string | null {
  if (typeof region !== 'string') return null;
  const norm = region.trim().toLowerCase();
  if (!norm) return null;
  if (SERBIA_CANONICAL_SERVICE_AREA_UUIDS.has(norm)) return 'serbia';
  if (norm.startsWith('sa-me-')) return 'montenegro';
  if (norm.startsWith('sa-hr-')) return 'croatia';
  if (norm.startsWith('sa-hu-')) return 'hungary';
  if (
    norm.startsWith('sa-rs-') ||
    norm.startsWith('sa-belgrade') ||
    norm.startsWith('sa-novisad') ||
    norm.startsWith('sa-vojvodina') ||
    norm.startsWith('sa-west') ||
    norm.startsWith('sa-western') ||
    norm.startsWith('sa-macva') ||
    norm.startsWith('sa-sumadija') ||
    norm.startsWith('sa-east') ||
    norm.startsWith('sa-eastern') ||
    norm.startsWith('sa-south') ||
    norm.startsWith('sa-southern')
  ) {
    return 'serbia';
  }
  const saPrefixMatch = norm.match(/^sa-([a-z]{2,8})-/);
  if (saPrefixMatch && saPrefixMatch[1] !== 'rs') {
    const dynCfg = findCountryConfigStrict(saPrefixMatch[1]);
    return dynCfg ? dynCfg.id : saPrefixMatch[1].toLowerCase();
  }
  return null;
}

/**
 * Infers a partner's non-Serbia CountryId from strong structural signals
 * (canonical_region, service_coverage_regions, or partner/public code prefix like HUNO1/ME01/HR01/ES01).
 */
function inferForeignPartnerCountryFromStrongSignals(
  regionCandidates: Array<string | null | undefined>,
  codeCandidates: Array<string | null | undefined>
): CountryId | null {
  for (const reg of regionCandidates) {
    const inferred = inferCountryFromCanonicalRegion(reg);
    if (inferred && inferred !== 'serbia') return inferred;
  }
  for (const code of codeCandidates) {
    if (!code) continue;
    const trimmed = String(code).trim();
    if (!trimmed) continue;
    if (COUNTRY_ID_PREFIXES.hungary.test(trimmed)) return 'hungary';
    if (COUNTRY_ID_PREFIXES.croatia.test(trimmed)) return 'croatia';
    if (COUNTRY_ID_PREFIXES.montenegro.test(trimmed)) return 'montenegro';
    const dynCodeMatch = trimmed.match(/^([A-Z]{2})(?:[-_]|\d{2})/i);
    if (dynCodeMatch) {
      const cc = dynCodeMatch[1].toUpperCase();
      if (cc !== 'RS') {
        const cfg = findCountryConfigStrict(cc);
        if (cfg) return cfg.id;
      }
    }
  }
  return null;
}

/**
 * Infers ISO country code for a partner record from canonical region,
 * service coverage regions, public/partner code, or explicit country_code.
 * NEVER defaults explicit unknown countries to Serbia ('RS').
 */
export function inferPartnerCountryCode(
  record: Record<string, any> | null | undefined
): string | null {
  if (!record || typeof record !== 'object') return null;
  const overrides =
    record.studio_profile_overrides && typeof record.studio_profile_overrides === 'object'
      ? record.studio_profile_overrides
      : {};

  const coverageRegions = [
    ...(Array.isArray(record.service_coverage_regions) ? record.service_coverage_regions : []),
    ...(Array.isArray(record.serviceCoverageRegions) ? record.serviceCoverageRegions : []),
  ];
  const strongForeign = inferForeignPartnerCountryFromStrongSignals(
    [record.canonical_region, record.canonicalRegion, ...coverageRegions],
    [record.partner_code, record.public_code, record.publicCode, record.id, record.partner_id]
  );
  if (strongForeign) {
    const cfg = findCountryConfigStrict(strongForeign);
    if (cfg) return cfg.countryCode;
    if (/^[a-z]{2,8}$/i.test(strongForeign)) return strongForeign.toUpperCase();
  }

  const rawExplicit = String(
    record.country_code || record.countryCode || overrides.country_code || overrides.countryCode || ''
  )
    .trim()
    .toUpperCase();
  if (rawExplicit) {
    const explicitCfg = findCountryConfigStrict(rawExplicit);
    if (explicitCfg) return explicitCfg.countryCode;
    if (/^[A-Z]{2,8}$/.test(rawExplicit)) return rawExplicit;
    return null;
  }

  const textBag = [
    record.locationEn,
    record.locationSr,
    record.location,
    overrides.locationEn,
    record.proposed_rec_location,
  ].filter(Boolean);
  if (textBag.some((t) => matchesMarkerList(String(t), HUNGARY_MARKERS))) return 'HU';
  if (textBag.some((t) => matchesMarkerList(String(t), CROATIA_MARKERS))) return 'HR';
  if (textBag.some((t) => matchesMarkerList(String(t), MONTENEGRO_MARKERS))) return 'ME';

  return null;
}

/**
 * SSOT country isolation guard for Studio Partner Passport Review Queue items.
 */
export function isPartnerProfileQueueItemForCountry(
  targetCountry: CountryId,
  item: Record<string, any> | null | undefined
): boolean {
  if (!item || typeof item !== 'object') return false;

  const overrides =
    item.studio_profile_overrides && typeof item.studio_profile_overrides === 'object'
      ? item.studio_profile_overrides
      : {};

  const regionIds = Array.isArray(item.service_coverage_regions)
    ? item.service_coverage_regions.map((r: unknown) => String(r || ''))
    : [];

  const strongForeign = inferForeignPartnerCountryFromStrongSignals(
    [item.canonical_region, ...regionIds],
    [item.partner_code, item.partner_id]
  );
  if (strongForeign) {
    const targetCfg = findCountryConfigStrict(targetCountry);
    return strongForeign === (targetCfg?.id || targetCountry);
  }

  const normalizedRow: Record<string, any> = {
    country_code: item.country_code || item.countryCode || overrides.country_code || overrides.countryCode,
    destination_id: item.destination_id || item.destinationId || overrides.destination_id || overrides.destinationId,
    country: item.country || overrides.country,
  };

  return isRecordForCountry(targetCountry, normalizedRow, {
    idCandidates: [
      item.partner_code,
      item.partner_id,
      item.canonical_region,
      ...regionIds,
    ],
    textCandidates: [
      item.partner_name,
      item.proposed_rec_location,
      item.canonical_region,
      overrides.locationEn,
      overrides.locationSr,
      ...regionIds,
    ],
  });
}

/**
 * SSOT country isolation guard for Partner Directory records across Studio and Public Directory.
 */
export function isPartnerForCountry(
  targetCountry: CountryId,
  partner: Record<string, any> | null | undefined,
  options: { isKnownCanonicalSerbiaRecord?: boolean } = {}
): boolean {
  if (!partner || typeof partner !== 'object') return false;

  if (options.isKnownCanonicalSerbiaRecord) {
    return targetCountry === 'serbia';
  }

  const coverageRegions = [
    ...(Array.isArray(partner.serviceCoverageRegions) ? partner.serviceCoverageRegions : []),
    ...(Array.isArray(partner.service_coverage_regions) ? partner.service_coverage_regions : []),
  ].map((r: unknown) => String(r || ''));

  const canonicalReg = partner.canonicalRegion || partner.canonical_region || null;
  const publicCode = partner.publicCode || partner.public_code || partner.partner_code || null;

  const strongForeign = inferForeignPartnerCountryFromStrongSignals(
    [canonicalReg, ...coverageRegions],
    [publicCode, partner.id, partner.partner_id]
  );
  if (strongForeign) {
    const targetCfg = findCountryConfigStrict(targetCountry);
    return strongForeign === (targetCfg?.id || targetCountry);
  }

  return isRecordForCountry(targetCountry, partner, {
    isKnownCanonicalSerbiaRecord: options.isKnownCanonicalSerbiaRecord,
    idCandidates: [publicCode, partner.id, canonicalReg, ...coverageRegions],
    textCandidates: [
      partner.locationEn,
      partner.locationSr,
      partner.location,
      partner.city,
      partner.region,
      partner.service_area,
      partner.nameEn,
      partner.name,
      canonicalReg,
      ...coverageRegions,
    ],
  });
}

/**
 * SSOT country isolation guard for Partner Recommendation Proposals in Studio.
 */
export function isPartnerProposalForCountry(
  targetCountry: CountryId,
  proposal: Record<string, any> | null | undefined
): boolean {
  if (!proposal || typeof proposal !== 'object') return false;

  return isRecordForCountry(targetCountry, proposal, {
    idCandidates: [
      proposal.recDraftId,
      proposal.partnerCode,
      proposal.partnerId,
      proposal.region,
      proposal.serviceAreaId,
    ],
    textCandidates: [
      proposal.location,
      proposal.region,
      proposal.title,
      proposal.partnerName,
    ],
  });
}




