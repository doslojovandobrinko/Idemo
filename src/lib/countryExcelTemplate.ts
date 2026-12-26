/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Universal Country Import Excel (.xlsx) Template Generator & Converter
 * Governance Version: 1.2 (Frontend-only; reuses IDEMO-country-draft-v1 & existing RPCs)
 *
 * Generates a standardized, child-simple 5-worksheet OpenXML (.xlsx) workbook:
 *   1. Start Here      — Short illustrated visual instructions & colour legend
 *   2. Country         — Automatically populated country defaults & dropdowns
 *   3. Recommendations — 30 preformatted editable rows (5 designated mandatory ROOTS)
 *   4. Regions         — Automatically derived from Recommendations + optional overrides
 *   5. Readiness       — Automatic live completeness & row-by-row error checks
 *   (+ 1 hidden "_Lists" helper worksheet for Excel dropdown ranges & hidden technical IDs)
 *
 * Parses uploaded .xlsx files cleanly into IDEMO-country-draft-v1 (plus additive serviceAreas),
 * preserving every supported editorial, practical, geographic, media, provenance, Mood Orbit,
 * and 7-language translation field without ever inventing missing factual data.
 */

import { unzipSync, zipSync, zlibSync } from 'fflate';
import {
  CountryDraftPayloadV1,
  CountryDraftRecommendationV1,
  CountryDraftTranslationEntry,
} from './countryDraftImporter';
import {
  CURRENCY_OPTIONS,
  LANGUAGE_OPTIONS,
  TIMEZONE_OPTIONS,
  WizardServiceAreaDraft,
  slugifyServiceAreaCode,
} from './countryOnboardingSelfService';

export const UNIVERSAL_EXCEL_FORMAT_ID = 'IDEMO-universal-excel-v1';

export const EXCEL_CATEGORY_OPTIONS = [
  'History',
  'Culture',
  'Nature',
  'Gastronomy',
  'Wellbeing',
  'Adventure',
  'Art',
  'Architecture',
  'Craft',
  'Hidden Gem',
] as const;

export const EXCEL_PILLAR_OPTIONS = [
  'ROOTS',
  'CULTURE',
  'NATURE',
  'GASTRONOMY',
  'WELLBEING',
  'ADVENTURE',
  'ART',
  'HERITAGE',
] as const;

export const EXCEL_TRANSPORT_OPTIONS = [
  'Walking',
  'Public Transit',
  'Car',
  'Boat',
  'Bicycle',
  'Mixed',
] as const;

export const EXCEL_SEASONALITY_OPTIONS = [
  'all',
  'spring_autumn',
  'summer',
  'winter',
  'spring_to_autumn',
] as const;

export const EXCEL_BUDGET_OPTIONS = [
  'free',
  'budget',
  'moderate',
  'upscale',
  'luxury',
] as const;

export const EXCEL_PREMIUM_OPTIONS = [
  'standard',
  'curated',
  'signature',
  'private',
] as const;

export const EXCEL_PHOTO_SOURCE_OPTIONS = [
  'original',
  'commissioned',
  'partner_supplied',
  'licensed',
  'public_domain',
  'tourism_board',
] as const;

const EXTRA_TRANSLATION_LANGS = [
  { code: 'sr', label: 'Serbian' },
  { code: 'de', label: 'German' },
  { code: 'es', label: 'Spanish' },
  { code: 'hu', label: 'Hungarian' },
  { code: 'ru', label: 'Russian' },
  { code: 'zh', label: 'Chinese' },
] as const;

export interface UniversalExcelCountryDefaults {
  countryCode: string;
  countryNameEn: string;
  countryNameLocal?: string;
  currencyCode: string;
  defaultLocale: string;
  timeZone: string;
  phonePrefix?: string;
  capitalName?: string;
  bounds?: { minLat: number; maxLat: number; minLng: number; maxLng: number };
  serviceAreas?: WizardServiceAreaDraft[];
  existingDraftPayload?: CountryDraftPayloadV1 | null;
}

export interface ExcelCellIssue {
  worksheet: 'Start Here' | 'Country' | 'Recommendations' | 'Regions' | 'Readiness' | 'Workbook';
  row?: number;
  field: string;
  itemKey?: string;
  code: string;
  headline: string;
  fixInstruction: string;
}

export interface ExcelSourceRowRef {
  worksheet: 'Recommendations';
  row: number;
  placeIndex: number;
}

export interface UniversalExcelParseResult {
  ok: boolean;
  error?: string;
  countryDefaults?: {
    countryCode: string;
    countryNameEn: string;
    countryNameLocal: string;
    currencyCode: string;
    defaultLocale: string;
    timeZone: string;
    phonePrefix: string;
    capitalName: string;
  };
  payload?: CountryDraftPayloadV1 & {
    serviceAreas?: Array<{ code: string; name_en: string; name_local?: string }>;
  };
  payloadJsonText?: string;
  rowMapByKey: Record<string, ExcelSourceRowRef>;
  issues: ExcelCellIssue[];
  isIncompleteWorkingFile: boolean;
  filledRowsCount: number;
  totalTemplateRows: number;
  derivedRegionsCount: number;
}

// ============================================================================
// Minimal Pure-JS PNG Generator for the "Start Here" Illustrated Step Banner
// (Works identically in Browser and Node.js with zero canvas or external URLs)
// ============================================================================
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crcInput = out.subarray(4, 8 + data.length);
  view.setUint32(8 + data.length, crc32(crcInput), false);
  return out;
}

/**
 * Renders a crisp, warm IDEMO Editorial Luxury illustrated 4-step workflow diagram
 * PNG (680x110) embedded directly inside the "Start Here" worksheet.
 */
function buildStartHereIllustrationPng(): Uint8Array {
  const width = 680;
  const height = 110;
  const stride = width * 4 + 1;
  const raw = new Uint8Array(stride * height);

  const setPx = (x: number, y: number, r: number, g: number, b: number, a = 255) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const idx = y * stride + 1 + x * 4;
    raw[idx] = r;
    raw[idx + 1] = g;
    raw[idx + 2] = b;
    raw[idx + 3] = a;
  };

  const fillRect = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    rgb: [number, number, number]
  ) => {
    for (let y = y0; y < y0 + h; y++) {
      for (let x = x0; x < x0 + w; x++) {
        setPx(x, y, rgb[0], rgb[1], rgb[2]);
      }
    }
  };

  const strokeRect = (
    x0: number,
    y0: number,
    w: number,
    h: number,
    rgb: [number, number, number]
  ) => {
    fillRect(x0, y0, w, 1, rgb);
    fillRect(x0, y0 + h - 1, w, 1, rgb);
    fillRect(x0, y0, 1, h, rgb);
    fillRect(x0 + w - 1, y0, 1, h, rgb);
  };

  const fillCircle = (
    cx: number,
    cy: number,
    radius: number,
    rgb: [number, number, number]
  ) => {
    const r2 = radius * radius;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) {
          setPx(x, y, rgb[0], rgb[1], rgb[2]);
        }
      }
    }
  };

  // Warm sand canvas (#FAF9F5) + subtle frame (#DDD8CC)
  fillRect(0, 0, width, height, [250, 249, 245]);
  strokeRect(0, 0, width, height, [221, 216, 204]);
  // Top oxblood editorial accent line (#800020)
  fillRect(0, 0, width, 4, [128, 0, 32]);

  // Connecting journey rail across 4 illustrated step medallions
  const stepXs = [92, 258, 424, 590];
  const cy = 54;
  fillRect(stepXs[0], cy - 1, stepXs[3] - stepXs[0], 3, [215, 211, 199]);

  // Arrowheads between steps
  for (let i = 0; i < 3; i++) {
    const ax = Math.floor((stepXs[i] + stepXs[i + 1]) / 2);
    for (let d = 0; d < 6; d++) {
      fillRect(ax - d, cy - d, 2, d * 2 + 1, [128, 0, 32]);
    }
  }

  // 4 step cards + illustrated icons (1: Country flag card, 2: 30 Places pin, 3: Regions map, 4: Green checkmark)
  const cardColors: Array<[number, number, number]> = [
    [128, 0, 32], // Oxblood
    [138, 102, 24], // Warm Gold (ROOTS)
    [45, 48, 37], // Editorial Charcoal
    [61, 107, 52], // Sage Green (Ready)
  ];

  stepXs.forEach((cx, idx) => {
    // Card backdrop
    fillRect(cx - 56, 16, 112, 78, [255, 255, 255]);
    strokeRect(cx - 56, 16, 112, 78, [228, 224, 214]);
    // Medallion circle
    fillCircle(cx, 48, 19, cardColors[idx]);
    // Crisp white inner icon silhouette
    if (idx === 0) {
      // Step 1: Flag / Country card
      fillRect(cx - 7, 39, 2, 18, [255, 255, 255]);
      fillRect(cx - 5, 39, 13, 9, [255, 255, 255]);
    } else if (idx === 1) {
      // Step 2: Star / 5 ROOTS + 30 places bars
      fillRect(cx - 8, 42, 16, 3, [255, 255, 255]);
      fillRect(cx - 8, 47, 16, 3, [255, 255, 255]);
      fillRect(cx - 8, 52, 11, 3, [255, 255, 255]);
    } else if (idx === 2) {
      // Step 3: Connected region nodes
      fillCircle(cx - 7, 45, 4, [255, 255, 255]);
      fillCircle(cx + 7, 45, 4, [255, 255, 255]);
      fillCircle(cx, 54, 4, [255, 255, 255]);
      fillRect(cx - 4, 44, 8, 2, [255, 255, 255]);
    } else {
      // Step 4: Checkmark
      for (let d = 0; d < 6; d++) {
        fillRect(cx - 8 + d, 48 + d, 3, 3, [255, 255, 255]);
      }
      for (let d = 0; d < 11; d++) {
        fillRect(cx - 3 + d, 53 - d, 3, 3, [255, 255, 255]);
      }
    }
    // Bottom accent bar inside each step card
    fillRect(cx - 34, 77, 68, 5, [238, 235, 226]);
    fillRect(cx - 34, 77, 17 * (idx + 1), 5, cardColors[idx]);
  });

  // PNG Signature + IHDR + IDAT + IEND
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlibSync(raw, { level: 6 });
  const parts = [
    signature,
    makePngChunk('IHDR', ihdr),
    makePngChunk('IDAT', compressed),
    makePngChunk('IEND', new Uint8Array(0)),
  ];
  const totalLen = parts.reduce((acc, p) => acc + p.length, 0);
  const png = new Uint8Array(totalLen);
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}

