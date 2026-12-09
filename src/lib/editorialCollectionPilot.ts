/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EditorialCollection, EditorialCollectionCategory } from '../types';

export const BELGRADE_PILOT_COLLECTION_ID = 'EC-BELGRADE-4H';

/**
 * Unpublished candidate Editorial Collection for the central Belgrade ~4-hour pilot.
 * Explicitly held at `isPublished: false` until venue field checks (Tesla Museum
 * timed entry & language options, access details for all three stops, and non-drinker
 * suitability at Stop 3) are verified and approved by the Creator.
 */
export const UNPUBLISHED_PILOT_COLLECTIONS: EditorialCollection[] = [
  {
    id: BELGRADE_PILOT_COLLECTION_ID,
    titleEn: 'Four Hours in Central Belgrade',
    titleSr: 'Četiri sata u centru Beograda',
    titleZh: '贝尔格莱德市中心四小时精选',
    subtitleEn: 'Three curated stops for a compact cultural and tasting afternoon',
    subtitleSr: 'Tri odabrane stanice za sažeto kulturno i gastro popodne',
    subtitleZh: '三处精选地标，串联紧凑而从容的城市文化与风味午后',
    introductionEn:
      'A suggested three-stop central Belgrade sequence (~4 hours total) pairing Vračar’s monumental sacred architecture, Serbia’s scientific heritage, and an intimate local tasting stop. Practical venue details remain pending field verification before public release.',
    introductionSr:
      'Predloženi niz od tri stanice u centru Beograda (oko 4 sata ukupno) koji spaja sakralnu arhitekturu Vračara, naučno nasleđe i lokalno mesto za degustaciju. Praktični detalji lokacija čekaju terensku proveru pre javne objave.',
    introductionZh:
      '面向商务访客与同行伙伴的贝尔格莱德市中心三站建议顺序（约 4 小时），涵盖弗拉查尔地标教堂、科学遗产博物馆与本地风味小馆。具体开放与通行细节待实地核实后公开发布。',
    heroImage: '/src/assets/images/saint_sava_temple_interior_1778845911761.webp',
    category: EditorialCollectionCategory.URBAN_MODERN,
    estimatedDuration: '~4 hours',
    geographicScope: 'Central Belgrade (Vračar & Old Town)',
    recommendationIds: ['54', '7', '10'],
    recommendedOrder: [1, 2, 3],
    translations: {
      de: {
        title: 'Vier Stunden im Zentrum Belgrads',
        subtitle: 'Drei kuratierte Stationen für einen kompakten Kultur- und Genussnachmittag',
        introduction:
          'Eine vorgeschlagene Route mit drei Stationen im Zentrum Belgrads (ca. 4 Stunden insgesamt): monumentale Sakralarchitektur in Vračar, wissenschaftliches Erbe und ein lokaler Verkostungsstopp. Praktische Details werden vor der Veröffentlichung vor Ort geprüft.',
        estimatedDuration: 'Ca. 4 Stunden',
        geographicScope: 'Zentrum Belgrad (Vračar & Altstadt)',
      },
      es: {
        title: 'Cuatro horas en el centro de Belgrado',
        subtitle: 'Tres paradas curadas para una tarde cultural y de degustación',
        introduction:
          'Secuencia sugerida de tres paradas en el centro de Belgrado (~4 horas en total) que combina arquitectura sacra en Vračar, legado científico y una parada local de degustación. Los detalles prácticos están pendientes de verificación en terreno antes de su publicación.',
        estimatedDuration: '~4 horas',
        geographicScope: 'Centro de Belgrado (Vračar y Casco Antiguo)',
      },
      ru: {
        title: 'Четыре часа в центре Белграда',
        subtitle: 'Три отобранные остановки для насыщенной культурной и гастрономической прогулки',
        introduction:
          'Предлагаемый маршрут из трёх точек в центре Белграда (около 4 часов): монументальная архитектура Врачара, научное наследие и камерное место для локальной дегустации. Практические детали площадок ожидают проверки на месте перед публикацией.',
        estimatedDuration: 'Около 4 часов',
        geographicScope: 'Центр Белграда (Врачар и Старый город)',
      },
      sr: {
        title: 'Četiri sata u centru Beograda',
        subtitle: 'Tri odabrane stanice za sažeto kulturno i gastro popodne',
        introduction:
          'Predloženi niz od tri stanice u centru Beograda (oko 4 sata ukupno) koji spaja sakralnu arhitekturu Vračara, naučno nasleđe i lokalno mesto za degustaciju. Praktični detalji lokacija čekaju terensku proveru pre javne objave.',
        estimatedDuration: 'Oko 4 sata',
        geographicScope: 'Centar Beograda (Vračar i Stari grad)',
      },
      zh: {
        title: '贝尔格莱德市中心四小时精选',
        subtitle: '三处精选地标，串联紧凑而从容的城市文化与风味午后',
        introduction:
          '面向商务访客与同行伙伴的贝尔格莱德市中心三站建议顺序（约 4 小时），涵盖弗拉查尔地标教堂、科学遗产博物馆与本地风味小馆。具体开放与通行细节待实地核实后公开发布。',
        estimatedDuration: '约 4 小时',
        geographicScope: '贝尔格莱德市中心（弗拉查尔与老城区）',
      },
    },
    isPublished: false,
  },
];

