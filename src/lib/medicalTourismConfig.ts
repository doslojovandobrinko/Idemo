/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO MEDICAL, AESTHETIC & CORRECTIVE TOURISM CONFIGURATION
 * Single Source of Truth for Medical subcategories, Independent Verified Clinic labeling,
 * Partner Passport Medical credentials sanitization, and recovery-aware Planner pairing.
 */

import type { Recommendation } from '../types';

export type MedicalSubcategoryId =
  | 'dental_smile'
  | 'aesthetic_dermatology'
  | 'corrective_surgery'
  | 'vision_ophthalmology'
  | 'diagnostics_rehab';

export type ClinicOnboardingStatus =
  | 'verified_partner'
  | 'idemo_onboarding_pending';

export type RecoveryPaceMode =
  | 'same_day_active'
  | 'gentle_calm'
  | 'indoor_uv_safe';

export interface MedicalClinicMetadata {
  subcategory: MedicalSubcategoryId;
  onboardingStatus: ClinicOnboardingStatus;
  recoveryPace: RecoveryPaceMode;
  typicalStay?: string;
  betweenAppointmentsHint?: Record<string, string>;
  accreditationSummary?: string;
  cityHub?: 'belgrade' | 'novi_sad' | 'subotica' | 'nis' | 'vrnjacka_banja' | 'zlatibor';
}

export interface MedicalCredentialsDraft {
  enabled: boolean;
  specialties: MedicalSubcategoryId[];
  ministryLicenseNumber: string;
  chamberRegistrationId: string;
  leadSpecialistName: string;
  accreditations: string[];
  internationalCoordinator: boolean;
  remotePreConsult: boolean;
  airportTransferSupport: boolean;
  recoveryStayCoordination: boolean;
  typicalStayDays: string;
  betweenAppointmentsNote: string;
  recoveryPace: RecoveryPaceMode;
  transparentFeeRangeConfirmed: boolean;
  clinicalBoundaryAttested: boolean;
}

export type MedicalVerificationStatus =
  | 'not_applicable'
  | 'pending_review'
  | 'verified'
  | 'suspended';

export interface MedicalSubcategoryMeta {
  id: MedicalSubcategoryId;
  categoryTag: string;
  labels: Record<string, string>;
}

export const MEDICAL_SUBCATEGORIES: MedicalSubcategoryMeta[] = [
  {
    id: 'dental_smile',
    categoryTag: 'Dental & Smile',
    labels: {
      en: 'Dental & Smile',
      sr: 'Stomatologija',
      es: 'Dental y Sonrisa',
      de: 'Zahnmedizin',
      ru: 'Стоматология',
      zh: '牙科与微笑修复',
    },
  },
  {
    id: 'aesthetic_dermatology',
    categoryTag: 'Aesthetic & Dermatology',
    labels: {
      en: 'Aesthetic & Skin',
      sr: 'Estetika i dermatologija',
      es: 'Estética y Piel',
      de: 'Ästhetik & Haut',
      ru: 'Эстетика и дерматология',
      zh: '医美与皮肤科',
    },
  },
  {
    id: 'corrective_surgery',
    categoryTag: 'Corrective & Plastic Surgery',
    labels: {
      en: 'Corrective & Surgery',
      sr: 'Korektivna hirurgija',
      es: 'Cirugía Correctiva',
      de: 'Korrektive Chirurgie',
      ru: 'Коррекционная хирургия',
      zh: '整形与矫正外科',
    },
  },
  {
    id: 'vision_ophthalmology',
    categoryTag: 'Vision & Ophthalmology',
    labels: {
      en: 'Vision & Eye Care',
      sr: 'Oftalmologija i vid',
      es: 'Visión y Oftalmología',
      de: 'Augenheilkunde',
      ru: 'Офтальмология',
      zh: '眼科与视力矫正',
    },
  },
  {
    id: 'diagnostics_rehab',
    categoryTag: 'Diagnostics, Orthopedics & Rehab',
    labels: {
      en: 'Diagnostics & Rehab',
      sr: 'Dijagnostika i oporavak',
      es: 'Diagnóstico y Rehab',
      de: 'Diagnostik & Reha',
      ru: 'Диагностика и рехаб',
      zh: '体检、骨科与康复',
    },
  },
];

export const MEDICAL_ACCREDITATION_OPTIONS = [
  'Ministry of Health Licensed',
  'Temos International',
  'ISO 9001',
  'ISAPS',
  'ISHRS',
  'ESCRS',
  'Serbian Medical Chamber',
  'Serbian Dental Chamber',
] as const;

export const ALLOWED_MEDICAL_SUBCATEGORY_IDS: ReadonlySet<string> = new Set(
  MEDICAL_SUBCATEGORIES.map((s) => s.id)
);