// ============================================================================
// OpenXML SpreadsheetML Helpers (Zero External Dependencies beyond fflate)
// ============================================================================
function xmlEscape(val: string): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function colIndexToLetter(colIdx1Based: number): string {
  let n = colIdx1Based;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

export function colLetterToIndex(colLetters: string): number {
  let result = 0;
  const upper = colLetters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result;
}

interface CellSpec {
  col: number; // 1-based
  style: number;
  value?: string | number | boolean | null;
  formula?: string;
  cachedType?: 'str' | 'n';
  cachedValue?: string | number;
}

interface RowSpec {
  rowNum: number;
  height?: number;
  cells: CellSpec[];
}

function renderCellXml(rowNum: number, cell: CellSpec): string {
  const ref = `${colIndexToLetter(cell.col)}${rowNum}`;
  const sAttr = ` s="${cell.style}"`;

  if (cell.formula !== undefined) {
    const tAttr = cell.cachedType === 'str' ? ' t="str"' : '';
    const vXml =
      cell.cachedValue !== undefined
        ? `<v>${xmlEscape(String(cell.cachedValue))}</v>`
        : '';
    return `<c r="${ref}"${sAttr}${tAttr}><f>${xmlEscape(cell.formula)}</f>${vXml}</c>`;
  }

  if (cell.value === null || cell.value === undefined || cell.value === '') {
    return `<c r="${ref}"${sAttr}/>`;
  }

  if (typeof cell.value === 'number' && Number.isFinite(cell.value)) {
    return `<c r="${ref}"${sAttr}><v>${cell.value}</v></c>`;
  }

  if (typeof cell.value === 'boolean') {
    return `<c r="${ref}"${sAttr} t="inlineStr"><is><t>${cell.value ? 'Yes' : 'No'}</t></is></c>`;
  }

  const strVal = String(cell.value);
  const preserveSpace = /^\s|\s$|\n/.test(strVal) ? ' xml:space="preserve"' : '';
  return `<c r="${ref}"${sAttr} t="inlineStr"><is><t${preserveSpace}>${xmlEscape(strVal)}</t></is></c>`;
}

// Style indices matching buildStylesXml() below
const ST = {
  DEFAULT_LOCKED: 0,
  TITLE_BANNER: 1, // Oxblood bg, white bold serif/large
  SUBTITLE_BAR: 2, // Warm sand bg, muted dark text
  SECTION_HEADER: 3, // Charcoal bg, white bold
  COL_HEADER_REQUIRED: 4, // Oxblood bg, white bold wrapped
  COL_HEADER_EDITORIAL: 5, // Charcoal bg, white bold wrapped
  COL_HEADER_PRACTICAL: 6, // Olive bg, white bold wrapped
  COL_HEADER_MEDIA: 7, // Warm bronze bg, white bold wrapped
  COL_HEADER_MOOD: 8, // Slate olive bg, white bold wrapped
  COL_HEADER_TRANSLATIONS: 9, // Deep sage bg, white bold wrapped
  EXAMPLE_ROW: 10, // Cream italic, locked
  INPUT_TEXT: 11, // White bg, unlocked, wrapped
  INPUT_TEXT_ROOTS: 12, // Soft gold bg, unlocked, wrapped
  INPUT_NUM: 13, // White bg, unlocked, numeric
  INPUT_NUM_ROOTS: 14, // Soft gold bg, unlocked, numeric
  LOCKED_LABEL: 15, // Cream bg, bold, locked
  LOCKED_VALUE: 16, // Warm sand bg, locked
  LOCKED_CENTER: 17, // Warm sand bg, centered, locked
  LOCKED_ROOTS_INDEX: 18, // Gold bg, bold centered, locked
  HINT_TEXT: 19, // White bg, muted italic, locked, wrapped
  CARD_STEP_HEADER: 20, // Oxblood soft tint bg, bold oxblood, locked
  CARD_STEP_BODY: 21, // White bg, wrapped, locked
  STATUS_READY: 22, // Green bg, dark green bold, centered, locked
  STATUS_WARN: 23, // Amber bg, dark amber bold, centered, locked
  STATUS_ERROR: 24, // Rose bg, dark rose bold, centered, locked
  STATUS_BANNER_DEFAULT: 25, // Large bold centered status banner, locked
} as const;

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="10">
    <font><sz val="11"/><color rgb="FF2D3025"/><name val="Calibri"/></font>
    <font><b/><sz val="16"/><color rgb="FFFFFFFF"/><name val="Georgia"/></font>
    <font><sz val="10"/><color rgb="FF4A4C40"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF6B6D61"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF2D3025"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF800020"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF2D451F"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF7A5212"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF7D1821"/><name val="Calibri"/></font>
  </fonts>
  <fills count="15">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF800020"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF9F5"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF2D3025"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF5D6B3C"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF8A6618"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF4A5546"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF3F5949"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5F3EC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFBF7EA"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFFFFF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEEF4E8"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF3DF"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFBECEC"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFDAD5C8"/></left>
      <right style="thin"><color rgb="FFDAD5C8"/></right>
      <top style="thin"><color rgb="FFDAD5C8"/></top>
      <bottom style="thin"><color rgb="FFDAD5C8"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFC9B896"/></left>
      <right style="thin"><color rgb="FFC9B896"/></right>
      <top style="thin"><color rgb="FFC9B896"/></top>
      <bottom style="thin"><color rgb="FFC9B896"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="26">
    <!-- 0: DEFAULT_LOCKED -->
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyProtection="1"><protection locked="1"/></xf>
    <!-- 1: TITLE_BANNER -->
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 2: SUBTITLE_BAR -->
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 3: SECTION_HEADER -->
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 4: COL_HEADER_REQUIRED -->
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 5: COL_HEADER_EDITORIAL -->
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 6: COL_HEADER_PRACTICAL -->
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 7: COL_HEADER_MEDIA -->
    <xf numFmtId="0" fontId="3" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 8: COL_HEADER_MOOD -->
    <xf numFmtId="0" fontId="3" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 9: COL_HEADER_TRANSLATIONS -->
    <xf numFmtId="0" fontId="3" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 10: EXAMPLE_ROW -->
    <xf numFmtId="0" fontId="4" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 11: INPUT_TEXT (UNLOCKED) -->
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="top" wrapText="1"/><protection locked="0"/></xf>
    <!-- 12: INPUT_TEXT_ROOTS (UNLOCKED, SOFT GOLD) -->
    <xf numFmtId="0" fontId="0" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="top" wrapText="1"/><protection locked="0"/></xf>
    <!-- 13: INPUT_NUM (UNLOCKED) -->
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="right" vertical="top"/><protection locked="0"/></xf>
    <!-- 14: INPUT_NUM_ROOTS (UNLOCKED, SOFT GOLD) -->
    <xf numFmtId="0" fontId="0" fillId="10" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="right" vertical="top"/><protection locked="0"/></xf>
    <!-- 15: LOCKED_LABEL -->
    <xf numFmtId="0" fontId="5" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 16: LOCKED_VALUE -->
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 17: LOCKED_CENTER -->
    <xf numFmtId="0" fontId="5" fillId="9" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 18: LOCKED_ROOTS_INDEX -->
    <xf numFmtId="0" fontId="8" fillId="13" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center"/><protection locked="1"/></xf>
    <!-- 19: HINT_TEXT -->
    <xf numFmtId="0" fontId="4" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 20: CARD_STEP_HEADER -->
    <xf numFmtId="0" fontId="6" fillId="14" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 21: CARD_STEP_BODY -->
    <xf numFmtId="0" fontId="0" fillId="11" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="left" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 22: STATUS_READY -->
    <xf numFmtId="0" fontId="7" fillId="12" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 23: STATUS_WARN -->
    <xf numFmtId="0" fontId="8" fillId="13" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 24: STATUS_ERROR -->
    <xf numFmtId="0" fontId="9" fillId="14" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
    <!-- 25: STATUS_BANNER_DEFAULT -->
    <xf numFmtId="0" fontId="8" fillId="13" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1" applyProtection="1"><alignment horizontal="center" vertical="center" wrapText="1"/><protection locked="1"/></xf>
  </cellXfs>
  <dxfs count="3">
    <!-- dxfId 0: Green Ready / PASS -->
    <dxf>
      <font><b/><color rgb="FF2D451F"/></font>
      <fill><patternFill patternType="solid"><bgColor rgb="FFEEF4E8"/></patternFill></fill>
    </dxf>
    <!-- dxfId 1: Amber Attention / Working Draft -->
    <dxf>
      <font><b/><color rgb="FF7A5212"/></font>
      <fill><patternFill patternType="solid"><bgColor rgb="FFFAF3DF"/></patternFill></fill>
    </dxf>
    <!-- dxfId 2: Rose Missing / Action Required -->
    <dxf>
      <font><b/><color rgb="FF7D1821"/></font>
      <fill><patternFill patternType="solid"><bgColor rgb="FFFBECEC"/></patternFill></fill>
    </dxf>
  </dxfs>
</styleSheet>`;
}

interface WorksheetBuildOptions {
  rows: RowSpec[];
  cols?: Array<{ min: number; max: number; width: number; hidden?: boolean }>;
  merges?: string[];
  freezePane?: { xSplit?: number; ySplit?: number; topLeftCell: string };
  showGridLines?: boolean;
  protect?: boolean;
  dataValidations?: Array<{
    sqref: string;
    formula1: string;
    type?: 'list' | 'decimal';
    formula2?: string;
    promptTitle?: string;
    prompt?: string;
    errorTitle?: string;
    error?: string;
  }>;
  conditionalFormattings?: Array<{
    sqref: string;
    rules: Array<{
      priority: number;
      dxfId: number;
      formula: string;
    }>;
  }>;
  drawingRelId?: string;
}

function buildWorksheetXml(opts: WorksheetBuildOptions): string {
  const showGrid = opts.showGridLines === false ? ' showGridLines="0"' : '';
  const paneXml = opts.freezePane
    ? `<pane${opts.freezePane.xSplit ? ` xSplit="${opts.freezePane.xSplit}"` : ''}${opts.freezePane.ySplit ? ` ySplit="${opts.freezePane.ySplit}"` : ''} topLeftCell="${opts.freezePane.topLeftCell}" activePane="${opts.freezePane.xSplit && opts.freezePane.ySplit ? 'bottomRight' : opts.freezePane.ySplit ? 'bottomLeft' : 'topRight'}" state="frozen"/>`
    : '';

  const colsXml =
    opts.cols && opts.cols.length > 0
      ? `<cols>${opts.cols
          .map(
            (c) =>
              `<col min="${c.min}" max="${c.max}" width="${c.width}" customWidth="1"${c.hidden ? ' hidden="1"' : ''}/>`
          )
          .join('')}</cols>`
      : '';

  const rowsXml = opts.rows
    .map((r) => {
      const ht = r.height ? ` ht="${r.height}" customHeight="1"` : '';
      const cellsXml = r.cells.map((c) => renderCellXml(r.rowNum, c)).join('');
      return `<row r="${r.rowNum}"${ht}>${cellsXml}</row>`;
    })
    .join('');

  const protectXml = opts.protect
    ? '<sheetProtection sheet="1" objects="1" scenarios="1" formatColumns="0" formatRows="0" sort="0" autoFilter="0"/>'
    : '';

  const mergesXml =
    opts.merges && opts.merges.length > 0
      ? `<mergeCells count="${opts.merges.length}">${opts.merges
          .map((m) => `<mergeCell ref="${m}"/>`)
          .join('')}</mergeCells>`
      : '';

  const cfXml =
    opts.conditionalFormattings && opts.conditionalFormattings.length > 0
      ? opts.conditionalFormattings
          .map(
            (cf) =>
              `<conditionalFormatting sqref="${cf.sqref}">${cf.rules
                .map(
                  (rule) =>
                    `<cfRule type="expression" dxfId="${rule.dxfId}" priority="${rule.priority}"><formula>${xmlEscape(rule.formula)}</formula></cfRule>`
                )
                .join('')}</conditionalFormatting>`
          )
          .join('')
      : '';

  const dvXml =
    opts.dataValidations && opts.dataValidations.length > 0
      ? `<dataValidations count="${opts.dataValidations.length}">${opts.dataValidations
          .map((dv) => {
            const type = dv.type || 'list';
            const opAttr = type === 'decimal' ? ' operator="between"' : '';
            const showInput = dv.promptTitle || dv.prompt ? ' showInputMessage="1"' : '';
            const promptAttrs = `${dv.promptTitle ? ` promptTitle="${xmlEscape(dv.promptTitle)}"` : ''}${dv.prompt ? ` prompt="${xmlEscape(dv.prompt)}"` : ''}`;
            const errAttrs = `${dv.errorTitle ? ` errorTitle="${xmlEscape(dv.errorTitle)}"` : ''}${dv.error ? ` error="${xmlEscape(dv.error)}"` : ''}`;
            return `<dataValidation type="${type}"${opAttr} allowBlank="1"${showInput} showErrorMessage="1" sqref="${dv.sqref}"${promptAttrs}${errAttrs}><formula1>${xmlEscape(dv.formula1)}</formula1>${dv.formula2 ? `<formula2>${xmlEscape(dv.formula2)}</formula2>` : ''}</dataValidation>`;
          })
          .join('')}</dataValidations>`
      : '';

  const drawingXml = opts.drawingRelId ? `<drawing r:id="${opts.drawingRelId}"/>` : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheetViews><sheetView tabSelected="${opts.drawingRelId ? '1' : '0'}" workbookViewId="0"${showGrid}>${paneXml}</sheetView></sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${protectXml}
  ${mergesXml}
  ${cfXml}
  ${dvXml}
  ${drawingXml}
</worksheet>`;
}

// ============================================================================
// Column Map for "Recommendations" Sheet (Shared by Writer & Parser)
// ============================================================================
export const REC_SHEET_FIRST_DATA_ROW = 6;
export const REC_SHEET_DEFAULT_SLOTS = 30;

// 1-based column indices
const REC_COL = {
  NUM: 1, // A
  STATUS: 2, // B (formula)
  TITLE_EN: 3, // C *
  MANDATORY_ROOTS: 4, // D *
  REGION_NAME: 5, // E *
  CATEGORY: 6, // F *
  SHORT_DESC_EN: 7, // G *
  LAT: 8, // H *
  LNG: 9, // I *
  PILLAR: 10, // J
  TAGLINE_EN: 11, // K
  LONG_DESC_EN: 12, // L
  LOCATION_EN: 13, // M
  BEST_TIME_EN: 14, // N
  INSIDER_TIP_EN: 15, // O
  HUMANITY_CONNECTION: 16, // P
  EDITORIAL_BRIEF: 17, // Q
  VISIT_DURATION: 18, // R
  ESTIMATED_COST: 19, // S
  TRANSPORT: 20, // T
  TRAVEL_ORIGIN: 21, // U
  TRAVEL_TIME_MIN: 22, // V
  SEASONALITY: 23, // W
  OPENING_HOURS: 24, // X
  ADMISSION_FEE: 25, // Y
  WEBSITE: 26, // Z
  BUDGET_LEVEL: 27, // AA
  FAMILY_FRIENDLY: 28, // AB
  ACCESSIBLE: 29, // AC
  PREMIUM_LEVEL: 30, // AD
  PHOTO_URL: 31, // AE
  PHOTO_SOURCE_TYPE: 32, // AF
  PHOTO_CREDIT: 33, // AG
  SOURCES: 34, // AH
  CHECKED_ON: 35, // AI
  MOODS: 36, // AJ
  MOOD_X: 37, // AK
  MOOD_Y: 38, // AL
  ENERGY: 39, // AM
  SOCIAL: 40, // AN
  LUXURY: 41, // AO
  URBANITY: 42, // AP
  NATURE: 43, // AQ
  WEATHER_DEP: 44, // AR
  // Visible core translation columns (45..56 = AS..BD: Title & Short Summary for sr, de, es, hu, ru, zh)
  TRANS_CORE_START: 45,
  // Hidden extended translation columns (57..86 = BE..CH: LongDesc, Tagline, Location, BestTime, InsiderTip for sr, de, es, hu, ru, zh)
  TRANS_EXT_START: 57,
  // Hidden technical identifiers (87..89 = CI..CK)
  INTERNAL_KEY: 87,
  INTERNAL_SERVICE_AREA_ID: 88,
  INTERNAL_EXTRA_JSON: 89,
} as const;

