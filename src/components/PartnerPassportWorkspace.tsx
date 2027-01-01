/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  AlertCircle,
  Building2,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileBadge,
  Handshake,
  MapPin,
  Sparkles,
  Stethoscope,
  Store,
  Tag,
  User,
} from 'lucide-react';
import { getCountryPartnerMetaStrict, type CountryId } from '../config/countries';
import {
  CANONICAL_REGION_IDS,
  TRANSPORT_CAPACITY_CATEGORIES,
  getCanonicalRegionIdsForCountry,
  getPartnerTaxSpec,
  offersTransport,
  resolveEffectiveTransportCapacities,
  sanitizePartnerTaxInput,
  sanitizeServiceCoverageRegions,
  sanitizeTransportArrangement,
  sanitizeTransportCapacities,
  shouldShowTransportCapacityField,
  validatePartnerTaxId,
  type CanonicalRegionId,
  type ServiceCoverageScope,
  type TransportArrangement,
  type TransportCapacityCategory,
} from '../lib/partnerPassportConfig';
import {
  buildMadeInSerbiaSummary,
  buildPartnerPassportOverviewSummaries,
  localizeLanguageName,
} from '../lib/partnerPassportSummary';
import {
  MEDICAL_ACCREDITATION_OPTIONS,
  MEDICAL_SUBCATEGORIES,
  getMedicalSubcategoryLabel,
  type MedicalCredentialsDraft,
  type MedicalVerificationStatus,
  type RecoveryPaceMode,
} from '../lib/medicalTourismConfig';
import type { MadeInSerbiaV1Role } from '../lib/madeInSerbiaConfig';
import { PartnerMadeInSerbiaSection } from './PartnerMadeInSerbiaSection';
import {
  type HospitalityProfileDraft,
  type HospitalityVerificationStatus,
  getPrivateEscapesCopy,
  normalizeSupportedLang,
} from '../lib/privateEscapesConfig';
import { HospitalityPassportEditorSection } from './HospitalityPassportEditorSection';
import {
  evaluatePassportReadiness,
  type AuthoritativeSaveSubmitState,
  type PassportMissingFieldKey,
} from '../lib/partnerOnboardingState';
import { getPartnerOnboardingCopy } from './partnerAtelier/atelierCopy';
import { PartnerSageHelpButton } from './partnerAtelier/PartnerOnboardingGuideModal';

interface PassportEditorCopy {
  selectedCount: string;
  submittedProposals: string;
  demoAccount: string;
  portfolioCompleteness: string;
  editorialNote: string;
  editorialReviewStatus: string;
  editorialFeedback: string;
  partnerType: string;
  individualTitle: string;
  individualSub: string;
  orgTitle: string;
  orgSub: string;
  professionalIntro: string;
  words: string;
  introPlaceholder: string;
  portraitPhoto: string;
  photoAttached: string;
  noPhotoYet: string;
  photoHelper: string;
  changePhoto: string;
  choosePhoto: string;
  removePhoto: string;
  photoConsent: string;
  directContactHint: string;
  phoneNumber: string;
  emailAddress: string;
  guideLicenceId: string;
  orgWebsite: string;
  minNotice: string;
  noticeSameDay: string;
  notice24h: string;
  notice48h: string;
  languagesOffered: string;
  nationwideAllOf: (countryId: CountryId | undefined) => string;
  taxLabel: (countryId: CountryId | undefined) => string;
  taxValid: (countryId: CountryId | undefined) => string;
  taxInvalid: (countryId: CountryId | undefined) => string;
}

const COUNTRY_NAME_BY_LANG: Record<string, Record<string, string>> = {
  en: { serbia: 'Serbia', montenegro: 'Montenegro', croatia: 'Croatia', hungary: 'Hungary', turkey: 'Turkey', spain: 'Spain', greece: 'Greece', italy: 'Italy' },
  sr: { serbia: 'Srbija', montenegro: 'Crna Gora', croatia: 'Hrvatska', hungary: 'Mađarska', turkey: 'Turska', spain: 'Španija', greece: 'Grčka', italy: 'Italija' },
  de: { serbia: 'Serbien', montenegro: 'Montenegro', croatia: 'Kroatien', hungary: 'Ungarn', turkey: 'Türkei', spain: 'Spanien', greece: 'Griechenland', italy: 'Italien' },
  es: { serbia: 'Serbia', montenegro: 'Montenegro', croatia: 'Croacia', hungary: 'Hungría', turkey: 'Turquía', spain: 'España', greece: 'Grecia', italy: 'Italia' },
  hu: { serbia: 'Szerbia', montenegro: 'Montenegró', croatia: 'Horvátország', hungary: 'Magyarország', turkey: 'Törökország', spain: 'Spanyolország', greece: 'Görögország', italy: 'Olaszország' },
  ru: { serbia: 'Сербия', montenegro: 'Черногория', croatia: 'Хорватия', hungary: 'Венгрия', turkey: 'Турция', spain: 'Испания', greece: 'Греция', italy: 'Италия' },
  zh: { serbia: '塞尔维亚', montenegro: '黑山', croatia: '克罗地亚', hungary: '匈牙利', turkey: '土耳其', spain: '西班牙', greece: '希腊', italy: '意大利' },
};

function makeNationwideLabel(lang: string, countryId: CountryId | undefined): string {
  const c: CountryId = countryId || 'serbia';
  const name = (COUNTRY_NAME_BY_LANG[lang] || COUNTRY_NAME_BY_LANG.en)[c] || c;
  switch (lang) {
    case 'sr':
      return c === 'croatia'
        ? 'Cijela Hrvatska'
        : c === 'montenegro'
          ? 'Cijela Crna Gora'
          : c === 'hungary'
            ? 'Cela Mađarska'
            : c === 'turkey'
              ? 'Cela Turska'
              : c === 'spain'
                ? 'Cela Španija'
                : c === 'greece'
                  ? 'Cela Grčka'
                  : c === 'italy'
                    ? 'Cela Italija'
                    : 'Cela Srbija';
    case 'de':
      return c === 'turkey' ? 'Gesamte Türkei' : `Ganz ${name}`;
    case 'es':
      return c === 'turkey' || c === 'spain' || c === 'greece' || c === 'italy' ? `Toda ${name}` : `Todo ${name}`;
    case 'hu':
      return `Egész ${name}`;
    case 'ru':
      return c === 'serbia'
        ? 'Вся Сербия'
        : c === 'montenegro'
          ? 'Вся Черногория'
          : c === 'croatia'
            ? 'Вся Хорватия'
            : c === 'hungary'
              ? 'Вся Венгрия'
              : c === 'turkey'
                ? 'Вся Турция'
                : c === 'spain'
                  ? 'Вся Испания'
                  : c === 'greece'
                    ? 'Вся Греция'
                    : c === 'italy'
                      ? 'Вся Италия'
                      : `Вся ${name}`;
    case 'zh':
      return `${name}全境`;
    default:
      return `All of ${name}`;
  }
}

function makeTaxStrings(lang: string, countryId: CountryId | undefined): { label: string; valid: string; invalid: string } {
  const spec = getPartnerTaxSpec(countryId);
  const taxCode = spec.taxCode;
  const digits = spec.digitsHint;
  const isAlnum = spec.alphanumeric;
  switch (lang) {
    case 'sr': {
      const unit = isAlnum ? 'znakova' : countryId === 'croatia' ? 'znamenki' : 'cifara';
      const hint = digits === '8/11' ? '8 ili 11' : digits;
      return {
        label: `${taxCode} (${hint} ${unit})`,
        valid: countryId === 'croatia' ? '✓ Valjan OIB' : `✓ Validan ${taxCode}`,
        invalid: countryId === 'croatia' ? `Unesite točno ${hint} ${unit}` : `Unesite ${hint} ${unit}`,
      };
    }
    case 'de': {
      const unit = isAlnum ? 'Zeichen' : 'Ziffern';
      return {
        label: `${taxCode} / Steuernummer (${digits} ${unit})`,
        valid: `✓ Gültige ${taxCode}`,
        invalid: `Bitte ${digits} ${unit} eingeben`,
      };
    }
    case 'es': {
      const unit = isAlnum ? 'caracteres' : 'dígitos';
      return {
        label: taxCode.includes('NIF') ? `${taxCode} (${digits} ${unit})` : `${taxCode} / NIF (${digits} ${unit})`,
        valid: `✓ ${taxCode} válido`,
        invalid: `Introduzca ${digits} ${unit}`,
      };
    }
    case 'hu': {
      const unit = isAlnum ? 'karakter' : 'számjegy';
      const unitAcc = isAlnum ? 'karaktert' : 'számjegyet';
      return {
        label: taxCode === 'Adószám' ? `${taxCode} (${digits} ${unit})` : `${taxCode} / Adószám (${digits} ${unit})`,
        valid: `✓ Érvényes ${taxCode}`,
        invalid: `Adjon meg ${digits} ${unitAcc}`,
      };
    }
    case 'ru': {
      const unit = isAlnum ? 'символов' : 'цифр';
      return {
        label: `${taxCode} / Налоговый номер (${digits} ${unit})`,
        valid: `✓ Верный ${taxCode}`,
        invalid: `Введите ${digits} ${unit}`,
      };
    }
    case 'zh': {
      const unit = isAlnum ? '位字符' : '位数字';
      return {
        label: `${taxCode} / 税号（${digits} ${unit}）`,
        valid: `✓ ${taxCode} 有效`,
        invalid: `请输入 ${digits} ${unit}`,
      };
    }
    default: {
      const unit = isAlnum ? 'characters' : 'digits';
      const hint = digits === '8/11' ? '8 or 11' : digits;
      return {
        label: taxCode === 'Tax ID' ? `Tax ID (${hint} ${unit})` : `${taxCode} / Tax ID (${hint} ${unit})`,
        valid: `✓ Valid ${taxCode}`,
        invalid: `Enter ${hint} ${unit}`,
      };
    }
  }
}

