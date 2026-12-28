import { Recommendation, Partner } from '../../../types';
import type { CountryPersistedReadinessSummary } from '../../../lib/countryOnboardingSelfService';
import { isRecommendationMediaHumanApproved } from '../../../lib/recommendationMediaService';

export interface ScoreItem {
  key: string;
  label: string;
  isComplete: boolean;
  weight: number;
  missingNote?: string;
}

export interface RecommendationCompletenessResult {
  scorePercentage: number;
  completedItems: string[];
  missingItems: string[];
  items: ScoreItem[];
  isPublicationEligible: boolean;
}

export interface PartnerReadinessResult {
  scorePercentage: number;
  completedItems: string[];
  missingItems: string[];
  items: ScoreItem[];
  isRoutingReady: boolean;
  isActivationEligible: boolean;
}

export type DrillDownCategory = 
  | 'canonical_included'
  | 'non_canonical_excluded'
  | 'preventing_publication'
  | 'partner_not_ready'
  | 'incomplete_translations'
  | 'blocking_validation'
  | 'warnings'
  | 'image_or_metadata';

export interface DrillDownItem {
  id: string;
  type: 'recommendation' | 'partner' | 'validation_error';
  recordId: string;
  title: string;
  subtitle: string;
  category: DrillDownCategory;
  categoryLabel: string;
  reason: string;
  missingFields?: string[];
  scorePercentage?: number;
  severity: 'error' | 'warning' | 'info';
}

/**
 * Calculates deterministic completeness score for a Recommendation item.
 */
export function calculateRecommendationCompleteness(
  rec: Partial<Recommendation>,
  status: string = 'CANDIDATE',
  options?: { isMediaUnresolvable?: boolean }
): RecommendationCompletenessResult {
  const items: ScoreItem[] = [
    {
      key: 'title',
      label: 'Title & Nomenclature',
      isComplete: Boolean(rec.title && rec.title.trim().length >= 3),
      weight: 10,
      missingNote: 'Title required (at least 3 characters)'
    },
    {
      key: 'shortDescription',
      label: 'Short Editorial Overview',
      isComplete: Boolean(rec.shortDescription && rec.shortDescription.trim().length >= 15),
      weight: 10,
      missingNote: 'Short description should be at least 15 characters'
    },
    {
      key: 'longDescription',
      label: 'Long Story & Curator Advice',
      isComplete: Boolean(rec.longDescription && rec.longDescription.trim().length >= 30),
      weight: 10,
      missingNote: 'Long description should be at least 30 characters'
    },
    {
      key: 'location',
      label: 'Location Name & Region',
      isComplete: Boolean(rec.location && rec.location.trim().length > 0),
      weight: 10,
      missingNote: 'Location area string is required'
    },
    {
      key: 'geoCoordinates',
      label: 'Geographic Lat/Lng Coordinates',
      isComplete: Boolean(
        rec.coordinates && 
        typeof rec.coordinates.lat === 'number' && 
        typeof rec.coordinates.lng === 'number' &&
        (rec.coordinates.lat !== 0 || rec.coordinates.lng !== 0)
      ),
      weight: 10,
      missingNote: 'Valid geographic latitude and longitude required'
    },
    {
      key: 'moodOrbit',
      label: 'Mood Orbit 2D Spatial Vectors',
      isComplete: Boolean(
        typeof rec.coordinateX === 'number' && 
        typeof rec.coordinateY === 'number' &&
        !isNaN(rec.coordinateX) && 
        !isNaN(rec.coordinateY)
      ),
      weight: 10,
      missingNote: 'Mood Orbit X/Y spatial calibration coordinates required'
    },
    {
      key: 'image',
      label: 'Hero Experience Image',
      isComplete: Boolean(
        rec.image && 
        (rec.image.startsWith('http') || 
         rec.image.startsWith('/assets') || 
         rec.image.startsWith('/src/assets') ||
         rec.image.startsWith('recommendation-media/') ||
         rec.image.startsWith('/recommendation-media/')) &&
        !options?.isMediaUnresolvable
      ),
      weight: 10,
      missingNote: options?.isMediaUnresolvable
        ? 'Attached media object cannot be resolved from storage (re-upload required)'
        : 'High-resolution image URL required'
    },
    {
      key: 'category',
      label: 'Vibe Category Classification',
      isComplete: Boolean(rec.category),
      weight: 10,
      missingNote: 'Vibe category classification required'
    },
    {
      key: 'editorialStatus',
      label: 'Editorial Status Certification',
      isComplete: Boolean(status && status !== 'CANDIDATE' && status !== 'RETIRED'),
      weight: 10,
      missingNote: 'Set status to APPROVED for release candidate certification'
    },
    {
      key: 'translation',
      label: 'Multi-Language Localization Check',
      isComplete: Boolean(rec.translations?.sr?.title && rec.translations?.sr?.shortDescription),
      weight: 10,
      missingNote: 'Serbian localization (title & short description) required'
    }
  ];

  const totalPossible = items.reduce((acc, item) => acc + item.weight, 0);
  const earned = items.filter(i => i.isComplete).reduce((acc, item) => acc + item.weight, 0);
  const scorePercentage = Math.round((earned / totalPossible) * 100);

  const completedItems = items.filter(i => i.isComplete).map(i => i.label);
  const missingItems = items.filter(i => !i.isComplete).map(i => i.missingNote || i.label);

  const criticalMissing = items.filter(i => ['title', 'shortDescription', 'location', 'image'].includes(i.key) && !i.isComplete);
  const isPublicationEligible = status === 'APPROVED' && scorePercentage >= 80 && criticalMissing.length === 0;

  return {
    scorePercentage,
    completedItems,
    missingItems,
    items,
    isPublicationEligible
  };
}

