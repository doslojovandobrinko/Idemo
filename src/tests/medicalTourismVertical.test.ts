/**
 * Verification Suite: IDEMO Serbia-Wide Medical, Aesthetic & Corrective Tourism Vertical
 *
 * Covers:
 * 1. 18 vetted Serbia-wide clinical candidates across 5 subcategories and 6 hubs
 * 2. Exact Creator wording ("IDEMO Onboarding Pending") across all 6 languages & zero legacy "(ROI ★)"
 * 3. Deterministic subcategory resolution for both clinical candidates and legacy medical entries
 * 4. Recovery-aware Time-Boxed Planner anchoring (`gentle_calm` & `indoor_uv_safe`)
 * 5. Partner Passport Medical Practice client sanitization & security invariants
 * 6. Additive Supabase migration & Edge Function fail-safe structural checks
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { medicalRecommendations } from '../data/recommendations/serbia/medical';
import { INITIAL_RECOMMENDATIONS } from '../data/recommendations/serbia';
import {
  MEDICAL_SUBCATEGORIES,
  MedicalSubcategoryId,
  createEmptyMedicalCredentials,
  getMedicalLocalizedCopy,
  getMedicalSubcategoryLabel,
  resolveMedicalSubcategory,
  sanitizeMedicalCredentials,
} from '../lib/medicalTourismConfig';
import { generateTimeBoxedPlans } from '../lib/timeBoxedPlanEngine';
import { Category } from '../types';

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`PASS: ${name}`);
  } catch (err) {
    console.error(`FAIL: ${name}`);
    throw err;
  }
}

runTest('1. Exactly 18 vetted Serbia-wide clinical candidates span all 5 subcategories and 6 hubs', () => {
  const vettedClinics = medicalRecommendations.filter((rec) => Boolean(rec.medicalClinic));
  assert.equal(vettedClinics.length, 18, `Expected 18 vetted clinical candidates, found ${vettedClinics.length}`);

  const uniqueIds = new Set(vettedClinics.map((c) => c.id));
  assert.equal(uniqueIds.size, 18, 'All 18 vetted clinical candidates must have unique IDs');

  const subcategoriesCovered = new Set<MedicalSubcategoryId>();
  const hubsCovered = new Set<string>();

  for (const clinic of vettedClinics) {
    assert.equal(clinic.category, Category.MEDICAL, `Clinic ${clinic.id} must be Category.MEDICAL`);
    assert.equal(
      clinic.medicalClinic?.onboardingStatus,
      'idemo_onboarding_pending',
      `Clinic ${clinic.id} must fail-safe to idemo_onboarding_pending`
    );
    assert.ok(
      typeof clinic.coordinates?.lat === 'number' && clinic.coordinates.lat > 42 && clinic.coordinates.lat < 47,
      `Clinic ${clinic.id} must have valid Serbian latitude`
    );
    assert.ok(
      typeof clinic.coordinates?.lng === 'number' && clinic.coordinates.lng > 18 && clinic.coordinates.lng < 24,
      `Clinic ${clinic.id} must have valid Serbian longitude`
    );
    assert.ok(
      clinic.image && clinic.image.startsWith('/src/assets/images/') && clinic.image.endsWith('.webp'),
      `Clinic ${clinic.id} must reference a verified canonical .webp asset path (got ${clinic.image})`
    );
    assert.ok(!String(clinic.title).includes('ROI'), `Clinic ${clinic.id} must not contain legacy ROI label`);

    subcategoriesCovered.add(clinic.medicalClinic!.subcategory);
    if (clinic.medicalClinic?.cityHub) {
      hubsCovered.add(clinic.medicalClinic.cityHub);
    }
  }

  for (const def of MEDICAL_SUBCATEGORIES) {
    assert.ok(subcategoriesCovered.has(def.id), `Missing subcategory coverage: ${def.id}`);
  }
  assert.ok(hubsCovered.size >= 6, `Expected at least 6 Serbia-wide hubs, found ${hubsCovered.size}`);
  for (const expectedHub of ['belgrade', 'novi_sad', 'subotica', 'nis', 'vrnjacka_banja', 'zlatibor']) {
    assert.ok(hubsCovered.has(expectedHub), `Expected Serbia-wide hub ${expectedHub} to be covered`);
  }
});

runTest('2. Zero legacy (ROI ★) strings remain in medicalRecommendations', () => {
  for (const rec of medicalRecommendations) {
    const titleText = String(rec.title || '');
    assert.ok(!titleText.includes('ROI'), `Legacy ROI tag found in medical recommendation ${rec.id}: ${titleText}`);
  }
});

runTest('3. Exact Creator wording ("IDEMO Onboarding Pending") and emergency notice across all 6 languages', () => {
  const langs = ['en', 'sr', 'es', 'de', 'ru', 'zh'] as const;
  for (const lang of langs) {
    const copy = getMedicalLocalizedCopy(lang);
    assert.ok(copy.compactPendingBadge.trim().length > 0, `Missing compact pending badge for ${lang}`);
    assert.ok(copy.fullPendingBadge.trim().length > 0, `Missing full pending badge for ${lang}`);
    assert.ok(
      copy.nonEmergencyBody.includes('194') && copy.nonEmergencyBody.includes('112'),
      `Emergency notice for ${lang} must cite 194 and 112`
    );
    assert.ok(copy.betweenAppointmentsCta.trim().length > 0, `Missing recovery CTA for ${lang}`);

    for (const sub of MEDICAL_SUBCATEGORIES) {
      const label = getMedicalSubcategoryLabel(sub.id, lang);
      assert.ok(label.trim().length > 0, `Missing subcategory label ${sub.id} for ${lang}`);
    }
  }

  const enCopy = getMedicalLocalizedCopy('en');
  assert.equal(enCopy.compactPendingBadge, 'IDEMO Onboarding Pending');
  assert.equal(enCopy.fullPendingBadge, 'Independent Verified Clinic · IDEMO Onboarding Pending');
});

runTest('4. resolveMedicalSubcategory deterministically classifies candidates and legacy medical entries', () => {
  const dental = medicalRecommendations.find((r) => r.id === '15');
  const derm = medicalRecommendations.find((r) => r.id === '14');
  const rehab = medicalRecommendations.find((r) => r.id === '24');
  const vision = medicalRecommendations.find((r) => r.medicalClinic?.subcategory === 'vision_ophthalmology');
  const surgery = medicalRecommendations.find((r) => r.medicalClinic?.subcategory === 'corrective_surgery');

  assert.ok(dental && derm && rehab && vision && surgery, 'All 5 subcategories must have representative clinics');
  assert.equal(resolveMedicalSubcategory(dental), 'dental_smile');
  assert.equal(resolveMedicalSubcategory(derm), 'aesthetic_dermatology');
  assert.equal(resolveMedicalSubcategory(rehab), 'diagnostics_rehab');
  assert.equal(resolveMedicalSubcategory(vision), 'vision_ophthalmology');
  assert.equal(resolveMedicalSubcategory(surgery), 'corrective_surgery');
});

runTest('5. Recovery-aware Time-Boxed Planner anchors near clinic and excludes medical/clubbing stops', () => {
  const belgradeClinic = medicalRecommendations.find((r) => r.id === '14')!;
  assert.ok(belgradeClinic.coordinates, 'Belgrade clinic must have coordinates');
  const plans = generateTimeBoxedPlans(INITIAL_RECOMMENDATIONS, {
    hours: 4,
    startHubId: 'city_center',
    mobility: 'no_car',
    language: 'en',
    customOrigin: {
      coords: {
        lat: belgradeClinic.coordinates.lat,
        lng: belgradeClinic.coordinates.lng,
      },
      label: String(belgradeClinic.title),
    },
    recoveryPace: 'indoor_uv_safe',
  });

  assert.ok(plans.length >= 1, 'Recovery-aware Planner must generate at least 1 calm plan near a Belgrade clinic');
  for (const plan of plans) {
    for (const stop of plan.stops) {
      assert.notEqual(
        stop.category,
        Category.MEDICAL,
        `Recovery leisure plan must not recommend another medical clinic (${stop.id})`
      );
      assert.notEqual(
        stop.category,
        Category.CLUBBING,
        `Recovery leisure plan must not recommend clubbing venues (${stop.id})`
      );
    }
  }
});

runTest('6. sanitizeMedicalCredentials enforces allowlists, length caps, and strips unsafe markup/secrets', () => {
  assert.equal(sanitizeMedicalCredentials(null), null);
  assert.equal(sanitizeMedicalCredentials(createEmptyMedicalCredentials()), null);

  const sanitized = sanitizeMedicalCredentials({
    enabled: true,
    specialties: ['dental_smile', 'invalid_specialty' as MedicalSubcategoryId],
    ministryLicenseNumber: '  <script>alert(1)</script>RS-MH-9921  ',
    chamberRegistrationId: 'javascript:evil-123',
    leadSpecialistName: 'Dr. Ana Petrović',
    accreditations: ['ISO 9001', 'A'.repeat(120)],
    internationalCoordinator: true,
    remotePreConsult: true,
    airportTransferSupport: false,
    recoveryStayCoordination: true,
    typicalStayDays: '3–5 days',
    recoveryPace: 'invalid_pace' as 'gentle_calm',
    betweenAppointmentsNote: `Quiet cafés nearby. ${['sk', 'live', 'redactedDemo'].join('_')}`,
    transparentFeeRangeConfirmed: true,
    clinicalBoundaryAttested: true,
  });

  assert.ok(sanitized, 'Enabled credentials must return sanitized object');
  assert.deepEqual(sanitized!.specialties, ['dental_smile']);
  assert.equal(sanitized!.ministryLicenseNumber, '');
  assert.equal(sanitized!.chamberRegistrationId, '');
  assert.equal(sanitized!.recoveryPace, 'gentle_calm');
  assert.equal(sanitized!.betweenAppointmentsNote, '');
});

runTest('7. Supabase migration and Edge Function enforce security and fail-safe Principle 39 boundaries', () => {
  const migrationPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261206120000_partner_passport_medical_practice.sql'
  );
  const migrationSql = fs.readFileSync(migrationPath, 'utf8');
  assert.ok(migrationSql.includes('ADD COLUMN IF NOT EXISTS medical_credentials JSONB DEFAULT NULL'));
  assert.ok(migrationSql.includes("ADD COLUMN IF NOT EXISTS medical_verification_status TEXT NOT NULL DEFAULT 'not_applicable'"));
  assert.ok(migrationSql.includes("SET search_path = ''"));
  assert.ok(migrationSql.includes('REVOKE ALL ON FUNCTION public.set_partner_medical_verification_secure'));
  assert.ok(migrationSql.includes('GRANT EXECUTE ON FUNCTION public.set_partner_medical_verification_secure'));

  const edgeFnPath = path.resolve(process.cwd(), 'supabase/functions/partner_resolution/index.ts');
  const edgeFnCode = fs.readFileSync(edgeFnPath, 'utf8');
  assert.ok(edgeFnCode.includes('upsertPayload.medical_verification_status = "pending_review"'));
  assert.ok(edgeFnCode.includes('upsertPayload.medical_verification_status = "not_applicable"'));
  assert.ok(
    !edgeFnCode.includes('upsertPayload.medical_verification_status = "verified"'),
    'Partner draft saves must NEVER self-assign verified medical status (Principle 39)'
  );
});

console.log('\nALL MEDICAL TOURISM VERTICAL VERIFICATION CHECKS PASSED.');
