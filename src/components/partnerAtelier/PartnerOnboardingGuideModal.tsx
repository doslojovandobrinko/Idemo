/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner Onboarding Contextual Assistance (Stage P1)
 *
 * - Reuses the exact standardized IDEMO lighter/dark sage convex `?` button spec
 *   (24px visible circular sage button `#65765F` with crisp `#FAF9F5` `?` mark
 *   centered inside a minimum 44x44px tactile touch target).
 * - Localized across all 7 supported IDEMO languages (en, sr, hu, de, es, ru, zh).
 * - Strictly plain everyday language, zero technical jargon, zero secrets, and
 *   neutral assistance wording (never promising automated email PIN resets).
 */

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ClipboardList, KeyRound, ShieldCheck, UserCheck } from 'lucide-react';
import { resolveAtelierLang, type AtelierLangCode } from './atelierCopy';
import { PARTNER_ASSISTANCE_EMAIL } from '../../lib/partnerOnboardingState';
import { HandbookQuickHelpSheet } from '../handbookEngine/HandbookQuickHelpSheet';
import {
  resolveHandbookLang,
  type HandbookPageId,
} from './handbook/partnerHandbookContent';
import {
  PARTNER_QUICK_HELP_TOPICS,
  PARTNER_QUICK_HELP_UI,
} from './handbook/partnerQuickHelpContent';

export type PartnerOnboardingHelpTopic =
  | 'community_pin'
  | 'first_time_activation'
  | 'returning_login'
  | 'passport_steps';

interface HelpTopicContent {
  eyebrow: string;
  title: string;
  bullets: readonly string[];
  footerNote: string;
  closeLabel: string;
}