/**
 * Calculates deterministic readiness score for a Partner provider.
 */
export function calculatePartnerReadiness(
  partner: Partial<Partner>,
  stage?: string
): PartnerReadinessResult {
  const isEmailPresent = Boolean(partner.email && partner.email.includes('@') && !partner.email.includes('NOT VERIFIED'));
  const isPhonePresent = Boolean((partner.phone && !partner.phone.includes('NOT VERIFIED')) || (partner.whatsApp && partner.whatsApp !== 'N/A'));

  const items: ScoreItem[] = [
    {
      key: 'identity',
      label: 'Partner Identity & Name',
      isComplete: Boolean(partner.id && partner.nameEn && partner.nameEn.trim().length >= 2),
      weight: 10,
      missingNote: 'Partner ID and English Name required'
    },
    {
      key: 'operationalRole',
      label: 'Operational Role & Entity Type',
      isComplete: Boolean(partner.partnerType && partner.category),
      weight: 10,
      missingNote: 'Partner category and entity type (Individual/Org) required'
    },
    {
      key: 'contactDetails',
      label: 'Verified Contact Details',
      isComplete: isEmailPresent || isPhonePresent,
      weight: 10,
      missingNote: 'Verified contact email or phone number required'
    },
    {
      key: 'serviceAreas',
      label: 'Regional Service Areas',
      isComplete: Boolean(partner.locationEn || (partner.expertise && partner.expertise.length > 0)),
      weight: 10,
      missingNote: 'Regional coverage location assigned'
    },
    {
      key: 'languages',
      label: 'Spoken Languages',
      isComplete: Boolean(partner.nameSr || partner.nameZh || isEmailPresent),
      weight: 10,
      missingNote: 'Multilingual profile info declared'
    },
    {
      key: 'expertise',
      label: 'Five Core Expertise Points',
      isComplete: Boolean(partner.expertise && partner.expertise.length >= 1),
      weight: 10,
      missingNote: 'List at least 1-5 core expertise & service points'
    },
    {
      key: 'recommendationMappings',
      label: 'Curated Recommendation Mappings',
      isComplete: Boolean(partner.linkedRecommendations && partner.linkedRecommendations.length > 0),
      weight: 10,
      missingNote: 'Map at least 1 recommendation to this experience partner'
    },
    {
      key: 'routingEligibility',
      label: 'Concierge Dispatch Routing',
      isComplete: partner.conciergeRoutingEligible === 'Yes',
      weight: 10,
      missingNote: 'Enable Concierge Routing Eligibility'
    },
    {
      key: 'notificationMethod',
      label: 'Inquiry Dispatch Channel',
      isComplete: Boolean(partner.directContactAvailable === 'Yes' || isEmailPresent),
      weight: 10,
      missingNote: 'Inquiry notification dispatch method set'
    },
    {
      key: 'verificationStatus',
      label: 'Verification Audit & Log',
      isComplete: Boolean(
        partner.verificationStatus && 
        !partner.verificationStatus.toLowerCase().includes('candidate') && 
        !partner.verificationStatus.toLowerCase().includes('unverified')
      ),
      weight: 10,
      missingNote: 'Complete identity verification audit'
    }
  ];

  const totalPossible = items.reduce((acc, item) => acc + item.weight, 0);
  const earned = items.filter(i => i.isComplete).reduce((acc, item) => acc + item.weight, 0);
  const scorePercentage = Math.round((earned / totalPossible) * 100);

  const completedItems = items.filter(i => i.isComplete).map(i => i.label);
  const missingItems = items.filter(i => !i.isComplete).map(i => i.missingNote || i.label);

  const isRoutingReady = partner.conciergeRoutingEligible === 'Yes' && (isEmailPresent || isPhonePresent);
  const isActivationEligible = scorePercentage >= 80 && isRoutingReady && Boolean(partner.nameEn);

  return {
    scorePercentage,
    completedItems,
    missingItems,
    items,
    isRoutingReady,
    isActivationEligible
  };
}

