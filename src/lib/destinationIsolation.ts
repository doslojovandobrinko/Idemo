/**
 * IDEMO Serbia — Multi-Country Destination Isolation Guard
 *
 * Ensures that when multiple national IDEMO applications (Serbia, Montenegro,
 * Croatia, North Macedonia, Bulgaria, etc.) share a single Supabase backend or
 * OneSignal project, foreign destination rows (recommendations, editorial
 * collections, partners, and service areas) can never bleed into IDEMO Serbia.
 */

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
 * by other IDEMO country instances (Montenegro, Croatia, Macedonia, Bulgaria, etc.)
 */
const FOREIGN_ID_PREFIX_REGEX =
  /^(mne|me|cg|hr|cro|hrv|mk|mkd|mac|bg|bgr|bul|ba|bih|si|svn|slo|al|alb|gr|grc|ro|rou|hu|hun)[-_]/i;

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
      row.destination ||
      row.country_code ||
      row.country ||
      row.country_id ||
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
 * Evaluates whether a `service_areas` row in Supabase belongs to a foreign
 * IDEMO destination (Montenegro, Croatia, Macedonia, Bulgaria, etc.).
 */
export function isForeignServiceAreaRow(row: Record<string, any>): boolean {
  const explicitMatch = checkExplicitSerbiaDestination(row);
  if (explicitMatch === false) return true;
  if (explicitMatch === true) return false;

  const code = String(row.country_code || row.code || row.slug || '').trim().toUpperCase();
  if (
    [
      'ME', 'MNE', 'CG',
      'HR', 'CRO', 'HRV',
      'HU', 'HUN',
      'MK', 'MKD', 'MAC',
      'BG', 'BGR', 'BUL',
      'BA', 'BIH', 'SI', 'SVN', 'AL', 'ALB',
    ].includes(code)
  ) {
    return true;
  }

  const label = `${row.name || ''} ${row.slug || ''} ${row.title || ''} ${row.region || ''}`;
  return containsForeignGeographicMarker(label);
}

/**
 * Evaluates whether a `service_areas` row in Supabase explicitly matches Serbia.
 */
export function isSerbiaServiceAreaRow(row: Record<string, any>): boolean {
  if (checkExplicitSerbiaDestination(row) === true) return true;
  const code = String(row.country_code || row.code || '').trim().toUpperCase();
  if (code === 'RS' || code === 'SRB') return true;
  const label = `${row.name || ''} ${row.slug || ''} ${row.title || ''}`.toLowerCase();
  return (
    label.includes('serbia') ||
    label.includes('srbija') ||
    label.includes('belgrade') ||
    label.includes('beograd') ||
    label.includes('vojvodina') ||
    label.includes('šumadija') ||
    label.includes('sumadija')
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
  serbia: /^(rs|srb)[-_]/i,
  montenegro: /^(me|mne|cg)[-_]/i,
  croatia: /^(hr|cro|hrv)[-_]/i,
  hungary: /^(hu|hun)[-_]/i,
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
  targetCountry: 'serbia' | 'montenegro' | 'croatia' | 'hungary',
  row: Record<string, any>
): boolean | null {
  const rawDest = String(
    row.country_code ||
      row.destination_id ||
      row.destination ||
      row.country ||
      row.country_id ||
      ''
  )
    .trim()
    .toLowerCase();

  if (!rawDest) return null;
  if (COUNTRY_IDENTIFIERS[targetCountry].has(rawDest)) return true;

  // Check if explicitly another known country
  for (const [country, idSet] of Object.entries(COUNTRY_IDENTIFIERS)) {
    if (country !== targetCountry && idSet.has(rawDest)) {
      return false;
    }
  }
  return targetCountry === 'serbia' ? SERBIA_IDENTIFIERS.has(rawDest) : false;
}

/**
 * Country-scoped record isolation check across Serbia, Montenegro, Croatia, and Hungary.
 * For 'serbia', delegates directly to isSerbiaDestinationRecord for 100% parity.
 * For 'montenegro' / 'croatia' / 'hungary', fails CLOSED (requires explicit country match,
 * prefix match, or clear country geographic marker — never leaks Serbia rows).
 */
export function isRecordForCountry(
  targetCountry: 'serbia' | 'montenegro' | 'croatia' | 'hungary',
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

  const explicit = checkExplicitCountryDestination(targetCountry, row);
  if (explicit === true) return true;
  if (explicit === false) return false;

  const prefixRegex = COUNTRY_ID_PREFIXES[targetCountry];
  if (options.idCandidates?.some((id) => Boolean(id && prefixRegex.test(String(id).trim())))) {
    return true;
  }

  const markers =
    targetCountry === 'montenegro'
      ? MONTENEGRO_MARKERS
      : targetCountry === 'croatia'
        ? CROATIA_MARKERS
        : HUNGARY_MARKERS;
  if (options.textCandidates?.some((txt) => matchesMarkerList(txt, markers))) {
    return true;
  }

  // Fail closed for non-Serbia countries so untagged legacy Serbia rows never bleed in
  return false;
}

/**
 * Country-scoped service_areas filter.
 */
export function isServiceAreaForCountry(
  targetCountry: 'serbia' | 'montenegro' | 'croatia' | 'hungary',
  row: Record<string, any>
): boolean {
  if (targetCountry === 'serbia') {
    return !isForeignServiceAreaRow(row);
  }
  const label = `${row.name_en || ''} ${row.name_sr || ''} ${row.name || ''} ${row.slug || ''} ${row.title || ''}`;
  return isRecordForCountry(targetCountry, row, { textCandidates: [label] });
}

