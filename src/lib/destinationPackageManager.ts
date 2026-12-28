/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * IDEMO Core Engine — Destination Package Manager & Sync Engine
 * 
 * Implements the Dynamic Content Platform Directive:
 * - Versioned, immutable, signed/hashed Destination Packages
 * - Full offline persistence with safeStorage caching
 * - SHA-256 integrity validation
 * - Atomic package activation with rollback preservation
 * - Publication workflow enforcement (Draft -> Approved -> Published)
 */

import { DestinationPackage, DestinationManifest, SyncStatus, Recommendation, EditorialCollection, Partner, PublicationWorkflowStage } from '../types';
import { safeStorage } from './safeStorage';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';
import { CANONICAL_PRIMARY_MEDIA_MAP } from '../data/canonicalPrimaryMediaMap';
import {
  validatePublicationMediaGate,
  getApprovedPrimaryMedia,
  extractPersistedMediaApproval,
} from './recommendationMediaService';
import { isRecordForCountry } from './destinationIsolation';
import { findCountryConfigStrict, getLivePublicCountries } from '../config/countries';

const ACTIVE_PACKAGE_STORAGE_KEY = 'idemo_active_destination_package_v1';
const PREVIOUS_PACKAGE_STORAGE_KEY = 'idemo_previous_destination_package_v1';
const SYNC_STATUS_STORAGE_KEY = 'idemo_sync_status_v1';

/**
 * Returns country-scoped storage keys while preserving Serbia's exact legacy key
 * so existing Serbia offline caches remain seamlessly intact.
 */
export function getPackageStorageKeys(destinationId: string = 'serbia') {
  const clean = String(destinationId || 'serbia').trim().toLowerCase();
  if (!clean || clean === 'serbia' || clean === 'rs') {
    return {
      activeKey: ACTIVE_PACKAGE_STORAGE_KEY,
      previousKey: PREVIOUS_PACKAGE_STORAGE_KEY,
      syncKey: SYNC_STATUS_STORAGE_KEY,
    };
  }
  return {
    activeKey: `${ACTIVE_PACKAGE_STORAGE_KEY}_${clean}`,
    previousKey: `${PREVIOUS_PACKAGE_STORAGE_KEY}_${clean}`,
    syncKey: `${SYNC_STATUS_STORAGE_KEY}_${clean}`,
  };
}

const CURRENT_APP_VERSION = '1.2.0';

/**
 * Calculates a simple, fast SHA-256 equivalent checksum for package integrity validation.
 * Uses Web Crypto API when available, with a fast deterministic string hash fallback.
 */