const HELP_COPY: Record<AtelierLangCode, Record<PartnerOnboardingHelpTopic, HelpTopicContent>> = {
  sr: {
    community_pin: {
      eyebrow: 'POMOĆ · ZAJEDNICA PARTNERA',
      title: 'Čemu služi pozivni PIN?',
      bullets: [
        'Pozivni PIN otvara IDEMO zajednicu partnera za ovu zemlju.',
        'Pozivni PIN nije vaša lična lozinka za ulaz u Moju radionicu.',
        'Svoj lični partnerski kod i lični PIN kreirate nakon što izaberete „Postanite IDEMO partner“.',
      ],
      footerNote: `Ako nemate pozivni PIN ili vam je potrebna pomoć, obratite se IDEMO timu na ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Zatvori',
    },
    first_time_activation: {
      eyebrow: 'POMOĆ · PRVA REGISTRACIJA',
      title: 'Kako kreirate svoj partnerski pristup',
      bullets: [
        'Korisničko ime ili lozinka putem e-pošte nisu potrebni.',
        'U prvom koraku unosite aktivacione podatke iz IDEMO poziva da biste pokrenuli kreiranje naloga.',
        'U drugom koraku birate svoj lični partnerski kod i lični četvorocifreni PIN koje ćete koristiti za buduće prijave u Moju radionicu.',
      ],
      footerNote: `Za pomoć oko aktivacije obratite se IDEMO timu na ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Zatvori',
    },
    returning_login: {
      eyebrow: 'POMOĆ · MOJA RADIONICA',
      title: 'Prijava postojećih partnera',
      bullets: [
        'Za ulaz u Moju radionicu koristite svoj lični partnerski kod i lični četvorocifreni PIN.',
        'Pozivni PIN za zajednicu partnera ne služi za prijavu u Moju radionicu.',
        'Ako ste prvi put ovde, vratite se korak unazad i izaberite „Postanite IDEMO partner“.',
      ],
      footerNote: `Ako ste zaboravili svoj kod ili PIN, kontaktirajte IDEMO tim na ${PARTNER_ASSISTANCE_EMAIL} radi provere i pomoći.`,
      closeLabel: 'Zatvori',
    },
    passport_steps: {
      eyebrow: 'POMOĆ · PARTNERSKI PASOŠ',
      title: 'Kako popunjavate i šaljete pasoš',
      bullets: [
        'Popunite osnovne podatke, usluge i područje rada, kao i svoje predstavljanje i fotografiju.',
        'Možete sačuvati promene u bilo kom trenutku i nastaviti kasnije kroz Moju radionicu.',
        'Kada ste spremni, pošaljite pasoš na pregled. Nakon pregleda IDEMO tima vaš profil može biti odobren.',
      ],
      footerNote: `Ako vam je potrebna podrška, pišite na ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Zatvori',
    },
  },
  en: {
    community_pin: {
      eyebrow: 'HELP · PARTNER COMMUNITY',
      title: 'What is the Community invitation PIN?',
      bullets: [
        'The Community invitation PIN opens the IDEMO Partner Community for this country.',
        'It is not your personal sign-in PIN for My Atelier.',
        'You will create your own personal partner code and 4-digit PIN after selecting "Become an IDEMO Partner".',
      ],
      footerNote: `If you need assistance with an invitation PIN, contact the IDEMO team at ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Close',
    },
    first_time_activation: {
      eyebrow: 'HELP · FIRST-TIME REGISTRATION',
      title: 'How to create your partner account',
      bullets: [
        'No separate username or email password is required.',
        'First, enter the activation details shared by the IDEMO team to start creating your profile.',
        'Next, choose your own personal partner code and 4-digit PIN to use whenever you return to My Atelier.',
      ],
      footerNote: `If you need assistance during registration, contact the IDEMO team at ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Close',
    },
    returning_login: {
      eyebrow: 'HELP · MY ATELIER',
      title: 'Signing in as an existing partner',
      bullets: [
        'Sign in using your personal partner code and your personal 4-digit PIN.',
        'The shared Community invitation PIN does not sign you into My Atelier.',
        'If this is your first time, choose "Become an IDEMO Partner" instead.',
      ],
      footerNote: `If you need assistance with your code or PIN, contact the IDEMO team at ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Close',
    },
    passport_steps: {
      eyebrow: 'HELP · PARTNER PASSPORT',
      title: 'Completing and submitting your Passport',
      bullets: [
        'Complete your basic contact details, services & coverage area, and your introduction & photograph.',
        'You can save your progress at any step and return later via My Atelier.',
        'Submit for review when ready. Your profile remains under review until explicitly approved by the IDEMO team.',
      ],
      footerNote: `For assistance, contact ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Close',
    },
  },
  hu: {
    community_pin: {
      eyebrow: 'SEGÍTSÉG · PARTNERKÖZÖSSÉG',
      title: 'Mire szolgál a meghívó PIN-kód?',
      bullets: [
        'A meghívó PIN-kód megnyitja az IDEMO Partnerközösséget ebben az országban.',
        'Ez nem a személyes bejelentkezési PIN-kódja a Műhelyembe.',
        'Saját partnerkódját és 4 számjegyű PIN-kódját a „Legyen IDEMO partner” lépésben hozza létre.',
      ],
      footerNote: `Segítségért forduljon az IDEMO csapatához: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Bezárás',
    },
    first_time_activation: {
      eyebrow: 'SEGÍTSÉG · ELSŐ REGISZTRÁCIÓ',
      title: 'Hogyan hozhatja létre partnerfiókját',
      bullets: [
        'Külön felhasználónévre vagy e-mailes jelszóra nincs szükség.',
        'Először adja meg az IDEMO csapattól kapott aktiválási adatokat.',
        'Ezután válassza ki saját személyes partnerkódját és 4 számjegyű PIN-kódját a jövőbeli belépésekhez.',
      ],
      footerNote: `Aktiválási segítségért írjon az IDEMO csapatának: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Bezárás',
    },
    returning_login: {
      eyebrow: 'SEGÍTSÉG · MŰHELYEM',
      title: 'Bejelentkezés meglévő partnereknek',
      bullets: [
        'Lépjen be a személyes partnerkódjával és 4 számjegyű PIN-kódjával.',
        'A közösségi meghívó PIN-kód nem használható a Műhelyem belépéshez.',
        'Ha először jár itt, válassza a „Legyen IDEMO partner” lehetőséget.',
      ],
      footerNote: `Ha segítségre van szüksége kódjával vagy PIN-kódjával kapcsolatban, lépjen kapcsolatba az IDEMO csapatával: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Bezárás',
    },
    passport_steps: {
      eyebrow: 'SEGÍTSÉG · PARTNER ÚTLEVÉL',
      title: 'Az Útlevél kitöltése és beküldése',
      bullets: [
        'Töltse ki az alapadatokat, a szolgáltatásokat és működési területet, valamint a bemutatkozást és fotót.',
        'Bármikor mentheti a haladását, és később folytathatja a Műhelyem felületen.',
        'Ha elkészült, küldje be ellenőrzésre; a jóváhagyást az IDEMO csapata végzi.',
      ],
      footerNote: `További segítség: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Bezárás',
    },
  },
  de: {
    community_pin: {
      eyebrow: 'HILFE · PARTNER-GEMEINSCHAFT',
      title: 'Wofür ist die Einladungs-PIN?',
      bullets: [
        'Die Einladungs-PIN öffnet die IDEMO Partner-Gemeinschaft für dieses Land.',
        'Sie ist nicht Ihre persönliche PIN für Mein Atelier.',
        'Ihren persönlichen Partnercode und Ihre 4-stellige PIN erstellen Sie über „IDEMO-Partner werden“.',
      ],
      footerNote: `Bei Fragen wenden Sie sich bitte an das IDEMO-Team unter ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Schließen',
    },
    first_time_activation: {
      eyebrow: 'HILFE · ERSTREGISTRIERUNG',
      title: 'So erstellen Sie Ihren Partnerzugang',
      bullets: [
        'Es ist kein separater Benutzername erforderlich.',
        'Geben Sie zuerst die Aktivierungsdaten aus Ihrer IDEMO-Einladung ein.',
        'Wählen Sie anschließend Ihren persönlichen Partnercode und Ihre 4-stellige PIN für künftige Anmeldungen.',
      ],
      footerNote: `Für Unterstützung bei der Aktivierung kontaktieren Sie ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Schließen',
    },
    returning_login: {
      eyebrow: 'HILFE · MEIN ATELIER',
      title: 'Anmeldung für bestehende Partner',
      bullets: [
        'Melden Sie sich mit Ihrem persönlichen Partnercode und Ihrer 4-stelligen PIN an.',
        'Die Einladungs-PIN der Gemeinschaft dient nicht zur Anmeldung in Mein Atelier.',
        'Wenn Sie zum ersten Mal hier sind, wählen Sie „IDEMO-Partner werden“.',
      ],
      footerNote: `Wenn Sie Hilfe zu Code oder PIN benötigen, kontaktieren Sie das IDEMO-Team unter ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Schließen',
    },
    passport_steps: {
      eyebrow: 'HILFE · PARTNER-PASS',
      title: 'Partner-Pass ausfüllen und einreichen',
      bullets: [
        'Ergänzen Sie Basisdaten, Leistungen & Einsatzgebiet sowie Ihre Vorstellung und Ihr Foto.',
        'Sie können jederzeit speichern und später in Mein Atelier fortfahren.',
        'Reichen Sie den Pass zur Prüfung ein, sobald Sie bereit sind. Das IDEMO-Team prüft jedes Profil persönlich.',
      ],
      footerNote: `Bei Fragen erreichen Sie uns unter ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Schließen',
    },
  },
  es: {
    community_pin: {
      eyebrow: 'AYUDA · COMUNIDAD DE SOCIOS',
      title: '¿Para qué sirve el PIN de invitación?',
      bullets: [
        'El PIN de invitación abre la Comunidad de Socios de IDEMO para este país.',
        'No es su PIN personal para acceder a Mi Taller.',
        'Creará su propio código personal y PIN de 4 dígitos al elegir «Convertirse en socio de IDEMO».',
      ],
      footerNote: `Si necesita ayuda, contacte con el equipo de IDEMO en ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Cerrar',
    },
    first_time_activation: {
      eyebrow: 'AYUDA · PRIMER REGISTRO',
      title: 'Cómo crear su acceso de socio',
      bullets: [
        'No se necesita un nombre de usuario independiente.',
        'Primero introduzca los datos de activación de su invitación de IDEMO.',
        'Después elija su código personal de socio y su PIN de 4 dígitos para entrar siempre a Mi Taller.',
      ],
      footerNote: `Si necesita asistencia durante la activación, escriba a ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Cerrar',
    },
    returning_login: {
      eyebrow: 'AYUDA · MI TALLER',
      title: 'Acceso para socios registrados',
      bullets: [
        'Inicie sesión con su código personal de socio y su PIN personal de 4 dígitos.',
        'El PIN de invitación comunitario no inicia sesión en Mi Taller.',
        'Si es su primera vez aquí, elija «Convertirse en socio de IDEMO».',
      ],
      footerNote: `Si necesita ayuda con su código o PIN, contacte con el equipo de IDEMO en ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Cerrar',
    },
    passport_steps: {
      eyebrow: 'AYUDA · PASAPORTE DE SOCIO',
      title: 'Cómo completar y enviar su Pasaporte',
      bullets: [
        'Complete sus datos básicos, servicios y zona de trabajo, y su presentación con fotografía.',
        'Puede guardar su avance en cualquier momento y continuar más tarde desde Mi Taller.',
        'Envíelo a revisión cuando esté listo. El equipo de IDEMO revisa y aprueba cada perfil manualmente.',
      ],
      footerNote: `Para soporte adicional, escriba a ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Cerrar',
    },
  },
  ru: {
    community_pin: {
      eyebrow: 'ПОМОЩЬ · СООБЩЕСТВО ПАРТНЁРОВ',
      title: 'Зачем нужен пригласительный PIN?',
      bullets: [
        'Пригласительный PIN открывает Сообщество партнёров IDEMO для этой страны.',
        'Это не ваш личный PIN для входа в Мою мастерскую.',
        'Личный код партнёра и 4-значный PIN вы создаёте в разделе «Стать партнёром IDEMO».',
      ],
      footerNote: `Если вам нужна помощь, свяжитесь с командой IDEMO по адресу ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Закрыть',
    },
    first_time_activation: {
      eyebrow: 'ПОМОЩЬ · ПЕРВАЯ РЕГИСТРАЦИЯ',
      title: 'Как создать личный доступ партнёра',
      bullets: [
        'Отдельное имя пользователя не требуется.',
        'Сначала введите данные активации из приглашения IDEMO.',
        'Затем задайте свой личный код партнёра и 4-значный PIN для последующих входов в Мою мастерскую.',
      ],
      footerNote: `За помощью с активацией обращайтесь в команду IDEMO: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Закрыть',
    },
    returning_login: {
      eyebrow: 'ПОМОЩЬ · МОЯ МАСТЕРСКАЯ',
      title: 'Вход для действующих партнёров',
      bullets: [
        'Входите с помощью вашего личного кода партнёра и личного 4-значного PIN.',
        'Общий пригласительный PIN сообщества не подходит для входа в Мою мастерскую.',
        'Если вы здесь впервые, выберите «Стать партнёром IDEMO».',
      ],
      footerNote: `Если вам нужна помощь с кодом или PIN, обратитесь в команду IDEMO: ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Закрыть',
    },
    passport_steps: {
      eyebrow: 'ПОМОЩЬ · ПАСПОРТ ПАРТНЁРА',
      title: 'Как заполнить и отправить Паспорт',
      bullets: [
        'Заполните основные контакты, услуги и регион работы, а также представление и фото.',
        'Вы можете сохранить черновик на любом шаге и вернуться позже через Мою мастерскую.',
        'Когда всё готово, отправьте Паспорт на проверку. Команда IDEMO проверяет и одобряет профиль вручную.',
      ],
      footerNote: `По вопросам поддержки пишите на ${PARTNER_ASSISTANCE_EMAIL}.`,
      closeLabel: 'Закрыть',
    },
  },
  zh: {
    community_pin: {
      eyebrow: '帮助 · 合作伙伴社区',
      title: '邀请 PIN 码有什么用途？',
      bullets: [
        '邀请 PIN 码用于进入当前国家的 IDEMO 合作伙伴社区。',
        '它不是您登录“我的工作室”的个人密码。',
        '选择“成为 IDEMO 合作伙伴”后，您将创建属于自己的个人合作伙伴代码和 4 位 PIN 码。',
      ],
      footerNote: `如需协助，请联系 IDEMO 团队：${PARTNER_ASSISTANCE_EMAIL}。`,
      closeLabel: '关闭',
    },
    first_time_activation: {
      eyebrow: '帮助 · 首次注册',
      title: '如何创建您的合作伙伴账号',
      bullets: [
        '无需单独的用户名或邮箱密码。',
        '首先输入 IDEMO 团队提供的激活信息以开始创建资料。',
        '随后设置您个人的合作伙伴代码和 4 位 PIN 码，以后可凭此登录“我的工作室”。',
      ],
      footerNote: `注册过程中如需协助，请联系 IDEMO 团队：${PARTNER_ASSISTANCE_EMAIL}。`,
      closeLabel: '关闭',
    },
    returning_login: {
      eyebrow: '帮助 · 我的工作室',
      title: '现有合作伙伴登录',
      bullets: [
        '请使用您个人的合作伙伴代码和 4 位个人 PIN 码登录。',
        '社区邀请 PIN 码不能用于登录“我的工作室”。',
        '如果您是首次访问，请选择“成为 IDEMO 合作伙伴”。',
      ],
      footerNote: `如您需要关于代码或 PIN 码的协助，请联系 IDEMO 团队：${PARTNER_ASSISTANCE_EMAIL}。`,
      closeLabel: '关闭',
    },
    passport_steps: {
      eyebrow: '帮助 · 合作伙伴护照',
      title: '填写并提交您的护照',
      bullets: [
        '依次填写基本联系方式、服务与覆盖区域以及个人介绍与照片。',
        '您可以随时保存进度，稍后通过“我的工作室”继续完成。',
        '准备好后提交审核；IDEMO 团队将进行人工审核与批准。',
      ],
      footerNote: `如需支持，请联系 ${PARTNER_ASSISTANCE_EMAIL}。`,
      closeLabel: '关闭',
    },
  },
};