// ============================================================================
// Universal 5-Worksheet Excel (.xlsx) Workbook Builder
// ============================================================================
export function buildUniversalCountryExcelWorkbook(
  defaults: UniversalExcelCountryDefaults
): Uint8Array {
  const cc = String(defaults.countryCode || 'ES').trim().toUpperCase();
  const countryName = String(defaults.countryNameEn || 'New Country').trim();
  const localName = String(defaults.countryNameLocal || countryName).trim();
  const currency = String(defaults.currencyCode || 'EUR').trim().toUpperCase();
  const locale = String(defaults.defaultLocale || 'en').trim().toLowerCase();
  const timeZone = String(defaults.timeZone || 'Europe/Madrid').trim();
  const phonePrefix = String(defaults.phonePrefix || '+34').trim();
  const capital = String(defaults.capitalName || defaults.serviceAreas?.[0]?.name_en || `${countryName} Capital`).trim();
  const existingAreas = defaults.serviceAreas || [];
  const existingRecs = defaults.existingDraftPayload?.recommendations || [];
  const totalSlots = Math.max(REC_SHEET_DEFAULT_SLOTS, existingRecs.length);
  const lastRecRow = REC_SHEET_FIRST_DATA_ROW + totalSlots - 1;

  // Lookup existing area name by serviceAreaId code when exporting a working copy
  const areaNameByCode = new Map<string, WizardServiceAreaDraft>();
  for (const a of existingAreas) {
    areaNameByCode.set(a.code.toLowerCase(), a);
  }

  // -------------------------------------------------------------------------
  // Sheet 1: Start Here (Short illustrated 12-year-old-friendly instructions)
  // -------------------------------------------------------------------------
  const startHereRows: RowSpec[] = [
    {
      rowNum: 1,
      height: 40,
      cells: [
        {
          col: 2,
          style: ST.TITLE_BANNER,
          value: `IDEMO Universal Country Import Template — ${countryName}`,
        },
        { col: 3, style: ST.TITLE_BANNER },
        { col: 4, style: ST.TITLE_BANNER },
        { col: 5, style: ST.TITLE_BANNER },
        { col: 6, style: ST.TITLE_BANNER },
        { col: 7, style: ST.TITLE_BANNER },
      ],
    },
    {
      rowNum: 2,
      height: 28,
      cells: [
        {
          col: 2,
          style: ST.SUBTITLE_BAR,
          value:
            'Prepare an entire country in one simple spreadsheet — no technical codes or database IDs needed. Follow the 4 calm steps below.',
        },
        { col: 3, style: ST.SUBTITLE_BAR },
        { col: 4, style: ST.SUBTITLE_BAR },
        { col: 5, style: ST.SUBTITLE_BAR },
        { col: 6, style: ST.SUBTITLE_BAR },
        { col: 7, style: ST.SUBTITLE_BAR },
      ],
    },
    // Rows 3..8 hold the embedded crisp PNG journey illustration
    { rowNum: 3, height: 22, cells: [] },
    { rowNum: 4, height: 22, cells: [] },
    { rowNum: 5, height: 22, cells: [] },
    { rowNum: 6, height: 22, cells: [] },
    { rowNum: 7, height: 22, cells: [] },
    { rowNum: 8, height: 14, cells: [] },
    {
      rowNum: 9,
      height: 28,
      cells: [
        { col: 2, style: ST.SECTION_HEADER, value: 'HOW TO USE THIS WORKBOOK IN 4 EASY STEPS' },
        { col: 3, style: ST.SECTION_HEADER },
        { col: 4, style: ST.SECTION_HEADER },
        { col: 5, style: ST.SECTION_HEADER },
        { col: 6, style: ST.SECTION_HEADER },
        { col: 7, style: ST.SECTION_HEADER },
      ],
    },
    {
      rowNum: 10,
      height: 36,
      cells: [
        { col: 2, style: ST.CARD_STEP_HEADER, value: 'Step 1 · Country tab' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value:
            'Check the pre-filled Country Name, Currency, Main Language, and Time Zone. Everything is already set up for you — edit only if something changed.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 11,
      height: 44,
      cells: [
        { col: 2, style: ST.CARD_STEP_HEADER, value: 'Step 2 · Recommendations tab' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value:
            'Fill in 30 great places (Rows 1 to 30). Rows 1–5 are highlighted in soft gold for your 5 Signature ROOTS — the foundational heritage places every traveler should know. Look at the locked Example row at the top anytime you want a hint.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 12,
      height: 38,
      cells: [
        { col: 2, style: ST.CARD_STEP_HEADER, value: 'Step 3 · Regions tab' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value:
            'Regions appear automatically from the Region Names you typed in Step 2! You do not need to type regions twice. Only use the optional columns if you want to rename a region or add its local spelling.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 13,
      height: 38,
      cells: [
        { col: 2, style: ST.CARD_STEP_HEADER, value: 'Step 4 · Readiness tab & Upload' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value:
            'Open the Readiness tab to see your live checklist. When everything is green, upload this exact Excel (.xlsx) file in IDEMO Studio. Studio converts it automatically, extracts regions, and keeps all items safely as private drafts.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    { rowNum: 14, height: 14, cells: [] },
    {
      rowNum: 15,
      height: 26,
      cells: [
        { col: 2, style: ST.SECTION_HEADER, value: 'COLOUR GUIDE & SIMPLE RULES' },
        { col: 3, style: ST.SECTION_HEADER },
        { col: 4, style: ST.SECTION_HEADER },
        { col: 5, style: ST.SECTION_HEADER },
        { col: 6, style: ST.SECTION_HEADER },
        { col: 7, style: ST.SECTION_HEADER },
      ],
    },
    {
      rowNum: 16,
      height: 28,
      cells: [
        { col: 2, style: ST.INPUT_TEXT, value: 'White cells' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value: 'Type your text or pick from a dropdown menu here. Columns marked * are required before importing.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 17,
      height: 28,
      cells: [
        { col: 2, style: ST.INPUT_TEXT_ROOTS, value: 'Soft gold rows (1–5)' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value: 'Your 5 Mandatory Signature ROOTS places. Keep Mandatory ROOTS = "Yes" for exactly 5 places.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 18,
      height: 28,
      cells: [
        { col: 2, style: ST.STATUS_READY, value: 'Green = Ready' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value: 'All required fields on that row or check are complete and valid.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 19,
      height: 28,
      cells: [
        { col: 2, style: ST.STATUS_WARN, value: 'Amber = Needs attention' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value: 'Something required is still blank or needs a quick fix. Check the Readiness tab for the exact row & column.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
    {
      rowNum: 20,
      height: 36,
      cells: [
        { col: 2, style: ST.LOCKED_LABEL, value: 'Good to know' },
        {
          col: 3,
          style: ST.CARD_STEP_BODY,
          value:
            '• You can save an unfinished file and come back later.\n• Never guess map coordinates, hours, or sources — leave optional cells empty if unverified.\n• Photos are always reviewed and approved by a human editor inside Studio.',
        },
        { col: 4, style: ST.CARD_STEP_BODY },
        { col: 5, style: ST.CARD_STEP_BODY },
        { col: 6, style: ST.CARD_STEP_BODY },
        { col: 7, style: ST.CARD_STEP_BODY },
      ],
    },
  ];

  const startHereXml = buildWorksheetXml({
    rows: startHereRows,
    cols: [
      { min: 1, max: 1, width: 3 },
      { min: 2, max: 2, width: 28 },
      { min: 3, max: 7, width: 18 },
    ],
    merges: [
      'B1:G1',
      'B2:G2',
      'B9:G9',
      'C10:G10',
      'C11:G11',
      'C12:G12',
      'C13:G13',
      'B15:G15',
      'C16:G16',
      'C17:G17',
      'C18:G18',
      'C19:G19',
      'C20:G20',
    ],
    showGridLines: false,
    protect: true,
    drawingRelId: 'rId1',
  });

  // -------------------------------------------------------------------------
  // Sheet 2: Country (Automatically populated defaults + dropdowns)
  // -------------------------------------------------------------------------
  const countryRows: RowSpec[] = [
    {
      rowNum: 1,
      height: 36,
      cells: [
        { col: 1, style: ST.TITLE_BANNER, value: `Country Setup — ${countryName}` },
        { col: 2, style: ST.TITLE_BANNER },
        { col: 3, style: ST.TITLE_BANNER },
        { col: 4, style: ST.TITLE_BANNER },
      ],
    },
    {
      rowNum: 2,
      height: 26,
      cells: [
        {
          col: 1,
          style: ST.SUBTITLE_BAR,
          value:
            'Your country defaults are pre-filled automatically from Studio. Only edit the white cells if something needs updating.',
        },
        { col: 2, style: ST.SUBTITLE_BAR },
        { col: 3, style: ST.SUBTITLE_BAR },
        { col: 4, style: ST.SUBTITLE_BAR },
      ],
    },
    {
      rowNum: 3,
      height: 24,
      cells: [
        { col: 1, style: ST.SECTION_HEADER, value: '#' },
        { col: 2, style: ST.SECTION_HEADER, value: 'Setting' },
        { col: 3, style: ST.SECTION_HEADER, value: 'Value (Editable)' },
        { col: 4, style: ST.SECTION_HEADER, value: 'Plain-English Guide' },
      ],
    },
    {
      rowNum: 4,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 1 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Country Name (English) *' },
        { col: 3, style: ST.INPUT_TEXT, value: countryName },
        { col: 4, style: ST.HINT_TEXT, value: 'The everyday English name shown to travelers (for example Spain).' },
      ],
    },
    {
      rowNum: 5,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 2 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Country Code (2 letters) *' },
        { col: 3, style: ST.INPUT_TEXT, value: cc },
        { col: 4, style: ST.HINT_TEXT, value: 'Two-letter ISO code matching your Studio workspace (for example ES, IT, GR).' },
      ],
    },
    {
      rowNum: 6,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 3 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Local Country Name' },
        { col: 3, style: ST.INPUT_TEXT, value: localName },
        { col: 4, style: ST.HINT_TEXT, value: 'How locals spell the country name (for example España, Italia).' },
      ],
    },
    {
      rowNum: 7,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 4 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Currency *' },
        { col: 3, style: ST.INPUT_TEXT, value: currency },
        { col: 4, style: ST.HINT_TEXT, value: 'Pick from the dropdown (for example EUR, RSD, CHF, USD).' },
      ],
    },
    {
      rowNum: 8,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 5 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Main Language *' },
        { col: 3, style: ST.INPUT_TEXT, value: locale },
        { col: 4, style: ST.HINT_TEXT, value: 'Pick the primary language code from the dropdown (en, es, de, sr, hu, ru, zh).' },
      ],
    },
    {
      rowNum: 9,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 6 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Time Zone *' },
        { col: 3, style: ST.INPUT_TEXT, value: timeZone },
        { col: 4, style: ST.HINT_TEXT, value: 'Pick the main local time zone (for example Europe/Madrid).' },
      ],
    },
    {
      rowNum: 10,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 7 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Calling Code' },
        { col: 3, style: ST.INPUT_TEXT, value: phonePrefix },
        { col: 4, style: ST.HINT_TEXT, value: 'International phone prefix (for example +34).' },
      ],
    },
    {
      rowNum: 11,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 8 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Capital or Main Hub' },
        { col: 3, style: ST.INPUT_TEXT, value: capital },
        { col: 4, style: ST.HINT_TEXT, value: 'Main arrival city used as a helpful travel reference.' },
      ],
    },
    { rowNum: 12, height: 14, cells: [] },
    {
      rowNum: 13,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: '' },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Map South Limit (Min Latitude)' },
        { col: 3, style: ST.INPUT_NUM, value: defaults.bounds?.minLat ?? null },
        { col: 4, style: ST.HINT_TEXT, value: 'Optional: helps catch swapped map pins automatically.' },
      ],
    },
    {
      rowNum: 14,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: '' },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Map North Limit (Max Latitude)' },
        { col: 3, style: ST.INPUT_NUM, value: defaults.bounds?.maxLat ?? null },
        { col: 4, style: ST.HINT_TEXT, value: 'Optional: northernmost latitude of the country.' },
      ],
    },
    {
      rowNum: 15,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: '' },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Map West Limit (Min Longitude)' },
        { col: 3, style: ST.INPUT_NUM, value: defaults.bounds?.minLng ?? null },
        { col: 4, style: ST.HINT_TEXT, value: 'Optional: westernmost longitude of the country.' },
      ],
    },
    {
      rowNum: 16,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: '' },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Map East Limit (Max Longitude)' },
        { col: 3, style: ST.INPUT_NUM, value: defaults.bounds?.maxLng ?? null },
        { col: 4, style: ST.HINT_TEXT, value: 'Optional: easternmost longitude of the country.' },
      ],
    },
  ];

  const countryXml = buildWorksheetXml({
    rows: countryRows,
    cols: [
      { min: 1, max: 1, width: 6 },
      { min: 2, max: 2, width: 32 },
      { min: 3, max: 3, width: 28 },
      { min: 4, max: 4, width: 58 },
    ],
    merges: ['A1:D1', 'A2:D2'],
    freezePane: { ySplit: 3, topLeftCell: 'A4' },
    protect: true,
    dataValidations: [
      {
        sqref: 'C7',
        formula1: '_Lists!$A$2:$A$11',
        promptTitle: 'Currency',
        prompt: 'Choose the primary currency code for this country.',
      },
      {
        sqref: 'C8',
        formula1: '_Lists!$B$2:$B$8',
        promptTitle: 'Main Language',
        prompt: 'Choose the default locale code.',
      },
      {
        sqref: 'C9',
        formula1: '_Lists!$C$2:$C$16',
        promptTitle: 'Time Zone',
        prompt: 'Choose the main local time zone.',
      },
    ],
  });

  // -------------------------------------------------------------------------
  // Sheet 3: Recommendations (30 preformatted editable rows + 5 mandatory ROOTS)
  // -------------------------------------------------------------------------
  const recGroupCells: CellSpec[] = [
    { col: 1, style: ST.COL_HEADER_REQUIRED, value: '1. THE BASICS (Required before import *)' },
    ...Array.from({ length: 8 }, (_, i) => ({ col: 2 + i, style: ST.COL_HEADER_REQUIRED })),
    { col: 10, style: ST.COL_HEADER_EDITORIAL, value: '2. STORY & EDITORIAL DETAILS' },
    ...Array.from({ length: 7 }, (_, i) => ({ col: 11 + i, style: ST.COL_HEADER_EDITORIAL })),
    { col: 18, style: ST.COL_HEADER_PRACTICAL, value: '3. PRACTICAL VISIT INFO' },
    ...Array.from({ length: 12 }, (_, i) => ({ col: 19 + i, style: ST.COL_HEADER_PRACTICAL })),
    { col: 31, style: ST.COL_HEADER_MEDIA, value: '4. SUGGESTED PHOTO & FACT-CHECKING' },
    ...Array.from({ length: 4 }, (_, i) => ({ col: 32 + i, style: ST.COL_HEADER_MEDIA })),
    { col: 36, style: ST.COL_HEADER_MOOD, value: '5. MOOD & MAP FEEL (Optional)' },
    ...Array.from({ length: 8 }, (_, i) => ({ col: 37 + i, style: ST.COL_HEADER_MOOD })),
    {
      col: 45,
      style: ST.COL_HEADER_TRANSLATIONS,
      value: '6. OPTIONAL TRANSLATIONS (Serbian, German, Spanish, Hungarian, Russian, Chinese)',
    },
    ...Array.from({ length: 11 }, (_, i) => ({ col: 46 + i, style: ST.COL_HEADER_TRANSLATIONS })),
  ];

  const recHeaderLabels: Array<{ col: number; style: number; label: string; width: number; hidden?: boolean }> = [
    { col: 1, style: ST.COL_HEADER_REQUIRED, label: '#', width: 6 },
    { col: 2, style: ST.COL_HEADER_REQUIRED, label: 'Row Status\n(Automatic)', width: 17 },
    { col: 3, style: ST.COL_HEADER_REQUIRED, label: 'Place Name (English) *', width: 30 },
    { col: 4, style: ST.COL_HEADER_REQUIRED, label: 'Mandatory ROOTS? *', width: 17 },
    { col: 5, style: ST.COL_HEADER_REQUIRED, label: 'Region Name *', width: 24 },
    { col: 6, style: ST.COL_HEADER_REQUIRED, label: 'Category *', width: 16 },
    { col: 7, style: ST.COL_HEADER_REQUIRED, label: 'Short Summary (1–2 sentences) *', width: 42 },
    { col: 8, style: ST.COL_HEADER_REQUIRED, label: 'Map Latitude *', width: 15 },
    { col: 9, style: ST.COL_HEADER_REQUIRED, label: 'Map Longitude *', width: 15 },
    { col: 10, style: ST.COL_HEADER_EDITORIAL, label: 'Theme / Pillar', width: 16 },
    { col: 11, style: ST.COL_HEADER_EDITORIAL, label: 'Short Tagline', width: 26 },
    { col: 12, style: ST.COL_HEADER_EDITORIAL, label: 'Full Story (English)', width: 44 },
    { col: 13, style: ST.COL_HEADER_EDITORIAL, label: 'Exact Town or Area', width: 22 },
    { col: 14, style: ST.COL_HEADER_EDITORIAL, label: 'Best Time to Visit', width: 22 },
    { col: 15, style: ST.COL_HEADER_EDITORIAL, label: 'Local Insider Tip', width: 32 },
    { col: 16, style: ST.COL_HEADER_EDITORIAL, label: 'Human Connection', width: 28 },
    { col: 17, style: ST.COL_HEADER_EDITORIAL, label: 'Curator Note (Internal)', width: 28 },
    { col: 18, style: ST.COL_HEADER_PRACTICAL, label: 'Visit Length (mins)', width: 16 },
    { col: 19, style: ST.COL_HEADER_PRACTICAL, label: 'Typical Cost', width: 16 },
    { col: 20, style: ST.COL_HEADER_PRACTICAL, label: 'Best Transport', width: 16 },
    { col: 21, style: ST.COL_HEADER_PRACTICAL, label: 'Travel From (Hub)', width: 18 },
    { col: 22, style: ST.COL_HEADER_PRACTICAL, label: 'Travel Time (mins)', width: 16 },
    { col: 23, style: ST.COL_HEADER_PRACTICAL, label: 'Best Season', width: 16 },
    { col: 24, style: ST.COL_HEADER_PRACTICAL, label: 'Opening Hours', width: 22 },
    { col: 25, style: ST.COL_HEADER_PRACTICAL, label: 'Ticket / Entry Fee', width: 20 },
    { col: 26, style: ST.COL_HEADER_PRACTICAL, label: 'Official Website', width: 26 },
    { col: 27, style: ST.COL_HEADER_PRACTICAL, label: 'Budget Level', width: 14 },
    { col: 28, style: ST.COL_HEADER_PRACTICAL, label: 'Family Friendly?', width: 14 },
    { col: 29, style: ST.COL_HEADER_PRACTICAL, label: 'Wheelchair Access?', width: 16 },
    { col: 30, style: ST.COL_HEADER_PRACTICAL, label: 'Experience Tier', width: 15 },
    { col: 31, style: ST.COL_HEADER_MEDIA, label: 'Suggested Photo Link\n(Human approval in Studio)', width: 30 },
    { col: 32, style: ST.COL_HEADER_MEDIA, label: 'Photo Source Type', width: 18 },
    { col: 33, style: ST.COL_HEADER_MEDIA, label: 'Photo Credit / Rights', width: 24 },
    { col: 34, style: ST.COL_HEADER_MEDIA, label: 'Fact-Check Sources\n(separate with ;)', width: 28 },
    { col: 35, style: ST.COL_HEADER_MEDIA, label: 'Date Checked\n(YYYY-MM-DD)', width: 16 },
    { col: 36, style: ST.COL_HEADER_MOOD, label: 'Moods (separate with ;)', width: 24 },
    { col: 37, style: ST.COL_HEADER_MOOD, label: 'Mood X (-10..10)', width: 14 },
    { col: 38, style: ST.COL_HEADER_MOOD, label: 'Mood Y (-10..10)', width: 14 },
    { col: 39, style: ST.COL_HEADER_MOOD, label: 'Energy (1–10)', width: 13 },
    { col: 40, style: ST.COL_HEADER_MOOD, label: 'Social (1–10)', width: 13 },
    { col: 41, style: ST.COL_HEADER_MOOD, label: 'Luxury (1–10)', width: 13 },
    { col: 42, style: ST.COL_HEADER_MOOD, label: 'Urbanity (1–10)', width: 14 },
    { col: 43, style: ST.COL_HEADER_MOOD, label: 'Nature (1–10)', width: 13 },
    { col: 44, style: ST.COL_HEADER_MOOD, label: 'Weather Sens. (1–10)', width: 15 },
  ];

  // Visible 6-language core columns (Title + Short Summary)
  EXTRA_TRANSLATION_LANGS.forEach((lang, idx) => {
    const base = REC_COL.TRANS_CORE_START + idx * 2;
    recHeaderLabels.push(
      { col: base, style: ST.COL_HEADER_TRANSLATIONS, label: `${lang.label} Title (${lang.code})`, width: 24 },
      { col: base + 1, style: ST.COL_HEADER_TRANSLATIONS, label: `${lang.label} Summary (${lang.code})`, width: 32 }
    );
  });

  // Hidden extended 6-language columns (LongDesc, Tagline, Location, BestTime, InsiderTip)
  EXTRA_TRANSLATION_LANGS.forEach((lang, idx) => {
    const base = REC_COL.TRANS_EXT_START + idx * 5;
    recHeaderLabels.push(
      { col: base, style: ST.COL_HEADER_TRANSLATIONS, label: `_ext_${lang.code}_long`, width: 12, hidden: true },
      { col: base + 1, style: ST.COL_HEADER_TRANSLATIONS, label: `_ext_${lang.code}_tagline`, width: 12, hidden: true },
      { col: base + 2, style: ST.COL_HEADER_TRANSLATIONS, label: `_ext_${lang.code}_location`, width: 12, hidden: true },
      { col: base + 3, style: ST.COL_HEADER_TRANSLATIONS, label: `_ext_${lang.code}_bestTime`, width: 12, hidden: true },
      { col: base + 4, style: ST.COL_HEADER_TRANSLATIONS, label: `_ext_${lang.code}_tip`, width: 12, hidden: true }
    );
  });

  // Hidden technical identifiers (never visible to non-technical admin)
  recHeaderLabels.push(
    { col: REC_COL.INTERNAL_KEY, style: ST.LOCKED_LABEL, label: '_internal_key', width: 12, hidden: true },
    { col: REC_COL.INTERNAL_SERVICE_AREA_ID, style: ST.LOCKED_LABEL, label: '_internal_serviceAreaId', width: 14, hidden: true },
    { col: REC_COL.INTERNAL_EXTRA_JSON, style: ST.LOCKED_LABEL, label: '_internal_extra_json', width: 14, hidden: true }
  );

  // Example Row (Row 5 — locked, clearly labelled, automatically skipped on upload)
  const sampleLat = defaults.bounds
    ? Number(((defaults.bounds.minLat + defaults.bounds.maxLat) / 2).toFixed(4))
    : 40.4168;
  const sampleLng = defaults.bounds
    ? Number(((defaults.bounds.minLng + defaults.bounds.maxLng) / 2).toFixed(4))
    : -3.7038;

  const exampleRowCells: CellSpec[] = [
    { col: 1, style: ST.EXAMPLE_ROW, value: 'EX' },
    { col: 2, style: ST.EXAMPLE_ROW, value: 'Example only' },
    { col: 3, style: ST.EXAMPLE_ROW, value: `${capital} Historic Landmark (Example — skipped on upload)` },
    { col: 4, style: ST.EXAMPLE_ROW, value: 'Yes' },
    { col: 5, style: ST.EXAMPLE_ROW, value: `${capital} & Old Quarter` },
    { col: 6, style: ST.EXAMPLE_ROW, value: 'History' },
    {
      col: 7,
      style: ST.EXAMPLE_ROW,
      value: `A calm architectural icon introducing the living heritage of ${countryName}.`,
    },
    { col: 8, style: ST.EXAMPLE_ROW, value: sampleLat },
    { col: 9, style: ST.EXAMPLE_ROW, value: sampleLng },
    { col: 10, style: ST.EXAMPLE_ROW, value: 'ROOTS' },
    { col: 11, style: ST.EXAMPLE_ROW, value: 'Living stonework and quiet courtyards' },
    { col: 12, style: ST.EXAMPLE_ROW, value: 'Write 2–3 calm factual sentences here.' },
    { col: 13, style: ST.EXAMPLE_ROW, value: capital },
    { col: 14, style: ST.EXAMPLE_ROW, value: 'Early morning' },
    { col: 15, style: ST.EXAMPLE_ROW, value: 'Enter via the east courtyard.' },
    { col: 16, style: ST.EXAMPLE_ROW, value: 'Local stone conservators' },
    { col: 17, style: ST.EXAMPLE_ROW, value: 'Example row — do not edit' },
    { col: 18, style: ST.EXAMPLE_ROW, value: 90 },
    { col: 19, style: ST.EXAMPLE_ROW, value: '€15' },
    { col: 20, style: ST.EXAMPLE_ROW, value: 'Walking' },
    { col: 21, style: ST.EXAMPLE_ROW, value: `${capital} Centre` },
    { col: 22, style: ST.EXAMPLE_ROW, value: 15 },
    { col: 23, style: ST.EXAMPLE_ROW, value: 'all' },
    { col: 24, style: ST.EXAMPLE_ROW, value: 'Daily 09:00–18:00' },
    { col: 25, style: ST.EXAMPLE_ROW, value: '€15 standard' },
    { col: 26, style: ST.EXAMPLE_ROW, value: 'https://example.org' },
    { col: 27, style: ST.EXAMPLE_ROW, value: 'moderate' },
    { col: 28, style: ST.EXAMPLE_ROW, value: 'Yes' },
    { col: 29, style: ST.EXAMPLE_ROW, value: 'Yes' },
    { col: 30, style: ST.EXAMPLE_ROW, value: 'signature' },
    { col: 31, style: ST.EXAMPLE_ROW, value: 'https://example.org/photo.jpg' },
    { col: 32, style: ST.EXAMPLE_ROW, value: 'licensed' },
    { col: 33, style: ST.EXAMPLE_ROW, value: 'National Archive (pending approval)' },
    { col: 34, style: ST.EXAMPLE_ROW, value: 'National Heritage Register' },
    { col: 35, style: ST.EXAMPLE_ROW, value: '2026-12-26' },
    { col: 36, style: ST.EXAMPLE_ROW, value: 'reflective; heritage' },
  ];

  const recRows: RowSpec[] = [
    {
      rowNum: 1,
      height: 36,
      cells: [
        {
          col: 1,
          style: ST.TITLE_BANNER,
          value: `30 Curated Places for ${countryName} — Rows 1–5 (Gold) are your 5 Mandatory Signature ROOTS`,
        },
        ...Array.from({ length: 11 }, (_, i) => ({ col: 2 + i, style: ST.TITLE_BANNER })),
      ],
    },
    {
      rowNum: 2,
      height: 24,
      cells: [
        {
          col: 1,
          style: ST.SUBTITLE_BAR,
          value:
            'Fill in the white and gold cells below. Columns marked * are required before importing. Leave optional cells blank if unverified — never invent coordinates or facts.',
        },
        ...Array.from({ length: 11 }, (_, i) => ({ col: 2 + i, style: ST.SUBTITLE_BAR })),
      ],
    },
    { rowNum: 3, height: 24, cells: recGroupCells },
    {
      rowNum: 4,
      height: 36,
      cells: recHeaderLabels.map((h) => ({ col: h.col, style: h.style, value: h.label })),
    },
    { rowNum: 5, height: 32, cells: exampleRowCells },
  ];

  // Build 30 (or more if exporting a larger draft) editable rows
  for (let i = 0; i < totalSlots; i++) {
    const slotNum = i + 1;
    const rowNum = REC_SHEET_FIRST_DATA_ROW + i;
    const rec = existingRecs[i];
    const isRootsDefault = rec ? rec.mandatoryRoots === true : slotNum <= 5;
    const txtStyle = isRootsDefault ? ST.INPUT_TEXT_ROOTS : ST.INPUT_TEXT;
    const numStyle = isRootsDefault ? ST.INPUT_NUM_ROOTS : ST.INPUT_NUM;
    const idxStyle = isRootsDefault ? ST.LOCKED_ROOTS_INDEX : ST.LOCKED_CENTER;

    const en = rec?.translations?.en || {};
    const saCode = rec?.serviceAreaId ? String(rec.serviceAreaId).trim() : '';
    const matchedArea = saCode ? areaNameByCode.get(saCode.toLowerCase()) : undefined;
    const regionDisplay = matchedArea?.name_en || (saCode ? saCode : '');

    const firstMedia =
      rec && Array.isArray(rec.media) && rec.media.length > 0 && typeof rec.media[0] === 'object'
        ? (rec.media[0] as Record<string, any>)
        : null;
    const sourcesStr = Array.isArray(rec?.sources)
      ? rec!.sources
          .map((s) => (typeof s === 'string' ? s : JSON.stringify(s)))
          .filter(Boolean)
          .join('; ')
      : typeof rec?.sources === 'string'
        ? rec.sources
        : '';

    const extraPayload: Record<string, unknown> = {};
    if (firstMedia) {
      const firstMediaMeta: Record<string, unknown> = {};
      for (const [mk, mv] of Object.entries(firstMedia)) {
        if (mk !== 'url' && mv !== undefined && mv !== null && mv !== '') {
          firstMediaMeta[mk] = mv;
        }
      }
      if (Object.keys(firstMediaMeta).length > 0) {
        extraPayload.firstMediaMeta = firstMediaMeta;
      }
    }
    if (rec && Array.isArray(rec.media) && rec.media.length > 1) {
      extraPayload.extraMedia = rec.media.slice(1);
    }
    if (rec && rec.practicalInfo && typeof rec.practicalInfo === 'object') {
      const extraPractical: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(rec.practicalInfo)) {
        if (pk !== 'opening_hours' && pk !== 'admission_fee' && pk !== 'website' && pv !== undefined && pv !== null && pv !== '') {
          extraPractical[pk] = pv;
        }
      }
      if (Object.keys(extraPractical).length > 0) {
        extraPayload.extraPracticalInfo = extraPractical;
      }
    }
    if (rec && rec.translations && typeof rec.translations === 'object') {
      const builtInLangs = new Set<string>(['en', ...EXTRA_TRANSLATION_LANGS.map((l) => l.code)]);
      const extraTranslations: Record<string, unknown> = {};
      for (const [lk, lv] of Object.entries(rec.translations)) {
        if (!builtInLangs.has(lk) && lv && typeof lv === 'object') {
          extraTranslations[lk] = lv;
        }
      }
      if (Object.keys(extraTranslations).length > 0) {
        extraPayload.extraTranslations = extraTranslations;
      }
    }
    if (rec && Array.isArray(rec.reviewWarnings) && rec.reviewWarnings.length > 0) {
      extraPayload.reviewWarnings = rec.reviewWarnings;
    }
    if (rec && rec.duration) extraPayload.duration = rec.duration;
    if (rec && rec.travelTime) extraPayload.travelTime = rec.travelTime;

    const statusFormula = `IF(COUNTA(C${rowNum},E${rowNum},F${rowNum},G${rowNum},H${rowNum},I${rowNum})=0,"Not started",IF(AND(LEN(TRIM(C${rowNum}))>0,LEN(TRIM(E${rowNum}))>0,LEN(TRIM(F${rowNum}))>0,LEN(TRIM(G${rowNum}))>0,ISNUMBER(H${rowNum}),ISNUMBER(I${rowNum}),H${rowNum}>=-90,H${rowNum}<=90,I${rowNum}>=-180,I${rowNum}<=180),"Ready","Needs attention"))`;

    const isPreReady = Boolean(
      rec &&
        String(en.title || '').trim() &&
        regionDisplay &&
        String(rec.category || '').trim() &&
        String(en.shortDescription || '').trim() &&
        typeof rec.coordinates?.lat === 'number' &&
        typeof rec.coordinates?.lng === 'number'
    );
    const cachedStatus = !rec ? 'Not started' : isPreReady ? 'Ready' : 'Needs attention';

    const rowCells: CellSpec[] = [
      { col: REC_COL.NUM, style: idxStyle, value: slotNum },
      {
        col: REC_COL.STATUS,
        style: ST.LOCKED_CENTER,
        formula: statusFormula,
        cachedType: 'str',
        cachedValue: cachedStatus,
      },
      { col: REC_COL.TITLE_EN, style: txtStyle, value: en.title ?? null },
      { col: REC_COL.MANDATORY_ROOTS, style: txtStyle, value: isRootsDefault ? 'Yes' : 'No' },
      { col: REC_COL.REGION_NAME, style: txtStyle, value: regionDisplay || null },
      { col: REC_COL.CATEGORY, style: txtStyle, value: rec?.category ?? null },
      { col: REC_COL.SHORT_DESC_EN, style: txtStyle, value: en.shortDescription ?? null },
      { col: REC_COL.LAT, style: numStyle, value: typeof rec?.coordinates?.lat === 'number' ? rec.coordinates.lat : null },
      { col: REC_COL.LNG, style: numStyle, value: typeof rec?.coordinates?.lng === 'number' ? rec.coordinates.lng : null },
      { col: REC_COL.PILLAR, style: txtStyle, value: rec?.pillar ?? (isRootsDefault ? 'ROOTS' : null) },
      { col: REC_COL.TAGLINE_EN, style: txtStyle, value: en.tagline ?? null },
      { col: REC_COL.LONG_DESC_EN, style: txtStyle, value: en.longDescription ?? null },
      { col: REC_COL.LOCATION_EN, style: txtStyle, value: en.location ?? null },
      { col: REC_COL.BEST_TIME_EN, style: txtStyle, value: en.bestTimeToVisit ?? null },
      { col: REC_COL.INSIDER_TIP_EN, style: txtStyle, value: en.insiderTip ?? null },
      { col: REC_COL.HUMANITY_CONNECTION, style: txtStyle, value: rec?.humanityConnection ?? null },
      { col: REC_COL.EDITORIAL_BRIEF, style: txtStyle, value: rec?.editorialBrief ?? null },
      {
        col: REC_COL.VISIT_DURATION,
        style: numStyle,
        value: typeof rec?.recommendedVisitDuration === 'number' ? rec.recommendedVisitDuration : rec?.recommendedVisitDuration ?? null,
      },
      { col: REC_COL.ESTIMATED_COST, style: txtStyle, value: rec?.estimatedCost ?? null },
      { col: REC_COL.TRANSPORT, style: txtStyle, value: rec?.preferredTransport ?? null },
      { col: REC_COL.TRAVEL_ORIGIN, style: txtStyle, value: rec?.travelOrigin ?? null },
      { col: REC_COL.TRAVEL_TIME_MIN, style: numStyle, value: typeof rec?.travelTimeMinutes === 'number' ? rec.travelTimeMinutes : null },
      { col: REC_COL.SEASONALITY, style: txtStyle, value: rec?.seasonality ?? null },
      { col: REC_COL.OPENING_HOURS, style: txtStyle, value: rec?.practicalInfo?.opening_hours ?? null },
      { col: REC_COL.ADMISSION_FEE, style: txtStyle, value: rec?.practicalInfo?.admission_fee ?? null },
      { col: REC_COL.WEBSITE, style: txtStyle, value: rec?.practicalInfo?.website ?? null },
      { col: REC_COL.BUDGET_LEVEL, style: txtStyle, value: rec?.budgetLevel ?? null },
      {
        col: REC_COL.FAMILY_FRIENDLY,
        style: txtStyle,
        value:
          rec?.familySuitability === true
            ? 'Yes'
            : rec?.familySuitability === false
              ? 'No'
              : null,
      },
      {
        col: REC_COL.ACCESSIBLE,
        style: txtStyle,
        value:
          rec?.accessibility === true
            ? 'Yes'
            : rec?.accessibility === false
              ? 'No'
              : null,
      },
      { col: REC_COL.PREMIUM_LEVEL, style: txtStyle, value: rec?.premiumLevel ?? null },
      { col: REC_COL.PHOTO_URL, style: txtStyle, value: firstMedia?.url ?? null },
      { col: REC_COL.PHOTO_SOURCE_TYPE, style: txtStyle, value: firstMedia?.acquisitionMethod ?? firstMedia?.sourceType ?? null },
      { col: REC_COL.PHOTO_CREDIT, style: txtStyle, value: firstMedia?.credit ?? firstMedia?.attribution ?? null },
      { col: REC_COL.SOURCES, style: txtStyle, value: sourcesStr || null },
      { col: REC_COL.CHECKED_ON, style: txtStyle, value: rec?.checkedOn ?? null },
      { col: REC_COL.MOODS, style: txtStyle, value: Array.isArray(rec?.moods) ? rec!.moods!.join('; ') : null },
      { col: REC_COL.MOOD_X, style: numStyle, value: typeof rec?.coordinateX === 'number' ? rec.coordinateX : null },
      { col: REC_COL.MOOD_Y, style: numStyle, value: typeof rec?.coordinateY === 'number' ? rec.coordinateY : null },
      { col: REC_COL.ENERGY, style: numStyle, value: typeof rec?.energy === 'number' ? rec.energy : null },
      { col: REC_COL.SOCIAL, style: numStyle, value: typeof rec?.social === 'number' ? rec.social : null },
      { col: REC_COL.LUXURY, style: numStyle, value: typeof rec?.luxury === 'number' ? rec.luxury : null },
      { col: REC_COL.URBANITY, style: numStyle, value: typeof rec?.urbanity === 'number' ? rec.urbanity : null },
      { col: REC_COL.NATURE, style: numStyle, value: typeof rec?.nature === 'number' ? rec.nature : null },
      {
        col: REC_COL.WEATHER_DEP,
        style: numStyle,
        value: typeof rec?.weatherDependency === 'number' ? rec.weatherDependency : null,
      },
    ];

    // Core 6-language translation cells (Title + Short Summary)
    EXTRA_TRANSLATION_LANGS.forEach((lang, idx) => {
      const entry = rec?.translations?.[lang.code];
      const base = REC_COL.TRANS_CORE_START + idx * 2;
      rowCells.push(
        { col: base, style: txtStyle, value: entry?.title ?? null },
        { col: base + 1, style: txtStyle, value: entry?.shortDescription ?? null }
      );
    });

    // Hidden extended 6-language translation cells
    EXTRA_TRANSLATION_LANGS.forEach((lang, idx) => {
      const entry = rec?.translations?.[lang.code];
      const base = REC_COL.TRANS_EXT_START + idx * 5;
      rowCells.push(
        { col: base, style: txtStyle, value: entry?.longDescription ?? null },
        { col: base + 1, style: txtStyle, value: entry?.tagline ?? null },
        { col: base + 2, style: txtStyle, value: entry?.location ?? null },
        { col: base + 3, style: txtStyle, value: entry?.bestTimeToVisit ?? null },
        { col: base + 4, style: txtStyle, value: entry?.insiderTip ?? null }
      );
    });

    // Hidden technical identifiers
    rowCells.push(
      rec?.key
        ? { col: REC_COL.INTERNAL_KEY, style: ST.LOCKED_VALUE, value: rec.key }
        : {
            col: REC_COL.INTERNAL_KEY,
            style: ST.LOCKED_VALUE,
            formula: `UPPER(TRIM(Country!$C$5))&"-"&TEXT(A${rowNum},"00")`,
            cachedType: 'str',
            cachedValue: `${cc}-${String(slotNum).padStart(2, '0')}`,
          },
      { col: REC_COL.INTERNAL_SERVICE_AREA_ID, style: ST.LOCKED_VALUE, value: saCode || null },
      {
        col: REC_COL.INTERNAL_EXTRA_JSON,
        style: ST.LOCKED_VALUE,
        value: Object.keys(extraPayload).length > 0 ? JSON.stringify(extraPayload) : null,
      }
    );

    recRows.push({ rowNum, height: 28, cells: rowCells });
  }

  const recommendationsXml = buildWorksheetXml({
    rows: recRows,
    cols: recHeaderLabels.map((h) => ({
      min: h.col,
      max: h.col,
      width: h.width,
      hidden: h.hidden,
    })),
    merges: [
      'A1:L1',
      'A2:L2',
      'A3:I3',
      'J3:Q3',
      'R3:AD3',
      'AE3:AI3',
      'AJ3:AR3',
      'AS3:BD3',
    ],
    freezePane: { xSplit: 3, ySplit: 5, topLeftCell: 'D6' },
    protect: true,
    conditionalFormattings: [
      {
        sqref: `B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow}`,
        rules: [
          { priority: 1, dxfId: 0, formula: `B${REC_SHEET_FIRST_DATA_ROW}="Ready"` },
          { priority: 2, dxfId: 1, formula: `B${REC_SHEET_FIRST_DATA_ROW}="Needs attention"` },
        ],
      },
    ],
    dataValidations: [
      {
        sqref: `D${REC_SHEET_FIRST_DATA_ROW}:D${lastRecRow}`,
        formula1: '_Lists!$D$2:$D$3',
        promptTitle: 'Mandatory ROOTS?',
        prompt: 'Pick Yes for your 5 Signature ROOTS heritage places, and No for the other 25 places.',
      },
      {
        sqref: `F${REC_SHEET_FIRST_DATA_ROW}:F${lastRecRow}`,
        formula1: '_Lists!$E$2:$E$11',
        promptTitle: 'Category',
        prompt: 'Pick the closest category for this place.',
      },
      {
        sqref: `H${REC_SHEET_FIRST_DATA_ROW}:H${lastRecRow}`,
        type: 'decimal',
        formula1: '-90',
        formula2: '90',
        promptTitle: 'Map Latitude',
        prompt: 'Enter a decimal latitude between -90 and 90 (for example 40.4168).',
        errorTitle: 'Check Latitude',
        error: 'Latitude must be a number between -90 and 90.',
      },
      {
        sqref: `I${REC_SHEET_FIRST_DATA_ROW}:I${lastRecRow}`,
        type: 'decimal',
        formula1: '-180',
        formula2: '180',
        promptTitle: 'Map Longitude',
        prompt: 'Enter a decimal longitude between -180 and 180 (for example -3.7038).',
        errorTitle: 'Check Longitude',
        error: 'Longitude must be a number between -180 and 180.',
      },
      {
        sqref: `J${REC_SHEET_FIRST_DATA_ROW}:J${lastRecRow}`,
        formula1: '_Lists!$F$2:$F$9',
      },
      {
        sqref: `T${REC_SHEET_FIRST_DATA_ROW}:T${lastRecRow}`,
        formula1: '_Lists!$G$2:$G$7',
      },
      {
        sqref: `W${REC_SHEET_FIRST_DATA_ROW}:W${lastRecRow}`,
        formula1: '_Lists!$H$2:$H$6',
      },
      {
        sqref: `AA${REC_SHEET_FIRST_DATA_ROW}:AA${lastRecRow}`,
        formula1: '_Lists!$J$2:$J$6',
      },
      {
        sqref: `AB${REC_SHEET_FIRST_DATA_ROW}:AC${lastRecRow}`,
        formula1: '_Lists!$D$2:$D$3',
      },
      {
        sqref: `AD${REC_SHEET_FIRST_DATA_ROW}:AD${lastRecRow}`,
        formula1: '_Lists!$K$2:$K$5',
      },
      {
        sqref: `AF${REC_SHEET_FIRST_DATA_ROW}:AF${lastRecRow}`,
        formula1: '_Lists!$L$2:$L$7',
      },
    ],
  });

  // -------------------------------------------------------------------------
  // Sheet 4: Regions (Automatically derived from Recommendations + optional overrides)
  // -------------------------------------------------------------------------
  const regionsRows: RowSpec[] = [
    {
      rowNum: 1,
      height: 36,
      cells: [
        { col: 1, style: ST.TITLE_BANNER, value: `Regions for ${countryName} (Automatic)` },
        { col: 2, style: ST.TITLE_BANNER },
        { col: 3, style: ST.TITLE_BANNER },
        { col: 4, style: ST.TITLE_BANNER },
        { col: 5, style: ST.TITLE_BANNER },
        { col: 6, style: ST.TITLE_BANNER },
      ],
    },
    {
      rowNum: 2,
      height: 28,
      cells: [
        {
          col: 1,
          style: ST.SUBTITLE_BAR,
          value:
            'Regions appear automatically as soon as you type Region Names on the Recommendations tab. You only need to type in the white columns if you want to tidy a name or add a local spelling.',
        },
        { col: 2, style: ST.SUBTITLE_BAR },
        { col: 3, style: ST.SUBTITLE_BAR },
        { col: 4, style: ST.SUBTITLE_BAR },
        { col: 5, style: ST.SUBTITLE_BAR },
        { col: 6, style: ST.SUBTITLE_BAR },
      ],
    },
    { rowNum: 3, height: 10, cells: [] },
    {
      rowNum: 4,
      height: 32,
      cells: [
        { col: 1, style: ST.SECTION_HEADER, value: '#' },
        { col: 2, style: ST.SECTION_HEADER, value: 'Derived Region Name\n(Automatic — Locked)' },
        { col: 3, style: ST.SECTION_HEADER, value: 'Places\nCount' },
        { col: 4, style: ST.COL_HEADER_PRACTICAL, value: 'Optional Corrected Name\n(Edit if desired)' },
        { col: 5, style: ST.COL_HEADER_PRACTICAL, value: 'Local Region Name\n(Optional)' },
        { col: 6, style: ST.SECTION_HEADER, value: 'Status\n(Automatic)' },
        { col: 7, style: ST.LOCKED_LABEL, value: '_internal_area_code' },
      ],
    },
  ];

  // Derive any pre-populated unique region names so cached values look crisp immediately
  const preDerivedRegions: Array<{ name: string; count: number; local?: string; code?: string }> = [];
  const seenPreRegion = new Set<string>();
  for (const rec of existingRecs) {
    const saCode = String(rec.serviceAreaId || '').trim();
    const matched = saCode ? areaNameByCode.get(saCode.toLowerCase()) : undefined;
    const display = matched?.name_en || saCode;
    if (!display) continue;
    const key = display.toLowerCase();
    if (!seenPreRegion.has(key)) {
      seenPreRegion.add(key);
      preDerivedRegions.push({
        name: display,
        count: 1,
        local: matched?.name_sr && matched.name_sr !== display ? matched.name_sr : undefined,
        code: matched?.code || saCode,
      });
    } else {
      const item = preDerivedRegions.find((r) => r.name.toLowerCase() === key);
      if (item) item.count += 1;
    }
  }

  for (let i = 0; i < 30; i++) {
    const rowNum = 5 + i;
    const pre = preDerivedRegions[i];
    regionsRows.push({
      rowNum,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: i + 1 },
        {
          col: 2,
          style: ST.LOCKED_VALUE,
          formula: `IFERROR(INDEX(Recommendations!$E$${REC_SHEET_FIRST_DATA_ROW}:$E$${lastRecRow},MATCH(A${rowNum},_Lists!$I$${REC_SHEET_FIRST_DATA_ROW}:$I$${lastRecRow},0)),"")`,
          cachedType: 'str',
          cachedValue: pre?.name || '',
        },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `IF(B${rowNum}="","",COUNTIF(Recommendations!$E$${REC_SHEET_FIRST_DATA_ROW}:$E$${lastRecRow},B${rowNum}))`,
          cachedType: pre ? 'n' : 'str',
          cachedValue: pre ? pre.count : '',
        },
        { col: 4, style: ST.INPUT_TEXT, value: null },
        { col: 5, style: ST.INPUT_TEXT, value: pre?.local ?? null },
        {
          col: 6,
          style: ST.LOCKED_CENTER,
          formula: `IF(B${rowNum}="","",IF(LEN(TRIM(D${rowNum}))>0,"Corrected","Automatic"))`,
          cachedType: 'str',
          cachedValue: pre ? 'Automatic' : '',
        },
        { col: 7, style: ST.LOCKED_VALUE, value: pre?.code ?? null },
      ],
    });
  }

  const regionsXml = buildWorksheetXml({
    rows: regionsRows,
    cols: [
      { min: 1, max: 1, width: 6 },
      { min: 2, max: 2, width: 32 },
      { min: 3, max: 3, width: 14 },
      { min: 4, max: 4, width: 30 },
      { min: 5, max: 5, width: 28 },
      { min: 6, max: 6, width: 16 },
      { min: 7, max: 7, width: 18, hidden: true },
    ],
    merges: ['A1:F1', 'A2:F2'],
    freezePane: { ySplit: 4, topLeftCell: 'A5' },
    protect: true,
    conditionalFormattings: [
      {
        sqref: 'F5:F34',
        rules: [
          { priority: 1, dxfId: 0, formula: 'F5="Automatic"' },
          { priority: 2, dxfId: 1, formula: 'F5="Corrected"' },
        ],
      },
    ],
  });

  // -------------------------------------------------------------------------
  // Sheet 5: Readiness (Automatic live completeness & row-by-row error checks)
  // -------------------------------------------------------------------------
  const readinessRows: RowSpec[] = [
    {
      rowNum: 1,
      height: 36,
      cells: [
        { col: 1, style: ST.TITLE_BANNER, value: `Readiness Check — ${countryName}` },
        { col: 2, style: ST.TITLE_BANNER },
        { col: 3, style: ST.TITLE_BANNER },
        { col: 4, style: ST.TITLE_BANNER },
        { col: 5, style: ST.TITLE_BANNER },
      ],
    },
    {
      rowNum: 2,
      height: 26,
      cells: [
        {
          col: 1,
          style: ST.SUBTITLE_BAR,
          value:
            'This sheet updates automatically as you work. You can save an unfinished file anytime — fix any amber or red items before final database import in Studio.',
        },
        { col: 2, style: ST.SUBTITLE_BAR },
        { col: 3, style: ST.SUBTITLE_BAR },
        { col: 4, style: ST.SUBTITLE_BAR },
        { col: 5, style: ST.SUBTITLE_BAR },
      ],
    },
    { rowNum: 3, height: 10, cells: [] },
    {
      rowNum: 4,
      height: 34,
      cells: [
        { col: 1, style: ST.LOCKED_LABEL, value: 'Overall Status' },
        {
          col: 2,
          style: ST.STATUS_BANNER_DEFAULT,
          formula: `IF(AND(LEN(TRIM(Country!C4))>0,LEN(TRIM(Country!C5))>=2,COUNTIF(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Ready")=30,COUNTIFS(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Ready",Recommendations!D${REC_SHEET_FIRST_DATA_ROW}:D${lastRecRow},"Yes")=5,COUNTIF(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Needs attention")=0),"READY TO UPLOAD TO STUDIO","WORKING DRAFT — COMPLETE HIGHLIGHTED ITEMS")`,
          cachedType: 'str',
          cachedValue: 'WORKING DRAFT — COMPLETE HIGHLIGHTED ITEMS',
        },
        { col: 3, style: ST.STATUS_BANNER_DEFAULT },
        { col: 4, style: ST.STATUS_BANNER_DEFAULT },
        { col: 5, style: ST.STATUS_BANNER_DEFAULT },
      ],
    },
    { rowNum: 5, height: 12, cells: [] },
    {
      rowNum: 6,
      height: 26,
      cells: [
        { col: 1, style: ST.SECTION_HEADER, value: '#' },
        { col: 2, style: ST.SECTION_HEADER, value: 'Automatic Check' },
        { col: 3, style: ST.SECTION_HEADER, value: 'Current' },
        { col: 4, style: ST.SECTION_HEADER, value: 'Target' },
        { col: 5, style: ST.SECTION_HEADER, value: 'Status' },
      ],
    },
    {
      rowNum: 7,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 1 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Country Name & Code filled on Country tab' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: 'Country!C4&" ("&Country!C5&")"',
          cachedType: 'str',
          cachedValue: `${countryName} (${cc})`,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: 'Name + 2-letter code' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(AND(LEN(TRIM(Country!C4))>0,LEN(TRIM(Country!C5))>=2),"PASS","MISSING")',
          cachedType: 'str',
          cachedValue: 'PASS',
        },
      ],
    },
    {
      rowNum: 8,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 2 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Places completely ready for import' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `COUNTIF(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Ready")`,
          cachedType: 'n',
          cachedValue: 0,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: '30 for full launch' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: `IF(C8=30,"PASS",IF(C8>0,"IN PROGRESS","NOT STARTED"))`,
          cachedType: 'str',
          cachedValue: 'NOT STARTED',
        },
      ],
    },
    {
      rowNum: 9,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 3 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Mandatory Signature ROOTS places ready' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `COUNTIFS(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Ready",Recommendations!D${REC_SHEET_FIRST_DATA_ROW}:D${lastRecRow},"Yes")`,
          cachedType: 'n',
          cachedValue: 0,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: 'Exactly 5' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(C9=5,"PASS","ACTION NEEDED")',
          cachedType: 'str',
          cachedValue: 'ACTION NEEDED',
        },
      ],
    },
    {
      rowNum: 10,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 4 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Rows with missing required details' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `COUNTIF(Recommendations!B${REC_SHEET_FIRST_DATA_ROW}:B${lastRecRow},"Needs attention")`,
          cachedType: 'n',
          cachedValue: 0,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: '0' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(C10=0,"PASS","FIX ROWS BELOW")',
          cachedType: 'str',
          cachedValue: 'PASS',
        },
      ],
    },
    {
      rowNum: 11,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 5 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Regions automatically derived' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: 'COUNTIF(Regions!B5:B34,"?*")',
          cachedType: 'n',
          cachedValue: preDerivedRegions.length,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: 'At least 1 region' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(C11>=1,"PASS","WAITING")',
          cachedType: 'str',
          cachedValue: preDerivedRegions.length >= 1 ? 'PASS' : 'WAITING',
        },
      ],
    },
    {
      rowNum: 12,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 6 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Duplicate Place Names check' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `SUMPRODUCT((Recommendations!C${REC_SHEET_FIRST_DATA_ROW}:C${lastRecRow}<>"")*(COUNTIF(Recommendations!C${REC_SHEET_FIRST_DATA_ROW}:C${lastRecRow},Recommendations!C${REC_SHEET_FIRST_DATA_ROW}:C${lastRecRow})>1))`,
          cachedType: 'n',
          cachedValue: 0,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: '0 duplicates' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(C12=0,"PASS","DUPLICATES FOUND")',
          cachedType: 'str',
          cachedValue: 'PASS',
        },
      ],
    },
    {
      rowNum: 13,
      height: 24,
      cells: [
        { col: 1, style: ST.LOCKED_CENTER, value: 7 },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Suggested Photo Links valid (https:// or /assets/)' },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `COUNTIFS(Recommendations!AE${REC_SHEET_FIRST_DATA_ROW}:AE${lastRecRow},"?*",Recommendations!AE${REC_SHEET_FIRST_DATA_ROW}:AE${lastRecRow},"<>https://*",Recommendations!AE${REC_SHEET_FIRST_DATA_ROW}:AE${lastRecRow},"<>/assets/*")`,
          cachedType: 'n',
          cachedValue: 0,
        },
        { col: 4, style: ST.LOCKED_CENTER, value: '0 invalid links' },
        {
          col: 5,
          style: ST.LOCKED_CENTER,
          formula: 'IF(C13=0,"PASS","FIX PHOTO LINK")',
          cachedType: 'str',
          cachedValue: 'PASS',
        },
      ],
    },
    { rowNum: 14, height: 14, cells: [] },
    {
      rowNum: 15,
      height: 26,
      cells: [
        { col: 1, style: ST.SECTION_HEADER, value: 'Place #' },
        { col: 2, style: ST.SECTION_HEADER, value: 'Place Name' },
        { col: 3, style: ST.SECTION_HEADER, value: 'ROOTS?' },
        { col: 4, style: ST.SECTION_HEADER, value: 'Status' },
        { col: 5, style: ST.SECTION_HEADER, value: 'Exact Row & Fields to Fix (Automatic)' },
      ],
    },
  ];

  // Row-by-row live error locator (Rows 16..45 for Places #1..#30)
  for (let i = 0; i < totalSlots; i++) {
    const recRow = REC_SHEET_FIRST_DATA_ROW + i;
    const outRow = 16 + i;
    const fixFormula = `IF(Recommendations!B${recRow}="Not started","Empty slot — fill on Recommendations Row ${recRow}",IF(Recommendations!B${recRow}="Ready","All required fields complete","Recommendations Row ${recRow} missing: "&MID(IF(LEN(TRIM(Recommendations!C${recRow}))=0,", Place Name","")&IF(LEN(TRIM(Recommendations!E${recRow}))=0,", Region Name","")&IF(LEN(TRIM(Recommendations!F${recRow}))=0,", Category","")&IF(LEN(TRIM(Recommendations!G${recRow}))=0,", Short Summary","")&IF(OR(NOT(ISNUMBER(Recommendations!H${recRow})),Recommendations!H${recRow}<-90,Recommendations!H${recRow}>90),", Latitude","")&IF(OR(NOT(ISNUMBER(Recommendations!I${recRow})),Recommendations!I${recRow}<-180,Recommendations!I${recRow}>180),", Longitude",""),3,200)))`;

    readinessRows.push({
      rowNum: outRow,
      height: 22,
      cells: [
        { col: 1, style: i < 5 ? ST.LOCKED_ROOTS_INDEX : ST.LOCKED_CENTER, value: i + 1 },
        {
          col: 2,
          style: ST.LOCKED_VALUE,
          formula: `IF(LEN(TRIM(Recommendations!C${recRow}))=0,"(Not entered yet)",Recommendations!C${recRow})`,
          cachedType: 'str',
          cachedValue: '(Not entered yet)',
        },
        {
          col: 3,
          style: ST.LOCKED_CENTER,
          formula: `Recommendations!D${recRow}`,
          cachedType: 'str',
          cachedValue: i < 5 ? 'Yes' : 'No',
        },
        {
          col: 4,
          style: ST.LOCKED_CENTER,
          formula: `Recommendations!B${recRow}`,
          cachedType: 'str',
          cachedValue: 'Not started',
        },
        {
          col: 5,
          style: ST.LOCKED_VALUE,
          formula: fixFormula,
          cachedType: 'str',
          cachedValue: `Empty slot — fill on Recommendations Row ${recRow}`,
        },
      ],
    });
  }

  const lastReadinessRow = 15 + totalSlots;
  const readinessXml = buildWorksheetXml({
    rows: readinessRows,
    cols: [
      { min: 1, max: 1, width: 10 },
      { min: 2, max: 2, width: 38 },
      { min: 3, max: 3, width: 18 },
      { min: 4, max: 4, width: 20 },
      { min: 5, max: 5, width: 52 },
    ],
    merges: ['A1:E1', 'A2:E2', 'B4:E4'],
    freezePane: { ySplit: 6, topLeftCell: 'A7' },
    protect: true,
    conditionalFormattings: [
      {
        sqref: 'B4:E4',
        rules: [
          { priority: 1, dxfId: 0, formula: 'B4="READY TO UPLOAD TO STUDIO"' },
          { priority: 2, dxfId: 1, formula: 'B4<>"READY TO UPLOAD TO STUDIO"' },
        ],
      },
      {
        sqref: 'E7:E13',
        rules: [
          { priority: 3, dxfId: 0, formula: 'E7="PASS"' },
          { priority: 4, dxfId: 1, formula: 'OR(E7="IN PROGRESS",E7="NOT STARTED",E7="WAITING")' },
          { priority: 5, dxfId: 2, formula: 'AND(E7<>"PASS",E7<>"IN PROGRESS",E7<>"NOT STARTED",E7<>"WAITING")' },
        ],
      },
      {
        sqref: `D16:D${lastReadinessRow}`,
        rules: [
          { priority: 6, dxfId: 0, formula: 'D16="Ready"' },
          { priority: 7, dxfId: 1, formula: 'D16="Needs attention"' },
        ],
      },
    ],
  });

  // -------------------------------------------------------------------------
  // Sheet 6 (Hidden): _Lists (Dropdown sources + Universal unique-region index helper)
  // -------------------------------------------------------------------------
  const listRowCount = Math.max(20, lastRecRow);
  const listsRows: RowSpec[] = [
    {
      rowNum: 1,
      cells: [
        { col: 1, style: ST.LOCKED_LABEL, value: 'Currencies' },
        { col: 2, style: ST.LOCKED_LABEL, value: 'Languages' },
        { col: 3, style: ST.LOCKED_LABEL, value: 'TimeZones' },
        { col: 4, style: ST.LOCKED_LABEL, value: 'YesNo' },
        { col: 5, style: ST.LOCKED_LABEL, value: 'Categories' },
        { col: 6, style: ST.LOCKED_LABEL, value: 'Pillars' },
        { col: 7, style: ST.LOCKED_LABEL, value: 'Transport' },
        { col: 8, style: ST.LOCKED_LABEL, value: 'Seasonality' },
        { col: 9, style: ST.LOCKED_LABEL, value: 'UniqueRegionIndex' },
        { col: 10, style: ST.LOCKED_LABEL, value: 'BudgetLevels' },
        { col: 11, style: ST.LOCKED_LABEL, value: 'PremiumLevels' },
        { col: 12, style: ST.LOCKED_LABEL, value: 'PhotoSources' },
        { col: 13, style: ST.LOCKED_LABEL, value: 'TemplateFormat' },
        { col: 14, style: ST.LOCKED_LABEL, value: UNIVERSAL_EXCEL_FORMAT_ID },
      ],
    },
  ];

  for (let r = 2; r <= listRowCount; r++) {
    const idx = r - 2;
    const cells: CellSpec[] = [];
    if (CURRENCY_OPTIONS[idx]) cells.push({ col: 1, style: ST.LOCKED_VALUE, value: CURRENCY_OPTIONS[idx].code });
    if (LANGUAGE_OPTIONS[idx]) cells.push({ col: 2, style: ST.LOCKED_VALUE, value: LANGUAGE_OPTIONS[idx].code });
    if (TIMEZONE_OPTIONS[idx]) cells.push({ col: 3, style: ST.LOCKED_VALUE, value: TIMEZONE_OPTIONS[idx] });
    if (idx === 0) cells.push({ col: 4, style: ST.LOCKED_VALUE, value: 'Yes' });
    if (idx === 1) cells.push({ col: 4, style: ST.LOCKED_VALUE, value: 'No' });
    if (EXCEL_CATEGORY_OPTIONS[idx]) cells.push({ col: 5, style: ST.LOCKED_VALUE, value: EXCEL_CATEGORY_OPTIONS[idx] });
    if (EXCEL_PILLAR_OPTIONS[idx]) cells.push({ col: 6, style: ST.LOCKED_VALUE, value: EXCEL_PILLAR_OPTIONS[idx] });
    if (EXCEL_TRANSPORT_OPTIONS[idx]) cells.push({ col: 7, style: ST.LOCKED_VALUE, value: EXCEL_TRANSPORT_OPTIONS[idx] });
    if (EXCEL_SEASONALITY_OPTIONS[idx]) cells.push({ col: 8, style: ST.LOCKED_VALUE, value: EXCEL_SEASONALITY_OPTIONS[idx] });
    if (EXCEL_BUDGET_OPTIONS[idx]) cells.push({ col: 10, style: ST.LOCKED_VALUE, value: EXCEL_BUDGET_OPTIONS[idx] });
    if (EXCEL_PREMIUM_OPTIONS[idx]) cells.push({ col: 11, style: ST.LOCKED_VALUE, value: EXCEL_PREMIUM_OPTIONS[idx] });
    if (EXCEL_PHOTO_SOURCE_OPTIONS[idx]) cells.push({ col: 12, style: ST.LOCKED_VALUE, value: EXCEL_PHOTO_SOURCE_OPTIONS[idx] });

    // Column I (col 9): Universal non-CSE unique region counter aligned with Recommendations rows 6..lastRecRow
    if (r === 5) {
      cells.push({ col: 9, style: ST.LOCKED_VALUE, value: 0 });
    } else if (r >= REC_SHEET_FIRST_DATA_ROW && r <= lastRecRow) {
      cells.push({
        col: 9,
        style: ST.LOCKED_VALUE,
        formula: `IF(LEN(TRIM(Recommendations!E${r}))=0,"",IF(COUNTIF(Recommendations!$E$${REC_SHEET_FIRST_DATA_ROW}:E${r},Recommendations!E${r})=1,MAX($I$5:I${r - 1})+1,""))`,
      });
    }

    if (cells.length > 0) listsRows.push({ rowNum: r, cells });
  }

  const listsXml = buildWorksheetXml({
    rows: listsRows,
    protect: true,
  });

  // -------------------------------------------------------------------------
  // Assemble OpenXML ZIP Package
  // -------------------------------------------------------------------------
  const encoder = new TextEncoder();
  const strBytes = (s: string) => encoder.encode(s);

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet4.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet5.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet6.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews><workbookView activeTab="0"/></bookViews>
  <sheets>
    <sheet name="Start Here" sheetId="1" r:id="rId1"/>
    <sheet name="Country" sheetId="2" r:id="rId2"/>
    <sheet name="Recommendations" sheetId="3" r:id="rId3"/>
    <sheet name="Regions" sheetId="4" r:id="rId4"/>
    <sheet name="Readiness" sheetId="5" r:id="rId5"/>
    <sheet name="_Lists" sheetId="6" state="hidden" r:id="rId6"/>
  </sheets>
  <calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
  <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet4.xml"/>
  <Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet5.xml"/>
  <Relationship Id="rId6" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet6.xml"/>
  <Relationship Id="rId7" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const sheet1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`;

  const drawing1Xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <xdr:twoCellAnchor>
    <xdr:from><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>2</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from>
    <xdr:to><xdr:col>7</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>7</xdr:row><xdr:rowOff>120000</xdr:rowOff></xdr:to>
    <xdr:pic>
      <xdr:nvPicPr>
        <xdr:cNvPr id="2" name="IDEMO 4-Step Country Journey"/>
        <xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr>
      </xdr:nvPicPr>
      <xdr:blipFill>
        <a:blip r:embed="rId1"/>
        <a:stretch><a:fillRect/></a:stretch>
      </xdr:blipFill>
      <xdr:spPr>
        <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
      </xdr:spPr>
    </xdr:pic>
    <xdr:clientData/>
  </xdr:twoCellAnchor>
</xdr:wsDr>`;

  const drawing1RelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/start_here_banner.png"/>