export const ALLOWED_RECOVERY_PACE_MODES: ReadonlySet<string> = new Set([
  'same_day_active',
  'gentle_calm',
  'indoor_uv_safe',
]);

export function createEmptyMedicalCredentials(): MedicalCredentialsDraft {
  return {
    enabled: false,
    specialties: [],
    ministryLicenseNumber: '',
    chamberRegistrationId: '',
    leadSpecialistName: '',
    accreditations: [],
    internationalCoordinator: false,
    remotePreConsult: false,
    airportTransferSupport: false,
    recoveryStayCoordination: false,
    typicalStayDays: '',
    betweenAppointmentsNote: '',
    recoveryPace: 'gentle_calm',
    transparentFeeRangeConfirmed: false,
    clinicalBoundaryAttested: false,
  };
}

const UNSAFE_PATTERN = /<script|javascript:|Bearer\s|sk_live_|AIzaSy|BEGIN PRIVATE KEY/i;

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, maxLen);
  if (UNSAFE_PATTERN.test(trimmed)) return '';
  return trimmed;
}

/**
 * Deterministic sanitizer for Partner Passport Medical Practice credentials.
 * Ensures clean types, bounded lengths, valid enum values, and zero unsafe strings.
 */
export function sanitizeMedicalCredentials(raw: unknown): MedicalCredentialsDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const enabled = Boolean(obj.enabled);

  const specialties = Array.isArray(obj.specialties)
    ? Array.from(
        new Set(
          obj.specialties
            .map((s) => String(s || '').trim())
            .filter((s): s is MedicalSubcategoryId => ALLOWED_MEDICAL_SUBCATEGORY_IDS.has(s))
        )
      ).slice(0, 5)
    : [];

  const accreditations = Array.isArray(obj.accreditations)
    ? Array.from(
        new Set(
          obj.accreditations
            .map((a) => cleanText(a, 80))
            .filter(Boolean)
        )
      ).slice(0, 10)
    : [];

  const rawPace = String(obj.recoveryPace || 'gentle_calm').trim();
  const recoveryPace: RecoveryPaceMode = ALLOWED_RECOVERY_PACE_MODES.has(rawPace)
    ? (rawPace as RecoveryPaceMode)
    : 'gentle_calm';

  const result: MedicalCredentialsDraft = {
    enabled,
    specialties,
    ministryLicenseNumber: cleanText(obj.ministryLicenseNumber, 80),
    chamberRegistrationId: cleanText(obj.chamberRegistrationId, 80),
    leadSpecialistName: cleanText(obj.leadSpecialistName, 120),
    accreditations,
    internationalCoordinator: Boolean(obj.internationalCoordinator),
    remotePreConsult: Boolean(obj.remotePreConsult),
    airportTransferSupport: Boolean(obj.airportTransferSupport),
    recoveryStayCoordination: Boolean(obj.recoveryStayCoordination),
    typicalStayDays: cleanText(obj.typicalStayDays, 60),
    betweenAppointmentsNote: cleanText(obj.betweenAppointmentsNote, 400),
    recoveryPace,
    transparentFeeRangeConfirmed: Boolean(obj.transparentFeeRangeConfirmed),
    clinicalBoundaryAttested: Boolean(obj.clinicalBoundaryAttested),
  };

  // If disabled and completely blank, return null so non-medical partners stay lightweight
  const hasAnyContent =
    result.enabled ||
    result.specialties.length > 0 ||
    Boolean(result.ministryLicenseNumber) ||
    Boolean(result.chamberRegistrationId) ||
    Boolean(result.leadSpecialistName);

  return hasAnyContent ? result : null;
}

export function getMedicalSubcategoryLabel(
  id: MedicalSubcategoryId | 'all',
  language: string
): string {
  const lang = String(language || 'en').toLowerCase();
  if (id === 'all') {
    const allLabels: Record<string, string> = {
      en: 'All Medical',
      sr: 'Sve medicinske',
      es: 'Todo Médico',
      de: 'Alle Medizin',
      ru: 'Вся медицина',
      zh: '全部医疗项目',
    };
    return allLabels[lang] || allLabels.en;
  }
  const found = MEDICAL_SUBCATEGORIES.find((s) => s.id === id);
  return found ? found.labels[lang] || found.labels.en : id;
}

/**
 * Classifies any Medical recommendation (new clinical candidates or legacy entries)
 * into one of the 5 canonical Medical subcategories.
 */