export function getPartnerOnboardingHelpCopy(
  lang: string | null | undefined,
  topic: PartnerOnboardingHelpTopic
): HelpTopicContent {
  const resolved = resolveAtelierLang(lang);
  return HELP_COPY[resolved][topic];
}

export interface PartnerSageHelpButtonProps {
  topic: PartnerOnboardingHelpTopic;
  language?: string | null;
  onOpen: (topic: PartnerOnboardingHelpTopic, originEl: HTMLButtonElement | null) => void;
  onHaptic?: (pattern?: number | number[]) => void;
  testId?: string;
  className?: string;
}

/**
 * Standardized IDEMO dark/lighter sage convex circular `?` help button:
 * 24px visible circular `#65765F` emblem with crisp `#FAF9F5` question mark
 * centered inside a 44x44px touch target.
 */
export const PartnerSageHelpButton: React.FC<PartnerSageHelpButtonProps> = ({
  topic,
  language,
  onOpen,
  onHaptic,
  testId,
  className = '',
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const [pressed, setPressed] = useState(false);
  const copy = getPartnerOnboardingHelpCopy(language, topic);

  return (
    <button
      ref={buttonRef}
      type="button"
      data-testid={testId || `partner-help-${topic}`}
      aria-label={copy.title}
      title={copy.title}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onHaptic?.(6);
        onOpen(topic, buttonRef.current);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        setPressed(true);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        setPressed(false);
      }}
      onPointerLeave={() => setPressed(false)}
      onPointerCancel={() => setPressed(false)}
      className={`inline-flex items-center justify-center w-[44px] h-[44px] min-w-[44px] min-h-[44px] -m-[10px] shrink-0 rounded-full bg-transparent border-0 p-0 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65765F] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F5] ${className}`}
    >
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center w-[24px] h-[24px] rounded-full bg-[#596B50] hover:bg-[#4C5C44] text-[#FAF9F5] font-sans text-[13px] font-bold leading-none shadow-[0_1px_2px_rgba(25,25,25,0.2)] transition-transform duration-100 ${
          pressed ? 'translate-y-[1px] scale-95' : ''
        }`}
      >
        ?
      </span>
    </button>
  );
};

export interface PartnerOnboardingGuideModalProps {
  topic: PartnerOnboardingHelpTopic | null;
  language?: string | null;
  onClose: () => void;
  onOpenHandbookPage?: (pageId: HandbookPageId) => void;
}

const ONBOARDING_TOPIC_ICONS: Record<PartnerOnboardingHelpTopic, readonly React.ReactNode[]> = {
  community_pin: [
    <KeyRound size={18} strokeWidth={1.75} />,
    <ShieldCheck size={18} strokeWidth={1.75} />,
    <UserCheck size={18} strokeWidth={1.75} />,
  ],
  first_time_activation: [
    <ShieldCheck size={18} strokeWidth={1.75} />,
    <KeyRound size={18} strokeWidth={1.75} />,
    <UserCheck size={18} strokeWidth={1.75} />,
  ],
  returning_login: [
    <UserCheck size={18} strokeWidth={1.75} />,
    <KeyRound size={18} strokeWidth={1.75} />,
    <CheckCircle2 size={18} strokeWidth={1.75} />,
  ],
  passport_steps: [
    <ClipboardList size={18} strokeWidth={1.75} />,
    <CheckCircle2 size={18} strokeWidth={1.75} />,
    <ShieldCheck size={18} strokeWidth={1.75} />,
  ],
};

export const PartnerOnboardingGuideModal: React.FC<PartnerOnboardingGuideModalProps> = ({
  topic,
  language,
  onClose,
  onOpenHandbookPage,
}) => {
  if (!topic) return null;

  const content = getPartnerOnboardingHelpCopy(language, topic);
  const lang = resolveHandbookLang(language);
  const ui = PARTNER_QUICK_HELP_UI[lang];
  const mappedTopic = PARTNER_QUICK_HELP_TOPICS[lang][topic];
  const icons = ONBOARDING_TOPIC_ICONS[topic];

  return (
    <HandbookQuickHelpSheet
      isOpen={true}
      onClose={onClose}
      kicker={content.eyebrow}
      title={content.title}
      benefit={mappedTopic.benefit}
      items={content.bullets.map((line, idx) => ({
        icon: icons[idx] ?? <CheckCircle2 size={18} strokeWidth={1.75} />,
        text: line,
      }))}
      note={{ text: content.footerNote, tone: 'neutral' }}
      gotItLabel={ui.gotIt}
      allTopicsLabel={onOpenHandbookPage ? ui.allTopics : undefined}
      onOpenAllTopics={
        onOpenHandbookPage ? () => onOpenHandbookPage(mappedTopic.targetPageId) : undefined
      }
      closeAriaLabel={content.closeLabel}
      testId="partner-onboarding-help-modal"
      gotItTestId="partner-onboarding-help-got-it-btn"
      allTopicsTestId="partner-onboarding-help-all-topics-btn"
    />
  );
};