</Relationships>`;

  return zipSync(
    {
      '[Content_Types].xml': strBytes(contentTypesXml),
      '_rels/.rels': strBytes(rootRelsXml),
      'xl/workbook.xml': strBytes(workbookXml),
      'xl/_rels/workbook.xml.rels': strBytes(workbookRelsXml),
      'xl/styles.xml': strBytes(buildStylesXml()),
      'xl/worksheets/sheet1.xml': strBytes(startHereXml),
      'xl/worksheets/_rels/sheet1.xml.rels': strBytes(sheet1RelsXml),
      'xl/worksheets/sheet2.xml': strBytes(countryXml),
      'xl/worksheets/sheet3.xml': strBytes(recommendationsXml),
      'xl/worksheets/sheet4.xml': strBytes(regionsXml),
      'xl/worksheets/sheet5.xml': strBytes(readinessXml),
      'xl/worksheets/sheet6.xml': strBytes(listsXml),
      'xl/drawings/drawing1.xml': strBytes(drawing1Xml),
      'xl/drawings/_rels/drawing1.xml.rels': strBytes(drawing1RelsXml),
      'xl/media/start_here_banner.png': buildStartHereIllustrationPng(),
    },
    { level: 6 }
  );
}

export function triggerBrowserBinaryDownload(
  filename: string,
  bytes: Uint8Array,
  mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ============================================================================
// Pure OpenXML (.xlsx) Reader & Converter -> IDEMO-country-draft-v1
// ============================================================================
function decodeXmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function parseSharedStringsXml(xml: string): string[] {
  const result: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRegex.exec(xml)) !== null) {
    const inner = m[1];
    let text = '';
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRegex.exec(inner)) !== null) {
      text += decodeXmlEntities(tm[1]);
    }
    result.push(text);
  }
  return result;
}

function parseWorksheetCells(
  xml: string,
  sharedStrings: string[]
): Map<number, Map<number, string>> {
  const rows = new Map<number, Map<number, string>>();
  const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let m: RegExpExecArray | null;

  while ((m = cellRegex.exec(xml)) !== null) {
    const attrs = m[1];
    const body = m[2] || '';
    const refMatch = attrs.match(/\br="([A-Z]+)(\d+)"/);
    if (!refMatch) continue;

    const colIdx = colLetterToIndex(refMatch[1]);
    const rowNum = parseInt(refMatch[2], 10);
    const typeMatch = attrs.match(/\bt="([^"]+)"/);
    const cellType = typeMatch ? typeMatch[1] : '';

    let value = '';
    if (cellType === 'inlineStr') {
      const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRegex.exec(body)) !== null) {
        value += decodeXmlEntities(tm[1]);
      }
    } else {
      const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
      if (vMatch) {
        const rawV = decodeXmlEntities(vMatch[1]);
        if (cellType === 's') {
          const sIdx = parseInt(rawV, 10);
          value = Number.isFinite(sIdx) ? sharedStrings[sIdx] ?? '' : '';
        } else if (cellType === 'b') {
          value = rawV === '1' ? 'true' : 'false';
        } else {
          value = rawV;
        }
      }
    }

    if (!rows.has(rowNum)) rows.set(rowNum, new Map<number, string>());
    rows.get(rowNum)!.set(colIdx, value);
  }

  return rows;
}

function getCell(sheet: Map<number, Map<number, string>> | undefined, row: number, col: number): string {
  return String(sheet?.get(row)?.get(col) ?? '').trim();
}

function parseOptionalNumber(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseOptionalBoolean(raw: string): boolean | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  if (lower === 'yes' || lower === 'true' || lower === '1' || lower.startsWith('yes')) return true;
  if (lower === 'no' || lower === 'false' || lower === '0' || lower.startsWith('no')) return false;
  return null;
}

function normalizeExcelDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  // Handle Excel numeric date serials (days since 1899-12-30)
  const serial = Number(trimmed);
  if (Number.isFinite(serial) && serial > 20000 && serial < 90000) {
    const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
    return new Date(utcMs).toISOString().slice(0, 10);
  }
  return trimmed;
}

/**
 * Parses an uploaded Universal Country Import Excel (.xlsx) workbook into an
 * IDEMO-country-draft-v1 payload (plus additive serviceAreas metadata),
 * preserving every supported field and attaching exact Worksheet · Row · Field
 * corrective diagnostics without inventing missing factual data.
 */
export function parseUniversalCountryExcelToDraftV1(
  buffer: ArrayBuffer | Uint8Array,
  expectedCountryCode: string,
  existingAreas: WizardServiceAreaDraft[] = []
): UniversalExcelParseResult {
  const expectedCc = String(expectedCountryCode || '').trim().toUpperCase();
  const baseFail = (error: string, issues: ExcelCellIssue[] = []): UniversalExcelParseResult => ({
    ok: false,
    error,
    rowMapByKey: {},
    issues,
    isIncompleteWorkingFile: false,
    filledRowsCount: 0,
    totalTemplateRows: REC_SHEET_DEFAULT_SLOTS,
    derivedRegionsCount: 0,
  });

  let unzipped: Record<string, Uint8Array>;
  try {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    unzipped = unzipSync(bytes);
  } catch {
    return baseFail(
      'This file could not be opened as an Excel (.xlsx) workbook. Download the IDEMO Excel template and save as .xlsx before uploading.',
      [
        {
          worksheet: 'Workbook',
          field: 'File format',
          code: 'INVALID_XLSX_ARCHIVE',
          headline: 'Could not read Excel (.xlsx) file.',
          fixInstruction: 'Save the spreadsheet in standard Excel Workbook (.xlsx) format and upload again.',
        },
      ]
    );
  }

  const decoder = new TextDecoder('utf-8');
  const readZipText = (path: string): string | null => {
    const clean = path.replace(/^\/+/, '');
    const data = unzipped[clean];
    return data ? decoder.decode(data) : null;
  };

  const workbookXml = readZipText('xl/workbook.xml');
  const workbookRelsXml = readZipText('xl/_rels/workbook.xml.rels');
  if (!workbookXml || !workbookRelsXml) {
    return baseFail('This .xlsx file is missing workbook metadata. Please use the IDEMO Excel template.');
  }

  // Resolve relationship IDs -> worksheet paths
  const relTargets = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]+)\/>/g;
  let rm: RegExpExecArray | null;
  while ((rm = relRegex.exec(workbookRelsXml)) !== null) {
    const idM = rm[1].match(/\bId="([^"]+)"/);
    const targetM = rm[1].match(/\bTarget="([^"]+)"/);
    if (idM && targetM) {
      const target = targetM[1].startsWith('xl/')
        ? targetM[1]
        : `xl/${targetM[1].replace(/^\/+/, '')}`;
      relTargets.set(idM[1], target);
    }
  }

  // Resolve worksheet names -> parsed cell maps
  const sharedStringsXml = readZipText('xl/sharedStrings.xml');
  const sharedStrings = sharedStringsXml ? parseSharedStringsXml(sharedStringsXml) : [];
  const sheetsByName = new Map<string, Map<number, Map<number, string>>>();
  const sheetRegex = /<sheet\b([^>]+)\/>/g;
  let sm: RegExpExecArray | null;
  while ((sm = sheetRegex.exec(workbookXml)) !== null) {
    const nameM = sm[1].match(/\bname="([^"]+)"/);
    const rIdM = sm[1].match(/\br:id="([^"]+)"/);
    if (nameM && rIdM) {
      const target = relTargets.get(rIdM[1]);
      const sheetXml = target ? readZipText(target) : null;
      if (sheetXml) {
        sheetsByName.set(decodeXmlEntities(nameM[1]).trim().toLowerCase(), parseWorksheetCells(sheetXml, sharedStrings));
      }
    }
  }

  const countrySheet = sheetsByName.get('country');
  const recsSheet = sheetsByName.get('recommendations');
  const regionsSheet = sheetsByName.get('regions');

  if (!recsSheet) {
    return baseFail(
      'Could not find the "Recommendations" worksheet in this Excel file. Download the IDEMO Universal Excel template and keep its 5 tab names intact.',
      [
        {
          worksheet: 'Workbook',
          field: 'Worksheet tabs',
          code: 'MISSING_RECOMMENDATIONS_SHEET',
          headline: 'Worksheet "Recommendations" is missing.',
          fixInstruction: 'Keep the 5 standard worksheet tabs (Start Here, Country, Recommendations, Regions, Readiness) intact.',
        },
      ]
    );
  }

  const issues: ExcelCellIssue[] = [];

  // 1. Read Country sheet defaults
  const sheetCountryName = getCell(countrySheet, 4, 3);
  const sheetCountryCode = getCell(countrySheet, 5, 3).toUpperCase();
  const sheetLocalName = getCell(countrySheet, 6, 3);
  const sheetCurrency = getCell(countrySheet, 7, 3).toUpperCase();
  const sheetLocale = getCell(countrySheet, 8, 3).toLowerCase();
  const sheetTimeZone = getCell(countrySheet, 9, 3);
  const sheetPhonePrefix = getCell(countrySheet, 10, 3);
  const sheetCapital = getCell(countrySheet, 11, 3);

  const effectiveCountryCode = sheetCountryCode || expectedCc;
  if (expectedCc && sheetCountryCode && sheetCountryCode !== expectedCc) {
    issues.push({
      worksheet: 'Country',
      row: 5,
      field: 'Country Code (2 letters)',
      code: 'COUNTRY_CODE_MISMATCH',
      headline: `Country worksheet (Row 5, Country Code) is set to "${sheetCountryCode}", not "${expectedCc}".`,
      fixInstruction: `Switch Studio to ${sheetCountryCode}, or change cell C5 on the "Country" tab to "${expectedCc}".`,
    });
    return baseFail(
      `Country mismatch on worksheet "Country", Row 5 (Country Code): this workbook is prepared for ${sheetCountryCode}, but the active Studio workspace is ${expectedCc}.`,
      issues
    );
  }

  // 2. Read optional manual region corrections from the Regions worksheet
  const regionOverridesByDerivedLower = new Map<
    string,
    { correctedName?: string; localName?: string; internalCode?: string; rowNum: number }
  >();
  const regionOverridesByIndex = new Map<
    number,
    { derivedName?: string; correctedName?: string; localName?: string; internalCode?: string; rowNum: number }
  >();

  if (regionsSheet) {
    const regionRowNums = Array.from(regionsSheet.keys()).filter((r) => r >= 5).sort((a, b) => a - b);
    for (const rNum of regionRowNums) {
      const derived = getCell(regionsSheet, rNum, 2);
      const corrected = getCell(regionsSheet, rNum, 4);
      const local = getCell(regionsSheet, rNum, 5);
      const internalCode = getCell(regionsSheet, rNum, 7);
      const idxOrder = rNum - 4;
      if (derived) {
        regionOverridesByDerivedLower.set(derived.toLowerCase(), {
          correctedName: corrected || undefined,
          localName: local || undefined,
          internalCode: internalCode || undefined,
          rowNum: rNum,
        });
      }
      if (derived || corrected || local || internalCode) {
        regionOverridesByIndex.set(idxOrder, {
          derivedName: derived || undefined,
          correctedName: corrected || undefined,
          localName: local || undefined,
          internalCode: internalCode || undefined,
          rowNum: rNum,
        });
      }
    }
  }

  // Index existing Studio areas so matching regions never duplicate
  const existingAreaByNameLower = new Map<string, WizardServiceAreaDraft>();
  const existingAreaByCodeLower = new Map<string, WizardServiceAreaDraft>();
  for (const a of existingAreas) {
    existingAreaByCodeLower.set(a.code.toLowerCase(), a);
    existingAreaByNameLower.set(a.name_en.trim().toLowerCase(), a);
    if (a.name_sr) existingAreaByNameLower.set(a.name_sr.trim().toLowerCase(), a);
  }

  // 3. Scan Recommendations rows (starting at Row 6; Row 5 is locked Example row)
  const recRowNums = Array.from(recsSheet.keys())
    .filter((r) => r >= REC_SHEET_FIRST_DATA_ROW)
    .sort((a, b) => a - b);

  // First pass: identify non-empty editable rows & collect unique raw region order
  const rawRegionsOrder: string[] = [];
  const rawRegionsSeen = new Set<string>();

  const activeRowNums: number[] = [];
  for (const rNum of recRowNums) {
    // A row is considered "started / filled" if ANY user-editable content cell beyond the pre-filled
    // default "Yes"/"No" or "ROOTS" pillar has been entered
    const title = getCell(recsSheet, rNum, REC_COL.TITLE_EN);
    const region = getCell(recsSheet, rNum, REC_COL.REGION_NAME);
    const category = getCell(recsSheet, rNum, REC_COL.CATEGORY);
    const shortDesc = getCell(recsSheet, rNum, REC_COL.SHORT_DESC_EN);
    const lat = getCell(recsSheet, rNum, REC_COL.LAT);
    const lng = getCell(recsSheet, rNum, REC_COL.LNG);
    const longDesc = getCell(recsSheet, rNum, REC_COL.LONG_DESC_EN);
    const photoUrl = getCell(recsSheet, rNum, REC_COL.PHOTO_URL);
    const tagline = getCell(recsSheet, rNum, REC_COL.TAGLINE_EN);

    const hasUserData = Boolean(
      title || region || category || shortDesc || lat || lng || longDesc || photoUrl || tagline
    );
    if (!hasUserData) continue;

    activeRowNums.push(rNum);
    if (region) {
      const lower = region.toLowerCase();
      if (!rawRegionsSeen.has(lower)) {
        rawRegionsSeen.add(lower);
        rawRegionsOrder.push(region);
      }
    }
  }

  if (activeRowNums.length === 0) {
    issues.push({
      worksheet: 'Recommendations',
      row: REC_SHEET_FIRST_DATA_ROW,
      field: 'Place Name (English)',
      code: 'EMPTY_RECOMMENDATIONS',
      headline: 'No places have been filled in yet on the "Recommendations" worksheet.',
      fixInstruction: 'Open the "Recommendations" tab, fill in at least one place starting on Row 6, save, and upload again.',
    });
    return baseFail(
      'No places were found on worksheet "Recommendations" (starting Row 6). Fill in your places, save the Excel file, and upload again.',
      issues
    );
  }

  // Build deterministic region mapping (handling Excel formula-derived regions even when cached values weren't saved)
  const regionCodeByRawLower = new Map<string, string>();
  const serviceAreasMap = new Map<string, { code: string; name_en: string; name_local?: string }>();
  const usedDisplayNames = new Map<string, { code: string; rowNum?: number }>();

  rawRegionsOrder.forEach((rawRegion, idx) => {
    const rawLower = rawRegion.toLowerCase();
    // Match override by derived name first, or by 1-based encounter index (matching Regions sheet formula order)
    const override =
      regionOverridesByDerivedLower.get(rawLower) ||
      (() => {
        const byIdx = regionOverridesByIndex.get(idx + 1);
        if (!byIdx) return undefined;
        // Only trust positional override if derivedName was blank (uncached formula) or matches rawRegion
        if (!byIdx.derivedName || byIdx.derivedName.toLowerCase() === rawLower) return byIdx;
        return undefined;
      })();

    const finalDisplayName = (override?.correctedName || rawRegion).trim();
    const finalLocalName = (override?.localName || finalDisplayName).trim();

    // Check existing Studio areas to avoid duplicates on re-upload
    const existingMatch =
      (override?.internalCode ? existingAreaByCodeLower.get(override.internalCode.toLowerCase()) : undefined) ||
      existingAreaByCodeLower.get(rawLower) ||
      existingAreaByNameLower.get(finalDisplayName.toLowerCase()) ||
      existingAreaByNameLower.get(rawLower);

    const resolvedCode =
      existingMatch?.code ||
      override?.internalCode ||
      (/^[a-z0-9]+-[a-z0-9-]+$/i.test(rawRegion) && rawRegion.toLowerCase().startsWith('sa-')
        ? rawRegion.toLowerCase()
        : slugifyServiceAreaCode(effectiveCountryCode, rawRegion));

    // Check for duplicate corrected display names across distinct region codes
    const displayLower = finalDisplayName.toLowerCase();
    const prevDisplay = usedDisplayNames.get(displayLower);
    if (prevDisplay && prevDisplay.code !== resolvedCode) {
      issues.push({
        worksheet: 'Regions',
        row: override?.rowNum || 5 + idx,
        field: 'Optional Corrected Name',
        code: 'DUPLICATE_REGION_NAME',
        headline: `Worksheet "Regions", Row ${override?.rowNum || 5 + idx}: Duplicate region name "${finalDisplayName}".`,
        fixInstruction: `Give each region a distinct display name on the "Regions" tab (or use the exact same Region Name spelling on "Recommendations").`,
      });
    } else {
      usedDisplayNames.set(displayLower, { code: resolvedCode, rowNum: override?.rowNum });
    }

    regionCodeByRawLower.set(rawLower, resolvedCode);
    if (!serviceAreasMap.has(resolvedCode.toLowerCase())) {
      serviceAreasMap.set(resolvedCode.toLowerCase(), {
        code: resolvedCode,
        name_en: finalDisplayName,
        name_local: finalLocalName,
      });
    }
  });

  // 4. Convert every filled Recommendations row into CountryDraftRecommendationV1 (Zero Factual Fabrication!)
  const recommendations: CountryDraftRecommendationV1[] = [];
  const rowMapByKey: Record<string, ExcelSourceRowRef> = {};
  const seenKeys = new Set<string>();
  const seenTitles = new Map<string, number>();

  for (const rNum of activeRowNums) {
    const slotNum = rNum - REC_SHEET_FIRST_DATA_ROW + 1;
    const rawInternalKey = getCell(recsSheet, rNum, REC_COL.INTERNAL_KEY);
    const key =
      rawInternalKey && rawInternalKey.toUpperCase().startsWith(`${effectiveCountryCode}-`)
        ? rawInternalKey
        : `${effectiveCountryCode}-${String(slotNum).padStart(2, '0')}`;

    rowMapByKey[key] = { worksheet: 'Recommendations', row: rNum, placeIndex: slotNum };

    if (seenKeys.has(key)) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Place #',
        itemKey: key,
        code: 'DUPLICATE_KEY_IN_PAYLOAD',
        headline: `Worksheet "Recommendations", Row ${rNum}: Duplicate place ID "${key}".`,
        fixInstruction: 'Keep each place on its own numbered row (1–30).',
      });
    }
    seenKeys.add(key);

    const titleEn = getCell(recsSheet, rNum, REC_COL.TITLE_EN);
    const rootsBool = parseOptionalBoolean(getCell(recsSheet, rNum, REC_COL.MANDATORY_ROOTS)) === true;
    const rawRegion = getCell(recsSheet, rNum, REC_COL.REGION_NAME);
    const rawInternalSa = getCell(recsSheet, rNum, REC_COL.INTERNAL_SERVICE_AREA_ID);
    const category = getCell(recsSheet, rNum, REC_COL.CATEGORY);
    const shortDescEn = getCell(recsSheet, rNum, REC_COL.SHORT_DESC_EN);
    const latRaw = getCell(recsSheet, rNum, REC_COL.LAT);
    const lngRaw = getCell(recsSheet, rNum, REC_COL.LNG);
    const lat = parseOptionalNumber(latRaw);
    const lng = parseOptionalNumber(lngRaw);

    // Resolve serviceAreaId (preferring derived mapping -> internal backup if matching -> null if missing)
    const serviceAreaId = rawRegion
      ? regionCodeByRawLower.get(rawRegion.toLowerCase()) ||
        slugifyServiceAreaCode(effectiveCountryCode, rawRegion)
      : rawInternalSa || null;

    // Precise per-cell diagnostics (Worksheet · Row · Field)
    if (!titleEn) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Place Name (English)',
        itemKey: key,
        code: 'MISSING_TITLE_EN',
        headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Missing Place Name (English).`,
        fixInstruction: `Enter the verified English place name in cell C${rNum} on the "Recommendations" tab (or edit inline below).`,
      });
    } else {
      const titleLower = titleEn.toLowerCase();
      if (seenTitles.has(titleLower)) {
        issues.push({
          worksheet: 'Recommendations',
          row: rNum,
          field: 'Place Name (English)',
          itemKey: key,
          code: 'DUPLICATE_PLACE_NAME',
          headline: `Worksheet "Recommendations", Row ${rNum}: "${titleEn}" is duplicated from Row ${seenTitles.get(titleLower)}.`,
          fixInstruction: `Replace the duplicate entry on Row ${rNum} with a distinct curated place.`,
        });
      } else {
        seenTitles.set(titleLower, rNum);
      }
    }

    if (!rawRegion && !serviceAreaId) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Region Name',
        itemKey: key,
        code: 'MISSING_SERVICE_AREA',
        headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Missing Region Name.`,
        fixInstruction: `Enter the region name in cell E${rNum} on the "Recommendations" tab.`,
      });
    }

    if (!category) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Category',
        itemKey: key,
        code: 'MISSING_CATEGORY',
        headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Missing Category.`,
        fixInstruction: `Pick a Category from the dropdown in cell F${rNum} on the "Recommendations" tab.`,
      });
    }

    if (!shortDescEn) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Short Summary (1–2 sentences)',
        itemKey: key,
        code: 'MISSING_SHORT_DESC_EN',
        headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Missing Short Summary.`,
        fixInstruction: `Add a calm 1–2 sentence summary in cell G${rNum} on the "Recommendations" tab.`,
      });
    }

    if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      issues.push({
        worksheet: 'Recommendations',
        row: rNum,
        field: 'Map Latitude / Map Longitude',
        itemKey: key,
        code: 'MISSING_COORDINATES',
        headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Missing or invalid map coordinates.`,
        fixInstruction: `Enter valid numeric Latitude (cell H${rNum}) and Longitude (cell I${rNum}). Studio never invents missing coordinates.`,
      });
    }

    // Translations (English + 6 additional languages, keeping empty values omitted/null — zero fabrication)
    const translations: Record<string, Partial<CountryDraftTranslationEntry>> = {
      en: {
        title: titleEn || null,
        tagline: getCell(recsSheet, rNum, REC_COL.TAGLINE_EN) || null,
        shortDescription: shortDescEn || null,
        longDescription: getCell(recsSheet, rNum, REC_COL.LONG_DESC_EN) || null,
        location: getCell(recsSheet, rNum, REC_COL.LOCATION_EN) || null,
        bestTimeToVisit: getCell(recsSheet, rNum, REC_COL.BEST_TIME_EN) || null,
        insiderTip: getCell(recsSheet, rNum, REC_COL.INSIDER_TIP_EN) || null,
      },
    };

    EXTRA_TRANSLATION_LANGS.forEach((lang, idx) => {
      const coreBase = REC_COL.TRANS_CORE_START + idx * 2;
      const extBase = REC_COL.TRANS_EXT_START + idx * 5;
      const tTitle = getCell(recsSheet, rNum, coreBase);
      const tShort = getCell(recsSheet, rNum, coreBase + 1);
      const tLong = getCell(recsSheet, rNum, extBase);
      const tTagline = getCell(recsSheet, rNum, extBase + 1);
      const tLoc = getCell(recsSheet, rNum, extBase + 2);
      const tBest = getCell(recsSheet, rNum, extBase + 3);
      const tTip = getCell(recsSheet, rNum, extBase + 4);

      if (tTitle || tShort || tLong || tTagline || tLoc || tBest || tTip) {
        translations[lang.code] = {
          title: tTitle || null,
          shortDescription: tShort || null,
          longDescription: tLong || null,
          tagline: tTagline || null,
          location: tLoc || null,
          bestTimeToVisit: tBest || null,
          insiderTip: tTip || null,
        };
      }
    });

    // Media candidates (strictly unapproved under Principle 40)
    const media: unknown[] = [];
    const photoUrl = getCell(recsSheet, rNum, REC_COL.PHOTO_URL);
    const photoSource = getCell(recsSheet, rNum, REC_COL.PHOTO_SOURCE_TYPE).toLowerCase();
    const photoCredit = getCell(recsSheet, rNum, REC_COL.PHOTO_CREDIT);
    // Restore any hidden round-trip extra metadata (additional media candidates, reviewWarnings, extra practicalInfo, extra locales)
    let extraParsed: Record<string, any> = {};
    const rawExtra = getCell(recsSheet, rNum, REC_COL.INTERNAL_EXTRA_JSON);
    if (rawExtra) {
      try {
        const p = JSON.parse(rawExtra);
        if (p && typeof p === 'object') extraParsed = p;
      } catch {
        // ignore malformed hidden extra JSON
      }
    }

    if (photoUrl) {
      const isSafe =
        !photoUrl.includes('..') &&
        (/^https:\/\/\S+$/.test(photoUrl) || /^\/assets\/[A-Za-z0-9_./-]+$/.test(photoUrl));
      if (!isSafe) {
        issues.push({
          worksheet: 'Recommendations',
          row: rNum,
          field: 'Suggested Photo Link',
          itemKey: key,
          code: 'INVALID_MEDIA_CANDIDATE_URL',
          headline: `Worksheet "Recommendations", Row ${rNum} (${key}): Suggested photo link must start with https:// or /assets/.`,
          fixInstruction: `Update cell AE${rNum} to a secure https:// link or leave it empty for now.`,
        });
      }
      const preservedMeta =
        extraParsed.firstMediaMeta && typeof extraParsed.firstMediaMeta === 'object'
          ? { ...extraParsed.firstMediaMeta }
          : {};
      if (photoSource) {
        if ('sourceType' in preservedMeta && !('acquisitionMethod' in preservedMeta)) {
          preservedMeta.sourceType = photoSource;
        } else {
          preservedMeta.acquisitionMethod = photoSource;
        }
      }
      if (photoCredit) {
        if ('attribution' in preservedMeta && !('credit' in preservedMeta)) {
          preservedMeta.attribution = photoCredit;
        } else {
          preservedMeta.credit = photoCredit;
        }
      }
      media.push({
        ...preservedMeta,
        url: photoUrl,
      });
    }

    if (Array.isArray(extraParsed.extraMedia)) {
      media.push(...extraParsed.extraMedia);
    }
    if (extraParsed.extraTranslations && typeof extraParsed.extraTranslations === 'object') {
      for (const [extraLang, extraEntry] of Object.entries(extraParsed.extraTranslations)) {
        if (!translations[extraLang] && extraEntry && typeof extraEntry === 'object') {
          translations[extraLang] = extraEntry as CountryDraftTranslationEntry;
        }
      }
    }

    // Provenance sources
    const sourcesRaw = getCell(recsSheet, rNum, REC_COL.SOURCES);
    const sources = sourcesRaw
      ? sourcesRaw
          .split(/[;\n]+/)
          .map((s) => s.trim())
          .filter(Boolean)
      : [];

    // Moods
    const moodsRaw = getCell(recsSheet, rNum, REC_COL.MOODS);
    const moods = moodsRaw
      ? moodsRaw
          .split(/[;|,]+/)
          .map((m) => m.trim().toLowerCase())
          .filter(Boolean)
      : undefined;

    const visitDurRaw = getCell(recsSheet, rNum, REC_COL.VISIT_DURATION);
    const visitDurNum = parseOptionalNumber(visitDurRaw);
    const travelMinNum = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.TRAVEL_TIME_MIN));
    const coordX = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.MOOD_X));
    const coordY = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.MOOD_Y));
    const energy = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.ENERGY));
    const social = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.SOCIAL));
    const luxury = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.LUXURY));
    const urbanity = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.URBANITY));
    const nature = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.NATURE));
    const weatherDep = parseOptionalNumber(getCell(recsSheet, rNum, REC_COL.WEATHER_DEP));

    const pillar = getCell(recsSheet, rNum, REC_COL.PILLAR) || (rootsBool ? 'ROOTS' : null);

    const recItem: CountryDraftRecommendationV1 = {
      key,
      mandatoryRoots: rootsBool,
      pillar,
      category: category || null,
      serviceAreaId,
      coordinates: { lat, lng },
      recommendedVisitDuration: visitDurNum !== null ? visitDurNum : visitDurRaw || null,
      travelOrigin: getCell(recsSheet, rNum, REC_COL.TRAVEL_ORIGIN) || null,
      travelTimeMinutes: travelMinNum,
      estimatedCost: getCell(recsSheet, rNum, REC_COL.ESTIMATED_COST) || null,
      preferredTransport: getCell(recsSheet, rNum, REC_COL.TRANSPORT) || null,
      seasonality: getCell(recsSheet, rNum, REC_COL.SEASONALITY) || null,
      practicalInfo: {
        ...(extraParsed.extraPracticalInfo && typeof extraParsed.extraPracticalInfo === 'object'
          ? extraParsed.extraPracticalInfo
          : {}),
        opening_hours: getCell(recsSheet, rNum, REC_COL.OPENING_HOURS) || null,
        admission_fee: getCell(recsSheet, rNum, REC_COL.ADMISSION_FEE) || null,
        website: getCell(recsSheet, rNum, REC_COL.WEBSITE) || null,
      },
      translations,
      humanityConnection: getCell(recsSheet, rNum, REC_COL.HUMANITY_CONNECTION) || null,
      sources,
      checkedOn: normalizeExcelDate(getCell(recsSheet, rNum, REC_COL.CHECKED_ON)),
      media,
      editorialBrief: getCell(recsSheet, rNum, REC_COL.EDITORIAL_BRIEF) || null,
      reviewWarnings: Array.isArray(extraParsed.reviewWarnings) ? extraParsed.reviewWarnings : [],
      ...(coordX !== null ? { coordinateX: coordX } : {}),
      ...(coordY !== null ? { coordinateY: coordY } : {}),
      ...(moods && moods.length > 0 ? { moods } : {}),
      ...(energy !== null ? { energy } : {}),
      ...(social !== null ? { social } : {}),
      ...(luxury !== null ? { luxury } : {}),
      ...(urbanity !== null ? { urbanity } : {}),
      ...(nature !== null ? { nature } : {}),
      ...(weatherDep !== null ? { weatherDependency: weatherDep } : {}),
      ...(getCell(recsSheet, rNum, REC_COL.BUDGET_LEVEL)
        ? { budgetLevel: getCell(recsSheet, rNum, REC_COL.BUDGET_LEVEL).toLowerCase() }
        : {}),
      ...(parseOptionalBoolean(getCell(recsSheet, rNum, REC_COL.FAMILY_FRIENDLY)) !== null
        ? { familySuitability: parseOptionalBoolean(getCell(recsSheet, rNum, REC_COL.FAMILY_FRIENDLY)) }
        : {}),
      ...(parseOptionalBoolean(getCell(recsSheet, rNum, REC_COL.ACCESSIBLE)) !== null
        ? { accessibility: parseOptionalBoolean(getCell(recsSheet, rNum, REC_COL.ACCESSIBLE)) }
        : {}),
      ...(getCell(recsSheet, rNum, REC_COL.PREMIUM_LEVEL)
        ? { premiumLevel: getCell(recsSheet, rNum, REC_COL.PREMIUM_LEVEL).toLowerCase() }
        : {}),
      ...(extraParsed.duration ? { duration: extraParsed.duration } : {}),
      ...(extraParsed.travelTime ? { travelTime: extraParsed.travelTime } : {}),
    };

    recommendations.push(recItem);
  }

  const serviceAreas = Array.from(serviceAreasMap.values());
  const payload: CountryDraftPayloadV1 & {
    serviceAreas?: Array<{ code: string; name_en: string; name_local?: string }>;
  } = {
    format: 'IDEMO-country-draft-v1',
    countryCode: effectiveCountryCode,
    mode: 'draft',
    ...(serviceAreas.length > 0 ? { serviceAreas } : {}),
    recommendations,
  };

  const isIncompleteWorkingFile =
    recommendations.length < REC_SHEET_DEFAULT_SLOTS || issues.length > 0;

  return {
    ok: true,
    countryDefaults: {
      countryCode: effectiveCountryCode,
      countryNameEn: sheetCountryName,
      countryNameLocal: sheetLocalName,
      currencyCode: sheetCurrency,
      defaultLocale: sheetLocale,
      timeZone: sheetTimeZone,
      phonePrefix: sheetPhonePrefix,
      capitalName: sheetCapital,
    },
    payload,
    payloadJsonText: JSON.stringify(payload, null, 2),
    rowMapByKey,
    issues,
    isIncompleteWorkingFile,
    filledRowsCount: recommendations.length,
    totalTemplateRows: REC_SHEET_DEFAULT_SLOTS,
    derivedRegionsCount: serviceAreas.length,
  };
}