export function resolveMedicalSubcategory(
  rec: Partial<Recommendation>
): MedicalSubcategoryId | null {
  const meta = (rec as Recommendation).medicalClinic;
  if (meta?.subcategory && ALLOWED_MEDICAL_SUBCATEGORY_IDS.has(meta.subcategory)) {
    return meta.subcategory;
  }

  const catRaw = String(rec.category || '').toLowerCase();
  const cats = Array.isArray(rec.categories) ? rec.categories.map((c) => c.toLowerCase()) : [];
  if (!catRaw.includes('medical') && !cats.some((c) => c.includes('medical'))) {
    return null;
  }

  const haystack = `${rec.title || ''} ${rec.shortDescription || ''} ${cats.join(' ')}`.toLowerCase();
  if (haystack.includes('dental') || haystack.includes('implant') || haystack.includes('stomatolog') || haystack.includes('smile')) {
    return 'dental_smile';
  }
  if (haystack.includes('eye') || haystack.includes('ophthalm') || haystack.includes('lasik') || haystack.includes('vision') || haystack.includes('oftalm')) {
    return 'vision_ophthalmology';
  }
  if (haystack.includes('plastic') || haystack.includes('rhinoplasty') || haystack.includes('hair') || haystack.includes('fue') || haystack.includes('corrective') || haystack.includes('surgical') || haystack.includes('coli')) {
    return 'corrective_surgery';
  }
  if (haystack.includes('dermatolog') || haystack.includes('aesthetic') || haystack.includes('laser skin') || haystack.includes('regenerative') || haystack.includes('kozarev') || haystack.includes('head spa')) {
    return 'aesthetic_dermatology';
  }
  return 'diagnostics_rehab';
}

export interface MedicalLocalizedCopy {
  compactPendingBadge: string;
  fullPendingBadge: string;
  verifiedPartnerBadge: string;
  onboardingNoticeBody: string;
  nonEmergencyTitle: string;
  nonEmergencyBody: string;
  betweenAppointmentsTitle: string;
  betweenAppointmentsSubtitle: string;
  betweenAppointmentsCta: string;
  recoveryBannerGentle: string;
  recoveryBannerIndoorUv: string;
  recoveryBannerClear: string;
}