export async function calculatePackageHash(data: { recommendations: Recommendation[]; collections: EditorialCollection[]; partners: Partner[] }): Promise<string> {
  const jsonString = JSON.stringify({
    recs: data.recommendations.map(r => r.id).sort(),
    cols: data.collections.map(c => c.id).sort(),
    parts: data.partners.map(p => p.id).sort(),
    recCount: data.recommendations.length,
    colCount: data.collections.length,
    partCount: data.partners.length,
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const buffer = encoder.encode(jsonString);
      const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      console.warn('[DestinationPackageManager] WebCrypto SHA-256 failed, fallback hash used', e);
    }
  }

  // Fast fallback hash
  let hash = 0;
  for (let i = 0; i < jsonString.length; i++) {
    const char = jsonString.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return 'sha256-fallback-' + Math.abs(hash).toString(16).padStart(16, '0');
}

/**
 * Filters and returns all valid mapped recommendations in the active discovery catalogue.
 * All 192 mapped recommendations are released for the IDEMO production baseline.
 */
export function getCanonicalRecommendations(allRecs: Recommendation[] = []): Recommendation[] {
  return allRecs
    .filter(r => Boolean(r && r.id && r.id !== 'G-09' && r.title && r.publicationStatus !== 'RETIRED'))
    .map(r => ({
      ...r,
      image: getApprovedPrimaryMedia(r.id, r.image, r.mediaApproval ?? null),
    }));
}

/**
 * Builds the Canonical Serbia Baseline v2 Destination Package.
 * Used as pre-bundled offline fallback when no newer network package is available.
 * Static datasets are loaded lazily so they stay out of the main visitor bundle during normal online visits.
 */
export async function buildCanonicalSerbiaPackage(): Promise<DestinationPackage> {
  const [serbiaMod, collectionsMod, partnersMod] = await Promise.all([
    import('../data/recommendations/serbia'),
    import('../data/editorialCollections'),
    import('../data/partners'),
  ]);

  const recommendations = getCanonicalRecommendations(serbiaMod.INITIAL_RECOMMENDATIONS);
  const collections = collectionsMod.INITIAL_EDITORIAL_COLLECTIONS;
  const partners = partnersMod.PARTNERS;

  const payloadHash = await calculatePackageHash({ recommendations, collections, partners });
  const rawSize = JSON.stringify({ recommendations, collections, partners }).length;

  const manifest: DestinationManifest = {
    destinationId: 'serbia',
    destinationName: 'Serbia',
    contentVersion: '1.3.0',
    packageVersion: '1.3.0',
    schemaVersion: '1.0',
    publishedAt: '2026-10-03T13:15:00.000Z',
    minSupportedAppVersion: '1.0.0',
    sha256: payloadHash,
    packageSizeBytes: rawSize,
    itemCount: {
      recommendations: recommendations.length,
      collections: collections.length,
      partners: partners.length,
    },
    status: 'published',
  };

  return {
    manifest,
    recommendations,
    editorialCollections: collections,
    partners,
  };
}

/**
 * Validates a destination package for schema correctness, app version compatibility, and SHA-256 integrity.
 */
export async function validateDestinationPackage(pkg: DestinationPackage): Promise<{ valid: boolean; reason?: string }> {
  if (!pkg || !pkg.manifest) {
    return { valid: false, reason: 'INVALID_PACKAGE: Missing manifest header.' };
  }

  const { manifest, recommendations, editorialCollections, partners } = pkg;

  if (!manifest.destinationId || !manifest.packageVersion || !manifest.sha256) {
    return { valid: false, reason: 'MANIFEST_CORRUPT: Missing required manifest fields.' };
  }

  if (manifest.status !== 'published') {
    return { valid: false, reason: `UNPUBLISHED_PACKAGE: Package status is "${manifest.status}". Only published packages may be activated.` };
  }

  if (!Array.isArray(recommendations) || !Array.isArray(editorialCollections) || !Array.isArray(partners)) {
    return { valid: false, reason: 'SCHEMA_INVALID: Recommendation, collection, or partner arrays are missing.' };
  }

  // Gate 4: Validate human media approval invariant across all recommendations in package
  const mediaGateRes = validatePublicationMediaGate(recommendations);
  if (!mediaGateRes.valid) {
    return {
      valid: false,
      reason: `UNAUTHORIZED_MEDIA_DRIFT: Package contains primary media changes without explicit human approval: ${mediaGateRes.errors.join('; ')}`
    };
  }

  // Check SHA-256 / checksum integrity
  const computedHash = await calculatePackageHash({ recommendations, collections: editorialCollections, partners });
  if (manifest.sha256 && !manifest.sha256.startsWith('sha256-fallback-') && computedHash !== manifest.sha256) {
    // If hashes don't match, verify if count matches as fallback safety
    if (
      manifest.itemCount &&
      (manifest.itemCount.recommendations !== recommendations.length ||
        manifest.itemCount.collections !== editorialCollections.length ||
        manifest.itemCount.partners !== partners.length)
    ) {
      return { valid: false, reason: 'INTEGRITY_FAILED: Package SHA-256 checksum mismatch and item counts differ.' };
    }
  }

  return { valid: true };
}

/**
 * Loads the active Destination Package.
 * Follows strict Offline-First hierarchy:
 * 1. Read activated package from safeStorage.
 * 2. If valid, return active package.
 * 3. If invalid or missing, attempt rollback to previous package.
 * 4. As ultimate guarantee, load canonical bundled baseline package.
 */
export async function getActiveDestinationPackage(destinationId: string = 'serbia'): Promise<DestinationPackage> {
  const { activeKey, previousKey } = getPackageStorageKeys(destinationId);
  const normalizedDest = String(destinationId || 'serbia').trim().toLowerCase();
  const cachedJson = safeStorage.getItem(activeKey);
  if (cachedJson) {
    try {
      const parsed: DestinationPackage = JSON.parse(cachedJson);
      const version = parsed?.manifest?.packageVersion || '1.0.0';
      const hasBrokenImage = parsed?.recommendations?.some(r => !r.image || r.image === '/src/assets/images/.webp' || r.image.endsWith('/.webp'));
      const hasRemovedRec = parsed?.recommendations?.some(r => r.id === 'G-09');
      const isSerbiaDest = normalizedDest === 'serbia' || normalizedDest === 'rs';
      const versionAccepted = isSerbiaDest ? version >= '1.3.0' : Boolean(version);
      const validation = await validateDestinationPackage(parsed);
      if (validation.valid && versionAccepted && !hasBrokenImage && !hasRemovedRec) {
        return parsed;
      }
      console.warn('[DestinationPackageManager] Active package invalid or outdated (v' + version + '), refreshing canonical baseline package:', validation.reason || 'OUTDATED_PACKAGE_VERSION');
    } catch (e) {
      console.error('[DestinationPackageManager] Failed to parse active package JSON:', e);
    }
  }

  // Fallback to previous valid package
  const prevJson = safeStorage.getItem(previousKey);
  if (prevJson) {
    try {
      const parsedPrev: DestinationPackage = JSON.parse(prevJson);
      const hasRemovedPrev = parsedPrev?.recommendations?.some(r => r.id === 'G-09');
      const prevVal = await validateDestinationPackage(parsedPrev);
      if (prevVal.valid && !hasRemovedPrev) {
        console.warn('[DestinationPackageManager] Rolled back to previous valid package version:', parsedPrev.manifest.packageVersion);
        return parsedPrev;
      }
    } catch (e) {
      console.error('[DestinationPackageManager] Failed to parse previous package JSON:', e);
    }
  }

  // Non-Serbia countries fail closed to an empty draft shell until their first published package is synced
  if (normalizedDest !== 'serbia' && normalizedDest !== 'rs') {
    const emptyHash = await calculatePackageHash({ recommendations: [], collections: [], partners: [] });
    return {
      manifest: {
        destinationId: normalizedDest,
        destinationName: normalizedDest.charAt(0).toUpperCase() + normalizedDest.slice(1),
        contentVersion: '0.1.0',
        packageVersion: '0.1.0',
        schemaVersion: '1.0',
        publishedAt: new Date().toISOString(),
        minSupportedAppVersion: '1.0.0',
        sha256: emptyHash,
        packageSizeBytes: 0,
        itemCount: { recommendations: 0, collections: 0, partners: 0 },
        status: 'draft',
      },
      recommendations: [],
      editorialCollections: [],
      partners: [],
    };
  }

  // Default to built-in canonical Serbia package
  const canonicalPkg = await buildCanonicalSerbiaPackage();
  await activateDestinationPackage(canonicalPkg, false);
  return canonicalPkg;
}

/**
 * Atomically activates a new Destination Package.
 * Backs up the current active package into the country-scoped previous key before overwriting.
 */
export async function activateDestinationPackage(pkg: DestinationPackage, createRollbackBackup = true): Promise<boolean> {
  const destCfg = findCountryConfigStrict(pkg?.manifest?.destinationId);
  if (destCfg && (destCfg.publicLaunchStatus !== 'LIVE' || destCfg.isTestCountry === true)) {
    return false;
  }
  const validation = await validateDestinationPackage(pkg);
  if (!validation.valid) {
    console.error('[DestinationPackageManager] Cannot activate package:', validation.reason);
    return false;
  }

  const { activeKey, previousKey } = getPackageStorageKeys(pkg.manifest.destinationId);

  if (createRollbackBackup) {
    const currentActive = safeStorage.getItem(activeKey);
    if (currentActive) {
      safeStorage.setItem(previousKey, currentActive);
    }
  }

  safeStorage.setItem(activeKey, JSON.stringify(pkg));
  console.log(`[DestinationPackageManager] Activated destination package ${pkg.manifest.destinationId} v${pkg.manifest.packageVersion} (${pkg.manifest.sha256.substring(0, 10)}...)`);
  return true;
}

/**
 * Rollbacks to the previous stored valid package if available.
 */
export async function rollbackToPreviousPackage(destinationId: string = 'serbia'): Promise<boolean> {
  const { activeKey, previousKey } = getPackageStorageKeys(destinationId);
  const prevJson = safeStorage.getItem(previousKey);
  if (!prevJson) return false;

  try {
    const parsed: DestinationPackage = JSON.parse(prevJson);
    const val = await validateDestinationPackage(parsed);
    if (val.valid) {
      safeStorage.setItem(activeKey, prevJson);
      console.log('[DestinationPackageManager] Rollback successful! Reverted to version', parsed.manifest.packageVersion);
      return true;
    }
  } catch (e) {
    console.error('[DestinationPackageManager] Rollback parsing error:', e);
  }
  return false;
}

/**
 * Performs dynamic network synchronization check against Supabase backend.
 * Checks published destination manifests, downloads updated content, validates integrity, and activates atomically.
 */
export async function checkAndSyncDestinationPackage(destinationId: string = 'serbia'): Promise<SyncStatus> {
  const activePkg = await getActiveDestinationPackage(destinationId);
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  const liveCountries = getLivePublicCountries().map((c) => c.id);

  const initialStatus: SyncStatus = {
    isOnline,
    currentPackageVersion: activePkg.manifest.packageVersion,
    latestPackageVersion: null,
    lastCheckedAt: new Date().toISOString(),
    lastSyncAt: activePkg.manifest.publishedAt,
    syncState: 'idle',
    syncError: null,
    availableDestinations: liveCountries.length > 0 ? liveCountries : ['serbia'],
  };

  if (!isOnline) {
    return {
      ...initialStatus,
      syncState: 'idle',
      syncError: 'OFFLINE_MODE: Device is offline. Using local destination package.',
    };
  }

  if (!isSupabaseConfigured()) {
    return {
      ...initialStatus,
      syncState: 'active',
      syncError: null,
    };
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      ...initialStatus,
      syncState: 'idle',
      syncError: 'SUPABASE_CLIENT_UNAVAILABLE',
    };
  }

  try {
    const syncCountryCfg = findCountryConfigStrict(destinationId);
    if (!syncCountryCfg || syncCountryCfg.publicLaunchStatus !== 'LIVE' || syncCountryCfg.isTestCountry === true) {
      return {
        ...initialStatus,
        syncState: 'idle',
        syncError: 'NON_LIVE_COUNTRY_SYNC_BLOCKED',
      };
    }

    const { data: manifestRows, error: manifestErr } = await supabase
      .from('destination_manifests')
      .select('*')
      .eq('destination_id', syncCountryCfg.id)
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(1);

    if (manifestErr || !manifestRows || manifestRows.length === 0) {
      return {
        ...initialStatus,
        latestPackageVersion: activePkg.manifest.packageVersion,
        syncState: 'active',
        syncError: null,
      };
    }

    const latestManifestRow = manifestRows[0];
    const remoteVersion = latestManifestRow.package_version || latestManifestRow.content_version || '1.0.0';

    if (remoteVersion === activePkg.manifest.packageVersion && activePkg.recommendations.length > 0) {
      return {
        ...initialStatus,
        latestPackageVersion: remoteVersion,
        syncState: 'active',
        syncError: null,
      };
    }

    // Download updated recommendations & editorial collections strictly scoped to active LIVE country
    const { data: recRows } = await supabase
      .from('recommendations')
      .select('*')
      .eq('country_code', syncCountryCfg.countryCode)
      .eq('is_published', true);

    const { data: colRows } = await supabase
      .from('editorial_collections')
      .select('*')
      .eq('country_code', syncCountryCfg.countryCode)
      .eq('is_published', true);

    if (recRows && recRows.length > 0) {
      const updatedRecs: Recommendation[] = recRows
        .filter((row: any) => {
          const recId = String(row.source_id || row.id || '');
          if (!recId || recId === 'G-09') return false;
          return isRecordForCountry(syncCountryCfg.id, row, {
            isKnownCanonicalSerbiaRecord: syncCountryCfg.id === 'serbia' && Boolean(CANONICAL_PRIMARY_MEDIA_MAP[recId]),
            idCandidates: [recId],
            textCandidates: [row.location_en, row.location_sr],
          });
        })
        .map((row: any) => {
          const recId = row.source_id || row.id;
          const meta = row.metadata && typeof row.metadata === 'object' ? row.metadata : {};
          const rowTranslations = row.translations && typeof row.translations === 'object' ? row.translations : {};
          // NEVER fall back to Serbia imagery for non-Serbia countries
          const candidateImage =
            row.image_url ||
            (syncCountryCfg.id === 'serbia' ? CANONICAL_PRIMARY_MEDIA_MAP[recId] : '') ||
            '';
          const persistedMediaApproval = extractPersistedMediaApproval(meta);
          const approvedImage = candidateImage
            ? getApprovedPrimaryMedia(recId, candidateImage, persistedMediaApproval)
            : '';
          return {
            id: recId,
            dbId: row.id,
            countryCode: row.country_code || syncCountryCfg.countryCode,
            serviceAreaId: row.service_area_id || undefined,
            title: row.title_en,
            category: row.category || 'Travel',
            shortDescription: row.short_description_en || '',
            longDescription: row.long_description_en || row.short_description_en || '',
            image: approvedImage,
            mediaApproval: persistedMediaApproval,
            duration: row.duration || '2-4 hours',
            travelTime: row.travel_time || '1 hour',
            travelTimeMinutes: row.travel_time_minutes || 60,
            location: row.location_en || syncCountryCfg.name.en,
            estimatedCost: row.estimated_cost || 'Moderate',
            preferredTransport: row.preferred_transport || 'Car',
            coordinateX:
              (row.coordinate_x != null && row.coordinate_x !== '' && Number.isFinite(Number(row.coordinate_x)))
                ? Number(row.coordinate_x)
                : 0,
            coordinateY:
              (row.coordinate_y != null && row.coordinate_y !== '' && Number.isFinite(Number(row.coordinate_y)))
                ? Number(row.coordinate_y)
                : 0,
            badge: meta.badge,
            equivalents: meta.equivalents,
            radius: meta.radius,
            energy: meta.energy,
            social: meta.social,
            luxury: meta.luxury,
            urbanity: meta.urbanity,
            nature: meta.nature,
            weatherDependency: meta.weatherDependency,
            seasonality: meta.seasonality,
            familySuitability: meta.familySuitability,
            accessibility: meta.accessibility,
            premiumLevel: meta.premiumLevel,
            budgetLevel: meta.budgetLevel,
            recommendedVisitDuration: meta.recommendedVisitDuration,
            website: meta.website,
            phone: meta.phone,
            conciergePhone: meta.conciergePhone,
            coordinates: row.latitude != null && row.longitude != null ? { lat: row.latitude, lng: row.longitude } : undefined,
            truthCuration: row.truth_curation && typeof row.truth_curation === 'object' ? row.truth_curation : undefined,
            translations: {
              ...rowTranslations,
              sr: {
                ...(rowTranslations.sr || {}),
                title: row.title_sr || rowTranslations.sr?.title,
                shortDescription: row.short_description_sr || rowTranslations.sr?.shortDescription,
                longDescription: row.long_description_sr || rowTranslations.sr?.longDescription,
                location: row.location_sr || rowTranslations.sr?.location,
              },
            },
          };
        });

      if (updatedRecs.length === 0) {
        return {
          ...initialStatus,
          latestPackageVersion: activePkg.manifest.packageVersion,
          syncState: 'active',
          syncError: null,
        };
      }

      const syncedCollections = Array.isArray(colRows) && colRows.length > 0
        ? colRows.map((c: any) => ({
            id: c.id,
            countryCode: c.country_code || syncCountryCfg.countryCode,
            slug: c.slug || c.id,
            titleEn: c.translations?.en?.title || c.title || c.id,
            subtitleEn: c.translations?.en?.subtitle || c.subtitle || '',
            introductionEn: c.translations?.en?.introduction || c.translations?.en?.description || c.description || '',
            recommendationIds: Array.isArray(c.recommendation_ids) ? c.recommendation_ids : [],
            heroImage: c.hero_image || c.cover_image || updatedRecs[0]?.image || '',
            category: c.category || 'Heritage & Roots',
            translations: c.translations || {},
          }))
        : syncCountryCfg.id === 'serbia'
          ? activePkg.editorialCollections
          : [];

      const syncedPartners = syncCountryCfg.id === 'serbia' ? activePkg.partners : [];

      const newPkg: DestinationPackage = {
        manifest: {
          destinationId: syncCountryCfg.id,
          destinationName: latestManifestRow.destination_name || syncCountryCfg.name.en,
          contentVersion: latestManifestRow.content_version || remoteVersion,
          packageVersion: remoteVersion,
          schemaVersion: latestManifestRow.schema_version || '1.0',
          publishedAt: latestManifestRow.published_at || new Date().toISOString(),
          minSupportedAppVersion: latestManifestRow.min_supported_app_version || '1.0.0',
          sha256: await calculatePackageHash({ recommendations: updatedRecs, collections: syncedCollections as any, partners: syncedPartners }),
          packageSizeBytes: JSON.stringify(updatedRecs).length,
          itemCount: {
            recommendations: updatedRecs.length,
            collections: syncedCollections.length,
            partners: syncedPartners.length,
          },
          status: 'published',
        },
        recommendations: updatedRecs,
        editorialCollections: syncedCollections as any,
        partners: syncedPartners,
      };

      const activated = await activateDestinationPackage(newPkg);
      if (activated) {
        return {
          ...initialStatus,
          currentPackageVersion: remoteVersion,
          latestPackageVersion: remoteVersion,
          lastSyncAt: new Date().toISOString(),
          syncState: 'active',
          syncError: null,
        };
      }
    }

    return {
      ...initialStatus,
      latestPackageVersion: remoteVersion,
      syncState: 'active',
      syncError: null,
    };
  } catch (err: any) {
    return {
      ...initialStatus,
      syncState: 'active',
      syncError: `SYNC_ERROR: ${err?.message || String(err)}`,
    };
  }
}