/**
 * Maps a backend or local validation error code to the human-friendly Excel column name
 * on the "Recommendations" worksheet so Studio displays exact Worksheet · Row · Field guidance.
 */
export function resolveExcelFieldNameForErrorCode(rawCode: string): string {
  switch (String(rawCode || '').trim().toUpperCase()) {
    case 'MISSING_TITLE_EN':
      return 'Place Name (English) · Column C';
    case 'MISSING_SHORT_DESC_EN':
      return 'Short Summary · Column G';
    case 'MISSING_CATEGORY':
      return 'Category · Column F';
    case 'MISSING_SERVICE_AREA':
    case 'UNKNOWN_SERVICE_AREA':
      return 'Region Name · Column E';
    case 'MISSING_COORDINATES':
    case 'INVALID_COORDINATES':
    case 'COORDINATES_OUT_OF_COUNTRY_BOUNDS':
      return 'Map Latitude / Longitude · Columns H–I';
    case 'INVALID_MEDIA_CANDIDATE_URL':
    case 'INVALID_MEDIA_CANDIDATE':
      return 'Suggested Photo Link · Column AE';
    case 'INVALID_MEDIA_ACQUISITION_METHOD':
      return 'Photo Source Type · Column AF';
    case 'EXPECTED_5_MANDATORY_ROOTS':
    case 'MISSING_MANDATORY_ROOTS':
      return 'Mandatory ROOTS? · Column D';
    default:
      return 'Recommendations row';
  }
}