const PASSPORT_EDITOR_COPY: Record<string, Omit<PassportEditorCopy, 'nationwideAllOf' | 'taxLabel' | 'taxValid' | 'taxInvalid'>> = {
  en: {
    selectedCount: 'selected',
    submittedProposals: 'submitted proposals',
    demoAccount: 'Demo account',
    portfolioCompleteness: 'Portfolio completeness',
    editorialNote: 'Editorial note:',
    editorialReviewStatus: 'Editorial review status',
    editorialFeedback: 'Editorial feedback:',
    partnerType: 'Partner type',
    individualTitle: 'Individual specialist',
    individualSub: 'Licensed guide / specialist',
    orgTitle: 'Agency / organisation',
    orgSub: 'Registered agency or carrier',
    professionalIntro: 'Professional introduction',
    words: 'words',
    introPlaceholder: 'Write a clear introduction covering your experience, regional knowledge, and hosting approach...',
    portraitPhoto: 'Portrait photo',
    photoAttached: 'Photo attached',
    noPhotoYet: 'No photo yet',
    photoHelper: 'Shown to travelers alongside your introduction once you respond to an inquiry.',
    changePhoto: 'Change photo',
    choosePhoto: 'Choose photo',
    removePhoto: 'Remove',
    photoConsent: 'I consent to IDEMO processing and displaying my profile photo to verified travelers as part of my partner introduction.',
    directContactHint: 'Direct contact details are saved as a draft for IDEMO review and shared with travelers only after mutual confirmation.',
    phoneNumber: 'Phone number',
    emailAddress: 'Email address',
    guideLicenceId: 'Tourist guide official licence ID',
    orgWebsite: 'Agency / organisation website',
    minNotice: 'Minimum advance notice',
    noticeSameDay: 'Same day',
    notice24h: '24 hours',
    notice48h: '48+ hours',
    languagesOffered: 'Languages offered',
  },
  sr: {
    selectedCount: 'odabrano',
    submittedProposals: 'poslatih predloga',
    demoAccount: 'Demo nalog',
    portfolioCompleteness: 'Popunjenost portfolija',
    editorialNote: 'Napomena urednika:',
    editorialReviewStatus: 'Status uredničkog pregleda',
    editorialFeedback: 'Napomena urednika:',
    partnerType: 'Tip partnera',
    individualTitle: 'Fizičko lice (vodič)',
    individualSub: 'Licencirani turistički vodič',
    orgTitle: 'Agencija / organizacija',
    orgSub: 'Registrovana agencija ili prevoznik',
    professionalIntro: 'Profesionalno predstavljanje',
    words: 'reči',
    introPlaceholder: 'Napišite kratko, jasno predstavljanje vašeg iskustva, oblasti rada i pristupa gostima...',
    portraitPhoto: 'Fotografija profila',
    photoAttached: 'Fotografija aktivna',
    noPhotoYet: 'Nema fotografije',
    photoHelper: 'Prikazuje se putniku uz vaše predstavljanje nakon što odgovorite na upit.',
    changePhoto: 'Promenite fotografiju',
    choosePhoto: 'Izaberite fotografiju',
    removePhoto: 'Uklonite',
    photoConsent: 'Dajem saglasnost da IDEMO obradi i prikaže moju profilnu fotografiju verifikovanim putnicima u okviru predstavljanja partnera.',
    directContactHint: 'Direktni kontakt podaci čuvaju se kao nacrt za IDEMO pregled i dele se putniku tek nakon obostrane potvrde aranžmana.',
    phoneNumber: 'Broj telefona',
    emailAddress: 'Imejl adresa',
    guideLicenceId: 'Broj legitimacije / licence turističkog vodiča',
    orgWebsite: 'Zvanični vebsajt agencije',
    minNotice: 'Minimalni rok najave',
    noticeSameDay: 'Isti dan',
    notice24h: '24 sata',
    notice48h: '48+ sati',
    languagesOffered: 'Jezici vođenja i komunikacije',
  },
  de: {
    selectedCount: 'ausgewählt',
    submittedProposals: 'eingereichte Vorschläge',
    demoAccount: 'Demo-Konto',
    portfolioCompleteness: 'Profil-Vollständigkeit',
    editorialNote: 'Hinweis der Redaktion:',
    editorialReviewStatus: 'Status der Redaktionsprüfung',
    editorialFeedback: 'Rückmeldung der Redaktion:',
    partnerType: 'Partnertyp',
    individualTitle: 'Einzelperson (Guide)',
    individualSub: 'Lizenzierter Guide / Spezialist',
    orgTitle: 'Agentur / Organisation',
    orgSub: 'Registrierte Agentur oder Beförderer',
    professionalIntro: 'Berufliche Vorstellung',
    words: 'Wörter',
    introPlaceholder: 'Stellen Sie Ihre Erfahrung, regionale Kenntnisse und Ihre Betreuung von Gästen klar vor...',
    portraitPhoto: 'Porträtfoto',
    photoAttached: 'Foto hochgeladen',
    noPhotoYet: 'Noch kein Foto',
    photoHelper: 'Wird Reisenden zusammen mit Ihrer Vorstellung gezeigt, sobald Sie auf eine Anfrage antworten.',
    changePhoto: 'Foto ändern',
    choosePhoto: 'Foto auswählen',
    removePhoto: 'Entfernen',
    photoConsent: 'Ich stimme zu, dass IDEMO mein Profilfoto verarbeitet und verifizierten Reisenden als Teil meiner Vorstellung zeigt.',
    directContactHint: 'Direkte Kontaktdaten werden als Entwurf für die IDEMO-Prüfung gespeichert und erst nach beiderseitiger Bestätigung geteilt.',
    phoneNumber: 'Telefonnummer',
    emailAddress: 'E-Mail-Adresse',
    guideLicenceId: 'Amtliche Lizenznummer als Gästeführer',
    orgWebsite: 'Offizielle Website der Agentur',
    minNotice: 'Mindestvorlaufzeit',
    noticeSameDay: 'Am selben Tag',
    notice24h: '24 Stunden',
    notice48h: '48+ Stunden',
    languagesOffered: 'Angebotene Sprachen',
  },
  es: {
    selectedCount: 'seleccionadas',
    submittedProposals: 'propuestas enviadas',
    demoAccount: 'Cuenta demo',
    portfolioCompleteness: 'Nivel de perfil',
    editorialNote: 'Nota editorial:',
    editorialReviewStatus: 'Estado de revisión editorial',
    editorialFeedback: 'Comentario editorial:',
    partnerType: 'Tipo de socio',
    individualTitle: 'Profesional individual',
    individualSub: 'Guía con licencia / especialista',
    orgTitle: 'Agencia / organización',
    orgSub: 'Agencia o transportista registrado',
    professionalIntro: 'Presentación profesional',
    words: 'palabras',
    introPlaceholder: 'Redacte una presentación clara sobre su experiencia, conocimiento local y forma de recibir viajeros...',
    portraitPhoto: 'Foto de perfil',
    photoAttached: 'Foto cargada',
    noPhotoYet: 'Sin foto aún',
    photoHelper: 'Se muestra al viajero junto con su presentación cuando responde a una consulta.',
    changePhoto: 'Cambiar foto',
    choosePhoto: 'Elegir foto',
    removePhoto: 'Eliminar',
    photoConsent: 'Autorizo a IDEMO a procesar y mostrar mi foto de perfil a viajeros verificados como parte de mi presentación.',
    directContactHint: 'Los datos de contacto directo se guardan para revisión de IDEMO y solo se comparten tras la confirmación mutua.',
    phoneNumber: 'Número de teléfono',
    emailAddress: 'Correo electrónico',
    guideLicenceId: 'Número oficial de licencia de guía',
    orgWebsite: 'Sitio web oficial de la agencia',
    minNotice: 'Antelación mínima',
    noticeSameDay: 'Mismo día',
    notice24h: '24 horas',
    notice48h: '48+ horas',
    languagesOffered: 'Idiomas disponibles',
  },
  hu: {
    selectedCount: 'kiválasztva',
    submittedProposals: 'beküldött javaslat',
    demoAccount: 'Demó fiók',
    portfolioCompleteness: 'Profil teljessége',
    editorialNote: 'Szerkesztői megjegyzés:',
    editorialReviewStatus: 'Szerkesztői jóváhagyás állapota',
    editorialFeedback: 'Szerkesztői visszajelzés:',
    partnerType: 'Partner típusa',
    individualTitle: 'Egyéni szakember (idegenvezető)',
    individualSub: 'Engedéllyel rendelkező idegenvezető',
    orgTitle: 'Utazási iroda / szervezet',
    orgSub: 'Bejegyzett iroda vagy szállító',
    professionalIntro: 'Szakmai bemutatkozás',
    words: 'szó',
    introPlaceholder: 'Írjon világos bemutatkozást tapasztalatáról, helyismeretéről és vendégfogadási stílusáról...',
    portraitPhoto: 'Portréfotó',
    photoAttached: 'Fotó feltöltve',
    noPhotoYet: 'Még nincs fotó',
    photoHelper: 'A vendégek számára a bemutatkozásával együtt jelenik meg, miután válaszol egy megkeresésre.',
    changePhoto: 'Fotó cseréje',
    choosePhoto: 'Fotó kiválasztása',
    removePhoto: 'Eltávolítás',
    photoConsent: 'Hozzájárulok, hogy az IDEMO kezelje és megjelenítse profilfotómat az ellenőrzött utazók számára bemutatkozásom részeként.',
    directContactHint: 'Közvetlen elérhetőségeit piszkozatként mentjük az IDEMO ellenőrzéshez, és csak kölcsönös jóváhagyás után osztjuk meg.',
    phoneNumber: 'Telefonszám',
    emailAddress: 'E-mail-cím',
    guideLicenceId: 'Hivatalos idegenvezetői igazolványszám',
    orgWebsite: 'Hivatalos weboldal',
    minNotice: 'Minimális előzetes értesítés',
    noticeSameDay: 'Aznap',
    notice24h: '24 óra',
    notice48h: '48+ óra',
    languagesOffered: 'Beszélt nyelvek',
  },
  ru: {
    selectedCount: 'выбрано',
    submittedProposals: 'отправленных предложений',
    demoAccount: 'Демо-аккаунт',
    portfolioCompleteness: 'Заполненность профиля',
    editorialNote: 'Заметка редакции:',
    editorialReviewStatus: 'Статус редакционной проверки',
    editorialFeedback: 'Комментарий редакции:',
    partnerType: 'Тип партнёра',
    individualTitle: 'Частный специалист (гид)',
    individualSub: 'Лицензированный гид / специалист',
    orgTitle: 'Агентство / организация',
    orgSub: 'Зарегистрированное агентство или перевозчик',
    professionalIntro: 'Профессиональное представление',
    words: 'слов',
    introPlaceholder: 'Кратко расскажите о вашем опыте, знании региона и подходе к работе с гостями...',
    portraitPhoto: 'Фотография профиля',
    photoAttached: 'Фото загружено',
    noPhotoYet: 'Фото пока нет',
    photoHelper: 'Показывается гостю вместе с вашим представлением после ответа на запрос.',
    changePhoto: 'Изменить фото',
    choosePhoto: 'Выбрать фото',
    removePhoto: 'Удалить',
    photoConsent: 'Я даю согласие на обработку и показ моей фотографии профиля проверенным путешественникам в рамках моего представления.',
    directContactHint: 'Прямые контакты сохраняются для проверки IDEMO и открываются гостю только после взаимного подтверждения.',
    phoneNumber: 'Номер телефона',
    emailAddress: 'Электронная почта',
    guideLicenceId: 'Номер лицензии туристического гида',
    orgWebsite: 'Официальный сайт агентства',
    minNotice: 'Минимальный срок предупреждения',
    noticeSameDay: 'В тот же день',
    notice24h: '24 часа',
    notice48h: '48+ часов',
    languagesOffered: 'Языки работы',
  },
  zh: {
    selectedCount: '已选',
    submittedProposals: '条已提交提案',
    demoAccount: '演示账号',
    portfolioCompleteness: '档案完整度',
    editorialNote: '编辑备注：',
    editorialReviewStatus: '编辑审核状态',
    editorialFeedback: '编辑反馈：',
    partnerType: '伙伴类型',
    individualTitle: '个人专员（导游）',
    individualSub: '持证导游 / 本地专家',
    orgTitle: '机构 / 旅行社',
    orgSub: '注册旅行社或承运机构',
    professionalIntro: '个人专业简介',
    words: '词',
    introPlaceholder: '请清晰介绍您的从业经验、熟悉区域以及接待访客的方式……',
    portraitPhoto: '个人头像照',
    photoAttached: '已上传照片',
    noPhotoYet: '尚未上传照片',
    photoHelper: '在您回复访客请求后，将与您的简介一同展示给访客。',
    changePhoto: '更换照片',
    choosePhoto: '选择照片',
    removePhoto: '移除',
    photoConsent: '我同意 IDEMO 处理并在伙伴简介中向已验证访客展示我的个人头像照。',
    directContactHint: '直接联系方式将保存为草稿供 IDEMO 审核，仅在双方确认行程后才会向访客公开。',
    phoneNumber: '联系电话',
    emailAddress: '电子邮箱',
    guideLicenceId: '导游官方执照编号',
    orgWebsite: '机构官方网站',
    minNotice: '最短提前预约时间',
    noticeSameDay: '当天',
    notice24h: '24 小时',
    notice48h: '48 小时以上',
    languagesOffered: '服务语言',
  },
};

function getPassportEditorCopy(lang: string): PassportEditorCopy {
  const norm = (lang || 'en').toLowerCase().slice(0, 2);
  const base = PASSPORT_EDITOR_COPY[norm] || PASSPORT_EDITOR_COPY.en;
  return {
    ...base,
    nationwideAllOf: (countryId) => makeNationwideLabel(norm, countryId),
    taxLabel: (countryId) => makeTaxStrings(norm, countryId).label,
    taxValid: (countryId) => makeTaxStrings(norm, countryId).valid,
    taxInvalid: (countryId) => makeTaxStrings(norm, countryId).invalid,
  };
}

export type PassportSectionId =
  | 'overview'
  | 'intro_photo'
  | 'contact_licence'
  | 'transport_languages'
  | 'service_area'
  | 'medical_clinical'
  | 'made_in_serbia'
  | 'hospitality_profile'
  | 'expertise_existing'
  | 'propose_new'
  | 'approved_recs';

export interface PartnerPassportWorkspaceProps {
  section: PassportSectionId;
  onSelectSection: (section: PassportSectionId) => void;
  selectedCountryId?: CountryId;
  activePassportLang: string;
  isSr: boolean;
  tPassport: (key: string) => string;
  getRegionLabel: (regionId: string) => string;
  triggerHaptic: (pattern?: number | number[]) => void;

  partnerId?: string | null;
  partnerName: string;
  isDemoPartner: boolean;
  onLogout: () => void;

  // Identity, Intro & Photo
  passportPartnerType: 'Individual' | 'Organisation';
  setPassportPartnerType: (t: 'Individual' | 'Organisation') => void;
  passportIntroDraft: string;
  setPassportIntroDraft: (val: string) => void;
  activePhotoUrl: string | null;
  photoLoadError: boolean;
  setPhotoLoadError: (val: boolean) => void;
  passportPhotoConsent: boolean;
  setPassportPhotoConsent: (val: boolean) => void;
  onPhotoFileSelected: (file: File) => Promise<void>;
  onRemovePhoto: () => void;
  passportReviewStatus: string;
  passportReviewNote: string | null;
  passportModified: boolean;
  setPassportModified: (val: boolean) => void;

  // Contact & Licence
  profContactPhone: string;
  setProfContactPhone: (val: string) => void;
  profContactEmail: string;
  setProfContactEmail: (val: string) => void;
  passportGuideLicence: string;
  setPassportGuideLicence: (val: string) => void;
  passportWebsite: string;
  setPassportWebsite: (val: string) => void;
  passportPib: string;
  setPassportPib: (val: string) => void;
  profContactSaving: boolean;
  profContactMsg: { type: 'success' | 'error' | 'warning'; text: string } | null;

  // Transport, Notice & Languages
  passportTransportArrangement: TransportArrangement | null;
  setPassportTransportArrangement: (val: TransportArrangement | null) => void;
  passportTransportCapacities: TransportCapacityCategory[] | null;
  setPassportTransportCapacities: (val: TransportCapacityCategory[] | null) => void;
  passportTransportCapacity: string;
  setPassportTransportCapacity: (val: string) => void;
  passportNoticeWindow: string;
  setPassportNoticeWindow: (val: string) => void;
  passportLanguages: string[];
  setPassportLanguages: (val: string[]) => void;

  // Base & Service Area
  canonicalRegion: string;
  setCanonicalRegion: (val: string) => void;
  serviceCoverageScope: ServiceCoverageScope | null;
  setServiceCoverageScope: (val: ServiceCoverageScope | null) => void;
  serviceCoverageRegions: CanonicalRegionId[] | null;
  setServiceCoverageRegions: (val: CanonicalRegionId[] | null) => void;