export interface CollectionPreviewAccessContext {
  isDevBuild: boolean;
  isAdmin: boolean;
  hasAuthorizedStudioSession: boolean;
  hasPreviewParam: boolean;
}

/**
 * Fail-closed gate for previewing unpublished Editorial Collections.
 * In production builds, `?preview=true` alone NEVER exposes unpublished drafts
 * to signed-out visitors; either an active authorized Studio session or a
 * development build is required.
 */
export function canPreviewUnpublishedCollection(ctx: CollectionPreviewAccessContext): boolean {
  if (ctx.isDevBuild && (ctx.hasPreviewParam || ctx.isAdmin)) {
    return true;
  }
  if (ctx.hasAuthorizedStudioSession && (ctx.hasPreviewParam || ctx.isAdmin)) {
    return true;
  }
  return false;
}

export interface CollectionResolutionResult {
  collection: EditorialCollection | null;
  blockedAsUnpublished: boolean;
}

/**
 * Resolves a collection by ID for the public `?collection=<id>` entry point.
 * Enforces Principle 30 (Everything Is Draft Until Published): unpublished
 * collections are never exposed publicly unless `allowPreview` (`?preview=true`) is active.
 */
export function resolvePublicCollectionById(
  collectionId: string,
  publishedCollections: EditorialCollection[],
  allowPreview: boolean
): CollectionResolutionResult {
  const normalizedId = String(collectionId || '').trim();
  if (!normalizedId) {
    return { collection: null, blockedAsUnpublished: false };
  }

  const fromPublished = (publishedCollections || []).find(
    (c) => String(c.id).toLowerCase() === normalizedId.toLowerCase()
  );
  if (fromPublished) {
    if (fromPublished.isPublished === false && !allowPreview) {
      return { collection: null, blockedAsUnpublished: true };
    }
    return { collection: fromPublished, blockedAsUnpublished: false };
  }

  const fromPilot = UNPUBLISHED_PILOT_COLLECTIONS.find(
    (c) => String(c.id).toLowerCase() === normalizedId.toLowerCase()
  );
  if (fromPilot) {
    if (!allowPreview && fromPilot.isPublished !== true) {
      return { collection: null, blockedAsUnpublished: true };
    }
    return { collection: fromPilot, blockedAsUnpublished: false };
  }

  return { collection: null, blockedAsUnpublished: false };
}

/**
 * Builds the plain public Editorial Collection QR URL with zero hotel attribution parameters.
 */
export function buildPlainCollectionQrUrl(baseOrigin: string, collectionId: string): string {
  const cleanOrigin = String(baseOrigin || '').replace(/\/+$/, '');
  return `${cleanOrigin}/?collection=${encodeURIComponent(collectionId)}`;
}