export interface OverallReleaseReadinessResult {
  overallScorePercentage: number;
  recommendationScorePercentage: number;
  partnerScorePercentage: number;
  translationScorePercentage: number;
  approvedRecsCount: number;
  draftCandidatesCount: number;
  activePartnersCount: number;
  pendingPartnersCount: number;
  translationCoverage: { lang: string; percentage: number }[];
  validationErrors: { id: string; title: string; detail: string; severity: 'error' | 'warning' }[];
  isReleaseReady: boolean;
  drillDown: DrillDownItem[];
  categoryCounts: Record<DrillDownCategory, number>;
}

export interface OverallReleaseReadinessOptions {
  countryCode?: string;
  serverReadiness?: CountryPersistedReadinessSummary | null;
}

export function calculateReleaseReadinessDrillDown(
  recommendations: Recommendation[],
  partners: Partner[],
  countryCode?: string
): DrillDownItem[] {
  const items: DrillDownItem[] = [];
  const normalizedCountryCode = String(countryCode || 'RS').trim().toUpperCase();
  const isSerbiaBaseline = normalizedCountryCode === 'RS';

  recommendations.forEach(r => {
    const isCanonical = isSerbiaBaseline
      ? (r.publicationStatus === 'CANONICAL' || r.publicationStatus === 'PUBLISHED' || Number(r.id) <= 102)
      : r.publicationStatus !== 'ARCHIVED';

    if (!isCanonical) {
      items.push({
        id: `dd-rec-excl-${r.id}`,
        type: 'recommendation',
        recordId: r.id,
        title: r.title,
        subtitle: `${r.category || 'General'} • Status: ${r.publicationStatus || 'NON_CANONICAL'}`,
        category: 'non_canonical_excluded',
        categoryLabel: isSerbiaBaseline
          ? 'Excluded Non-Canonical Records (Retained)'
          : 'Archived / Excluded Country Drafts',
        reason: r.publicationStatus === 'NEEDS_EDITORIAL_IMPROVEMENT'
          ? 'Retained for Editorial Improvement — Pending description refine & image check'
          : r.publicationStatus === 'NEEDS_ADDITIONAL_RESEARCH'
          ? 'Retained for Additional Research — Geographic itinerary validation pending'
          : 'Archived or excluded from release scope',
        severity: 'info'
      });
      return;
    }

    // Record included in release package scope
    items.push({
      id: `dd-rec-inc-${r.id}`,
      type: 'recommendation',
      recordId: r.id,
      title: r.title,
      subtitle: isSerbiaBaseline
        ? `${r.category || 'General'} • Canonical Serbia Baseline v2`
        : `${r.category || 'General'} • ${normalizedCountryCode} Launch Dataset`,
      category: 'canonical_included',
      categoryLabel: isSerbiaBaseline
        ? 'Canonical Records Included (135 Target)'
        : 'Country Launch Dataset (30 Target + 5 ROOTS)',
      reason: isSerbiaBaseline
        ? 'Approved Canonical Serbia Baseline v2 item included in release package payload'
        : `Included in ${normalizedCountryCode} country launch dataset (30 recommendations + 5 mandatory ROOTS standard)`,
      severity: 'info'
    });

    const comp = calculateRecommendationCompleteness(r, 'APPROVED');

    // 1. Recommendations preventing publication (completeness < 85%)
    if (comp.scorePercentage < 85 || !r.title || !r.location || !r.coordinates) {
      items.push({
        id: `dd-rec-prev-${r.id}`,
        type: 'recommendation',
        recordId: r.id,
        title: r.title || `Recommendation #${r.id}`,
        subtitle: `${r.category || 'Uncategorized'} • ${r.location || 'Unknown location'}`,
        category: 'preventing_publication',
        categoryLabel: 'Recommendations Preventing Publication',
        reason: `Completeness score ${comp.scorePercentage}% (<85% threshold). Missing: ${comp.missingItems.join(', ')}`,
        missingFields: comp.missingItems,
        scorePercentage: comp.scorePercentage,
        severity: 'error'
      });
    }

    // 2. Incomplete translations across the 7 canonical visitor languages (EN, SR, DE, ES, HU, RU, ZH)
    const missingDrillLangs: string[] = [];
    if (!r.title?.trim() || !r.shortDescription?.trim()) missingDrillLangs.push('EN');
    (['sr', 'de', 'es', 'hu', 'ru', 'zh'] as const).forEach((lc) => {
      const entry = r.translations?.[lc];
      const hasTitle = Boolean(entry?.title && entry.title.trim().length > 0);
      const hasDesc = Boolean(
        entry?.shortDescription &&
          entry.shortDescription.trim().length > 0 &&
          entry.shortDescription !== 'PENDING LOCALIZATION'
      );
      if (!hasTitle || !hasDesc) {
        missingDrillLangs.push(lc.toUpperCase());
      }
    });

    if (missingDrillLangs.length > 0) {
      items.push({
        id: `dd-rec-trans-${r.id}`,
        type: 'recommendation',
        recordId: r.id,
        title: r.title,
        subtitle: `7-Language Localization (${7 - missingDrillLangs.length}/7 Complete)`,
        category: 'incomplete_translations',
        categoryLabel: 'Incomplete Translations',
        reason: `Missing complete title/shortDescription for: ${missingDrillLangs.join(', ')}`,
        severity: 'warning'
      });
    }

    // 3. Image or metadata issues (recognizes approved private recommendation-media storage paths)
    const imgPath = String(r.image || (r as any).image_url || '').trim();
    const isHumanApprovedMedia = isRecommendationMediaHumanApproved(r as any);
    const hasValidImage = Boolean(
      imgPath &&
        (imgPath.startsWith('http') ||
          imgPath.startsWith('/assets') ||
          imgPath.startsWith('/src/assets') ||
          (isHumanApprovedMedia &&
            (imgPath.startsWith('recommendation-media/') ||
              imgPath.startsWith('/recommendation-media/') ||
              imgPath.startsWith('recommendations/'))))
    );
    const isPlaceholderImage = Boolean(imgPath && (imgPath.includes('placeholder') || imgPath.includes('via.placeholder')));
    const hasMoodOrbit = typeof r.coordinateX === 'number' && typeof r.coordinateY === 'number' && !isNaN(r.coordinateX) && !isNaN(r.coordinateY);

    if (!hasValidImage || isPlaceholderImage || !hasMoodOrbit || !r.duration || !r.budgetLevel) {
      const issues: string[] = [];
      if (!hasValidImage || isPlaceholderImage) issues.push('Hero image missing or awaiting human approval');
      if (!hasMoodOrbit) issues.push('Mood Orbit 2D spatial vector uncalibrated');
      if (!r.duration) issues.push('Visit duration missing');
      if (!r.budgetLevel) issues.push('Budget level missing');

      items.push({
        id: `dd-rec-meta-${r.id}`,
        type: 'recommendation',
        recordId: r.id,
        title: r.title,
        subtitle: `${r.category || 'General'} • Metadata Check`,
        category: 'image_or_metadata',
        categoryLabel: 'Image or Metadata Issues',
        reason: issues.join('; '),
        severity: 'warning'
      });
    }

    // 4. Warnings (non-critical missing info)
    if (!r.website && !r.phone) {
      items.push({
        id: `dd-rec-warn-${r.id}`,
        type: 'recommendation',
        recordId: r.id,
        title: r.title,
        subtitle: `Contact & Web Links`,
        category: 'warnings',
        categoryLabel: 'Warnings & Advisory Checks',
        reason: 'No official website or contact phone number specified',
        severity: 'info'
      });
    }
  });

  partners.forEach(p => {
    const read = calculatePartnerReadiness(p);

    // 5. Partners not operationally ready
    if (read.scorePercentage < 90 || p.conciergeRoutingEligible !== 'Yes') {
      const isUnverified = (p.verificationStatus || '').toLowerCase().includes('unverified') || (p.verificationStatus || '').toLowerCase().includes('candidate');
      items.push({
        id: `dd-partner-ready-${p.id}`,
        type: 'partner',
        recordId: p.id,
        title: p.nameEn,
        subtitle: `${p.category} • Dispatch Routing: ${p.conciergeRoutingEligible}`,
        category: 'partner_not_ready',
        categoryLabel: 'Partners Not Operationally Ready',
        reason: `Readiness score ${read.scorePercentage}%. Status: ${p.verificationStatus || 'Unverified'}. Missing: ${read.missingItems.join(', ')}`,
        missingFields: read.missingItems,
        scorePercentage: read.scorePercentage,
        severity: isUnverified ? 'error' : 'warning'
      });
    }

    // 6. Blocking validation errors (unroutable partner assigned to active recommendations)
    if (p.conciergeRoutingEligible !== 'Yes' && p.linkedRecommendations && p.linkedRecommendations.length > 0) {
      items.push({
        id: `dd-partner-block-${p.id}`,
        type: 'partner',
        recordId: p.id,
        title: p.nameEn,
        subtitle: `Routing Status: ${p.conciergeRoutingEligible} (${p.linkedRecommendations.length} recommendations mapped)`,
        category: 'blocking_validation',
        categoryLabel: 'Blocking Validation Errors',
        reason: `Partner "${p.nameEn}" is not active/routable (${p.conciergeRoutingEligible}), but is mapped to recommendations: ${p.linkedRecommendations.slice(0, 3).join(', ')}`,
        severity: 'error'
      });
    }
  });

  return items;
}