const MEDICAL_COPY: Record<string, MedicalLocalizedCopy> = {
  en: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: 'Independent Verified Clinic · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'Verified IDEMO Medical Partner',
    onboardingNoticeBody:
      'Editorially vetted independent practice in Serbia. Direct IDEMO concierge routing activates once this clinic completes Partner Passport onboarding. You may contact the clinic directly using the details below.',
    nonEmergencyTitle: 'Non-Emergency Orientation Notice',
    nonEmergencyBody:
      'IDEMO curates verified practices and coordinates travel and calm recovery plans only — never clinical diagnosis, treatment advice, or emergency care. For urgent medical assistance in Serbia, dial 194 or 112.',
    betweenAppointmentsTitle: 'Free hours between appointments?',
    betweenAppointmentsSubtitle:
      'Pair your clinic visit with gentle, nearby recommendations tailored to a calm recovery pace.',
    betweenAppointmentsCta: 'Explore calm plans nearby',
    recoveryBannerGentle: 'Calm recovery pace near {origin}',
    recoveryBannerIndoorUv: 'Indoor & sun-protected plans near {origin}',
    recoveryBannerClear: 'Reset',
  },
  sr: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: 'Nezavisna verifikovana klinika · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'Verifikovani IDEMO medicinski partner',
    onboardingNoticeBody:
      'Urednički proverena nezavisna ustanova u Srbiji. Direktno IDEMO rutiranje upita aktivira se po završetku partnerskog onboardinga. Kliniku možete kontaktirati direktno putem podataka ispod.',
    nonEmergencyTitle: 'Napomena za ne-hitnu orijentaciju',
    nonEmergencyBody:
      'IDEMO pruža proverenu orijentaciju i planiranje mirnog boravka i oporavka — nikada medicinske dijagnoze, terapije ili hitne intervencije. Za hitnu pomoć u Srbiji pozovite 194 ili 112.',
    betweenAppointmentsTitle: 'Slobodno vreme između termina?',
    betweenAppointmentsSubtitle:
      'Povežite posetu klinici sa mirnim preporukama u blizini, prilagođenim laganom tempu oporavka.',
    betweenAppointmentsCta: 'Otkrij mirne planove u blizini',
    recoveryBannerGentle: 'Miran tempo oporavka blizu: {origin}',
    recoveryBannerIndoorUv: 'Unutrašnji i zaštićeni planovi blizu: {origin}',
    recoveryBannerClear: 'Poništi',
  },
  es: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: 'Clínica Independiente Verificada · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'Socio Médico Verificado de IDEMO',
    onboardingNoticeBody:
      'Clínica independiente revisada editorialmente en Serbia. La coordinación directa de IDEMO se activará al completar su incorporación como socio. Puede contactar directamente con la clínica abajo.',
    nonEmergencyTitle: 'Aviso de Orientación No Urgente',
    nonEmergencyBody:
      'IDEMO ofrece orientación verificada y planificación de recuperación tranquila, nunca diagnóstico médico ni atención de urgencias. En caso de emergencia en Serbia, llame al 194 o 112.',
    betweenAppointmentsTitle: '¿Horas libres entre citas?',
    betweenAppointmentsSubtitle:
      'Combine su visita clínica con recomendaciones tranquilas cercanas adaptadas a un ritmo de recuperación.',
    betweenAppointmentsCta: 'Ver planes tranquilos cerca',
    recoveryBannerGentle: 'Ritmo tranquilo cerca de {origin}',
    recoveryBannerIndoorUv: 'Planes interiores protegidos del sol cerca de {origin}',
    recoveryBannerClear: 'Restablecer',
  },
  de: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: 'Unabhängig geprüfte Klinik · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'Verifizierter IDEMO Medizin-Partner',
    onboardingNoticeBody:
      'Redaktionell geprüfte unabhängige Praxis in Serbien. Direkte IDEMO-Concierge-Vermittlung startet nach Abschluss des Partner-Onboardings. Sie können die Klinik unten direkt kontaktieren.',
    nonEmergencyTitle: 'Hinweis zur Nicht-Notfall-Orientierung',
    nonEmergencyBody:
      'IDEMO bietet kuratierte Orientierung und ruhige Erholungsplanung — niemals medizinische Diagnose oder Notfallversorgung. Bei medizinischen Notfällen in Serbien wählen Sie 194 oder 112.',
    betweenAppointmentsTitle: 'Freie Stunden zwischen Terminen?',
    betweenAppointmentsSubtitle:
      'Verbinden Sie Ihren Klinikbesuch mit ruhigen Empfehlungen in der Nähe für eine entspannte Erholung.',
    betweenAppointmentsCta: 'Ruhige Pläne in der Nähe entdecken',
    recoveryBannerGentle: 'Ruhiges Erholungstempo nahe {origin}',
    recoveryBannerIndoorUv: 'Innen- & sonnengeschützte Pläne nahe {origin}',
    recoveryBannerClear: 'Zurücksetzen',
  },
  ru: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: 'Независимая проверенная клиника · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'Проверенный медицинский партнёр IDEMO',
    onboardingNoticeBody:
      'Редакционно проверенная независимая клиника в Сербии. Прямой консьерж-маршрут IDEMO откроется после завершения подключения партнёра. Вы можете связаться с клиникой напрямую ниже.',
    nonEmergencyTitle: 'Уведомление о неэкстренной ориентации',
    nonEmergencyBody:
      'IDEMO предлагает проверенную ориентацию и спокойные планы отдыха, но не ставит диагнозы и не оказывает экстренную помощь. В экстренном случае в Сербии звоните 194 или 112.',
    betweenAppointmentsTitle: 'Свободное время между приёмами?',
    betweenAppointmentsSubtitle:
      'Совместите визит в клинику со спокойными рекомендациями поблизости в комфортном ритме восстановления.',
    betweenAppointmentsCta: 'Спокойные планы поблизости',
    recoveryBannerGentle: 'Спокойный ритм рядом с {origin}',
    recoveryBannerIndoorUv: 'Крытые планы без солнца рядом с {origin}',
    recoveryBannerClear: 'Сбросить',
  },
  zh: {
    compactPendingBadge: 'IDEMO Onboarding Pending',
    fullPendingBadge: '独立核验诊所 · IDEMO Onboarding Pending',
    verifiedPartnerBadge: 'IDEMO 认证医疗合作伙伴',
    onboardingNoticeBody:
      '经编辑团队核验的塞尔维亚独立医疗机构。待该诊所完成 IDEMO 合作伙伴入驻流程后，将开通直连礼宾预约。您可通过下方信息直接联系诊所。',
    nonEmergencyTitle: '非紧急导览声明',
    nonEmergencyBody:
      'IDEMO 仅提供机构信息导览及轻松康养行程建议，不提供临床诊断、治疗意见或急救服务。塞尔维亚医疗急救请拨打 194 或 112。',
    betweenAppointmentsTitle: '复诊间隙有空闲时间？',
    betweenAppointmentsSubtitle:
      '将诊所行程与附近轻松、适合恢复节奏的精选去处自然衔接。',
    betweenAppointmentsCta: '探索附近轻松行程',
    recoveryBannerGentle: '{origin} 附近的轻松恢复行程',
    recoveryBannerIndoorUv: '{origin} 附近的室内避晒行程',
    recoveryBannerClear: '重置',
  },
};

export function getMedicalLocalizedCopy(language: string): MedicalLocalizedCopy {
  const lang = String(language || 'en').toLowerCase();
  return MEDICAL_COPY[lang] || MEDICAL_COPY.en;
}