  // Optional Medical Practice Credentials
  passportMedicalCredentials: MedicalCredentialsDraft;
  setPassportMedicalCredentials: (val: MedicalCredentialsDraft) => void;
  passportMedicalVerificationStatus: MedicalVerificationStatus;

  // Conditional Hospitality Passport (Organisation partners OR active partners granted Private Escapes permission)
  canPublishPrivateEscapes?: boolean;
  passportHospitalityDraft?: HospitalityProfileDraft | null;
  setPassportHospitalityDraft?: (val: HospitalityProfileDraft | null) => void;
  passportHospitalityPublished?: HospitalityProfileDraft | null;
  passportHospitalityVerificationStatus?: HospitalityVerificationStatus;

  // Optional Made in Serbia V1 summary & callback
  madeInSerbiaSummary?: {
    enabledRoles: MadeInSerbiaV1Role[];
    linkedProductsCount: number;
    verifiedCount: number;
    pendingCount: number;
  } | null;
  onMadeInSerbiaSummaryChange?: (summary: {
    enabledRoles: MadeInSerbiaV1Role[];
    linkedProductsCount: number;
    verifiedCount: number;
    pendingCount: number;
  }) => void;

  // Counts & Secondary
  appliedRecsCount: number;
  proposalsCount: number;
  approvedAssignmentsCount: number;
  portfolioCompletenessPercentage: number;
  portfolioCompletenessSegments: number;
  accountSettingsExpanded: boolean;
  setAccountSettingsExpanded: (val: boolean) => void;

  // Save / Submit & Feedback
  passportSaving: boolean;
  passportValidationError: string | null;
  setPassportValidationError: (val: string | null) => void;
  passportMsg: { type: 'success' | 'error' | 'info'; text: string } | null;
  setPassportMsg: (val: { type: 'success' | 'error' | 'info'; text: string } | null) => void;
  showSubmittedGreen: boolean;
  onSaveDraft: (options?: {
    successMessage?: string;
    includeContactApi?: boolean;
    markEditorialDraft?: boolean;
  }) => Promise<boolean | void>;
  onSubmitForReview: () => Promise<void>;

  // Stage P1 guided onboarding & authoritative submission state
  submissionOutcomeState?: AuthoritativeSaveSubmitState | null;
  reconcilingSubmitStatus?: boolean;
  onReconcileSubmissionStatus?: () => Promise<void>;
  onOpenAtelier?: () => void;
  onOpenOnboardingHelp?: (originEl: HTMLButtonElement | null) => void;
}

const SERBIA_OPERATIONAL_LANGUAGES = [
  'Serbian',
  'English',
  'German',
  'Russian',
  'Italian',
  'French',
  'Spanish',
  'Chinese',
];

const MONTENEGRO_OPERATIONAL_LANGUAGES = [
  'Montenegrin',
  'English',
  'German',
  'Russian',
  'Italian',
  'French',
  'Spanish',
  'Chinese',
];

const CROATIA_OPERATIONAL_LANGUAGES = [
  'Croatian',
  'English',
  'German',
  'Italian',
  'French',
  'Spanish',
  'Russian',
  'Chinese',
];

const HUNGARY_OPERATIONAL_LANGUAGES = [
  'Hungarian',
  'English',
  'German',
  'French',
  'Italian',
  'Spanish',
  'Russian',
  'Chinese',
];

export const PartnerPassportBackHeader: React.FC<{
  title: string;
  backLabel: string;
  onBack: () => void;
  testId?: string;
}> = ({ title, backLabel, onBack, testId }) => (
  <div className="space-y-1.5 text-left">
    <button
      type="button"
      data-testid={testId || 'passport-back-btn'}
      onClick={onBack}
      className="min-h-[44px] -ml-1 px-1 inline-flex items-center gap-1 text-[15px] font-medium text-[#800020] hover:text-[#630018] transition-colors cursor-pointer"
    >
      <ChevronLeft size={19} strokeWidth={2} />
      <span>{backLabel}</span>
    </button>
    <h1 className="font-serif text-[28px] sm:text-[31px] leading-[1.14] font-semibold tracking-[-0.015em] text-[#2D3025]">
      {title}
    </h1>
  </div>
);