/**
 * Calculates overall destination release readiness summary for Publishing Console.
 * For non-Serbia countries, projects authoritative server readiness directly
 * (30 recommendations + 5 mandatory ROOTS, 7 canonical languages, approved media,
 * and zero-partner curated guide launch support) without duplicating server validation.
 */
export function calculateOverallReleaseReadiness(
  recommendations: Recommendation[],
  partners: Partner[],
  options?: OverallReleaseReadinessOptions
): OverallReleaseReadinessResult {
  const normalizedCountryCode = String(options?.countryCode || 'RS').trim().toUpperCase();
  const isSerbiaBaseline = normalizedCountryCode === 'RS';
  const serverReadiness = options?.serverReadiness ?? null;

  const scopedRecs = isSerbiaBaseline
    ? recommendations.filter(r =>
        r.publicationStatus === 'CANONICAL' ||
        r.publicationStatus === 'PUBLISHED' ||
        Number(r.id) <= 102
      )
    : recommendations.filter(r => r.publicationStatus !== 'ARCHIVED');

  const approvedRecs = isSerbiaBaseline
    ? scopedRecs
    : scopedRecs.filter(r =>
        r.isPublished === true ||
        r.publicationStatus === 'PUBLISHED' ||
        isRecommendationMediaHumanApproved(r as any)
      );
  const draftCandidates = isSerbiaBaseline
    ? Math.max(0, recommendations.length - scopedRecs.length)
    : serverReadiness
      ? Math.max(0, serverReadiness.recommendations_draft)
      : Math.max(0, scopedRecs.length - approvedRecs.length);

  let recScoreSum = 0;
  scopedRecs.forEach(r => {
    const comp = calculateRecommendationCompleteness(r, 'APPROVED');
    recScoreSum += comp.scorePercentage;
  });
  const localRecScorePercentage = scopedRecs.length > 0
    ? Math.round(recScoreSum / scopedRecs.length)
    : 0;

  let partnerScoreSum = 0;
  partners.forEach(p => {
    const read = calculatePartnerReadiness(p);
    partnerScoreSum += read.scorePercentage;
  });
  const activePartnersCount = partners.filter(p => p.conciergeRoutingEligible === 'Yes').length;
  const pendingPartnersCount = partners.filter(p => p.conciergeRoutingEligible !== 'Yes').length;

  // Curated Visitor Guide Mode: non-Serbia countries with 0 partners are valid without partner penalties
  const partnerScorePercentage = partners.length > 0
    ? Math.round(partnerScoreSum / partners.length)
    : (isSerbiaBaseline ? 0 : 100);

  // Translation coverage calculation across all 7 approved canonical visitor languages (EN, SR, DE, ES, HU, RU, ZH)
  const totalScoped = scopedRecs.length || 1;
  const hasLocalizedEntry = (r: Recommendation, lang: 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh') =>
    Boolean(
      r.translations?.[lang]?.title?.trim() &&
        r.translations?.[lang]?.shortDescription?.trim() &&
        r.translations?.[lang]?.shortDescription !== 'PENDING LOCALIZATION'
    );

  const enCount = scopedRecs.filter(r => Boolean((r.title || r.translations?.en?.title)?.trim() && (r.shortDescription || r.translations?.en?.shortDescription)?.trim())).length;
  const srCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'sr')).length;
  const deCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'de')).length;
  const esCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'es')).length;
  const huCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'hu')).length;
  const ruCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'ru')).length;
  const zhCount = scopedRecs.filter(r => hasLocalizedEntry(r, 'zh')).length;

  const enPercentage = scopedRecs.length > 0 ? Math.round((enCount / totalScoped) * 100) : 0;
  const srPercentage = scopedRecs.length > 0 ? Math.round((srCount / totalScoped) * 100) : 0;
  const dePercentage = scopedRecs.length > 0 ? Math.round((deCount / totalScoped) * 100) : 0;
  const esPercentage = scopedRecs.length > 0 ? Math.round((esCount / totalScoped) * 100) : 0;
  const huPercentage = scopedRecs.length > 0 ? Math.round((huCount / totalScoped) * 100) : 0;
  const ruPercentage = scopedRecs.length > 0 ? Math.round((ruCount / totalScoped) * 100) : 0;
  const zhPercentage = scopedRecs.length > 0 ? Math.round((zhCount / totalScoped) * 100) : 0;

  const localTranslationScorePercentage = Math.round(
    (enPercentage + srPercentage + dePercentage + esPercentage + huPercentage + ruPercentage + zhPercentage) / 7
  );

  const translationCoverage = [
    { lang: 'English (EN - Primary)', percentage: enPercentage },
    { lang: 'Serbian (SR - Canonical)', percentage: srPercentage },
    { lang: 'German (DE - Canonical)', percentage: dePercentage },
    { lang: 'Spanish (ES - Canonical)', percentage: esPercentage },
    { lang: 'Hungarian (HU - Canonical)', percentage: huPercentage },
    { lang: 'Russian (RU - Canonical)', percentage: ruPercentage },
    { lang: 'Chinese Simplified (ZH - Canonical)', percentage: zhPercentage }
  ];

  const validationErrors: OverallReleaseReadinessResult['validationErrors'] = [];

  if (!isSerbiaBaseline) {
    // Authoritative server-driven international launch standard (30 recs + 5 mandatory ROOTS + 7 languages + approved media; 0 partners allowed)
    const requiredRecs = serverReadiness?.required_approved_media_count || 30;
    const totalRecs = serverReadiness ? serverReadiness.recommendations_total : scopedRecs.length;
    const rootsCount = serverReadiness
      ? serverReadiness.mandatory_roots_count
      : scopedRecs.filter(r => (r as any).metadata?.mandatoryRoots === true || (r as any).mandatoryRoots === true).length;
    const approvedMediaCount = serverReadiness?.approved_distinct_media_count ?? approvedRecs.length;
    const translationsRequired = serverReadiness?.translations_required_count ?? requiredRecs;
    const translationsComplete = serverReadiness?.translations_complete_count ?? 0;

    const recCountPct = Math.min(100, Math.round((totalRecs / Math.max(1, requiredRecs)) * 100));
    const mediaPct = Math.min(100, Math.round((approvedMediaCount / Math.max(1, requiredRecs)) * 100));
    const serverTranslationPct = serverReadiness
      ? Math.min(100, Math.round((translationsComplete / Math.max(1, translationsRequired)) * 100))
      : localTranslationScorePercentage;

    const recommendationScorePercentage = serverReadiness
      ? Math.round((recCountPct * 0.5) + (mediaPct * 0.5))
      : localRecScorePercentage;
    const translationScorePercentage = serverTranslationPct;

    if (serverReadiness?.is_test_country) {
      validationErrors.push({
        id: 'PROTECTED_TEST_COUNTRY',
        title: 'Protected Internal Test Country',
        detail: `${normalizedCountryCode} is marked as an internal test country and cannot be activated publicly.`,
        severity: 'error'
      });
    }

    if (totalRecs < requiredRecs) {
      validationErrors.push({
        id: 'COUNTRY_LAUNCH_RECS_INCOMPLETE',
        title: `Country Launch Dataset Incomplete (${totalRecs}/${requiredRecs})`,
        detail: `${totalRecs} of ${requiredRecs} required recommendations present for ${normalizedCountryCode} launch standard.`,
        severity: 'error'
      });
    }

    if (rootsCount < 5) {
      validationErrors.push({
        id: 'MANDATORY_ROOTS_INCOMPLETE',
        title: `Mandatory ROOTS Incomplete (${rootsCount}/5)`,
        detail: `${rootsCount} of 5 mandatory ROOTS experiences present for ${normalizedCountryCode}.`,
        severity: 'error'
      });
    }

    if (serverReadiness ? !serverReadiness.country_activation_media_ready : approvedMediaCount < requiredRecs) {
      validationErrors.push({
        id: 'APPROVED_MEDIA_INCOMPLETE',
        title: `Approved Photography Incomplete (${approvedMediaCount}/${requiredRecs})`,
        detail: `Server verification reports ${approvedMediaCount} of ${requiredRecs} distinct human-approved hero photographs (Principle 40).`,
        severity: 'error'
      });
    }

    if (serverReadiness ? serverReadiness.translations_ready !== true : localTranslationScorePercentage < 100) {
      validationErrors.push({
        id: 'LANGUAGES_BASELINE_INCOMPLETE',
        title: '7-Language Localization Incomplete',
        detail: serverReadiness
          ? `Server verification reports ${translationsComplete}/${translationsRequired} recommendations complete across all 7 canonical languages (EN, SR, DE, ES, HU, RU, ZH).`
          : `7-language standard (EN, SR, DE, ES, HU, RU, ZH) is pending full editorial translation (EN: ${enPercentage}%, SR: ${srPercentage}%, DE: ${dePercentage}%, ES: ${esPercentage}%, HU: ${huPercentage}%, RU: ${ruPercentage}%, ZH: ${zhPercentage}%).`,
        severity: 'error'
      });
    }

    if (activePartnersCount === 0) {
      validationErrors.push({
        id: 'CURATED_GUIDE_NO_PARTNERS',
        title: 'Curated Visitor Guide Mode (0 Local Partners)',
        detail: 'Allowed for public activation. Partner-dependent concierge and booking services stay unavailable until eligible local partners are onboarded.',
        severity: 'warning'
      });
    }

    const isReleaseReady = Boolean(
      serverReadiness &&
        !serverReadiness.is_test_country &&
        serverReadiness.country_activation_ready === true
    );

    const overallScorePercentage = Math.round(
      (recCountPct * 0.3) +
      (mediaPct * 0.35) +
      (translationScorePercentage * 0.35)
    );

    const drillDown = calculateReleaseReadinessDrillDown(recommendations, partners, normalizedCountryCode);
    const categoryCounts: Record<DrillDownCategory, number> = {
      canonical_included: drillDown.filter(d => d.category === 'canonical_included').length,
      non_canonical_excluded: drillDown.filter(d => d.category === 'non_canonical_excluded').length,
      preventing_publication: drillDown.filter(d => d.category === 'preventing_publication').length,
      partner_not_ready: drillDown.filter(d => d.category === 'partner_not_ready').length,
      incomplete_translations: drillDown.filter(d => d.category === 'incomplete_translations').length,
      blocking_validation: drillDown.filter(d => d.category === 'blocking_validation').length,
      warnings: drillDown.filter(d => d.category === 'warnings').length,
      image_or_metadata: drillDown.filter(d => d.category === 'image_or_metadata').length,
    };

    return {
      overallScorePercentage,
      recommendationScorePercentage,
      partnerScorePercentage,
      translationScorePercentage,
      approvedRecsCount: serverReadiness ? serverReadiness.approved_distinct_media_count : approvedRecs.length,
      draftCandidatesCount: draftCandidates,
      activePartnersCount,
      pendingPartnersCount,
      translationCoverage,
      validationErrors,
      isReleaseReady,
      drillDown,
      categoryCounts
    };
  }

  // Serbia Canonical Baseline v2 path (preserved, upgraded to 7 canonical languages)
  const recommendationScorePercentage = localRecScorePercentage;
  const translationScorePercentage = localTranslationScorePercentage;

  const canonicalCount = scopedRecs.length;
  if (canonicalCount < 135) {
    validationErrors.push({
      id: 'CANONICAL_RECS_INCOMPLETE',
      title: 'Canonical 135 Dataset Incomplete',
      detail: `Only ${canonicalCount} of 135 canonical Serbia Baseline v2 recommendations reconciled in current view (Repository total: ${recommendations.length}).`,
      severity: 'error'
    });
  }

  if (srPercentage < 100 || dePercentage < 100 || esPercentage < 100 || huPercentage < 100 || ruPercentage < 100 || zhPercentage < 100) {
    validationErrors.push({
      id: 'LANGUAGES_BASELINE_INCOMPLETE',
      title: '7-Language Localization Incomplete',
      detail: `Approved 7-language standard (EN, SR, DE, ES, HU, RU, ZH) is pending full editorial translation (SR: ${srPercentage}%, DE: ${dePercentage}%, ES: ${esPercentage}%, HU: ${huPercentage}%, RU: ${ruPercentage}%, ZH: ${zhPercentage}%).`,
      severity: 'error'
    });
  }

  if (recommendationScorePercentage < 80) {
    validationErrors.push({
      id: 'REC_COMPLEATES_LOW',
      title: 'Recommendation Quality Score Low',
      detail: `Average recommendation completeness is ${recommendationScorePercentage}% (Minimum required: 80%).`,
      severity: 'warning'
    });
  }

  if (partnerScorePercentage < 75) {
    validationErrors.push({
      id: 'PARTNER_READINESS_LOW',
      title: 'Partner Readiness Score Low',
      detail: `Average partner readiness is ${partnerScorePercentage}% (Minimum required: 75%).`,
      severity: 'warning'
    });
  }

  if (activePartnersCount < 1) {
    validationErrors.push({
      id: 'NO_ACTIVE_PARTNER',
      title: 'No Active Routable Partners',
      detail: 'At least 1 active partner with Concierge Routing enabled is required for Serbia baseline release.',
      severity: 'error'
    });
  }

  const overallScorePercentage = Math.round(
    (recommendationScorePercentage * 0.4) +
    (partnerScorePercentage * 0.3) +
    (translationScorePercentage * 0.2) +
    (validationErrors.filter(e => e.severity === 'error').length === 0 ? 10 : 0)
  );

  const isReleaseReady = validationErrors.filter(e => e.severity === 'error').length === 0;

  const drillDown = calculateReleaseReadinessDrillDown(recommendations, partners, 'RS');

  const categoryCounts: Record<DrillDownCategory, number> = {
    canonical_included: drillDown.filter(d => d.category === 'canonical_included').length,
    non_canonical_excluded: drillDown.filter(d => d.category === 'non_canonical_excluded').length,
    preventing_publication: drillDown.filter(d => d.category === 'preventing_publication').length,
    partner_not_ready: drillDown.filter(d => d.category === 'partner_not_ready').length,
    incomplete_translations: drillDown.filter(d => d.category === 'incomplete_translations').length,
    blocking_validation: drillDown.filter(d => d.category === 'blocking_validation').length,
    warnings: drillDown.filter(d => d.category === 'warnings').length,
    image_or_metadata: drillDown.filter(d => d.category === 'image_or_metadata').length,
  };

  return {
    overallScorePercentage,
    recommendationScorePercentage,
    partnerScorePercentage,
    translationScorePercentage,
    approvedRecsCount: approvedRecs.length,
    draftCandidatesCount: draftCandidates,
    activePartnersCount,
    pendingPartnersCount,
    translationCoverage,
    validationErrors,
    isReleaseReady,
    drillDown,
    categoryCounts
  };
}