export const PartnerPassportWorkspace: React.FC<PartnerPassportWorkspaceProps> = (props) => {
  const {
    section,
    onSelectSection,
    selectedCountryId = 'serbia',
    activePassportLang,
    isSr,
    tPassport,
    getRegionLabel,
    triggerHaptic,
    partnerId,
    partnerName,
    isDemoPartner,
    onLogout,
    passportPartnerType,
    setPassportPartnerType,
    passportIntroDraft,
    setPassportIntroDraft,
    activePhotoUrl,
    photoLoadError,
    setPhotoLoadError,
    passportPhotoConsent,
    setPassportPhotoConsent,
    onPhotoFileSelected,
    onRemovePhoto,
    passportReviewStatus,
    passportReviewNote,
    passportModified,
    setPassportModified,
    profContactPhone,
    setProfContactPhone,
    profContactEmail,
    setProfContactEmail,
    passportGuideLicence,
    setPassportGuideLicence,
    passportWebsite,
    setPassportWebsite,
    passportPib,
    setPassportPib,
    profContactSaving,
    profContactMsg,
    passportTransportArrangement,
    setPassportTransportArrangement,
    passportTransportCapacities,
    setPassportTransportCapacities,
    passportTransportCapacity,
    setPassportTransportCapacity,
    passportNoticeWindow,
    setPassportNoticeWindow,
    passportLanguages,
    setPassportLanguages,
    canonicalRegion,
    setCanonicalRegion,
    serviceCoverageScope,
    setServiceCoverageScope,
    serviceCoverageRegions,
    setServiceCoverageRegions,
    passportMedicalCredentials,
    setPassportMedicalCredentials,
    passportMedicalVerificationStatus,
    canPublishPrivateEscapes = false,
    passportHospitalityDraft = null,
    setPassportHospitalityDraft,
    passportHospitalityPublished = null,
    passportHospitalityVerificationStatus = 'not_applicable',
    madeInSerbiaSummary,
    onMadeInSerbiaSummaryChange,
    appliedRecsCount,
    proposalsCount,
    approvedAssignmentsCount,
    portfolioCompletenessPercentage,
    portfolioCompletenessSegments,
    accountSettingsExpanded,
    setAccountSettingsExpanded,
    passportSaving,
    passportValidationError,
    setPassportValidationError,
    passportMsg,
    setPassportMsg,
    showSubmittedGreen,
    onSaveDraft,
    onSubmitForReview,
    submissionOutcomeState = null,
    reconcilingSubmitStatus = false,
    onReconcileSubmissionStatus,
    onOpenAtelier,
    onOpenOnboardingHelp,
  } = props;

  const edCopy = getPassportEditorCopy(activePassportLang || (isSr ? 'sr' : 'en'));
  const onboardingCopy = getPartnerOnboardingCopy(activePassportLang || (isSr ? 'sr' : 'en'));
  const canAccessHospitalityPassport =
    passportPartnerType === 'Organisation' || Boolean(canPublishPrivateEscapes);

  const effectiveCapacities = resolveEffectiveTransportCapacities(
    passportTransportCapacities,
    passportTransportCapacity,
    passportTransportArrangement
  );

  const hasUploadedPhoto = Boolean(
    activePhotoUrl && (isDemoPartner || !activePhotoUrl.includes('uno_portrait.svg'))
  );

  const summaries = buildPartnerPassportOverviewSummaries({
    lang: activePassportLang,
    countryId: selectedCountryId,
    partnerType: passportPartnerType,
    introText: passportIntroDraft,
    hasPhoto: hasUploadedPhoto,
    photoConsent: passportPhotoConsent,
    reviewStatus: passportReviewStatus,
    reviewNote: passportReviewNote,
    hasUnsavedChanges: passportModified,
    phone: profContactPhone,
    email: profContactEmail,
    guideLicence: passportGuideLicence,
    website: passportWebsite,
    pib: passportPib,
    noticeWindow: passportNoticeWindow,
    languages: passportLanguages,
    transportArrangement: passportTransportArrangement,
    transportCapacities: effectiveCapacities,
    canonicalRegion,
    serviceCoverageScope,
    serviceCoverageRegions,
  });

  const readiness = evaluatePassportReadiness({
    selectedCountryId,
    partnerType: passportPartnerType,
    phone: profContactPhone,
    email: profContactEmail,
    guideLicence: passportGuideLicence,
    pib: passportPib,
    languages: passportLanguages,
    canonicalRegion,
    transportArrangement: passportTransportArrangement,
    transportCapacities: effectiveCapacities,
    legacyTransportCapacity: passportTransportCapacity,
    serviceCoverageScope,
    serviceCoverageRegions,
    introText: passportIntroDraft,
    hasPhoto: hasUploadedPhoto,
    reviewStatus: passportReviewStatus,
  });

  const formatMissingItem = (key: PassportMissingFieldKey): string => {
    switch (key) {
      case 'contact_phone_or_email':
        return onboardingCopy.missingContactItem;
      case 'languages':
        return onboardingCopy.missingLanguagesItem;
      case 'transport_capacity':
        return onboardingCopy.missingTransportCapacityItem;
      case 'service_area_regions':
        return onboardingCopy.missingCoverageRegionsItem;
      case 'base_region':
        return onboardingCopy.missingBaseRegionItem;
      case 'intro_or_photo':
        return onboardingCopy.missingIntroOrPhotoItem;
      case 'intro_word_limit':
        return onboardingCopy.missingIntroWordLimitItem;
    }
  };

  const handleSaveAndContinue = async (
    opts: {
      successMessage?: string;
      includeContactApi?: boolean;
      markEditorialDraft?: boolean;
    },
    nextSection: PassportSectionId
  ) => {
    const saved = await onSaveDraft(opts);
    if (saved !== false) {
      onSelectSection(nextSection);
    }
  };

  const handleOpenSection = (next: PassportSectionId) => {
    triggerHaptic(8);
    setPassportValidationError(null);
    setPassportMsg(null);
    onSelectSection(next);
  };

  const handleBackToOverview = () => {
    triggerHaptic(6);
    setPassportValidationError(null);
    onSelectSection('overview');
  };

  /* ======================== OVERVIEW: PARTNERSKI PASOŠ ======================== */
  if (section === 'overview') {
    const step1Status = readiness.steps[0];
    const step2Status = readiness.steps[1];
    const step3Status = readiness.steps[2];
    const step4Status = readiness.steps[3];

    const optionalRows: Array<{
      id: PassportSectionId;
      testId: string;
      icon: React.ElementType;
      title: string;
      summary: string;
    }> = [
      {
        id: 'medical_clinical',
        testId: 'passport-row-medical-clinical',
        icon: Stethoscope,
        title: isSr ? 'Medicinska praksa' : 'Medical Practice',
        summary: passportMedicalCredentials.enabled
          ? [
              passportMedicalVerificationStatus === 'verified'
                ? (isSr ? 'Verifikovano' : 'Verified')
                : passportMedicalVerificationStatus === 'suspended'
                  ? (isSr ? 'Suspendovano' : 'Suspended')
                  : (isSr ? 'Na pregledu' : 'Pending review'),
              passportMedicalCredentials.specialties.length > 0
                ? `${passportMedicalCredentials.specialties.length} ${isSr ? 'specijalnosti' : 'specialties'}`
                : null,
              passportMedicalCredentials.ministryLicenseNumber
                ? (isSr ? 'Licenca uneta' : 'License entered')
                : null,
            ]
              .filter(Boolean)
              .join(' · ')
          : isSr
            ? 'Opciono · Za licencirane klinike i lekare'
            : 'Optional · For licensed clinics & doctors',
      },
      ...(selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary'
        ? [
            {
              id: 'made_in_serbia' as PassportSectionId,
              testId: 'passport-row-made-in-serbia',
              icon: Store,
              title:
                selectedCountryId === 'montenegro'
                  ? isSr
                    ? 'Stvoreno u Crnoj Gori'
                    : 'Made in Montenegro'
                  : selectedCountryId === 'croatia'
                    ? isSr
                      ? 'Stvoreno u Hrvatskoj'
                      : 'Made in Croatia'
                    : selectedCountryId === 'hungary'
                      ? isSr
                        ? 'Stvoreno u Mađarskoj'
                        : 'Made in Hungary'
                      : isSr
                        ? 'Stvoreno u Srbiji'
                        : 'Made in Serbia',
              summary: buildMadeInSerbiaSummary({
                lang: activePassportLang,
                enabledRoles: madeInSerbiaSummary?.enabledRoles || [],
                linkedProductsCount: madeInSerbiaSummary?.linkedProductsCount || 0,
                verifiedCount: madeInSerbiaSummary?.verifiedCount || 0,
                pendingCount: madeInSerbiaSummary?.pendingCount || 0,
              }),
            },
          ]
        : []),
      ...(canAccessHospitalityPassport
        ? [
            {
              id: 'hospitality_profile' as PassportSectionId,
              testId: 'passport-row-hospitality-profile',
              icon: Building2,
              title: getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang)).passportSectionTitle,
              summary: passportHospitalityDraft?.enabled
                ? [
                    getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang)).verificationStatuses[
                      passportHospitalityVerificationStatus
                    ],
                    getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang)).propertyCategories[
                      passportHospitalityDraft.property_category
                    ],
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang)).passportSectionSubtitle,
            },
          ]
        : []),
    ];

    const progressSummaryText = onboardingCopy.passportProgressLabel
      .replace('{done}', String(readiness.completedCoreSteps))
      .replace('{total}', String(readiness.totalSteps));

    return (
      <div className="text-left space-y-4 animate-fade-in" data-testid="partner-passport-overview">
        {/* Guided Partner Passport Header & 4-Step Progress Indicator */}
        <div
          data-testid="passport-guided-progress"
          className="p-4 rounded-2xl bg-white border border-[#2D3025]/14 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#800020]">
                {onboardingCopy.passportHeading}
              </div>
              <div className="text-[14px] font-semibold text-[#2D3025] mt-0.5">
                {progressSummaryText}
              </div>
            </div>
            {onOpenOnboardingHelp && (
              <PartnerSageHelpButton
                testId="passport-steps-help-btn"
                topic="passport_steps"
                language={activePassportLang}
                onOpen={(_topic, originEl) => onOpenOnboardingHelp(originEl)}
              />
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {readiness.steps.map((s) => (
              <div
                key={s.id}
                className={`h-1.5 rounded-full transition-colors ${
                  s.complete ? 'bg-[#3B5740]' : 'bg-[#2D3025]/14'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Authoritative Submission Outcome Surfaces (States C, E, F, B) */}
        {submissionOutcomeState === 'submission_confirmed' && (
          <div
            role="status"
            data-testid="passport-submission-confirmed-card"
            className="p-4 rounded-2xl bg-[#EDF5EF] border border-[#2E6B42]/35 text-[#1F4E2F] space-y-2"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-[#2E6B42]" />
              <div className="space-y-1 text-[14px] leading-snug">
                <p className="font-bold text-[15.5px]">{onboardingCopy.stateSubmissionConfirmedLine1}</p>
                <p className="font-semibold">{onboardingCopy.stateSubmissionConfirmedLine2}</p>
                <p className="text-[#1F4E2F]/85">{onboardingCopy.stateSubmissionConfirmedLine3}</p>
              </div>
            </div>
            {onOpenAtelier && (
              <button
                type="button"
                data-testid="submission-confirmed-atelier-btn"
                onClick={onOpenAtelier}
                className="w-full min-h-[44px] mt-1 px-4 py-2 rounded-xl bg-[#2E6B42] hover:bg-[#235433] text-white text-[14px] font-semibold transition-colors cursor-pointer"
              >
                {onboardingCopy.openAtelierCta}
              </button>
            )}
          </div>
        )}

        {submissionOutcomeState === 'submission_outcome_unknown' && (
          <div
            role="alert"
            data-testid="passport-submission-unknown-card"
            className="p-4 rounded-2xl bg-[#FAF4E8] border border-[#9A7B4F]/40 text-[#5B4524] space-y-2.5"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-[#9A7B4F]" />
              <div className="space-y-1">
                <div className="text-[14.5px] font-bold">{onboardingCopy.stateSubmissionUnknownTitle}</div>
                <p className="text-[13px] leading-relaxed">{onboardingCopy.stateSubmissionUnknownBody}</p>
              </div>
            </div>
            {onReconcileSubmissionStatus && (
              <button
                type="button"
                data-testid="passport-reconcile-status-btn"
                disabled={reconcilingSubmitStatus}
                onClick={onReconcileSubmissionStatus}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#8A6D3B] hover:bg-[#71582F] text-white text-[14px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {onboardingCopy.stateSubmissionCheckStatusCta}
              </button>
            )}
          </div>
        )}

        {submissionOutcomeState === 'backend_unavailable' && (
          <div
            role="alert"
            data-testid="passport-backend-unavailable-card"
            className="p-4 rounded-2xl bg-[#800020]/8 border border-[#800020]/30 text-[#800020] space-y-1"
          >
            <div className="text-[14.5px] font-bold">{onboardingCopy.stateBackendUnavailableTitle}</div>
            <p className="text-[13px] leading-relaxed">{onboardingCopy.stateBackendUnavailableBody}</p>
          </div>
        )}

        {submissionOutcomeState === 'draft_saved_local_only' && (
          <div
            role="status"
            data-testid="passport-local-only-notice"
            className="px-3.5 py-2.5 rounded-[12px] bg-[#FAF4E8] border border-[#9A7B4F]/35 text-[#5B4524] text-[13px] leading-snug"
          >
            {onboardingCopy.stateDraftSavedLocalOnly}
          </div>
        )}

        {/* Inline confirmation banner if returning after a save/submit */}
        {passportMsg &&
          submissionOutcomeState !== 'submission_confirmed' &&
          submissionOutcomeState !== 'submission_outcome_unknown' &&
          submissionOutcomeState !== 'backend_unavailable' && (
          <div
            role="status"
            data-testid="passport-overview-feedback"
            className={`px-3.5 py-2 rounded-[10px] text-[13px] leading-snug border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        {/* Guided Core Steps 1 → 4 */}
        <div className="space-y-2.5" data-testid="passport-guided-steps">
          {/* STEP 1: Basic Details & Contact */}
          <div className="rounded-2xl bg-white border border-[#2D3025]/14 overflow-hidden">
            <div className="px-3.5 pt-2.5 pb-1 flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold tracking-[0.02em] text-[#2D3025]">
                {onboardingCopy.step1Title}
              </span>
              <span
                className={`text-[11.5px] font-semibold ${
                  step1Status.complete ? 'text-[#2E6B42]' : 'text-[#8A6D3B]'
                }`}
              >
                {step1Status.complete ? onboardingCopy.stepSavedLabel : onboardingCopy.stepNeedsAttentionLabel}
              </span>
            </div>
            <button
              type="button"
              data-testid="passport-row-contact-licence"
              onClick={() => handleOpenSection('contact_licence')}
              className="w-full min-h-[60px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <span className="mt-0.5 text-[#800020] shrink-0">
                  <FileBadge size={22} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                    {tPassport('partner_passport_row_contact_licence')}
                  </div>
                  <div className="text-[13.5px] leading-[1.32] text-[#2D3025]/70 break-words">
                    {summaries.contactLicence}
                  </div>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
            </button>
          </div>

          {/* STEP 2: Services, Transport, Languages & Service Area */}
          <div className="rounded-2xl bg-white border border-[#2D3025]/14 overflow-hidden">
            <div className="px-3.5 pt-2.5 pb-1 flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold tracking-[0.02em] text-[#2D3025]">
                {onboardingCopy.step2Title}
              </span>
              <span
                className={`text-[11.5px] font-semibold ${
                  step2Status.complete ? 'text-[#2E6B42]' : 'text-[#8A6D3B]'
                }`}
              >
                {step2Status.complete ? onboardingCopy.stepSavedLabel : onboardingCopy.stepNeedsAttentionLabel}
              </span>
            </div>
            <div className="divide-y divide-[#2D3025]/12">
              <button
                type="button"
                data-testid="passport-row-transport-languages"
                onClick={() => handleOpenSection('transport_languages')}
                className="w-full min-h-[60px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span className="mt-0.5 text-[#800020] shrink-0">
                    <Car size={22} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                      {tPassport('partner_passport_row_transport_languages')}
                    </div>
                    <div className="text-[13.5px] leading-[1.32] text-[#2D3025]/70 break-words">
                      {summaries.transportNoticeLanguages}
                    </div>
                  </div>
                </div>
                <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
              </button>

              <button
                type="button"
                data-testid="passport-row-service-area"
                onClick={() => handleOpenSection('service_area')}
                className="w-full min-h-[60px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
              >
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <span className="mt-0.5 text-[#800020] shrink-0">
                    <MapPin size={22} strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                      {tPassport('partner_passport_row_service_area')}
                    </div>
                    <div className="text-[13.5px] leading-[1.32] text-[#2D3025]/70 break-words">
                      {summaries.baseCoverage}
                    </div>
                  </div>
                </div>
                <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
              </button>
            </div>
          </div>

          {/* STEP 3: Introduction & Photograph */}
          <div className="rounded-2xl bg-white border border-[#2D3025]/14 overflow-hidden">
            <div className="px-3.5 pt-2.5 pb-1 flex items-center justify-between gap-2">
              <span className="text-[12px] font-bold tracking-[0.02em] text-[#2D3025]">
                {onboardingCopy.step3Title}
              </span>
              <span
                className={`text-[11.5px] font-semibold ${
                  step3Status.complete ? 'text-[#2E6B42]' : 'text-[#8A6D3B]'
                }`}
              >
                {step3Status.complete ? onboardingCopy.stepSavedLabel : onboardingCopy.stepNeedsAttentionLabel}
              </span>
            </div>
            <button
              type="button"
              data-testid="passport-row-intro-photo"
              onClick={() => handleOpenSection('intro_photo')}
              className="w-full min-h-[60px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <span className="mt-0.5 text-[#800020] shrink-0">
                  <User size={22} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                    {tPassport('partner_passport_row_intro_photo')}
                  </div>
                  <div className="text-[13.5px] leading-[1.32] text-[#2D3025]/70 break-words">
                    {summaries.introPhoto}
                  </div>
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
            </button>
          </div>

          {/* STEP 4: Review & Submit for Review */}
          <div
            data-testid="passport-step4-review-submit"
            className="rounded-2xl bg-white border border-[#2D3025]/16 p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold text-[#2D3025]">
                {onboardingCopy.step4Title}
              </span>
              <span
                className={`text-[11.5px] font-semibold ${
                  step4Status.complete
                    ? 'text-[#2E6B42]'
                    : readiness.canSubmit
                      ? 'text-[#3B5740]'
                      : 'text-[#8A6D3B]'
                }`}
              >
                {step4Status.complete
                  ? onboardingCopy.stepSubmittedLabel
                  : readiness.canSubmit
                    ? onboardingCopy.stepReadyToSubmitLabel
                    : onboardingCopy.stepNeedsAttentionLabel}
              </span>
            </div>

            {readiness.missingKeys.length > 0 && (
              <div
                data-testid="passport-missing-checklist"
                className="p-3 rounded-xl bg-[#FAF8F4] border border-[#2D3025]/12 space-y-1.5"
              >
                <div className="text-[12.5px] font-semibold text-[#2D3025]">
                  {onboardingCopy.missingChecklistTitle}
                </div>
                <ul className="space-y-1 text-[12.5px] text-[#2D3025]/78 list-disc pl-4">
                  {readiness.missingKeys.map((key) => (
                    <li key={key}>{formatMissingItem(key)}</li>
                  ))}
                </ul>
              </div>
            )}

            {passportValidationError && (
              <div role="alert" className="p-2.5 rounded-[10px] bg-[#800020]/8 border border-[#800020]/30 text-[13px] text-[#800020]">
                {passportValidationError}
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                data-testid="overview-submit-review-btn"
                disabled={
                  passportSaving ||
                  reconcilingSubmitStatus ||
                  !readiness.canSubmit ||
                  submissionOutcomeState === 'submission_outcome_unknown' ||
                  passportReviewStatus === 'pending_review' ||
                  showSubmittedGreen
                }
                onClick={onSubmitForReview}
                className={`w-full min-h-[48px] px-5 py-2.5 rounded-[12px] text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                  showSubmittedGreen || passportReviewStatus === 'pending_review'
                    ? 'bg-[#EDF5EF] border border-[#2E6B42]/40 text-[#1F4E2F]'
                    : 'bg-[#800020] hover:bg-[#6A001A] text-white'
                }`}
              >
                {passportSaving
                  ? onboardingCopy.submittingForReviewCta
                  : showSubmittedGreen || passportReviewStatus === 'pending_review'
                    ? `✓ ${tPassport('partner_passport_submitted_review')}`
                    : onboardingCopy.submitForReviewCta}
              </button>

              {onOpenAtelier && (
                <button
                  type="button"
                  data-testid="passport-continue-later-btn"
                  onClick={onOpenAtelier}
                  className="w-full min-h-[44px] px-4 py-2 rounded-[12px] border border-[#2D3025]/18 text-[#2D3025]/80 hover:text-[#2D3025] hover:bg-[#2D3025]/[0.03] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  {onboardingCopy.continueLaterCta}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Optional Specialist Modules (Clearly Separated from Core 4 Steps) */}
        {optionalRows.length > 0 && (
          <section className="space-y-1 pt-1">
            <h3 className="text-[12px] font-bold tracking-[0.1em] uppercase text-[#2D3025]/60 pb-0.5">
              {onboardingCopy.optionalModulesHeading}
            </h3>
            <div className="divide-y divide-[#2D3025]/14 border-t border-b border-[#2D3025]/14">
              {optionalRows.map((row) => {
                const Icon = row.icon;
                return (
                  <button
                    key={row.id}
                    type="button"
                    data-testid={row.testId}
                    onClick={() => handleOpenSection(row.id)}
                    className="w-full min-h-[58px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <span className="mt-0.5 text-[#800020] shrink-0">
                        <Icon size={22} strokeWidth={1.75} />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-[15px] leading-[1.28] font-bold text-[#2D3025] break-words">
                          {row.title}
                        </div>
                        <div className="text-[13px] leading-[1.32] text-[#2D3025]/70 break-words">
                          {row.summary}
                        </div>
                      </div>
                    </div>
                    <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Recommendations & Offers */}
        <section className="space-y-1 pt-0.5">
          <h2 className="font-serif text-[24px] leading-[1.16] font-bold tracking-[-0.01em] text-[#2D3025] pb-1">
            {tPassport('partner_passport_section_recs_offers')}
          </h2>

          <div className="divide-y divide-[#2D3025]/18 border-t border-b border-[#2D3025]/18">
            <button
              type="button"
              data-testid="passport-row-apply-expertise"
              onClick={() => handleOpenSection('expertise_existing')}
              className="w-full min-h-[56px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="text-[#800020] shrink-0">
                  <Handshake size={23} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                    {tPassport('partner_passport_row_apply_expertise')}
                  </div>
                  {appliedRecsCount > 0 && (
                    <div className="text-[13px] leading-[1.32] text-[#2D3025]/65 mt-0.5">
                      {appliedRecsCount} / 12 {edCopy.selectedCount}
                    </div>
                  )}
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
            </button>

            <button
              type="button"
              data-testid="passport-row-propose-offer"
              onClick={() => handleOpenSection('propose_new')}
              className="w-full min-h-[52px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <span className="text-[#800020] shrink-0">
                  <Tag size={21} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[15.5px] leading-[1.28] font-bold text-[#2D3025] break-words">
                    {tPassport('partner_passport_row_propose_offer')}
                  </div>
                  {proposalsCount > 0 && (
                    <div className="text-[13px] leading-[1.32] text-[#2D3025]/65 mt-0.5">
                      {proposalsCount} {edCopy.submittedProposals}
                    </div>
                  )}
                </div>
              </div>
              <ChevronRight size={19} strokeWidth={1.85} className="text-[#2D3025]/70 shrink-0" />
            </button>
          </div>
        </section>

        {/* Approved Recommendations Link */}
        <div className="pt-0">
          <button
            type="button"
            data-testid="passport-approved-recs-link"
            onClick={() => handleOpenSection('approved_recs')}
            className="min-h-[44px] inline-flex items-center gap-2 text-[15px] font-medium text-[#800020] underline underline-offset-4 hover:text-[#630018] transition-colors cursor-pointer"
          >
            <span>{tPassport('partner_passport_approved_recs_link')}</span>
            {approvedAssignmentsCount > 0 && (
              <span className="no-underline text-[13px] text-[#2D3025]/60">
                ({approvedAssignmentsCount})
              </span>
            )}
          </button>
        </div>

        {/* Quiet Secondary Account Details & Sign-out */}
        <div className="pt-2 border-t border-[#2D3025]/12 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setAccountSettingsExpanded(!accountSettingsExpanded);
              }}
              className="min-h-[44px] inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#2D3025]/72 hover:text-[#2D3025] cursor-pointer"
            >
              <span>{tPassport('partner_passport_account_details')}</span>
              <ChevronDown
                size={15}
                className={`transition-transform ${accountSettingsExpanded ? 'rotate-180' : ''}`}
              />
            </button>
            <button
              type="button"
              data-testid="partner-signout-btn"
              onClick={onLogout}
              className="min-h-[44px] px-2 text-[13.5px] font-medium text-[#2D3025]/72 hover:text-[#800020] transition-colors cursor-pointer"
            >
              {tPassport('partner_passport_exit_session')}
            </button>
          </div>

          {accountSettingsExpanded && (
            <div className="p-4 rounded-2xl bg-white border border-[#2D3025]/12 space-y-3.5 text-[13.5px]">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif text-[16px] font-semibold text-[#2D3025]">{partnerName}</span>
                {isDemoPartner && (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#800020]">
                    <Sparkles size={12} />
                    {edCopy.demoAccount}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[13px] text-[#2D3025]/75">
                  <span>{edCopy.portfolioCompleteness}</span>
                  <span className="font-semibold text-[#800020] tabular-nums">{portfolioCompletenessPercentage}%</span>
                </div>
                <div className="grid grid-cols-10 gap-1 h-1.5">
                  {Array.from({ length: 10 }).map((_, i) => (
                    <div
                      key={i}
                      className={`h-full rounded-sm ${
                        i < portfolioCompletenessSegments ? 'bg-[#800020]' : 'bg-[#2D3025]/10'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {passportReviewNote && (
                <div className="p-3 rounded-xl bg-[#9A7B4F]/10 border border-[#9A7B4F]/25 text-[13px] text-[#5B4524]">
                  <strong>{edCopy.editorialNote}</strong> {passportReviewNote}
                </div>
              )}

              <p className="text-[11.5px] leading-relaxed text-[#2D3025]/65 pt-1 border-t border-[#2D3025]/10">
                {(() => {
                  const emergencyNum =
                    getCountryPartnerMetaStrict(selectedCountryId)?.ambulanceNumber || '112';
                  const is112Only = emergencyNum === '112';
                  const isHuLang = activePassportLang === 'hu';
                  if (isHuLang) {
                    return is112Only
                      ? 'Nem sürgősségi tájékoztatási megjegyzés: az IDEMO nem nyújt orvosi diagnózist vagy sürgősségi ellátást. Vészhelyzet esetén hívja a 112 számot.'
                      : `Nem sürgősségi tájékoztatási megjegyzés: az IDEMO nem nyújt orvosi diagnózist vagy sürgősségi ellátást. Vészhelyzet esetén hívja a ${emergencyNum} vagy a 112 számot.`;
                  }
                  return isSr
                    ? (is112Only
                        ? 'Napomena za ne-hitnu orijentaciju: IDEMO ne pruža medicinske dijagnoze niti hitne intervencije. U hitnom slučaju pozovite 112.'
                        : `Napomena za ne-hitnu orijentaciju: IDEMO ne pruža medicinske dijagnoze niti hitne intervencije. U hitnom slučaju pozovite ${emergencyNum} ili 112.`)
                    : (is112Only
                        ? 'Non-emergency orientation notice: IDEMO does not provide medical diagnoses or emergency response. In an emergency, dial 112.'
                        : `Non-emergency orientation notice: IDEMO does not provide medical diagnoses or emergency response. In an emergency, dial ${emergencyNum} or 112.`);
                })()}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ======================== EDITOR 4: PODRUČJE RADA (SERVICE AREA) ======================== */
  if (section === 'service_area') {
    const isNationwide = serviceCoverageScope === 'nationwide';
    const activeCountryRegionIds = getCanonicalRegionIdsForCountry(selectedCountryId);
    const hasConfiguredRegions = activeCountryRegionIds.length > 0;
    const nationwideLabel = edCopy.nationwideAllOf(selectedCountryId);

    return (
      <div className="text-left space-y-4 animate-fade-in" data-testid="partner-service-area-editor">
        <PartnerPassportBackHeader
          title={tPassport('partner_passport_service_area_heading')}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        {/* Where are you based? */}
        <div className="space-y-1.5">
          <label
            htmlFor="partner-base-region-select"
            className="block text-[15px] font-bold text-[#2D3025]"
          >
            {tPassport('partner_passport_base_question')}
          </label>
          {hasConfiguredRegions ? (
            <div className="relative">
              <select
                id="partner-base-region-select"
                data-testid="partner-base-region-select"
                aria-label={tPassport('partner_passport_base_question')}
                value={
                  activeCountryRegionIds.includes(canonicalRegion as CanonicalRegionId)
                    ? canonicalRegion
                    : activeCountryRegionIds[0]
                }
                onChange={(e) => {
                  setCanonicalRegion(e.target.value);
                  setPassportModified(true);
                  setPassportMsg(null);
                }}
                className="w-full min-h-[48px] appearance-none pl-3.5 pr-10 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] font-normal text-[#2D3025] outline-none transition-colors cursor-pointer"
              >
                {activeCountryRegionIds.map((regionId) => (
                  <option key={regionId} value={regionId}>
                    {getRegionLabel(regionId)}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={18}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2D3025]/75"
              />
            </div>
          ) : (
            <div
              data-testid="partner-regions-unconfigured-notice"
              className="p-3 rounded-xl bg-[#F2EFE7] border border-[#2D3025]/18 text-[13.5px] text-[#2D3025]/80"
            >
              {isSr
                ? 'Regionalna podela za ovu zemlju još nije konfigurisana.'
                : 'Regional service areas are not yet configured for this destination.'}
            </div>
          )}
        </div>

        {/* Where do you operate? */}
        <div className="space-y-0.5">
          <h2 className="text-[15px] font-bold text-[#2D3025]">
            {tPassport('partner_passport_coverage_label')}
          </h2>
          <p className="text-[13.5px] text-[#2D3025]/72 pb-1">
            {tPassport('partner_passport_coverage_helper_short')}
          </p>

          <div
            role="group"
            aria-label={tPassport('partner_passport_coverage_label')}
            className="divide-y divide-[#2D3025]/18 border-b border-[#2D3025]/18"
          >
            {/* Exclusive Nationwide Option */}
            <button
              type="button"
              role="checkbox"
              aria-checked={isNationwide}
              data-testid="coverage-option-nationwide"
              onClick={() => {
                triggerHaptic(8);
                if (isNationwide) {
                  setServiceCoverageScope(null);
                  setServiceCoverageRegions(null);
                } else {
                  setServiceCoverageScope('nationwide');
                  setServiceCoverageRegions([]);
                }
                setPassportValidationError(null);
                setPassportMsg(null);
                setPassportModified(true);
              }}
              className="w-full min-h-[44px] py-2 flex items-center gap-3.5 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
            >
              <span
                className={`w-[21px] h-[21px] rounded-[5px] shrink-0 flex items-center justify-center transition-colors ${
                  isNationwide
                    ? 'bg-[#800020] border border-[#800020] text-white'
                    : 'bg-transparent border-[1.75px] border-[#2D3025]/70'
                }`}
              >
                {isNationwide && <Check size={14} strokeWidth={2.8} />}
              </span>
              <span className="text-[15px] leading-snug text-[#2D3025]">
                {nationwideLabel}
              </span>
            </button>

            {/* Canonical Regions for Active Country */}
            {activeCountryRegionIds.map((regionId) => {
              const isSelected =
                !isNationwide &&
                serviceCoverageScope === 'regional' &&
                Array.isArray(serviceCoverageRegions) &&
                serviceCoverageRegions.includes(regionId);

              return (
                <button
                  key={regionId}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  data-testid={`coverage-option-${regionId}`}
                  onClick={() => {
                    triggerHaptic(8);
                    const currentRegions =
                      serviceCoverageScope === 'regional' && Array.isArray(serviceCoverageRegions)
                        ? serviceCoverageRegions
                        : [];
                    const nextRegions = isSelected
                      ? currentRegions.filter((r) => r !== regionId)
                      : sanitizeServiceCoverageRegions([...currentRegions, regionId], selectedCountryId);
                    if (nextRegions.length > 0) {
                      setServiceCoverageScope('regional');
                      setServiceCoverageRegions(nextRegions);
                    } else {
                      setServiceCoverageScope(null);
                      setServiceCoverageRegions(null);
                    }
                    setPassportValidationError(null);
                    setPassportMsg(null);
                    setPassportModified(true);
                  }}
                  className="w-full min-h-[44px] py-2 flex items-center gap-3.5 text-left hover:bg-[#2D3025]/[0.03] transition-colors cursor-pointer"
                >
                  <span
                    className={`w-[21px] h-[21px] rounded-[5px] shrink-0 flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-[#800020] border border-[#800020] text-white'
                        : 'bg-transparent border-[1.75px] border-[#2D3025]/70'
                    }`}
                  >
                    {isSelected && <Check size={14} strokeWidth={2.8} />}
                  </span>
                  <span className="text-[15px] leading-snug text-[#2D3025] break-words">
                    {getRegionLabel(regionId)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Inline Validation / Save Feedback */}
        {passportValidationError && (
          <div
            role="alert"
            className="p-3 rounded-[10px] bg-[#800020]/8 border border-[#800020]/30 text-[13px] font-medium text-[#800020] flex items-start gap-2"
          >
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{passportValidationError}</span>
          </div>
        )}
        {passportMsg && (
          <div
            role="status"
            data-testid="service-area-save-feedback"
            className={`p-2.5 rounded-[10px] text-[13px] leading-snug border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        {/* Primary CTA */}
        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            data-testid="save-service-area-btn"
            disabled={passportSaving}
            onClick={() =>
              onSaveDraft({
                successMessage: tPassport('partner_passport_saved_service_area'),
              })
            }
            className="w-full min-h-[50px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] active:scale-[0.99] text-white text-[15.5px] font-semibold transition-all cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
          >
            {passportSaving
              ? tPassport('partner_passport_saving')
              : tPassport('partner_passport_save_service_area')}
          </button>

          <button
            type="button"
            data-testid="service-area-save-continue-btn"
            disabled={passportSaving}
            onClick={() =>
              handleSaveAndContinue(
                { successMessage: tPassport('partner_passport_saved_service_area') },
                'intro_photo'
              )
            }
            className="w-full min-h-[46px] px-5 py-2.5 rounded-[12px] border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[14.5px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {onboardingCopy.saveAndContinueCta} →
          </button>

          <p className="text-[12px] leading-relaxed text-[#2D3025]/62">
            {tPassport('partner_passport_coverage_help')}
          </p>
          {serviceCoverageScope === null && (
            <p className="text-[12px] leading-relaxed text-[#2D3025]/60 italic">
              {tPassport('partner_passport_coverage_legacy_note')}
            </p>
          )}
        </div>
      </div>
    );
  }

  /* ======================== EDITOR 1: PREDSTAVLJANJE I FOTOGRAFIJA ======================== */
  if (section === 'intro_photo') {
    const wordCount = passportIntroDraft.trim() ? passportIntroDraft.trim().split(/\s+/).length : 0;
    const overLimit = wordCount > 200;

    return (
      <div className="text-left space-y-6 animate-fade-in" data-testid="partner-intro-photo-editor">
        <PartnerPassportBackHeader
          title={tPassport('partner_passport_row_intro_photo')}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        {/* Editorial Approval Status & Feedback placed directly alongside Intro/Photo */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2D3025]/12 flex-wrap">
          <span className="text-[13.5px] font-medium text-[#2D3025]/72">
            {edCopy.editorialReviewStatus}
          </span>
          <span
            className={`text-[13px] font-semibold ${
              passportReviewStatus === 'approved'
                ? 'text-[#3B5740]'
                : passportReviewStatus === 'pending_review'
                  ? 'text-[#8A6D3B]'
                  : passportReviewStatus === 'changes_requested'
                    ? 'text-[#800020]'
                    : 'text-[#2D3025]/75'
            }`}
          >
            {summaries.introPhoto}
          </span>
        </div>

        {passportReviewNote && (
          <div className="p-3.5 rounded-xl bg-[#9A7B4F]/10 border border-[#9A7B4F]/25 text-[13.5px] text-[#5B4524] leading-relaxed">
            <strong>{edCopy.editorialFeedback}</strong> {passportReviewNote}
          </div>
        )}

        {/* Partner Identity Type */}
        <div className="space-y-2">
          <label className="block text-[15px] font-bold text-[#2D3025]">
            {edCopy.partnerType}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="partner-type-individual"
              aria-pressed={passportPartnerType === 'Individual'}
              onClick={() => {
                triggerHaptic(6);
                setPassportPartnerType('Individual');
                setPassportModified(true);
              }}
              className={`min-h-[54px] p-3 rounded-[10px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                passportPartnerType === 'Individual'
                  ? 'bg-[#800020]/8 border-[#800020] text-[#2D3025]'
                  : 'bg-[#FAF9F5] border-[#2D3025]/25 text-[#2D3025]/80 hover:border-[#2D3025]/45'
              }`}
            >
              <User size={19} className={passportPartnerType === 'Individual' ? 'text-[#800020]' : 'text-[#2D3025]/60'} />
              <div className="min-w-0">
                <div className="text-[14.5px] font-semibold leading-snug">
                  {edCopy.individualTitle}
                </div>
                <div className="text-[12px] text-[#2D3025]/65 leading-snug">
                  {edCopy.individualSub}
                </div>
              </div>
            </button>

            <button
              type="button"
              data-testid="partner-type-organisation"
              aria-pressed={passportPartnerType === 'Organisation'}
              onClick={() => {
                triggerHaptic(6);
                setPassportPartnerType('Organisation');
                setPassportModified(true);
              }}
              className={`min-h-[54px] p-3 rounded-[10px] border text-left transition-all cursor-pointer flex items-center gap-3 ${
                passportPartnerType === 'Organisation'
                  ? 'bg-[#800020]/8 border-[#800020] text-[#2D3025]'
                  : 'bg-[#FAF9F5] border-[#2D3025]/25 text-[#2D3025]/80 hover:border-[#2D3025]/45'
              }`}
            >
              <Building2 size={19} className={passportPartnerType === 'Organisation' ? 'text-[#800020]' : 'text-[#2D3025]/60'} />
              <div className="min-w-0">
                <div className="text-[14.5px] font-semibold leading-snug">
                  {edCopy.orgTitle}
                </div>
                <div className="text-[12px] text-[#2D3025]/65 leading-snug">
                  {edCopy.orgSub}
                </div>
              </div>
            </button>
          </div>
        </div>

        {/* Professional Introduction (partner text stays in original language) */}
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="partner-intro-textarea" className="text-[15px] font-bold text-[#2D3025]">
              {edCopy.professionalIntro}
            </label>
            <span className={`text-[12.5px] font-medium ${overLimit ? 'text-[#800020] font-bold' : 'text-[#2D3025]/65'}`}>
              {wordCount} / 200 {edCopy.words}
            </span>
          </div>
          <textarea
            id="partner-intro-textarea"
            rows={5}
            placeholder={edCopy.introPlaceholder}
            value={passportIntroDraft}
            onChange={(e) => {
              setPassportIntroDraft(e.target.value);
              setPassportModified(true);
              setPassportMsg(null);
            }}
            className="w-full p-3.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] leading-relaxed text-[#2D3025] outline-none"
          />
        </div>

        {/* Portrait & Consent */}
        <div className="space-y-3.5 pt-2 border-t border-[#2D3025]/15">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[15px] font-bold text-[#2D3025]">
              {edCopy.portraitPhoto}
            </span>
            {activePhotoUrl ? (
              <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#1F4E2F]">
                <CheckCircle2 size={14} />
                {edCopy.photoAttached}
              </span>
            ) : (
              <span className="text-[12.5px] text-[#2D3025]/55">
                {edCopy.noPhotoYet}
              </span>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full overflow-hidden border border-[#2D3025]/25 bg-[#ECE8DE] flex items-center justify-center shrink-0">
              {activePhotoUrl && !photoLoadError ? (
                <img
                  src={activePhotoUrl}
                  alt={partnerName || 'Partner portrait'}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoLoadError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera size={22} className="text-[#2D3025]/45" />
              )}
            </div>

            <div className="flex-1 space-y-2 min-w-0">
              <p className="text-[13px] leading-snug text-[#2D3025]/72">
                {edCopy.photoHelper}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  id="passport-photo-input"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      await onPhotoFileSelected(file);
                    }
                    e.target.value = '';
                  }}
                />
                <label
                  htmlFor="passport-photo-input"
                  className="min-h-[44px] px-4 py-2 inline-flex items-center bg-white border border-[#2D3025]/25 hover:border-[#800020] rounded-xl text-[13.5px] font-semibold text-[#2D3025] cursor-pointer transition-colors"
                >
                  {activePhotoUrl ? edCopy.changePhoto : edCopy.choosePhoto}
                </label>
                {activePhotoUrl && (
                  <button
                    type="button"
                    onClick={onRemovePhoto}
                    className="min-h-[44px] px-3 py-2 text-[13.5px] font-medium text-[#800020] hover:underline cursor-pointer"
                  >
                    {edCopy.removePhoto}
                  </button>
                )}
              </div>
            </div>
          </div>

          <label className="flex items-start gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              data-testid="passport-photo-consent-checkbox"
              checked={passportPhotoConsent}
              onChange={(e) => {
                setPassportPhotoConsent(e.target.checked);
                setPassportModified(true);
              }}
              className="mt-1 h-[18px] w-[18px] accent-[#800020] shrink-0"
            />
            <span className="text-[13px] leading-snug text-[#2D3025]/80">
              {edCopy.photoConsent}
            </span>
          </label>
        </div>

        {/* Feedback */}
        {passportValidationError && (
          <div role="alert" className="p-3 rounded-[10px] bg-[#800020]/8 border border-[#800020]/30 text-[13px] text-[#800020]">
            {passportValidationError}
          </div>
        )}
        {passportMsg && (
          <div
            role="status"
            className={`p-3 rounded-[10px] text-[13.5px] border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        {/* Primary & Review Submission Actions */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            data-testid="intro-save-draft-btn"
            disabled={passportSaving || overLimit}
            onClick={() =>
              onSaveDraft({
                successMessage: tPassport('partner_passport_saved_draft'),
                markEditorialDraft: true,
              })
            }
            className="w-full min-h-[50px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[15.5px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {passportSaving ? tPassport('partner_passport_saving') : tPassport('partner_passport_save_draft')}
          </button>

          <button
            type="button"
            data-testid="intro-submit-review-btn"
            disabled={
              passportSaving ||
              reconcilingSubmitStatus ||
              overLimit ||
              !readiness.canSubmit ||
              submissionOutcomeState === 'submission_outcome_unknown' ||
              passportReviewStatus === 'pending_review' ||
              showSubmittedGreen
            }
            onClick={onSubmitForReview}
            className={`w-full min-h-[48px] px-5 py-2.5 rounded-[12px] border text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
              showSubmittedGreen || passportReviewStatus === 'pending_review'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/40 text-[#1F4E2F]'
                : 'bg-[#FAF9F5] border-[#800020] text-[#800020] hover:bg-[#800020]/5'
            }`}
          >
            {passportSaving
              ? onboardingCopy.submittingForReviewCta
              : showSubmittedGreen || passportReviewStatus === 'pending_review'
                ? `✓ ${tPassport('partner_passport_submitted_review')}`
                : tPassport('partner_passport_submit_review')}
          </button>

          <button
            type="button"
            data-testid="intro-save-continue-btn"
            disabled={passportSaving || overLimit}
            onClick={() =>
              handleSaveAndContinue(
                {
                  successMessage: tPassport('partner_passport_saved_draft'),
                  markEditorialDraft: true,
                },
                'overview'
              )
            }
            className="w-full min-h-[44px] px-5 py-2 rounded-[12px] border border-[#2D3025]/20 text-[#2D3025] hover:bg-[#2D3025]/[0.03] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-55"
          >
            {onboardingCopy.saveAndContinueCta} →
          </button>
        </div>
      </div>
    );
  }

  /* ======================== EDITOR 2: KONTAKT I LICENCE ======================== */
  if (section === 'contact_licence') {
    const taxSpec = getPartnerTaxSpec(selectedCountryId);
    const pibTrimmed = passportPib.trim();
    const pibValid = validatePartnerTaxId(pibTrimmed, selectedCountryId);

    return (
      <div className="text-left space-y-6 animate-fade-in" data-testid="partner-contact-licence-editor">
        <PartnerPassportBackHeader
          title={tPassport('partner_passport_row_contact_licence')}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        <p className="text-[13.5px] leading-relaxed text-[#2D3025]/72">
          {edCopy.directContactHint}
        </p>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="partner-contact-phone" className="block text-[14.5px] font-bold text-[#2D3025]">
              {edCopy.phoneNumber}
            </label>
            <input
              id="partner-contact-phone"
              type="tel"
              placeholder={taxSpec.samplePhone}
              value={profContactPhone}
              onChange={(e) => {
                setProfContactPhone(e.target.value);
                setPassportModified(true);
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="partner-contact-email" className="block text-[14.5px] font-bold text-[#2D3025]">
              {edCopy.emailAddress}
            </label>
            <input
              id="partner-contact-email"
              type="email"
              placeholder={taxSpec.sampleEmail}
              value={profContactEmail}
              onChange={(e) => {
                setProfContactEmail(e.target.value);
                setPassportModified(true);
              }}
              className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
            />
          </div>

          {passportPartnerType === 'Individual' ? (
            <div className="space-y-1.5 pt-2 border-t border-[#2D3025]/15">
              <label htmlFor="partner-guide-licence" className="block text-[14.5px] font-bold text-[#2D3025]">
                {edCopy.guideLicenceId}
              </label>
              <input
                id="partner-guide-licence"
                data-testid="partner-guide-licence-input"
                type="text"
                placeholder={taxSpec.sampleLicence}
                value={passportGuideLicence}
                onChange={(e) => {
                  setPassportGuideLicence(e.target.value);
                  setPassportModified(true);
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
              />
            </div>
          ) : (
            <div className="space-y-4 pt-2 border-t border-[#2D3025]/15">
              <div className="space-y-1.5">
                <label htmlFor="partner-org-website" className="block text-[14.5px] font-bold text-[#2D3025]">
                  {edCopy.orgWebsite}
                </label>
                <input
                  id="partner-org-website"
                  data-testid="partner-org-website-input"
                  type="url"
                  placeholder={taxSpec.sampleWebsite}
                  value={passportWebsite}
                  onChange={(e) => {
                    setPassportWebsite(e.target.value);
                    setPassportModified(true);
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <label htmlFor="partner-org-pib" className="text-[14.5px] font-bold text-[#2D3025]">
                    {edCopy.taxLabel(selectedCountryId)}
                  </label>
                  {pibTrimmed && (
                    <span
                      data-testid="partner-pib-status"
                      className={`text-[12.5px] font-medium ${pibValid ? 'text-[#1F4E2F]' : 'text-[#800020]'}`}
                    >
                      {pibValid ? edCopy.taxValid(selectedCountryId) : edCopy.taxInvalid(selectedCountryId)}
                    </span>
                  )}
                </div>
                <input
                  id="partner-org-pib"
                  data-testid="partner-org-pib-input"
                  type="text"
                  inputMode={taxSpec.alphanumeric ? 'text' : 'numeric'}
                  maxLength={taxSpec.maxLength}
                  placeholder={taxSpec.placeholder}
                  value={passportPib}
                  onChange={(e) => {
                    setPassportPib(sanitizePartnerTaxInput(e.target.value, selectedCountryId));
                    setPassportModified(true);
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {(passportMsg || profContactMsg) && (
          <div
            role="status"
            className={`p-3 rounded-[10px] text-[13.5px] border ${
              (passportMsg?.type === 'error' || profContactMsg?.type === 'error')
                ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                : 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
            }`}
          >
            {passportMsg?.text || profContactMsg?.text}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="save-contact-licence-btn"
            disabled={passportSaving || profContactSaving}
            onClick={() =>
              onSaveDraft({
                successMessage: tPassport('partner_passport_saved_draft'),
                includeContactApi: true,
              })
            }
            className="w-full min-h-[52px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[16px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {passportSaving || profContactSaving
              ? tPassport('partner_passport_saving')
              : tPassport('partner_passport_save_changes')}
          </button>

          <button
            type="button"
            data-testid="contact-save-continue-btn"
            disabled={passportSaving || profContactSaving}
            onClick={() =>
              handleSaveAndContinue(
                {
                  successMessage: tPassport('partner_passport_saved_draft'),
                  includeContactApi: true,
                },
                'transport_languages'
              )
            }
            className="w-full min-h-[46px] px-5 py-2.5 rounded-[12px] border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[14.5px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {onboardingCopy.saveAndContinueCta} →
          </button>
        </div>
      </div>
    );
  }

  /* ======================== EDITOR 3: PREVOZ, NAJAVA I JEZICI ======================== */
  if (section === 'transport_languages') {
    const showGroupSizes = shouldShowTransportCapacityField(
      passportTransportArrangement,
      effectiveCapacities
    );
    const capacityLabelMap: Record<TransportCapacityCategory, string> = {
      '1-4': tPassport('partner_passport_capacity_1_4'),
      '5-8': tPassport('partner_passport_capacity_5_8'),
      '9-19': tPassport('partner_passport_capacity_9_19'),
      '20+': tPassport('partner_passport_capacity_20_plus'),
    };

    return (
      <div className="text-left space-y-6 animate-fade-in" data-testid="partner-transport-languages-editor">
        <PartnerPassportBackHeader
          title={tPassport('partner_passport_row_transport_languages')}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        {/* Transport Arrangement */}
        <div className="space-y-2.5">
          <label htmlFor="partner-transport-arrangement" className="block text-[15px] font-bold text-[#2D3025]">
            {tPassport('partner_passport_transport_arrangement_label')}
          </label>
          <div className="relative">
            <select
              id="partner-transport-arrangement"
              data-testid="partner-transport-arrangement-select"
              value={passportTransportArrangement ?? ''}
              onChange={(e) => {
                const nextArr = sanitizeTransportArrangement(e.target.value);
                setPassportTransportArrangement(nextArr);
                setPassportValidationError(null);
                if (nextArr === 'none') {
                  setPassportTransportCapacities([]);
                  setPassportTransportCapacity('none');
                } else if (offersTransport(nextArr)) {
                  const seeded = resolveEffectiveTransportCapacities(
                    passportTransportCapacities,
                    passportTransportCapacity,
                    nextArr
                  );
                  setPassportTransportCapacities(seeded);
                }
                setPassportModified(true);
              }}
              className="w-full min-h-[48px] appearance-none pl-3.5 pr-10 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none cursor-pointer"
            >
              <option value="">{tPassport('partner_passport_transport_unspecified')}</option>
              <option value="own_fleet">{tPassport('partner_passport_transport_own_fleet')}</option>
              <option value="licensed_carriers">{tPassport('partner_passport_transport_licensed_carriers')}</option>
              <option value="own_and_licensed">{tPassport('partner_passport_transport_own_and_licensed')}</option>
              <option value="none">{tPassport('partner_passport_transport_none')}</option>
            </select>
            <ChevronDown
              size={18}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2D3025]/75"
            />
          </div>

          {passportTransportArrangement === null && effectiveCapacities.length > 0 && (
            <p className="text-[13px] text-[#2D3025]/65 leading-relaxed">
              {tPassport('partner_passport_transport_legacy_note')}
            </p>
          )}

          {showGroupSizes && (
            <div className="space-y-1 pt-2">
              <div className="text-[14px] font-semibold text-[#2D3025]">
                {tPassport('partner_passport_group_sizes_label')}
              </div>
              <div className="divide-y divide-[#2D3025]/15 border-b border-[#2D3025]/15">
                {TRANSPORT_CAPACITY_CATEGORIES.map((cat) => {
                  const isSelected = effectiveCapacities.includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      onClick={() => {
                        triggerHaptic(8);
                        const current = resolveEffectiveTransportCapacities(
                          passportTransportCapacities,
                          passportTransportCapacity,
                          passportTransportArrangement
                        );
                        const next = isSelected
                          ? current.filter((c) => c !== cat)
                          : sanitizeTransportCapacities([...current, cat]);
                        setPassportTransportCapacities(next);
                        setPassportTransportCapacity(next.length > 0 ? next[next.length - 1] : 'none');
                        setPassportValidationError(null);
                        setPassportModified(true);
                      }}
                      className="w-full min-h-[48px] py-2.5 flex items-center gap-3.5 text-left cursor-pointer"
                    >
                      <span
                        className={`w-[22px] h-[22px] rounded-[5px] shrink-0 flex items-center justify-center ${
                          isSelected
                            ? 'bg-[#800020] border border-[#800020] text-white'
                            : 'border-[1.75px] border-[#2D3025]/70'
                        }`}
                      >
                        {isSelected && <Check size={14} strokeWidth={2.8} />}
                      </span>
                      <span className="text-[15px] text-[#2D3025]">{capacityLabelMap[cat]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Minimum Advance Notice */}
        <div className="space-y-2.5 pt-2 border-t border-[#2D3025]/15">
          <label className="block text-[15px] font-bold text-[#2D3025]">
            {edCopy.minNotice}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { value: 'same_day', label: edCopy.noticeSameDay },
              { value: '24h', label: edCopy.notice24h },
              { value: '48h', label: edCopy.notice48h },
            ].map((opt) => {
              const active = passportNoticeWindow === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    triggerHaptic(6);
                    setPassportNoticeWindow(opt.value);
                    setPassportModified(true);
                  }}
                  className={`min-h-[44px] px-2.5 py-2 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#800020] text-white'
                      : 'bg-[#ECE8DE] text-[#2D3025] hover:bg-[#E2DDD0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Operational Languages */}
        <div className="space-y-1 pt-2 border-t border-[#2D3025]/15">
          <div className="text-[15px] font-bold text-[#2D3025] pb-1">
            {edCopy.languagesOffered}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(selectedCountryId === 'montenegro'
              ? MONTENEGRO_OPERATIONAL_LANGUAGES
              : selectedCountryId === 'croatia'
                ? CROATIA_OPERATIONAL_LANGUAGES
                : selectedCountryId === 'hungary'
                  ? HUNGARY_OPERATIONAL_LANGUAGES
                  : SERBIA_OPERATIONAL_LANGUAGES
            ).map((lang) => {
              const isSelected = passportLanguages.includes(lang);
              const display = localizeLanguageName(lang, activePassportLang);
              const labelText = display.charAt(0).toUpperCase() + display.slice(1);
              return (
                <button
                  key={lang}
                  type="button"
                  role="checkbox"
                  aria-checked={isSelected}
                  onClick={() => {
                    triggerHaptic(6);
                    if (isSelected) {
                      if (passportLanguages.length > 1) {
                        setPassportLanguages(passportLanguages.filter((l) => l !== lang));
                        setPassportModified(true);
                      }
                    } else {
                      setPassportLanguages([...passportLanguages, lang]);
                      setPassportModified(true);
                    }
                  }}
                  className={`min-h-[46px] px-3 py-2 rounded-[10px] border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#800020]/8 border-[#800020] text-[#2D3025] font-semibold'
                      : 'bg-[#FAF9F5] border-[#2D3025]/25 text-[#2D3025]/85 hover:border-[#2D3025]/45'
                  }`}
                >
                  <span
                    className={`w-[18px] h-[18px] rounded-[4px] shrink-0 flex items-center justify-center ${
                      isSelected
                        ? 'bg-[#800020] text-white'
                        : 'border-[1.5px] border-[#2D3025]/65'
                    }`}
                  >
                    {isSelected && <Check size={12} strokeWidth={2.8} />}
                  </span>
                  <span className="text-[14.5px] leading-tight break-words">{labelText}</span>
                </button>
              );
            })}
          </div>
        </div>

        {passportValidationError && (
          <div role="alert" className="p-3 rounded-[10px] bg-[#800020]/8 border border-[#800020]/30 text-[13px] text-[#800020]">
            {passportValidationError}
          </div>
        )}
        {passportMsg && (
          <div
            role="status"
            className={`p-3 rounded-[10px] text-[13.5px] border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            data-testid="save-transport-languages-btn"
            disabled={passportSaving}
            onClick={() => onSaveDraft({ successMessage: tPassport('partner_passport_saved_draft') })}
            className="w-full min-h-[52px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[16px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {passportSaving ? tPassport('partner_passport_saving') : tPassport('partner_passport_save_changes')}
          </button>

          <button
            type="button"
            data-testid="transport-save-continue-btn"
            disabled={passportSaving}
            onClick={() =>
              handleSaveAndContinue(
                { successMessage: tPassport('partner_passport_saved_draft') },
                'service_area'
              )
            }
            className="w-full min-h-[46px] px-5 py-2.5 rounded-[12px] border border-[#800020] text-[#800020] hover:bg-[#800020]/5 text-[14.5px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
          >
            {onboardingCopy.saveAndContinueCta} →
          </button>
        </div>
      </div>
    );
  }

  /* ======================== EDITOR 5: MEDICINSKA PRAKSA (MEDICAL PRACTICE) ======================== */
  if (section === 'medical_clinical') {
    const med = passportMedicalCredentials;
    const updateMed = (patch: Partial<MedicalCredentialsDraft>) => {
      setPassportMedicalCredentials({ ...med, ...patch });
      setPassportModified(true);
      setPassportMsg(null);
    };

    const verificationLabel =
      passportMedicalVerificationStatus === 'verified'
        ? (isSr ? 'Verifikovana medicinska praksa' : 'Verified Medical Practice')
        : passportMedicalVerificationStatus === 'pending_review'
          ? (isSr ? 'Čeka IDEMO Studio verifikaciju' : 'Pending Studio Verification')
          : passportMedicalVerificationStatus === 'suspended'
            ? (isSr ? 'Suspendovano' : 'Suspended')
            : (isSr ? 'Nije aktivirano' : 'Not Activated');

    return (
      <div className="text-left space-y-6 animate-fade-in" data-testid="partner-medical-clinical-editor">
        <PartnerPassportBackHeader
          title={isSr ? 'Medicinska praksa' : 'Medical Practice'}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        {/* Verification Status Row */}
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#2D3025]/12 flex-wrap">
          <span className="text-[13.5px] font-medium text-[#2D3025]/72">
            {isSr ? 'Status medicinske verifikacije' : 'Clinical verification status'}
          </span>
          <span
            data-testid="passport-medical-verification-badge"
            className={`text-[13px] font-semibold ${
              passportMedicalVerificationStatus === 'verified'
                ? 'text-[#3B5740]'
                : passportMedicalVerificationStatus === 'pending_review'
                  ? 'text-[#8A6D3B]'
                  : passportMedicalVerificationStatus === 'suspended'
                    ? 'text-[#800020]'
                    : 'text-[#2D3025]/68'
            }`}
          >
            {verificationLabel}
          </span>
        </div>

        {/* Activation Toggle */}
        <label className="flex items-start gap-3 p-3.5 rounded-[12px] bg-[#F4F1EA] border border-[#2D3025]/15 cursor-pointer">
          <input
            type="checkbox"
            data-testid="passport-medical-enabled-toggle"
            checked={med.enabled}
            onChange={(e) => updateMed({ enabled: e.target.checked })}
            className="mt-1 h-[18px] w-[18px] accent-[#800020] shrink-0"
          />
          <div className="space-y-0.5">
            <span className="block text-[15px] font-bold text-[#2D3025]">
              {isSr
                ? 'Ovaj partner je licencirana medicinska, stomatološka ili estetska ustanova'
                : 'This partner operates a licensed medical, dental, or aesthetic practice'}
            </span>
            <span className="block text-[12.5px] text-[#2D3025]/70 leading-snug">
              {isSr
                ? 'Aktivira klinička polja za IDEMO Studio verifikaciju i prikaz akreditacija gostima.'
                : 'Unlocks clinical credentials for IDEMO Studio verification and traveler trust summaries.'}
            </span>
          </div>
        </label>

        {med.enabled && (
          <div className="space-y-6">
            {/* 1. Primary Medical Specialties */}
            <div className="space-y-2">
              <label className="block text-[15px] font-bold text-[#2D3025]">
                {isSr ? 'Kliničke specijalnosti' : 'Clinical specialties'}
              </label>
              <div className="grid grid-cols-1 gap-2">
                {MEDICAL_SUBCATEGORIES.map((sub) => {
                  const isSelected = med.specialties.includes(sub.id);
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isSelected}
                      data-testid={`passport-medical-specialty-${sub.id}`}
                      onClick={() => {
                        triggerHaptic(6);
                        const next = isSelected
                          ? med.specialties.filter((s) => s !== sub.id)
                          : [...med.specialties, sub.id];
                        updateMed({ specialties: next });
                      }}
                      className={`min-h-[46px] px-3.5 py-2.5 rounded-[10px] border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#800020]/8 border-[#800020] text-[#2D3025] font-semibold'
                          : 'bg-[#FAF9F5] border-[#2D3025]/25 text-[#2D3025]/85 hover:border-[#2D3025]/45'
                      }`}
                    >
                      <span
                        className={`w-[18px] h-[18px] rounded-[4px] shrink-0 flex items-center justify-center ${
                          isSelected ? 'bg-[#800020] text-white' : 'border-[1.5px] border-[#2D3025]/65'
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={2.8} />}
                      </span>
                      <span className="text-[14.5px]">
                        {getMedicalSubcategoryLabel(sub.id, activePassportLang)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Regulatory & Specialist Details */}
            <div className="space-y-4 pt-2 border-t border-[#2D3025]/15">
              <div className="space-y-1.5">
                <label htmlFor="medical-ministry-license" className="block text-[14.5px] font-bold text-[#2D3025]">
                  {selectedCountryId === 'montenegro'
                    ? isSr
                      ? 'Rešenje / Licenca Ministarstva zdravlja CG'
                      : 'Montenegro Ministry of Health License Number'
                    : selectedCountryId === 'croatia'
                      ? isSr
                        ? 'Rješenje / Licenca Ministarstva zdravstva RH'
                        : 'Croatian Ministry of Health License Number'
                      : selectedCountryId === 'hungary'
                        ? isSr
                          ? 'Licenca Nacionalnog centra za javno zdravlje Mađarske (NNGYK)'
                          : 'Hungarian National Public Health Center (NNGYK) License Number'
                        : selectedCountryId === 'turkey'
                          ? isSr
                            ? 'Licenca Ministarstva zdravlja Turske (T.C. Sağlık Bakanlığı)'
                            : 'Turkish Ministry of Health (T.C. Sağlık Bakanlığı) License Number'
                          : isSr
                            ? 'Rešenje / Licenca Ministarstva zdravlja RS'
                            : 'Serbian Ministry of Health License Number'}
                </label>
                <input
                  id="medical-ministry-license"
                  data-testid="passport-medical-license-input"
                  type="text"
                  maxLength={80}
                  placeholder="530-01-00123/2024-09"
                  value={med.ministryLicenseNumber}
                  onChange={(e) => updateMed({ ministryLicenseNumber: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="medical-chamber-id" className="block text-[14.5px] font-bold text-[#2D3025]">
                  {isSr ? 'Broj licence Lekarske / Stomatološke komore' : 'Medical / Dental Chamber Registration ID'}
                </label>
                <input
                  id="medical-chamber-id"
                  data-testid="passport-medical-chamber-input"
                  type="text"
                  maxLength={80}
                  placeholder="LKS / SKS ID"
                  value={med.chamberRegistrationId}
                  onChange={(e) => updateMed({ chamberRegistrationId: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="medical-lead-specialist" className="block text-[14.5px] font-bold text-[#2D3025]">
                  {isSr ? 'Vodeći specijalista / medicinski direktor' : 'Lead specialist / medical director'}
                </label>
                <input
                  id="medical-lead-specialist"
                  data-testid="passport-medical-lead-input"
                  type="text"
                  maxLength={120}
                  placeholder={isSr ? 'Prim. dr ...' : 'Dr. ...'}
                  value={med.leadSpecialistName}
                  onChange={(e) => updateMed({ leadSpecialistName: e.target.value })}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                />
              </div>
            </div>

            {/* 3. Accreditations */}
            <div className="space-y-2 pt-2 border-t border-[#2D3025]/15">
              <label className="block text-[14.5px] font-bold text-[#2D3025]">
                {isSr ? 'Akreditacije i članstva' : 'Accreditations & memberships'}
              </label>
              <div className="flex flex-wrap gap-2">
                {MEDICAL_ACCREDITATION_OPTIONS.map((acc) => {
                  const selected = med.accreditations.includes(acc);
                  return (
                    <button
                      key={acc}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        triggerHaptic(5);
                        const next = selected
                          ? med.accreditations.filter((a) => a !== acc)
                          : [...med.accreditations, acc];
                        updateMed({ accreditations: next });
                      }}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl text-[13.5px] font-medium border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#2D3025] text-[#FAF9F5] border-[#2D3025]'
                          : 'bg-white text-[#2D3025] border-[#2D3025]/20 hover:border-[#2D3025]/45'
                      }`}
                    >
                      {acc}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. International Patient Readiness & Recovery Pacing */}
            <div className="space-y-3.5 pt-2 border-t border-[#2D3025]/15">
              <h3 className="text-[15px] font-bold text-[#2D3025]">
                {isSr ? 'Podrška međunarodnim pacijentima i oporavak' : 'International patient readiness & recovery'}
              </h3>

              <div className="space-y-2">
                {[
                  {
                    key: 'internationalCoordinator' as const,
                    label: isSr ? 'Koordinator za međunarodne pacijente' : 'Dedicated international patient coordinator',
                  },
                  {
                    key: 'remotePreConsult' as const,
                    label: isSr ? 'Online pred-konsultacije pre dolaska' : 'Remote video/photo pre-consultation available',
                  },
                  {
                    key: 'airportTransferSupport' as const,
                    label: isSr ? 'Organizacija aerodromskog transfera' : 'Airport transfer coordination available',
                  },
                  {
                    key: 'recoveryStayCoordination' as const,
                    label: isSr ? 'Preporuka / koordinacija smeštaja za oporavak' : 'Recovery stay coordination near clinic',
                  },
                ].map((item) => (
                  <label key={item.key} className="flex items-center gap-3 min-h-[40px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(med[item.key])}
                      onChange={(e) => updateMed({ [item.key]: e.target.checked })}
                      className="h-[18px] w-[18px] accent-[#800020] shrink-0"
                    />
                    <span className="text-[14px] text-[#2D3025]">{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <label htmlFor="medical-typical-stay" className="block text-[13.5px] font-bold text-[#2D3025]">
                    {isSr ? 'Uobičajeno trajanje boravka' : 'Typical stay duration'}
                  </label>
                  <input
                    id="medical-typical-stay"
                    type="text"
                    maxLength={60}
                    placeholder={isSr ? 'npr. 3–5 dana' : 'e.g. 3–5 days'}
                    value={med.typicalStayDays}
                    onChange={(e) => updateMed({ typicalStayDays: e.target.value })}
                    className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="medical-recovery-pace" className="block text-[13.5px] font-bold text-[#2D3025]">
                    {isSr ? 'Preporučeni tempo između termina' : 'Recommended between-visit pace'}
                  </label>
                  <select
                    id="medical-recovery-pace"
                    value={med.recoveryPace}
                    onChange={(e) => updateMed({ recoveryPace: e.target.value as RecoveryPaceMode })}
                    className="w-full min-h-[48px] px-3.5 py-2.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] text-[#2D3025] outline-none"
                  >
                    <option value="gentle_calm">
                      {isSr ? 'Miran oporavak (lagane šetnje i kafei)' : 'Gentle & calm nearby outings'}
                    </option>
                    <option value="indoor_uv_safe">
                      {isSr ? 'Zatvoreno i bez sunca (muzeji, galerije)' : 'Indoor & UV-protected (museums, cafés)'}
                    </option>
                    <option value="same_day_active">
                      {isSr ? 'Standardni tempo istog dana' : 'Same-day active exploration'}
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="medical-between-note" className="block text-[13.5px] font-bold text-[#2D3025]">
                  {isSr ? 'Savet za slobodno vreme između termina (do 400 znakova)' : 'Between-appointments advice (max 400 chars)'}
                </label>
                <textarea
                  id="medical-between-note"
                  rows={3}
                  maxLength={400}
                  placeholder={
                    isSr
                      ? 'npr. Između proba i kontrola pacijentima preporučujemo mirne muzeje i lagane šetnje u blizini klinike...'
                      : 'e.g. Between fittings and follow-ups, we recommend calm nearby cafés, galleries, and shaded walks...'
                  }
                  value={med.betweenAppointmentsNote}
                  onChange={(e) => updateMed({ betweenAppointmentsNote: e.target.value })}
                  className="w-full p-3.5 bg-white border border-[#2D3025]/25 focus:border-[#800020] rounded-xl text-[16px] leading-relaxed text-[#2D3025] outline-none"
                />
              </div>
            </div>

            {/* 5. Governance & Clinical Boundary Attestations */}
            <div className="space-y-2.5 pt-2 border-t border-[#2D3025]/15">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={med.transparentFeeRangeConfirmed}
                  onChange={(e) => updateMed({ transparentFeeRangeConfirmed: e.target.checked })}
                  className="mt-1 h-[18px] w-[18px] accent-[#800020] shrink-0"
                />
                <span className="text-[13px] leading-snug text-[#2D3025]/85">
                  {isSr
                    ? 'Potvrđujem da klinika daje jasan i transparentan pisani predračun pre početka tretmana.'
                    : 'I confirm our practice provides transparent written fee ranges prior to treatment.'}
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={med.clinicalBoundaryAttested}
                  onChange={(e) => updateMed({ clinicalBoundaryAttested: e.target.checked })}
                  className="mt-1 h-[18px] w-[18px] accent-[#800020] shrink-0"
                />
                <span className="text-[13px] leading-snug text-[#2D3025]/85">
                  {isSr
                    ? 'Razumem da IDEMO služi isključivo za proverenu orijentaciju i planiranje boravka, a sva klinička dokumentacija i medicinski podaci pacijenata ostaju isključivo u klinici.'
                    : 'I acknowledge IDEMO handles non-clinical orientation and travel planning only; all patient medical records and clinical intake remain strictly within the clinic.'}
                </span>
              </label>
            </div>
          </div>
        )}

        {passportValidationError && (
          <div role="alert" className="p-3 rounded-[10px] bg-[#800020]/8 border border-[#800020]/30 text-[13px] text-[#800020]">
            {passportValidationError}
          </div>
        )}
        {passportMsg && (
          <div
            role="status"
            data-testid="medical-clinical-save-feedback"
            className={`p-3 rounded-[10px] text-[13.5px] border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        <button
          type="button"
          data-testid="save-medical-clinical-btn"
          disabled={passportSaving}
          onClick={() =>
            onSaveDraft({
              successMessage: isSr
                ? 'Podaci medicinske prakse sačuvani.'
                : 'Medical practice credentials saved.',
            })
          }
          className="w-full min-h-[52px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[16px] font-semibold transition-colors cursor-pointer disabled:opacity-55"
        >
          {passportSaving ? tPassport('partner_passport_saving') : tPassport('partner_passport_save_changes')}
        </button>
      </div>
    );
  }

  /* ======================== EDITOR 6: MADE IN SERBIA / MONTENEGRO / CROATIA / HUNGARY ======================== */
  if (section === 'made_in_serbia' && (selectedCountryId === 'serbia' || selectedCountryId === 'montenegro' || selectedCountryId === 'croatia' || selectedCountryId === 'hungary')) {
    return (
      <div className="text-left space-y-5 animate-fade-in">
        <PartnerPassportBackHeader
          title={
            selectedCountryId === 'montenegro'
              ? isSr
                ? 'Stvoreno u Crnoj Gori'
                : 'Made in Montenegro'
              : selectedCountryId === 'croatia'
                ? isSr
                  ? 'Stvoreno u Hrvatskoj'
                  : 'Made in Croatia'
                : selectedCountryId === 'hungary'
                  ? isSr
                    ? 'Stvoreno u Mađarskoj'
                    : 'Made in Hungary'
                  : isSr
                    ? 'Stvoreno u Srbiji'
                    : 'Made in Serbia'
          }
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />
        <PartnerMadeInSerbiaSection
          isSr={isSr}
          countryId={selectedCountryId}
          activePassportLang={activePassportLang}
          isDemoPartner={isDemoPartner}
          passportLanguages={passportLanguages}
          canonicalRegion={canonicalRegion}
          passportNoticeWindow={passportNoticeWindow}
          onSummaryChange={onMadeInSerbiaSummaryChange}
        />
      </div>
    );
  }

  /* ======================== EDITOR 7: HOSPITALITY PROFILE (ORGANISATION OR PRIVATE ESCAPES ELIGIBLE) ======================== */
  if (section === 'hospitality_profile' && canAccessHospitalityPassport) {
    const hCopy = getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang));
    return (
      <div className="text-left space-y-5 animate-fade-in" data-testid="partner-hospitality-profile-editor">
        <PartnerPassportBackHeader
          title={hCopy.passportSectionTitle}
          backLabel={tPassport('partner_passport_back')}
          onBack={handleBackToOverview}
        />

        <HospitalityPassportEditorSection
          language={activePassportLang}
          partnerId={partnerId || (isDemoPartner ? 'UNO1' : null)}
          countryCode={
            selectedCountryId === 'montenegro'
              ? 'ME'
              : selectedCountryId === 'croatia'
                ? 'HR'
                : selectedCountryId === 'hungary'
                  ? 'HU'
                  : selectedCountryId === 'turkey'
                    ? 'TR'
                    : selectedCountryId === 'spain'
                      ? 'ES'
                      : selectedCountryId === 'greece'
                        ? 'GR'
                        : selectedCountryId === 'italy'
                          ? 'IT'
                          : 'RS'
          }
          draft={passportHospitalityDraft}
          published={passportHospitalityPublished}
          verificationStatus={passportHospitalityVerificationStatus}
          fallbackPhone={profContactPhone || null}
          fallbackEmail={profContactEmail || null}
          fallbackWebsite={passportWebsite || null}
          onChange={(nextDraft) => {
            setPassportHospitalityDraft?.(nextDraft);
            setPassportModified(true);
            setPassportMsg(null);
          }}
        />

        {passportMsg && (
          <div
            className={`p-3 rounded-[10px] text-[13.5px] border ${
              passportMsg.type === 'success'
                ? 'bg-[#EDF5EF] border-[#2E6B42]/25 text-[#1F4E2F]'
                : passportMsg.type === 'error'
                  ? 'bg-[#800020]/8 border-[#800020]/30 text-[#800020]'
                  : 'bg-[#F2EFE7] border-[#2D3025]/15 text-[#2D3025]'
            }`}
          >
            {passportMsg.text}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            data-testid="save-hospitality-profile-btn"
            disabled={passportSaving || passportHospitalityVerificationStatus === 'suspended'}
            onClick={() => {
              const hospCopy = getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang));
              onSaveDraft({
                successMessage: hospCopy.passportProfileCompleteBadge,
              });
            }}
            className="flex-1 min-h-[52px] px-5 py-3 rounded-[12px] bg-[#800020] hover:bg-[#6A001A] text-white text-[15px] font-semibold transition-colors cursor-pointer disabled:opacity-45"
          >
            {passportSaving
              ? tPassport('partner_passport_saving')
              : getPrivateEscapesCopy(normalizeSupportedLang(activePassportLang)).passportSaveProfileBtn}
          </button>
        </div>
      </div>
    );
  }

  return null;
};
