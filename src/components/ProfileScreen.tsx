/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CompanionHelpButton } from './travellersCompanion/CompanionHelpButton';
import { 
  Sliders, 
  Check, 
  Copy, 
  ShieldCheck, 
  QrCode, 
  Heart, 
  ChevronDown, 
  ChevronRight,
  ChevronUp, 
  Sparkles, 
  AlertTriangle, 
  Move, 
  Maximize2, 
  RotateCw,
  Share2,
  Send,
  Download,
  Smartphone,
  Info,
  Compass,
  X
} from 'lucide-react';
import { Category, Recommendation } from '../types';
import { UI_TRANSLATIONS as TRANSLATIONS } from '../data/translations/loader';
import { VibeSettings, DEFAULT_VIBE_SETTINGS, calculateVibeMatch } from './VibeCalibration';
import MoodOrbit from './MoodOrbit';
import { IdemoCountryBrand } from './IdemoLogo';
import { getInvariantBrandName } from '../config/countries';
import {
  getLanguagesForCountry,
  getLanguageBadgeForCountry,
} from '../data/montenegroCultureData';
import PrivacyPolicyContent from './PrivacyPolicyContent';
import { ConciergeSOSHub } from './ConciergeSOSHub';
import { safeStorage } from '../lib/safeStorage';
import { getMoodOrbitCardLabels } from '../data/moodOrbitLabels';
import { getCompanionInvitationCopy } from './travellersCompanion/companionContent';

// Direct trigger of haptic patterns
const triggerHaptic = (pattern: number | number[]) => {
  if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
    try {
      window.navigator.vibrate(pattern);
    } catch (e) {
      // Ignored
    }
  }
};

import { ARCHETYPES, deriveArchetype, ARCHETYPE_INTERESTS_MAP, getMoodQuadrantTheme } from '../lib/archetypeHelper';
import {
  MOOD_BUDGET_SLIDER_STOPS,
  MOOD_TIME_SLIDER_STOPS,
  findClosestStopIndex,
  formatMoodDurationCompact,
  formatMoodDurationLabel,
  formatMoodBudgetDisplay,
} from '../lib/moodOrbitRange';
export { ARCHETYPES, deriveArchetype, ARCHETYPE_INTERESTS_MAP };


export default function ProfileScreen({ 
  language, 
  setLanguage,
  budget, setBudget, 
  time, setTime, 
  days, setDays, 
  timeOfDay, setTimeOfDay, 
  selectedCats, setSelectedCats,
  recommendations,
  onSelectRec,
  ratings,
  likedIds,
  lowSignalMode,
  onToggleLowSignal,
  onPurgeMemories,
  onResetOnboarding,
  onOpenIntroCards,
  onTriggerAdmin,
  onAddCustomRecommendations,
  orbitX,
  orbitY,
  onOrbitChange,
  confirmedAccuracyRecs,
  onConfirmAccuracy,
  onNavigate,
  selectedCountryId = 'serbia',
}: any) {
  const isNonSerbiaCountry = selectedCountryId !== 'serbia';
  const t = TRANSLATIONS[language] || TRANSLATIONS['en'];
  const isSr = language === 'sr';
  const isHu = language === 'hu';
  const isZh = language === 'zh';
  const isEs = language === 'es';
  const isDe = language === 'de';
  const isRu = language === 'ru';
  const introCard0 = getMoodOrbitCardLabels(language);

  const [purged, setPurged] = useState(false);
  const [refineOpen, setRefineOpen] = useState(false);
  const [personalizedRecs, setPersonalizedRecs] = useState<any[]>([]);
  const [linkCopied, setLinkCopied] = useState(false);

  const [appliedToast, setAppliedToast] = useState(false);
  const [showLangMenu, setShowLangMenu] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showLangMenu) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setShowLangMenu(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowLangMenu(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [showLangMenu]);

  // Check if profile has previously been committed
  const [hasApplied, setHasApplied] = useState(() => {
    try {
      const stored = safeStorage.getItem('idemo_profile_applied_v1');
      if (stored === 'true') return true;
      const custom = safeStorage.getItem('idemo_custom_orbit_v1');
      if (custom) {
        const parsed = JSON.parse(custom);
        if (parsed.isCustom) return true;
      }
    } catch (e) {
      // fallback
    }
    return false;
  });

  // Active mode button: 'move' | 'resize' | 'rotate'
  const [activeMode, setActiveMode] = useState<'move' | 'resize' | 'rotate'>('move');

  // Applied settings committed to preference engine & recommendations
  const [appliedSettings, setAppliedSettings] = useState({
    x: typeof orbitX === 'number' ? orbitX : 0.5,
    y: typeof orbitY === 'number' ? orbitY : 0.5,
    budget: typeof budget === 'number' ? budget : 100,
    time: typeof time === 'number' ? time : 24
  });

  // Pending edits inside the Mood Orbit card
  const [pendingOrbit, setPendingOrbit] = useState({
    x: typeof orbitX === 'number' ? orbitX : 0.5,
    y: typeof orbitY === 'number' ? orbitY : 0.5,
    budget: typeof budget === 'number' ? budget : 100,
    time: typeof time === 'number' ? time : 24
  });

  const isEditingRef = useRef(false);
  useEffect(() => {
    if (!isEditingRef.current) {
      setAppliedSettings({
        x: typeof orbitX === 'number' ? orbitX : 0.5,
        y: typeof orbitY === 'number' ? orbitY : 0.5,
        budget: typeof budget === 'number' ? budget : 100,
        time: typeof time === 'number' ? time : 24
      });
      setPendingOrbit({
        x: typeof orbitX === 'number' ? orbitX : 0.5,
        y: typeof orbitY === 'number' ? orbitY : 0.5,
        budget: typeof budget === 'number' ? budget : 100,
        time: typeof time === 'number' ? time : 24
      });
    }
  }, [orbitX, orbitY, budget, time]);

  // Dynamically derived archetype for pending selection in Current Selection Box
  const pendingArchetype = useMemo(() => {
    return deriveArchetype(
      pendingOrbit.x,
      pendingOrbit.y,
      pendingOrbit.budget,
      pendingOrbit.time,
      selectedCats
    );
  }, [pendingOrbit.x, pendingOrbit.y, pendingOrbit.budget, pendingOrbit.time, selectedCats]);

  const pendingMoodTheme = useMemo(() => {
    return getMoodQuadrantTheme(
      pendingOrbit.x,
      pendingOrbit.y,
      pendingArchetype.axisQuadrant,
      true
    );
  }, [pendingOrbit.x, pendingOrbit.y, pendingArchetype.axisQuadrant]);

  const handleApplyMoodOrbit = () => {
    isEditingRef.current = false;
    setHasApplied(true);
    try {
      safeStorage.setItem('idemo_profile_applied_v1', 'true');
    } catch (e) {
      console.warn(e);
    }
    setAppliedSettings({ ...pendingOrbit });
    setBudget(pendingOrbit.budget);
    setTime(pendingOrbit.time);
    if (onOrbitChange) {
      onOrbitChange(pendingOrbit.x, pendingOrbit.y, pendingOrbit.budget, pendingOrbit.time);
    }
    setAppliedToast(true);
    playHaptic([20, 30]);
    setTimeout(() => setAppliedToast(false), 2200);
  };

  // Accordion states under "Trust & Privacy"
  const [trustOpen, setTrustOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedAppShare, setCopiedAppShare] = useState(false);
  const [shareChannelNotice, setShareChannelNotice] = useState<string | null>(null);
  const [activeTooltip, setActiveTooltip] = useState<'share' | 'pass' | null>(null);
  const [passExplainerOpen, setPassExplainerOpen] = useState(false);

  const [confirmStep, setConfirmStep] = useState(0);

  // Hidden admin gesture state variables
  const [tapCount, setTapCount] = useState(0);
  const [lastTapTime, setLastTapTime] = useState(0);
  const pressTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleLogoPressStart = () => {
    if (!import.meta.env.DEV) return;
    if (pressTimerRef.current) clearTimeout(pressTimerRef.current);
    pressTimerRef.current = setTimeout(() => {
      triggerHaptic([80, 50, 80]);
      if (onTriggerAdmin) {
        onTriggerAdmin();
      }
    }, 2500); // 2.5 seconds hold
  };

  const handleLogoPressEnd = () => {
    if (!import.meta.env.DEV) return;
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  const handleLogoTap = () => {
    if (!import.meta.env.DEV) return;
    const now = Date.now();
    if (now - lastTapTime < 600) {
      const nextCount = tapCount + 1;
      setTapCount(nextCount);
      if (nextCount >= 6) { // 6 rapid taps
        triggerHaptic([40, 40]);
        if (onTriggerAdmin) {
          onTriggerAdmin();
        }
        setTapCount(0);
      }
    } else {
      setTapCount(1);
    }
    setLastTapTime(now);
  };

  // Safe wrapper for haptic feedback
  const playHaptic = (ms: number | number[]) => {
    triggerHaptic(ms);
  };

  const getResetSuccessMessage = () => {
    if (isSr) return 'Vodič je uspešno resetovan. Pri sledećem pokretanju biće Vam ponovo prikazan.';
    if (isHu) return 'A bevezető útmutató visszaállítva. A következő indításkor ismét megjelenik.';
    if (isZh) return '新手指南重置成功！下次启动应用时将自动展示。';
    if (isEs) return 'Guía de inicio restablecida con éxito.';
    if (isDe) return 'Einführung erfolgreich zurückgesetzt.';
    if (isRu) return 'Инструкция успешно сброшена.';
    return 'Introduction guide successfully reset. It will be presented again on your next session.';
  };

  const toggleCat = (cat: Category) => {
    playHaptic(10);
    if (selectedCats.includes(cat)) {
      setSelectedCats(selectedCats.filter((c: Category) => c !== cat));
    } else {
      setSelectedCats([...selectedCats, cat]);
    }
  };

  const getVibeTag = (lang: string, cats: Category[], x: number, y: number) => {
    if (x !== undefined && y !== undefined) {
      if (x <= 0.45 && y <= 0.45) {
        if (isSr) return "Gradski hedonista";
        if (isHu) return "Városi hedonista";
        if (isZh) return "都市享乐派";
        if (isEs) return "Hedonista Urbano";
        if (isDe) return "Urbaner Hedonist";
        if (isRu) return "Урбанистический гедонизм";
        return "Metropolis Hedonist";
      } else if (x > 0.55 && y <= 0.45) {
        if (isSr) return "Kulturno istraživanje";
        if (isHu) return "Kulturális felfedező";
        if (isZh) return "历史人文";
        if (isEs) return "Exploración Cultural";
        if (isDe) return "Kulturerkundung";
        if (isRu) return "Культурное исследование";
        return "Cultural Explorer";
      } else if (x <= 0.45 && y > 0.55) {
        if (isSr) return "Oaza spokoja";
        if (isHu) return "Wellness menedék";
        if (isZh) return "林野康养";
        if (isEs) return "Santuario de Bienestar";
        if (isDe) return "Wellness-Oase";
        if (isRu) return "Оазис велнеса";
        return "Wellness Sanctuary";
      } else if (x > 0.55 && y > 0.55) {
        if (isSr) return "Avantura na terenu";
        if (isHu) return "Horizont-felfedező";
        if (isZh) return "荒野探险";
        if (isEs) return "Aventura del Horizonte";
        if (isDe) return "Horizont-Abenteuer";
        if (isRu) return "Дикие горизонты";
        return "Horizon Explorer";
      } else {
        if (isSr) return "Uravnotežen putnik";
        if (isHu) return "Kiegyensúlyozott utazó";
        if (isZh) return "平衡探索";
        if (isEs) return "Viajero Equilibrado";
        if (isDe) return "Ausgewogener Reisender";
        if (isRu) return "Сбалансированный путешественник";
        return "Balanced Voyager";
      }
    }

    let tag = 'Curated';
    if (lang === 'sr') tag = 'Odabrano';
    else if (lang === 'hu') tag = 'Válogatott';
    else if (lang === 'zh') tag = '臻选推荐';
    else if (lang === 'es') tag = 'Curado';
    else if (lang === 'de') tag = 'Kuratiert';
    else if (lang === 'ru') tag = 'Кураторский';

    if (cats.includes(Category.HISTORY)) {
      tag = isSr ? 'Autentično' : isHu ? 'Hiteles' : isZh ? '地道体验' : isEs ? 'Auténtico' : isDe ? 'Authentisch' : isRu ? 'Аутентичный' : 'Authentic';
    } else if (cats.includes(Category.WELLBEING)) {
      tag = isSr ? 'Obnavljajuće' : isHu ? 'Feltöltő' : isZh ? '正念康养' : isEs ? 'Restaurativo' : isDe ? 'Regenerativ' : isRu ? 'Оздоровительный' : 'Restorative';
    } else if (cats.includes(Category.NATURE)) {
      tag = isSr ? 'Slikovito' : isHu ? 'Festői' : isZh ? '自然风光' : isEs ? 'Escénico' : isDe ? 'Malerisch' : isRu ? 'Живописный' : 'Scenic';
    } else if (cats.includes(Category.GASTRONOMY)) {
      tag = isSr ? 'Kulinarsko' : isHu ? 'Gasztronómiai' : isZh ? '美食品鉴' : isEs ? 'Gastronómico' : isDe ? 'Kulinarisch' : isRu ? 'Кулинарный' : 'Gastronomic';
    } else if (cats.includes(Category.CLUBBING)) {
      tag = isSr ? 'Dinamično' : isHu ? 'Élénk' : isZh ? '活力派对' : isEs ? 'Vibrante' : isDe ? 'Vibrant' : isRu ? 'Динамичный' : 'Vibrant';
    }
    return tag;
  };

  const handleCopyLink = () => {
    const params = new URLSearchParams();
    params.set('budget', budget.toString());
    params.set('time', time.toString());
    params.set('days', days);
    params.set('timeOfDay', timeOfDay);
    if (selectedCats && selectedCats.length > 0) {
      params.set('cats', selectedCats.join(','));
    }
    if (selectedCountryId !== 'serbia') {
      params.set('country', selectedCountryId);
    }
    params.set('lang', language);

    const isMontenegro = selectedCountryId === 'montenegro';
    const isCroatia = selectedCountryId === 'croatia';
    const isHungary = selectedCountryId === 'hungary';
    const isSpain = selectedCountryId === 'spain';
    const isGreece = selectedCountryId === 'greece';
    const isTurkey = selectedCountryId === 'turkey';
    const isItaly = selectedCountryId === 'italy';
    const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
    const shareTitle = isSr
      ? 'IDEMO Putna Propusnica'
      : isHu
        ? 'IDEMO Utazási Bérlet'
        : isDe
          ? 'IDEMO Reisepass'
          : isEs
            ? 'Pase de Viaje IDEMO'
            : isRu
              ? 'Тревел-пасс IDEMO'
              : isZh
                ? 'IDEMO 专属旅行通行证'
                : 'IDEMO Travel Pass';
    const shareText = isSpain
      ? (isSr ? 'Moje sačuvane rute i preferencije za Španiju:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Spanyolországba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Spanien:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para España:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Испании:' : isZh ? '您在西班牙的专属旅行通票：' : 'My curated travel preferences and saved routes for Spain:')
      : isGreece
        ? (isSr ? 'Moje sačuvane rute i preferencije za Grčku:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Görögországba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Griechenland:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Grecia:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Греции:' : isZh ? '您在希腊的专属旅行通票：' : 'My curated travel preferences and saved routes for Greece:')
        : isTurkey
          ? (isSr ? 'Moje sačuvane rute i preferencije za Tursku:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Törökországba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für die Türkei:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Turquía:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Турции:' : isZh ? '您在土耳其的专属旅行通票：' : 'My curated travel preferences and saved routes for Turkey:')
          : isItaly
            ? (isSr ? 'Moje sačuvane rute i preferencije za Italiju:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Olaszországba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Italien:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Italia:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Италии:' : isZh ? '您在意大利的专属旅行通票：' : 'My curated travel preferences and saved routes for Italy:')
            : isHungary
          ? (isSr ? 'Moje sačuvane rute i preferencije za Mađarsku:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Magyarországra:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Ungarn:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Hungría:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Венгрии:' : isZh ? '您在匈牙利的专属旅行通票：' : 'My curated travel preferences and saved routes for Hungary:')
          : isCroatia
            ? (isSr ? 'Moje spremljene rute i preferencije za Hrvatsku:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Horvátországba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Kroatien:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Croacia:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Хорватии:' : isZh ? '您在克罗地亚的专属旅行通票：' : 'My curated travel preferences and saved routes for Croatia:')
            : isMontenegro
              ? (isSr ? 'Moje sačuvane rute i preferencije za Crnu Goru:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Montenegróba:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Montenegro:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Montenegro:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Черногории:' : isZh ? '您在黑山的专属旅行通票：' : 'My curated travel preferences and saved routes for Montenegro:')
              : (isSr ? 'Moje sačuvane rute i preferencije za Srbiju:' : isHu ? 'Mentett útvonalaim és utazási beállításaim Szerbiába:' : isDe ? 'Meine kuratierten Reisevorlieben und gespeicherten Routen für Serbien:' : isEs ? 'Mis preferencias de viaje y rutas guardadas para Serbia:' : isRu ? 'Мои сохранённые маршруты и предпочтения по Сербии:' : isZh ? '您在塞尔维亚的专属旅行通票：' : 'My curated travel preferences and saved routes for Serbia:');
    const shareData = {
      title: shareTitle,
      text: shareText,
      url: shareUrl
    };

    if (navigator.share) {
      navigator.share(shareData).then(() => {
        playHaptic(30);
      }).catch(err => {
        console.log('Pass share dismissed/failed', err);
      });
    } else {
      navigator.clipboard.writeText(shareUrl).then(() => {
        setLinkCopied(true);
        playHaptic(10);
        setTimeout(() => setLinkCopied(false), 2000);
      }).catch(() => {
        // Fallback
        const el = document.createElement('textarea');
        el.value = shareUrl;
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      });
    }
  };

  // Dedicated app-level share metadata and direct social channels
  const getAppSharePayload = () => {
    const isMontenegro = selectedCountryId === 'montenegro';
    const isCroatia = selectedCountryId === 'croatia';
    const isHungary = selectedCountryId === 'hungary';
    const isSpain = selectedCountryId === 'spain';
    const isGreece = selectedCountryId === 'greece';
    const isTurkey = selectedCountryId === 'turkey';
    const isItaly = selectedCountryId === 'italy';
    const countryQuery = selectedCountryId !== 'serbia' ? `?country=${encodeURIComponent(selectedCountryId)}` : '';
    const appUrl = `${window.location.origin}${window.location.pathname}${countryQuery}`;
    const invariantBrand = getInvariantBrandName(selectedCountryId);
    const shareTitle = isSpain
      ? (isSr
        ? 'IDEMO — Kurirani vodič i planer za Španiju'
        : isEs
        ? 'IDEMO — Guía curada y planificador de España'
        : isZh
        ? `${invariantBrand} — 专属尊享旅行指南`
        : 'IDEMO — Curated Spain Guide & Planner')
      : isGreece
        ? (isSr
          ? 'IDEMO — Kurirani vodič i planer za Grčku'
          : isZh
          ? `${invariantBrand} — 专属尊享旅行指南`
          : 'IDEMO — Curated Greece Guide & Planner')
        : isTurkey
          ? (isSr
            ? 'IDEMO — Kurirani vodič i planer za Tursku'
            : isZh
            ? `${invariantBrand} — 专属尊享旅行指南`
            : 'IDEMO — Curated Turkey Guide & Planner')
          : isItaly
            ? (isSr
              ? 'IDEMO — Kurirani vodič i planer za Italiju'
              : isZh
              ? `${invariantBrand} — 专属尊享旅行指南`
              : 'IDEMO — Curated Italy Guide & Planner')
            : isHungary
            ? (isSr
              ? 'IDEMO — Kurirani vodič i konsijerž za Mađarsku'
              : isZh
              ? `${invariantBrand} — 专属尊享旅行管家`
              : 'IDEMO — Curated Hungary Concierge & Planner')
            : isCroatia
              ? (isSr
                ? 'IDEMO — Kurirani vodič i konsijerž za Hrvatsku'
                : isZh
                ? `${invariantBrand} — 专属尊享旅行管家`
                : 'IDEMO — Curated Croatia Concierge & Planner')
              : isMontenegro
                ? (isSr
                  ? 'IDEMO — Kurirani vodič i konsjerž za Crnu Goru'
                  : isZh
                  ? `${invariantBrand} — 专属尊享旅行管家`
                  : 'IDEMO — Curated Montenegro Concierge & Planner')
                : (isSr 
                  ? 'IDEMO — Kurirani vodič i konsjerž za Srbiju' 
                  : isZh 
                  ? `${invariantBrand} — 专属尊享旅行管家` 
                  : 'IDEMO — Curated Serbia Concierge & Planner');
    
    const shareText = isSpain
      ? (isSr
        ? 'Istraži autentičnu Španiju kroz IDEMO — odabrana mesta, lokalna kultura i lični putni planer.'
        : isEs
        ? 'Explora la España auténtica con IDEMO — lugares seleccionados, cultura local y planificador personal.'
        : isZh
        ? '通过 IDEMO 探索地道西班牙——精选目的地、在地文化与个人行程规划。'
        : 'Explore authentic Spain with IDEMO — curated highlights, regional culture, and offline-first travel pass.')
      : isGreece
        ? (isSr
          ? 'Istraži autentičnu Grčku kroz IDEMO — odabrana mesta, ostrva, baština i lični putni planer.'
          : isZh
          ? '通过 IDEMO 探索地道希腊——精选遗迹、爱琴海岛屿与个人行程规划。'
          : 'Explore authentic Greece with IDEMO — curated highlights, island & mainland heritage, and offline-first travel pass.')
        : isTurkey
          ? (isSr
            ? 'Istraži autentičnu Tursku kroz IDEMO — odabrana mesta, baština između dva kontinenta i lični putni planer.'
            : isZh
            ? '通过 IDEMO 探索地道土耳其——精选欧亚文明瑰宝、火山峡谷与个人行程规划。'
            : 'Explore authentic Turkey with IDEMO — curated highlights across two continents, living heritage, and offline-first travel pass.')
          : isItaly
            ? (isSr
              ? 'Istraži autentičnu Italiju kroz IDEMO — gradovi umetnosti, obala, vina i lični putni planer.'
              : isZh
              ? '通过 IDEMO 探索地道意大利——精选艺术名城、风土酒庄与个人行程规划。'
              : 'Explore authentic Italy with IDEMO — curated highlights, timeless art cities, regional gastronomy, and offline-first travel pass.')
            : isHungary
          ? (isSr
            ? 'Istraži autentičnu Mađarsku kroz IDEMO — odabrana mesta, termalne banje, vinske regije i lični putni planer.'
            : isZh
            ? '探索匈牙利的温泉文化、历史酒乡与城堡风情：IDEMO 专属旅行管家与本地精选指南。'
            : 'Explore authentic Hungary with IDEMO — curated highlights, thermal heritage, wine regions, and offline-first travel pass.')
          : isCroatia
            ? (isSr
              ? 'Istraži autentičnu Hrvatsku kroz IDEMO — odabrana mjesta, skrivene lokacije, lokalni partneri i osobni putni planer.'
              : isZh
              ? '探索克罗地亚的海岛瑰宝与古城风情：IDEMO 专属旅行管家与本地精选指南。'
              : 'Explore authentic Croatia with IDEMO — curated highlights, hidden gems, verified local partners, and offline-first travel pass.')
            : isMontenegro
              ? (isSr
                ? 'Istraži autentičnu Crnu Goru kroz IDEMO — odabrana mesta, skrivene lokacije, lokalni partneri i lični putni planer.'
                : isZh
                ? '探索黑山的山海瑰宝与地道风情：IDEMO 专属旅行管家与本地精选指南。'
                : 'Explore authentic Montenegro with IDEMO — curated highlights, hidden gems, verified local partners, and offline-first travel pass.')
          : (isSr
            ? 'Istraži autentičnu Srbiju kroz IDEMO — odabrana mesta, skrivene lokacije, lokalni partneri i lični putni planer.'
            : isZh
            ? '探索塞尔维亚的隐秘瑰宝与地道风情：IDEMO 专属旅行管家与本地精选指南。'
            : 'Explore authentic Serbia with IDEMO — curated highlights, hidden gems, verified local partners, and offline-first travel pass.');

    return { appUrl, shareTitle, shareText };
  };

  const isIosDeviceOrWebView = () => {
    if (typeof navigator === 'undefined') return { isIOS: false, isIOSWebView: false };
    const ua = navigator.userAgent || '';
    const isIOS =
      /iPad|iPhone|iPod/i.test(ua) ||
      (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
    const hasWebkitBridge =
      typeof window !== 'undefined' && Boolean((window as any).webkit?.messageHandlers);
    const isIOSWebView =
      isIOS && (!/Safari/i.test(ua) || /WKWebView|AppMyWeb|FBAN|FBAV|Instagram|Line/i.test(ua) || hasWebkitBridge);
    return { isIOS, isIOSWebView };
  };

  const showShareNotice = (msg: string) => {
    setShareChannelNotice(msg);
    setTimeout(() => {
      setShareChannelNotice((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const openExternalShareUrlSafely = (url: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const copyAppInviteWithNotice = (channelLabel?: string) => {
    handleCopyAppShare();
    if (channelLabel) {
      const msg = isSr
        ? `Pozivnica kopirana — otvorite ${channelLabel} i nalepite link.`
        : isZh
        ? `邀请链接已复制 — 请打开 ${channelLabel} 粘贴发送。`
        : `Invite copied — open ${channelLabel} and paste to share.`;
      showShareNotice(msg);
    }
  };

  const shareViaNativeOrFallback = async (channelLabel?: string): Promise<boolean> => {
    const { appUrl, shareTitle, shareText } = getAppSharePayload();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: `${shareText}\n`,
          url: appUrl
        });
        playHaptic(30);
        return true;
      } catch (e: any) {
        // User explicitly dismissed the OS share sheet — stay cleanly on the modal
        if (e?.name === 'AbortError') {
          return true;
        }
        console.log('Native share unavailable in this container, falling back to copy', e);
      }
    }
    copyAppInviteWithNotice(channelLabel);
    return false;
  };

  const handleNativeShareApp = async () => {
    await shareViaNativeOrFallback(isSr ? 'željenu aplikaciju' : isZh ? '聊天应用' : 'your messaging app');
  };

  const handleCopyAppShare = () => {
    const { appUrl, shareText } = getAppSharePayload();
    const fullText = `${shareText}\n${appUrl}`;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(fullText).then(() => {
        setCopiedAppShare(true);
        playHaptic(15);
        setTimeout(() => setCopiedAppShare(false), 2500);
      }).catch(() => {
        fallbackCopyAppText(fullText);
      });
    } else {
      fallbackCopyAppText(fullText);
    }
  };

  const fallbackCopyAppText = (text: string) => {
    const el = document.createElement('textarea');
    el.value = text;
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    setCopiedAppShare(true);
    playHaptic(15);
    setTimeout(() => setCopiedAppShare(false), 2500);
  };

  const handleShareWhatsApp = async () => {
    const { isIOSWebView } = isIosDeviceOrWebView();
    if (isIOSWebView) {
      await shareViaNativeOrFallback('WhatsApp');
      return;
    }
    const { appUrl, shareText } = getAppSharePayload();
    const message = encodeURIComponent(`${shareText}\n${appUrl}`);
    openExternalShareUrlSafely(`https://wa.me/?text=${message}`);
    playHaptic(15);
  };

  const handleShareTelegram = async () => {
    const { isIOSWebView } = isIosDeviceOrWebView();
    if (isIOSWebView) {
      await shareViaNativeOrFallback('Telegram');
      return;
    }
    const { appUrl, shareText } = getAppSharePayload();
    const url = encodeURIComponent(appUrl);
    const text = encodeURIComponent(shareText);
    openExternalShareUrlSafely(`https://t.me/share/url?url=${url}&text=${text}`);
    playHaptic(15);
  };

  const handleShareViber = async () => {
    // Custom viber:// scheme fails inside iOS WKWebView (AppMyWeb) with "Content temporarily unavailable."
    // Always use OS Native Share Sheet (where Viber is natively available) or clipboard copy on iOS.
    const { isIOS, isIOSWebView } = isIosDeviceOrWebView();
    if (isIOS || isIOSWebView) {
      await shareViaNativeOrFallback('Viber');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await shareViaNativeOrFallback('Viber');
      return;
    }
    copyAppInviteWithNotice('Viber');
    const { appUrl, shareText } = getAppSharePayload();
    const text = encodeURIComponent(`${shareText} ${appUrl}`);
    openExternalShareUrlSafely(`viber://forward?text=${text}`);
    playHaptic(15);
  };

  // Dynamically derive closest archetype for active applied settings
  const currentArchetype = useMemo(() => {
    return deriveArchetype(
      appliedSettings.x,
      appliedSettings.y,
      appliedSettings.budget,
      appliedSettings.time,
      selectedCats
    );
  }, [appliedSettings.x, appliedSettings.y, appliedSettings.budget, appliedSettings.time, selectedCats]);

  // Derived archetype from last APPLIED settings
  const appliedArchetype = useMemo(() => {
    return deriveArchetype(
      appliedSettings.x,
      appliedSettings.y,
      appliedSettings.budget,
      appliedSettings.time,
      selectedCats
    );
  }, [appliedSettings.x, appliedSettings.y, appliedSettings.budget, appliedSettings.time, selectedCats]);

  const appliedVibe = useMemo(() => {
    return getVibeTag(language, selectedCats, appliedSettings.x, appliedSettings.y);
  }, [language, selectedCats, appliedSettings.x, appliedSettings.y]);

  const getCategoryLabel = (cat: Category, lang: string) => {
    const isSrLang = lang === 'sr';
    const isZhLang = lang === 'zh';
    const isEsLang = lang === 'es';
    const isDeLang = lang === 'de';
    const isRuLang = lang === 'ru';
    switch (cat) {
      case Category.HISTORY:
        return isSrLang ? 'Istorija' : isZhLang ? '历史文化' : isEsLang ? 'Historia' : isDeLang ? 'Geschichte' : isRuLang ? 'История' : 'History';
      case Category.GASTRONOMY:
        return isSrLang ? 'Gastronomija' : isZhLang ? '美食品鉴' : isEsLang ? 'Gastronomía' : isDeLang ? 'Gastronomie' : isRuLang ? 'Гастрономия' : 'Gastronomy';
      case Category.NATURE:
        return isSrLang ? 'Priroda' : isZhLang ? '自然探索' : isEsLang ? 'Naturaleza' : isDeLang ? 'Natur' : isRuLang ? 'Природа' : 'Nature';
      case Category.WELLBEING:
        return isSrLang ? 'Velnes' : isZhLang ? '健康理疗' : isEsLang ? 'Bienestar' : isDeLang ? 'Wellness' : isRuLang ? 'Велнес' : 'Wellbeing';
      case Category.MEDICAL:
        return isSrLang ? 'Medicina' : isZhLang ? '医疗健康' : isEsLang ? 'Medicina' : isDeLang ? 'Medizin' : isRuLang ? 'Медицина' : 'Medical';
      case Category.TRAVEL:
        return isSrLang ? 'Putovanja' : isZhLang ? '旅行观光' : isEsLang ? 'Viajes' : isDeLang ? 'Reisen' : isRuLang ? 'Путешествия' : 'Travel';
      case Category.CLUBBING:
        return isSrLang ? 'Noćni život' : isZhLang ? '俱乐部夜生活' : isEsLang ? 'Vida Nocturna' : isDeLang ? 'Nachtleben' : isRuLang ? 'Клубы' : 'Clubbing';
      default:
        return String(cat);
    }
  };

  // Interpolation and scoring logic
  useEffect(() => {
    const weights = ARCHETYPES.map(arch => {
      const budgetDiff = Math.min(1, Math.abs(budget - arch.targetBudget) / 1950);
      const timeDiff = Math.min(1, Math.abs(time - arch.targetTime) / 238);
      const maxCats = arch.categories.length;
      let catMatchedCount = 0;
      for (const c of arch.categories) {
        if (selectedCats.includes(c)) catMatchedCount++;
      }
      const catDivergence = 1 - (catMatchedCount / Math.max(1, maxCats));
      const totalDivergence = (catDivergence * 0.5) + (budgetDiff * 0.25) + (timeDiff * 0.25);
      const weight = Math.exp(-totalDivergence * 8);
      return { arch, weight };
    });

    let totalWeight = weights.reduce((sum, w) => sum + w.weight, 0);
    if (totalWeight === 0) totalWeight = 1;

    const interpolatedVibes: VibeSettings = { ...DEFAULT_VIBE_SETTINGS };
    const keys = ['heritageVSmodern', 'gourmetVSmuseum', 'natureVSnightlife', 'classicsVSsecrets', 'activeVSrelaxed'];
    for (const key of keys) {
      let sum = 0;
      for (const w of weights) {
        const val = w.arch.targetVibe[key] !== undefined ? w.arch.targetVibe[key] : DEFAULT_VIBE_SETTINGS[key as keyof VibeSettings];
        sum += val * (w.weight / totalWeight);
      }
      interpolatedVibes[key as keyof VibeSettings] = sum;
    }

    const scored = recommendations.map((rec: any) => {
      const vibePercent = calculateVibeMatch(rec, interpolatedVibes, ratings);
      let categoryBonus = 0;
      let budgetScore = 0;
      
      for (const w of weights) {
        const arch = w.arch;
        const normalizedW = w.weight / totalWeight;
        const recCats = typeof rec.category === 'string'
          ? rec.category.split(',').map((s: string) => s.trim())
          : [rec.category];
        const categoryOverlap = recCats.some((c: any) => arch.categories.includes(c));
        if (categoryOverlap) {
          categoryBonus += 20 * normalizedW;
        }

        const costMatch = rec.estimatedCost.match(/\d+/);
        if (costMatch) {
          const minCost = parseInt(costMatch[0]);
          if (minCost <= arch.targetBudget) {
            budgetScore += 15 * normalizedW;
          }
        }
      }

      return {
        rec,
        totalScore: vibePercent + categoryBonus + budgetScore,
        vibePercent
      };
    });

    const interests = ARCHETYPE_INTERESTS_MAP[currentArchetype.id];
    const pickedIds = new Set<string>();
    const finalTop3: any[] = [];

    if (interests && interests.length === 3) {
      for (let i = 0; i < 3; i++) {
        const interest = interests[i];
        const scoredForInterest = scored
          .filter((item: any) => {
            const feedback = ratings && ratings[item.rec.id];
            return (!feedback || feedback.vibe !== 'dislike') && !pickedIds.has(item.rec.id);
          })
          .map((item: any) => {
            const textToSearch = `${item.rec.title} ${item.rec.shortDescription} ${item.rec.longDescription} ${item.rec.location} ${item.rec.category}`.toLowerCase();
            let kwBonus = 0;
            for (const kw of interest.keywords) {
              if (textToSearch.includes(kw.toLowerCase())) {
                kwBonus += 15;
              }
            }
            return {
              ...item,
              interestScore: item.totalScore + kwBonus
            };
          })
          .sort((a: any, b: any) => {
            const getBadgeWeight = (rec: any): number => {
              const bType = (rec.badge || '').toLowerCase();
              if (bType === 'platinum') return 3;
              if (bType === 'gold') return 2;
              if (bType === 'silver') return 1;
              return 0;
            };
            const weightA = getBadgeWeight(a.rec);
            const weightB = getBadgeWeight(b.rec);
            if (weightA !== weightB) {
              return weightB - weightA;
            }
            return b.interestScore - a.interestScore;
          });

        if (scoredForInterest.length > 0) {
          const bestMatch = scoredForInterest[0];
          pickedIds.add(bestMatch.rec.id);
          finalTop3.push({
            ...bestMatch.rec,
            archetypeMatchPercent: Math.round(bestMatch.vibePercent),
            interestSubtitle: interest.label[language] || interest.label.en
          });
        }
      }
    }

    if (finalTop3.length < 3) {
      const remainingScored = scored
        .filter((item: any) => {
          const feedback = ratings && ratings[item.rec.id];
          return (!feedback || feedback.vibe !== 'dislike') && !pickedIds.has(item.rec.id);
        })
        .sort((a: any, b: any) => {
          const getBadgeWeight = (rec: any): number => {
            const bType = (rec.badge || '').toLowerCase();
            if (bType === 'platinum') return 3;
            if (bType === 'gold') return 2;
            if (bType === 'silver') return 1;
            return 0;
          };
          const weightA = getBadgeWeight(a.rec);
          const weightB = getBadgeWeight(b.rec);
          if (weightA !== weightB) {
            return weightB - weightA;
          }
          return b.totalScore - a.totalScore;
        });
      
      while (finalTop3.length < 3 && remainingScored.length > 0) {
        const nextItem = remainingScored.shift();
        if (nextItem) {
          pickedIds.add(nextItem.rec.id);
          finalTop3.push({
            ...nextItem.rec,
            archetypeMatchPercent: Math.round(nextItem.vibePercent),
            interestSubtitle: t.recommended_match
          });
        }
      }
    }

    setPersonalizedRecs(finalTop3.slice(0, 3));
  }, [currentArchetype, recommendations, ratings, language, budget, time, selectedCats, t]);

  return (
    <div className="flex-1 flex flex-col min-h-0 relative overflow-hidden" id="profile-screen-wrapper">
      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -15 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="flex-1 px-5 pt-3 space-y-5 overflow-y-auto overflow-x-hidden pb-32 no-scrollbar text-brand-charcoal"
        id="profile-view-root"
      >
      {/* Upper My Profile Preference Editor: Shared Home Masthead + Mood Orbit + Controls + Compact Live Summary + Apply */}
      <section className="relative pb-12" id="mood-orbit-section">
        {/* 1. Shared Home Masthead: Authoritative IDEMO Logo + 6-Language Selector + Aligned Thin Charcoal Rule */}
        <header className="w-full" data-testid="profile-masthead">
          <div className="flex items-center justify-between min-h-[42px]">
            <button
              type="button"
              id="admin-logo-trigger"
              data-testid="profile-logo-btn"
              onMouseDown={handleLogoPressStart}
              onMouseUp={handleLogoPressEnd}
              onMouseLeave={handleLogoPressEnd}
              onTouchStart={handleLogoPressStart}
              onTouchEnd={handleLogoPressEnd}
              onClick={handleLogoTap}
              aria-label={getInvariantBrandName(selectedCountryId)}
              className="p-0 min-h-[40px] flex items-center cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020]"
            >
              <IdemoCountryBrand
                countryId={selectedCountryId}
                variant="masthead"
                testId="profile-brand-header"
              />
            </button>

            <div ref={langMenuRef} className="relative">
              <button
                type="button"
                data-testid="profile-lang-trigger"
                aria-haspopup="listbox"
                aria-expanded={showLangMenu}
                aria-label={t.language || 'Language'}
                onClick={() => {
                  playHaptic(6);
                  setShowLangMenu((prev) => !prev);
                }}
                className="min-h-[40px] pl-3 pr-0 inline-flex items-center gap-1 text-[15px] font-sans font-medium tracking-[0.04em] text-[#1D1F19] hover:text-[#800020] transition-colors cursor-pointer select-none"
              >
                <span>{getLanguageBadgeForCountry(language || 'en', selectedCountryId)}</span>
                <ChevronDown
                  size={15}
                  className={`stroke-[1.9] transition-transform duration-150 ${showLangMenu ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {showLangMenu && (
                  <motion.div
                    initial={{ opacity: 0, y: -4, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    role="listbox"
                    data-testid="profile-lang-menu"
                    className="absolute right-0 top-[42px] z-[130] w-[164px] rounded-[12px] bg-[#FAF9F5] border border-[#23251E]/25 shadow-[0_12px_32px_rgba(29,31,25,0.14)] py-1.5 overflow-hidden"
                  >
                    {getLanguagesForCountry(selectedCountryId).map((lang) => {
                      const active = language === lang.code;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          role="option"
                          aria-selected={active}
                          data-testid={`profile-lang-option-${lang.code}`}
                          onClick={() => {
                            playHaptic(8);
                            if (typeof setLanguage === 'function') {
                              setLanguage(lang.code);
                            }
                            setShowLangMenu(false);
                          }}
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[13.5px] font-sans transition-colors cursor-pointer min-h-[40px] ${
                            active
                              ? 'bg-[#800020]/10 text-[#800020] font-bold'
                              : 'text-[#1D1F19] hover:bg-[#23251E]/5 font-medium'
                          }`}
                        >
                          <span>{lang.label}</span>
                          <span className="text-[11px] font-mono tracking-wider opacity-75">
                            {lang.badge}
                          </span>
                        </button>
                      );
                    })}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div
            data-testid="profile-masthead-rule"
            className="h-[1px] w-full bg-[#23251E]/80 mt-1"
            aria-hidden="true"
          />
        </header>

        {/* 2. Editorial Heading + Contextual 3D Oxblood Help Button (Creator Image 2) + Concise Instruction */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <h1
            data-testid="profile-heading"
            className="font-serif text-[30px] leading-[1.08] font-bold tracking-[-0.02em] text-[#1D1F19]"
          >
            {t.profile_orbit_heading || 'What feels right today?'}
          </h1>
          <CompanionHelpButton context="mood_orbit" className="-mr-2 shrink-0" />
        </div>
        <p
          data-testid="profile-instruction"
          className="mt-1.5 text-[13.5px] font-sans text-[#23251E]/85 leading-snug"
        >
          {t.profile_orbit_instruction || 'Adjust the position, size, and angle of the orb.'}
        </p>

        {/* 3. Canonical Horological Mood Orbit Field (Preserves exact Orb state, interior readouts, and gestures) */}
        <div className="mt-2.5">
          <MoodOrbit 
            variant="editorial"
            language={language}
            x={pendingOrbit.x}
            y={pendingOrbit.y}
            budget={pendingOrbit.budget}
            time={pendingOrbit.time}
            activeMode={activeMode}
            onChange={(newX: number, newY: number, newBudget: number, newTime: number) => {
              isEditingRef.current = true;
              setPendingOrbit({
                x: newX,
                y: newY,
                budget: newBudget,
                time: newTime
              });
            }}
          />
        </div>

        {/* 4. 3-Control Toolbar (Move / Resize / Rotate) immediately below the 2D field and above Apply selection */}
        <div className="mt-2.5 grid grid-cols-3 gap-2 w-full flex-shrink-0" id="mood-orbit-mode-buttons">
          {introCard0.actions.map((act: any, aIdx: number) => {
            const modeKeys: Array<'move' | 'resize' | 'rotate'> = ['move', 'resize', 'rotate'];
            const mode = modeKeys[aIdx];
            const isSelected = activeMode === mode;
            return (
              <button
                key={mode}
                type="button"
                data-testid={`mood-orbit-mode-${mode}`}
                aria-pressed={isSelected}
                onClick={() => {
                  setActiveMode(mode);
                  playHaptic(6);
                }}
                className={`flex flex-col items-center justify-center px-2 py-2 rounded-[14px] border transition-all cursor-pointer min-h-[58px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#800020] ${
                  isSelected
                    ? 'bg-[#800020] text-white border-[#800020] shadow-[0_2px_8px_rgba(128,0,32,0.22)] active:bg-[#660019]'
                    : 'bg-white/80 text-[#1D1F19] border-[#23251E]/20 shadow-[0_1px_2px_rgba(29,31,25,0.05)] hover:bg-white hover:border-[#800020]/40 active:bg-[#EFECE3]'
                }`}
              >
                <div className="mb-1">
                  {act.icon === 'Move' && <Move size={17} className={isSelected ? 'text-white stroke-[2]' : 'text-[#2D3025] stroke-[1.85]'} />}
                  {act.icon === 'Maximize2' && <Maximize2 size={17} className={isSelected ? 'text-white stroke-[2]' : 'text-[#2D3025] stroke-[1.85]'} />}
                  {act.icon === 'RotateCw' && <RotateCw size={17} className={isSelected ? 'text-white stroke-[2]' : 'text-[#2D3025] stroke-[1.85]'} />}
                </div>
                <div className="flex items-center gap-1 leading-none">
                  <span className={`text-[10px] font-mono font-bold ${isSelected ? 'text-white/85' : 'text-[#800020]'}`}>
                    {act.num}
                  </span>
                  <span className="text-[11px] font-sans font-bold tracking-[0.02em]">
                    {act.verb}
                  </span>
                </div>
                <span className={`text-[10px] font-sans truncate w-full text-center mt-0.5 leading-tight ${isSelected ? 'text-white/90' : 'text-[#5A584F]'}`}>
                  {act.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 5. Full-Width Oxblood Apply Action (retains exact Apply selection wording, save behavior, and toast; no automatic navigation) */}
        <button
          id="mood-orbit-apply-btn"
          data-testid="mood-orbit-apply-btn"
          type="button"
          onClick={handleApplyMoodOrbit}
          className="mt-2.5 w-full min-h-[48px] py-3 px-4 rounded-[14px] font-sans text-[15.5px] font-semibold tracking-[0.01em] transition-all shadow-[0_2px_10px_rgba(128,0,32,0.18)] flex items-center justify-center gap-2 cursor-pointer select-none active:scale-[0.99] bg-[#800020] hover:bg-[#660019] text-white"
        >
          {appliedToast ? (
            <>
              <Check className="w-4 h-4 text-white" />
              <span>{t.profile_applied_choice || 'Selection applied'}</span>
            </>
          ) : (
            <span>{t.profile_apply_choice || 'Apply selection'}</span>
          )}
        </button>

        {/* 6. Refined Live Travel Style, Time & Budget Editorial Summary (Reads live from pendingOrbit state; preserves canonical personas) */}
        <div
          id="profile-live-profile-label"
          data-mood-color={pendingMoodTheme.colorName}
          className="mt-3 rounded-[16px] bg-white/80 border border-[#E5E3DB] px-4 py-3.5 text-left shadow-[0_1px_6px_rgba(29,31,25,0.04)]"
        >
          <p className="text-[10px] font-sans font-bold uppercase tracking-[0.18em] text-[#800020]">
            {isSr ? 'VAŠE RASPOLOŽENJE' : isHu ? 'AZ ÖN HANGULATA' : isDe ? 'IHRE STIMMUNG' : isEs ? 'TU ESTADO DE ÁNIMO' : isRu ? 'ВАШЕ НАСТРОЕНИЕ' : isZh ? '当前心境' : 'YOUR MOOD'}
          </p>
          <h2
            data-testid="profile-live-archetype"
            className="mt-0.5 font-serif text-[24px] leading-[1.14] font-bold tracking-[-0.015em] text-[#1D1F19]"
          >
            {pendingArchetype.name[language] || pendingArchetype.name.en}
          </h2>
          <p className="mt-1 text-[13.5px] font-sans text-[#45433A] leading-snug line-clamp-2">
            {pendingArchetype.desc[language] || pendingArchetype.desc.en}
          </p>

          <div
            id="current-selection-box"
            data-testid="profile-live-summary"
            className="mt-2.5 pt-2.5 border-t border-[#ECE8DE] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[14.5px] font-sans text-[#1D1F19] tabular-nums"
          >
            <span>
              <span className="font-bold">{t.profile_summary_time || 'Time'}</span>{' '}
              <span data-testid="profile-live-time" className="font-semibold">
                {formatMoodDurationLabel(pendingOrbit.time, language)}
              </span>
            </span>
            <span className="text-[#800020]/60 font-bold" aria-hidden="true">·</span>
            <span>
              <span className="font-bold">{t.profile_summary_budget || 'Budget'}</span>{' '}
              <span data-testid="profile-live-budget" className="font-semibold">
                {formatMoodBudgetDisplay(pendingOrbit.budget, language)}
              </span>
            </span>
          </div>
        </div>

        {/* Fine-Tuning Secondary Control - Hidden from user visibility per directive (redundant with 2D Orb field; preserved for structure stability) */}
        <div className="hidden" id="fine-tuning-section" aria-hidden="true" style={{ display: 'none' }}>
          <button
            type="button"
            onClick={() => {
              setRefineOpen(!refineOpen);
              playHaptic(6);
            }}
            className="w-full py-3 px-3.5 rounded-xl bg-white hover:bg-[#FAF9F5] border border-[#2D3025]/15 text-brand-charcoal transition-all flex items-center justify-between text-xs font-mono font-bold cursor-pointer group shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <Sliders size={16} className="text-[#800020]" />
              <span className="uppercase tracking-wider text-[14.5px] sm:text-[15px] text-brand-charcoal font-bold">
                {refineOpen
                  ? (isSr ? 'ZATVORI PRECIZNO PODEŠAVANJE' : isHu ? 'FINOMHANGOLÁS BEZÁRÁSA' : isZh ? '收起精确数值微调' : isEs ? 'CERRAR PANEL DE AJUSTE' : isDe ? 'FEINABSTIMMUNG SCHLIESSEN' : isRu ? 'ЗАКРЫТЬ ТОЧНУЮ НАСТРОЙКУ' : 'CLOSE FINE-TUNING PANEL')
                  : (isSr ? 'PRECIZNO PODEŠAVANJE (KLIZAČI)' : isHu ? 'PONTOS FINOMHANGOLÁS (CSÚSZKÁK)' : isZh ? '精确数值微调 (滑块)' : isEs ? 'AJUSTE EXACTO (DESLIZADORES)' : isDe ? 'EXAKTE FEINABSTIMMUNG (REGLER)' : isRu ? 'ТОЧНАЯ НАСТРОЙКА (ПОЛЗУНКИ)' : 'EXACT FINE-TUNING (SLIDERS)')}
              </span>
            </div>
            <span className="text-[14px] text-[#800020] font-mono font-black group-hover:translate-x-0.5 transition-transform flex items-center gap-1">
              <span>{refineOpen ? '▲' : '▼'}</span>
            </span>
          </button>

          <AnimatePresence>
            {refineOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <div className="pt-3 space-y-3">
                  {/* Budget Slider (€50 - €2,000) */}
                  <div className="space-y-2 bg-white/95 rounded-2xl border border-[#2D3025]/10 p-3.5" id="budget-slider-container">
                    <div className="flex justify-between items-center leading-none">
                      <span className="text-[13px] uppercase tracking-wider text-brand-charcoal font-bold">
                        {isSr ? 'BUDŽET (KLIZAČ)' : isHu ? 'KÖLTSÉGKERET' : isDe ? 'BUDGET-REGLER' : isEs ? 'PRESUPUESTO' : isRu ? 'БЮДЖЕТ' : isZh ? '预算微调' : 'BUDGET SLIDER'}
                      </span>
                      <span className="text-[18px] font-mono font-black text-brand-charcoal">
                        {formatMoodBudgetDisplay(pendingOrbit.budget, language)}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min={0}
                      max={MOOD_BUDGET_SLIDER_STOPS.length - 1}
                      step={1}
                      value={findClosestStopIndex(pendingOrbit.budget, MOOD_BUDGET_SLIDER_STOPS)}
                      onChange={(e) => {
                        const idx = parseInt(e.target.value, 10);
                        const val = MOOD_BUDGET_SLIDER_STOPS[idx] ?? 100;
                        isEditingRef.current = true;
                        setPendingOrbit(prev => ({ ...prev, budget: val }));
                        if (val % 100 === 0) playHaptic(3);
                      }}
                      className="w-full h-1.5 bg-[#2D3025]/10 rounded-lg appearance-none cursor-pointer accent-[#800020]"
                    />
                    <div className="flex justify-between text-[13px] text-brand-charcoal font-mono font-medium">
                      <span>€50</span>
                      <span>€500</span>
                      <span>€1,000</span>
                      <span>€2,000</span>
                    </div>
                  </div>

                  {/* Time Slider (2h - 10 days / 240h) */}
                  <div className="space-y-2 bg-white/95 rounded-2xl border border-[#2D3025]/10 p-3.5" id="time-slider-container">
                    <div className="flex justify-between items-center leading-none">
                      <span className="text-[13px] uppercase tracking-wider text-brand-charcoal font-bold">
                        {isSr ? 'VREME (KLIZAČ)' : isHu ? 'IDŐKERET' : isDe ? 'ZEIT-REGLER' : isEs ? 'TIEMPO' : isRu ? 'ВРЕМЯ' : isZh ? '时间微调' : 'TIME SLIDER'}
                      </span>
                      <span className="text-[18px] font-mono font-black text-brand-charcoal">
                        {formatMoodDurationCompact(pendingOrbit.time, language)}
                      </span>
                    </div>
                    <input 
                      type="range" 
                      min={0}
                      max={MOOD_TIME_SLIDER_STOPS.length - 1}
                      step={1}
                      value={findClosestStopIndex(pendingOrbit.time, MOOD_TIME_SLIDER_STOPS)}
                      onChange={(e) => {
                        const idx = parseInt(e.target.value, 10);
                        const val = MOOD_TIME_SLIDER_STOPS[idx] ?? 24;
                        isEditingRef.current = true;
                        setPendingOrbit(prev => ({ ...prev, time: val }));
                        if (val % 24 === 0) playHaptic(3);
                      }}
                      className="w-full h-1.5 bg-[#2D3025]/10 rounded-lg appearance-none cursor-pointer accent-[#800020]"
                    />
                    <div className="flex justify-between text-[13px] text-brand-charcoal font-mono font-medium">
                      <span>2h</span>
                      <span>{formatMoodDurationCompact(24, language)}</span>
                      <span>{formatMoodDurationCompact(120, language)}</span>
                      <span>{formatMoodDurationCompact(240, language)}</span>
                    </div>
                  </div>

                  {/* Day Preference */}
                  <div className="space-y-2 bg-white/95 rounded-2xl border border-[#2D3025]/10 p-3.5">
                    <span className="text-[13px] uppercase tracking-wider text-brand-charcoal font-bold block leading-none">
                      {isSr ? 'DAN U NEDELJI' : isHu ? 'NAP PREFERENCIA' : isDe ? 'TAGESPRÄFERENZ' : isEs ? 'PREFERENCIA DE DÍA' : isRu ? 'ДЕНЬ НЕДЕЛИ' : isZh ? '出行日期筛选' : 'DAY PREFERENCE'}
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {['any', 'weekday', 'weekend'].map((dayOpt) => {
                        const active = days === dayOpt;
                        let label = dayOpt;
                        if (dayOpt === 'any') label = isSr ? 'Bilo koji' : isHu ? 'Bármely' : isDe ? 'Jeder Tag' : isEs ? 'Cualquiera' : isRu ? 'Любой' : isZh ? '不限日期' : 'Any Day';
                        if (dayOpt === 'weekday') label = isSr ? 'Radni dan' : isHu ? 'Hétköznap' : isDe ? 'Werktag' : isEs ? 'Entre semana' : isRu ? 'Будни' : isZh ? '工作日' : 'Weekday';
                        if (dayOpt === 'weekend') label = isSr ? 'Vikend' : isHu ? 'Hétvége' : isDe ? 'Wochenende' : isEs ? 'Fin de semana' : isRu ? 'Выходные' : isZh ? '周末' : 'Weekend';
                        return (
                          <button
                            key={dayOpt}
                            type="button"
                            onClick={() => {
                              setDays(dayOpt);
                              playHaptic(8);
                            }}
                            className={`h-11 rounded-xl text-[14px] font-bold uppercase transition-all border cursor-pointer tracking-wider ${
                              active 
                                ? 'bg-[#800020] text-white border-[#800020] shadow-xs' 
                                : 'bg-white border-[#2D3025]/15 text-brand-charcoal hover:bg-[#FAF9F5]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Time of Day */}
                  <div className="space-y-2 bg-white/95 rounded-2xl border border-[#2D3025]/10 p-3.5">
                    <span className="text-[13px] uppercase tracking-wider text-brand-charcoal font-bold block leading-none">
                      {isSr ? 'DOBA DANA' : isHu ? 'NAPSZAK' : isDe ? 'TAGESZEIT' : isEs ? 'HORA DEL DÍA' : isRu ? 'ВРЕМЯ СУТОК' : isZh ? '时段偏好设置' : 'TIME OF DAY'}
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['any', 'morning', 'afternoon', 'night'].map((tOpt) => {
                        const active = timeOfDay === tOpt;
                        let label = tOpt;
                        if (tOpt === 'any') label = isSr ? 'Sve' : isHu ? 'Mind' : isDe ? 'Alle' : isEs ? 'Todo' : isRu ? 'Любое' : isZh ? '不限' : 'Any';
                        if (tOpt === 'morning') label = isSr ? 'Jutro' : isHu ? 'Reggel' : isDe ? 'Morgens' : isEs ? 'Mañana' : isRu ? 'Утро' : isZh ? '早晨' : 'AM';
                        if (tOpt === 'afternoon') label = isSr ? 'Podne' : isHu ? 'Délután' : isDe ? 'Nachm.' : isEs ? 'Tarde' : isRu ? 'День' : isZh ? '下午' : 'PM';
                        if (tOpt === 'night') label = isSr ? 'Noć' : isHu ? 'Este' : isDe ? 'Nacht' : isEs ? 'Noche' : isRu ? 'Ночь' : isZh ? '夜间' : 'Night';
                        return (
                          <button
                            key={tOpt}
                            type="button"
                            onClick={() => {
                              setTimeOfDay(tOpt);
                              playHaptic(8);
                            }}
                            className={`h-11 rounded-xl text-[14px] font-bold uppercase transition-all border cursor-pointer tracking-wider ${
                              active 
                                ? 'bg-[#800020] text-white border-[#800020] shadow-xs' 
                                : 'bg-white border-[#2D3025]/15 text-brand-charcoal hover:bg-[#FAF9F5]'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Low Signal Mode */}
                  <div className="bg-white/95 rounded-2xl border border-[#2D3025]/10 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[13px] uppercase tracking-wider text-brand-charcoal font-bold block leading-none">
                          {isSr ? 'PUTNI REŽIM RADA' : isHu ? 'UTAZÁSI KAPCSOLAT' : isDe ? 'REISE-KONNEKTIVITÄT' : isEs ? 'CONECTIVIDAD DE VIAJE' : isRu ? 'РЕЖИМ СВЯЗИ' : isZh ? '旅行连线模式' : 'TRAVEL CONNECTIVITY'}
                        </span>
                        <span className="text-[15px] font-bold text-brand-charcoal">
                          {lowSignalMode 
                            ? (isSr ? 'Ušteda signala (Offline)' : isHu ? 'Alacsony jelerősség (Offline)' : isDe ? 'Offline-Sparmodus' : isEs ? 'Modo señal baja (Offline)' : isRu ? 'Режим слабого сигнала (Офлайн)' : isZh ? '离线优先模式' : 'Low Signal Mode')
                            : (isSr ? 'Standardni režim (Online)' : isHu ? 'Normál online mód' : isDe ? 'Standard-Online-Modus' : isEs ? 'Modo online estándar' : isRu ? 'Стандартный онлайн-режим' : isZh ? '标准在线模式' : 'Standard Online Mode')
                          }
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <CompanionHelpButton context="low_signal" className="-my-2" />
                        <button
                          type="button"
                          onClick={() => {
                            onToggleLowSignal();
                            playHaptic(15);
                          }}
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors duration-200 cursor-pointer ${
                            lowSignalMode ? 'bg-[#800020]' : 'bg-[#2D3025]/20'
                          }`}
                        >
                          <div className={`w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-200 transform ${
                            lowSignalMode ? 'translate-x-5' : 'translate-x-0'
                          }`} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* 8. Dedicated App Sharing & Secure Travel Pass Section (Permanently Visible) */}
      <section className="bg-brand-pearl rounded-[28px] border border-[#2D3025]/10 p-5 space-y-3.5 shadow-[0_2px_8px_rgba(35,37,30,0.02)]" id="share-travel-pass-section">
        <div className="flex items-center justify-between border-b border-[#2D3025]/10 pb-2.5">
          <div className="flex items-center gap-2">
            <QrCode className="text-[#800020] w-4 h-4" />
            <h2 className="text-[13px] uppercase tracking-[0.25em] font-black text-brand-charcoal">
              {isSr ? 'DELJENJE & PUTNA PROPUSNICA' : isHu ? 'MEGOSZTÁS ÉS UTAZÁSI BÉRLET' : isZh ? '应用分享与旅行通行证' : isEs ? 'COMPARTIR Y PASE DE VIAJE' : isDe ? 'TEILEN & REISEPASS' : isRu ? 'ПОДЕЛИТЬСЯ И ТРЕВЕЛ-ПАСС' : 'APP SHARING & TRAVEL PASS'}
            </h2>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <span className="text-[10px] font-mono text-[#800020] bg-[#800020]/10 px-2 py-0.5 rounded font-black tracking-wider">
              {isSr ? 'BEZ INSTALACIJE' : isHu ? 'TELEPÍTÉS NÉLKÜL' : isDe ? 'OHNE INSTALLATION' : isEs ? 'SIN INSTALACIÓN' : isRu ? 'БЕЗ УСТАНОВКИ' : isZh ? '即点即用' : 'ZERO CLUTTER'}
            </span>
            <CompanionHelpButton context="travel_pass" className="-my-2 -mr-2" />
          </div>
        </div>

        <p className="text-[13.5px] text-brand-charcoal/80 leading-relaxed font-normal">
          {isSr 
            ? 'Preporučite IDEMO prijateljima, pošaljite im Vaš izbor ruta i omogućite im da sačuvaju aplikaciju direktno na svoj telefon jednim dodirom.'
            : isHu
            ? 'Ossza meg az IDEMO-t barátaival, küldje el személyre szabott utazási bérletét, és tegye lehetővé számukra az azonnali használatot telefonjukon.'
            : isDe
            ? 'Teilen Sie IDEMO mit Freunden, senden Sie Ihren kalibrierten Reisepass und ermöglichen Sie ihnen die sofortige Nutzung direkt im Browser.'
            : isEs
            ? 'Comparte IDEMO con amigos, envía tu pase de viaje calibrado y permíteles abrir la aplicación al instante desde su teléfono.'
            : isRu
            ? 'Поделитесь IDEMO с друзьями, отправьте свой настроенный тревел-пасс и откройте им мгновенный доступ прямо в браузере.'
            : isZh
            ? '将 IDEMO 推荐给好友，一键分享您的定制行程，或直接添加至手机桌面畅享地道旅程。'
            : 'Share IDEMO with friends, send your calibrated travel pass, and allow them to install the application instantly on their home screen.'}
        </p>

        <div className="bg-white rounded-2xl border border-[#2D3025]/10 p-3.5 space-y-3 shadow-2xs relative">
          {/* Mobile backdrop to dismiss active tooltip */}
          {activeTooltip && (
            <div 
              className="fixed inset-0 z-30" 
              onClick={() => setActiveTooltip(null)} 
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative">
            {/* Direct App Share & Install Modal Trigger */}
            <div className="relative group">
              <button
                type="button"
                onClick={() => {
                  setShareModalOpen(true);
                  playHaptic(15);
                }}
                className="w-full h-12 pr-9 pl-3 rounded-xl font-mono font-black tracking-wider uppercase text-[12.5px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-[0.98] bg-[#800020] hover:bg-[#660019] text-white border border-[#660019]/40"
              >
                <Share2 size={16} className="shrink-0" />
                <span className="truncate">
                  {isSr ? 'PODELI & PREUZMI APLIKACIJU' : isHu ? 'MEGOSZTÁS ÉS TELEPÍTÉS' : isDe ? 'APP TEILEN & INSTALLIEREN' : isEs ? 'COMPARTIR E INSTALAR' : isRu ? 'ПОДЕЛИТЬСЯ И УСТАНОВИТЬ' : isZh ? '分享与安装应用' : 'SHARE & INSTALL APP'}
                </span>
              </button>

              {/* Tooltip Info Trigger */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTooltip(activeTooltip === 'share' ? null : 'share');
                  playHaptic(10);
                }}
                aria-label={isSr ? 'Info: Podeli aplikaciju' : isHu ? 'Információ: Megosztás' : isDe ? 'Info: App teilen' : isEs ? 'Info: Compartir' : isRu ? 'Инфо: Поделиться' : isZh ? '了解分享方式' : 'Info: Share app'}
                title={isSr ? 'Saznaj kako radi deljenje' : isHu ? 'Hogyan működik a megosztás?' : isDe ? 'So funktioniert das Teilen' : isEs ? 'Cómo funciona compartir' : isRu ? 'Как работает отправка' : isZh ? '了解分享方式' : 'Learn how sharing works'}
                className="absolute top-2.5 right-2 w-7 h-7 rounded-lg bg-white/20 hover:bg-white/30 text-white flex items-center justify-center transition-colors z-20 cursor-pointer"
              >
                <Info size={13} />
              </button>

              {/* Hover / Tap Tooltip */}
              <div
                className={`absolute bottom-full mb-2 left-0 right-0 sm:left-0 sm:right-auto sm:w-72 bg-[#2D3025] text-[#FAF9F5] p-3 rounded-xl shadow-2xl border border-white/15 z-40 text-left transition-all duration-150 ${
                  activeTooltip === 'share' 
                    ? 'block opacity-100 scale-100 pointer-events-auto' 
                    : 'hidden group-hover:block opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-100 pointer-events-none group-hover:pointer-events-auto'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
                  <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-amber-300">
                    {isSr ? 'KAKO RADI OVO DUGME?' : isHu ? 'HOGYAN MŰKÖDIK?' : isDe ? 'WIE FUNKTIONIERT DAS?' : isEs ? '¿CÓMO FUNCIONA?' : isRu ? 'КАК ЭТО РАБОТАЕТ?' : isZh ? '如何运作？' : 'HOW DOES THIS WORK?'}
                  </span>
                  {activeTooltip === 'share' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveTooltip(null);
                      }}
                      className="text-white/60 hover:text-white p-0.5"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] leading-relaxed text-white/90">
                  {isSr
                    ? 'Šalje link za celu IDEMO aplikaciju prijatelju (preko WhatsApp-a, Vibera, Telegrama ili SMS-a). Prijatelj je odmah otvara u pretraživaču bez skidanja sa prodavnice!'
                    : isHu
                    ? 'Linket küld a teljes IDEMO alkalmazáshoz (WhatsApp, Viber, SMS). Barátai azonnal megnyithatják böngészőben, áruházból való letöltés nélkül.'
                    : isDe
                    ? 'Sendet einen Link zur kompletten IDEMO App (über WhatsApp, Viber oder SMS). Freunde öffnen sie sofort im Browser ohne App-Store-Download.'
                    : isEs
                    ? 'Envía un enlace a toda la aplicación IDEMO (por WhatsApp, Viber o SMS). Tus amigos la abren al instante en el navegador sin descargar nada.'
                    : isRu
                    ? 'Отправляет ссылку на приложение IDEMO друзьям (через WhatsApp, Viber, SMS). Оно открывается сразу в браузере без скачивания из магазина.'
                    : isZh
                    ? '通过 WhatsApp、短信等发送完整 IDEMO 应用链接，好友直接在浏览器中打开，无需商店下载。'
                    : 'Sends a link to the complete IDEMO app to friends (via WhatsApp, Viber, SMS). Friends open it immediately in their browser without downloading from an app store!'}
                </p>
                <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center gap-1.5 text-[10px] text-amber-200/90 font-mono">
                  <Smartphone size={11} className="shrink-0" />
                  <span>{isSr ? 'Bez registracije • Radi odmah' : isHu ? 'Nincs letöltés • Azonnali hozzáférés' : isDe ? 'Kein Download • Sofort nutzbar' : isEs ? 'Sin descargas • Acceso inmediato' : isRu ? 'Без скачивания • Мгновенный доступ' : isZh ? '无需下载 • 即开即用' : 'No store download • Instant access'}</span>
                </div>
              </div>
            </div>

            {/* Copy Personal Travel Pass */}
            <div className="relative group">
              <button
                type="button"
                onClick={handleCopyLink}
                className={`w-full h-12 pr-9 pl-3 rounded-xl font-mono font-bold tracking-wider uppercase text-[12px] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm active:scale-[0.98] ${
                  linkCopied 
                    ? 'bg-emerald-600 text-white border border-emerald-600' 
                    : 'bg-white hover:bg-[#FAF9F5] text-brand-charcoal border border-[#2D3025]/15'
                }`}
              >
                {linkCopied ? <Check size={16} className="shrink-0" /> : <Copy size={16} className="shrink-0" />}
                <span className="truncate">
                  {linkCopied 
                    ? (isSr ? 'PROPUSNICA KOPIRANA!' : isHu ? 'BÉRLET MÁSOLVA!' : isDe ? 'REISEPASS KOPIERT!' : isEs ? '¡PASE COPIADO!' : isRu ? 'ССЫЛКА СКОПИРОВАНА!' : isZh ? '通行证已复制！' : 'PASS COPIED!') 
                    : (isSr ? 'KOPIRAJ MOJU PROPUSNICU' : isHu ? 'UTAZÁSI BÉRLET MÁSOLÁSA' : isDe ? 'REISEPASS KOPIEREN' : isEs ? 'COPIAR MI PASE DE VIAJE' : isRu ? 'СКОПИРОВАТЬ ТРЕВЕЛ-ПАСС' : isZh ? '复制我的通行证' : 'COPY MY TRAVEL PASS')
                  }
                </span>
              </button>

              {/* Tooltip Info Trigger */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTooltip(activeTooltip === 'pass' ? null : 'pass');
                  playHaptic(10);
                }}
                aria-label={isSr ? 'Info: Putna propusnica' : isHu ? 'Információ: Utazási bérlet' : isDe ? 'Info: Reisepass' : isEs ? 'Info: Pase de viaje' : isRu ? 'Инфо: Тревел-пасс' : isZh ? '了解旅行通行证' : 'Info: Travel pass'}
                title={isSr ? 'Saznaj šta je putna propusnica' : isHu ? 'Mi az utazási bérlet?' : isDe ? 'Was ist der Reisepass?' : isEs ? 'Qué es el pase de viaje' : isRu ? 'Что такое тревел-пасс' : isZh ? '了解什么是旅行通行证' : 'Learn what travel pass is'}
                className="absolute top-2.5 right-2 w-7 h-7 rounded-lg bg-brand-charcoal/5 hover:bg-brand-charcoal/10 text-brand-charcoal flex items-center justify-center transition-colors z-20 cursor-pointer"
              >
                <Info size={13} />
              </button>

              {/* Hover / Tap Tooltip */}
              <div
                className={`absolute bottom-full mb-2 left-0 right-0 sm:left-auto sm:right-0 sm:w-72 bg-[#2D3025] text-[#FAF9F5] p-3 rounded-xl shadow-2xl border border-white/15 z-40 text-left transition-all duration-150 ${
                  activeTooltip === 'pass' 
                    ? 'block opacity-100 scale-100 pointer-events-auto' 
                    : 'hidden group-hover:block opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-100 pointer-events-none group-hover:pointer-events-auto'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-1.5 mb-1.5">
                  <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-amber-300">
                    {isSr ? 'ŠTA JE PUTNA PROPUSNICA?' : isHu ? 'MI AZ UTAZÁSI BÉRLET?' : isDe ? 'WAS IST DER REISEPASS?' : isEs ? '¿QUÉ ES EL PASE DE VIAJE?' : isRu ? 'ЧТО ТАКОЕ ТРЕВЕЛ-ПАСС?' : isZh ? '什么是旅行通行证？' : 'WHAT IS TRAVEL PASS?'}
                  </span>
                  {activeTooltip === 'pass' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveTooltip(null);
                      }}
                      className="text-white/60 hover:text-white p-0.5"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
                <p className="text-[11.5px] leading-relaxed text-white/90">
                  {isSr
                    ? 'Kopira Vaš personalizovani link koji prenosi Vaša podešavanja (Mood Orbit raspoloženje, omiljene kategorije i rute). Prijatelj klikom odmah vidi Vaš profil bez ikakve instalacije!'
                    : isHu
                    ? 'Kimásolja személyes linkjét, amely tartalmazza Mood Orbit beállításait, érdeklődési köreit és mentett helyeit. Regisztráció és telepítés nélkül megnyitható.'
                    : isDe
                    ? 'Kopiert Ihren persönlichen Link mit kalibriertem Mood Orbit, Interessen und gespeicherten Orten. Freunde öffnen ihn direkt im Browser ohne App-Download.'
                    : isEs
                    ? 'Copia tu enlace personal con tu Mood Orbit calibrado, intereses y lugares guardados. Tus amigos lo abren directamente en el navegador.'
                    : isRu
                    ? 'Копирует персональную ссылку с вашими настройками Mood Orbit, интересами и сохранёнными местами. Открывается прямо в браузере.'
                    : isZh
                    ? '复制包含您 Mood Orbit 偏好、兴趣与收藏地点的专属链接，好友无需安装即可在浏览器中查看。'
                    : 'Copies your personal link containing your calibrated Mood Orbit, selected interests, and venues. Friends open it directly in their browser without downloading any app!'}
                </p>
                <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center gap-1.5 text-[10px] text-amber-200/90 font-mono">
                  <Sparkles size={11} className="shrink-0" />
                  <span>{isSr ? 'Vaše preporuke • Lični profil' : isHu ? 'Beállításai • Személyes profil' : isDe ? 'Ihre Auswahl • Persönliches Profil' : isEs ? 'Tus preferencias • Perfil personal' : isRu ? 'Ваши настройки • Личный профиль' : isZh ? '您的偏好 • 专属档案' : 'Your preferences • Personal profile'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Elegant Collapsible Guide: How does this work? (No store download needed) */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => {
                setPassExplainerOpen(!passExplainerOpen);
                playHaptic(10);
              }}
              className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-brand-pearl/70 hover:bg-brand-pearl border border-[#2D3025]/10 text-brand-charcoal transition-all text-left cursor-pointer group"
            >
              <div className="flex items-center gap-2">
                <Info size={14} className="text-[#800020] shrink-0" />
                <span className="text-[11px] font-mono font-black tracking-wider uppercase text-brand-charcoal group-hover:text-[#800020] transition-colors">
                  {isSr ? 'Da li prijatelj mora da skida aplikaciju? (Saznaj kako radi)' : isHu ? 'Kell-e letölteni az alkalmazást? (Így működik)' : isDe ? 'Muss mein Freund eine App herunterladen? (So funktioniert es)' : isEs ? '¿Necesita mi amigo descargar la app? (Cómo funciona)' : isRu ? 'Нужно ли скачивать приложение? (Как это работает)' : isZh ? '好友需要下载应用吗？（工作原理）' : 'DOES A FRIEND NEED TO DOWNLOAD THE APP? (HOW IT WORKS)'}
                </span>
              </div>
              <ChevronDown size={14} className={`text-brand-charcoal/60 transition-transform duration-200 shrink-0 ${passExplainerOpen ? 'rotate-180 text-[#800020]' : ''}`} />
            </button>

            <AnimatePresence>
              {passExplainerOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="mt-2 bg-[#FAF9F5] rounded-xl p-3.5 border border-[#2D3025]/10 space-y-2.5 text-[12px] leading-relaxed text-brand-charcoal/90">
                    <div className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#800020]/10 text-[#800020] font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                      <p>
                        <strong className="text-brand-charcoal font-bold">
                          {isSr ? 'Može potpuno bez skidanja sa prodavnice:' : isHu ? 'Nincs szükség alkalmazásbolt-letöltésre:' : isDe ? 'Kein App-Store-Download nötig:' : isEs ? 'Sin descargar desde tiendas de apps:' : isRu ? 'Без скачивания из магазинов приложений:' : isZh ? '无需从应用商店下载：' : 'No App Store download required:'}
                        </strong>{' '}
                        {isSr 
                          ? 'Prijatelj ne mora da traži IDEMO na App Store-u ili Google Play-u. Kada klikne na Vaš link, aplikacija se istog trenutka otvara u Safariju, Chrome-u ili bilo kom telefonu.'
                          : isHu
                          ? 'Nem kell az IDEMO-t keresni az App Store-ban vagy a Google Play-en. A linkre kattintva azonnal megnyílik Safari, Chrome vagy bármely mobilböngészőben.'
                          : isDe
                          ? 'Ihr Freund muss nicht im App Store oder bei Google Play suchen. Ein Klick auf Ihren Link öffnet IDEMO sofort in Safari, Chrome oder jedem mobilen Browser.'
                          : isEs
                          ? 'Tu amigo no necesita buscar en App Store ni Google Play. Al pulsar tu enlace, IDEMO se abre al instante en Safari, Chrome o cualquier navegador móvil.'
                          : isRu
                          ? 'Другу не нужно искать IDEMO в App Store или Google Play. По вашей ссылке приложение сразу открывается в Safari, Chrome или любом мобильном браузере.'
                          : isZh
                          ? '好友无需在 App Store 或 Google Play 搜索，点击您的链接即可在 Safari、Chrome 或任意手机浏览器中立即打开 IDEMO。'
                          : 'Your friend does not need to search App Store or Google Play. Clicking your link opens IDEMO instantly in Safari, Chrome, or any mobile browser.'}
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#800020]/10 text-[#800020] font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                      <p>
                        <strong className="text-brand-charcoal font-bold">
                          {isSr ? 'Odmah vidi Vaš lični profil:' : isHu ? 'Azonnal látja az Ön profilját:' : isDe ? 'Sofortige Ansicht Ihres kalibrierten Profils:' : isEs ? 'Ve al instante tu perfil calibrado:' : isRu ? 'Мгновенный доступ к вашему профилю:' : isZh ? '即时查看您的定制档案：' : 'Instantly sees your calibrated profile:'}
                        </strong>{' '}
                        {isSr 
                          ? 'Kada pošaljete „Putnu propusnicu“, prijatelj odmah vidi Vaš izbor raspoloženja (Mood Orbit), odabrane kategorije i sačuvane rute — bez kreiranja naloga.'
                          : isHu
                          ? 'Az Utazási bérlet elküldésével azonnal láthatják Mood Orbit beállításait, érdeklődési köreit és mentett helyeit — regisztráció nélkül.'
                          : isDe
                          ? 'Mit Ihrem Reisepass sehen Freunde sofort Ihre Mood-Orbit-Einstellungen, Interessen und gespeicherten Orte — ganz ohne Registrierung.'
                          : isEs
                          ? 'Al enviar tu Pase de Viaje, verán al instante tus preferencias de Mood Orbit, intereses y lugares guardados — sin necesidad de registro.'
                          : isRu
                          ? 'Отправив Тревел-пасс, вы сразу передаёте свои настройки Mood Orbit, интересы и сохранённые места — без регистрации.'
                          : isZh
                          ? '发送旅行通行证后，好友无需注册即可直接体验您的 Mood Orbit 偏好、兴趣标签与收藏路线。'
                          : 'Sending your Travel Pass allows them to instantly experience your Mood Orbit preferences, interests, and saved spots — zero registration required.'}
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-[#800020]/10 text-[#800020] font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                      <p>
                        <strong className="text-brand-charcoal font-bold">
                          {isSr ? 'Opciono čuvanje na ekran telefona:' : isHu ? 'Opcionális kezdőképernyő-parancsikon:' : isDe ? 'Optionale Verknüpfung auf dem Startbildschirm:' : isEs ? 'Acceso directo opcional en la pantalla de inicio:' : isRu ? 'Опциональный ярлык на главном экране:' : isZh ? '可选添加至主屏幕：' : 'Optional Home Screen shortcut:'}
                        </strong>{' '}
                        {isSr 
                          ? 'Ako prijatelj želi stalnu ikonicu kao pravu aplikaciju, u meniju pretraživača bira „Dodaj na početni ekran“ (Add to Home Screen) i IDEMO radi offline brzo i pouzdano.'
                          : isHu
                          ? 'Tartós offline hozzáféréshez a böngésző menüjében a „Hozzáadás a kezdőképernyőhöz” lehetőséggel egy érintéssel elmentheti az IDEMO ikont.'
                          : isDe
                          ? 'Für dauerhaften Offline-Zugriff genügt im Browsermenü „Zum Home-Bildschirm hinzufügen“, um das IDEMO-Symbol direkt abzulegen.'
                          : isEs
                          ? 'Para acceso sin conexión permanente, basta con elegir «Añadir a la pantalla de inicio» en el menú del navegador.'
                          : isRu
                          ? 'Для постоянного офлайн-доступа достаточно выбрать «На экран „Домой“» в меню браузера, чтобы сохранить значок IDEMO.'
                          : isZh
                          ? '如需随时离线访问，只需在浏览器菜单中点击“添加到主屏幕”即可保存 IDEMO 图标。'
                          : 'For permanent offline access, they can simply tap "Add to Home Screen" in their browser menu to install the IDEMO emblem.'}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* QUESTION 3: What have I explored? -> Your Journey */}
      <section className="bg-brand-pearl rounded-3xl border border-[#2D3025]/10 p-5 space-y-4 shadow-[0_2px_8px_rgba(35,37,30,0.02)]" id="your-journey-section">
        <div className="flex items-center gap-2">
          <Heart className="text-accent-red w-4 h-4" />
          <h2 className="text-[13px] uppercase tracking-[0.25em] font-black text-brand-charcoal">
            {isSr ? 'ISTRAŽENI HORIZONTI' : isZh ? '已探索的轨迹' : 'WHAT HAVE I EXPLORED?'}
          </h2>
        </div>

        {/* Clean 3-column statistics grid (Removed pulsing NOMINAL telemetric indicator card) */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white/60 border border-[#2D3025]/5 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
            <span className="text-[12px] uppercase tracking-wider text-brand-charcoal font-black block mb-1">
              {isSr ? 'SAČUVANO' : isZh ? '已收藏' : 'SAVED'}
            </span>
            <span className="text-2xl font-black text-brand-charcoal leading-none">
              {likedIds ? likedIds.size : 0}
            </span>
          </div>
          
          <div className="bg-white/60 border border-[#2D3025]/5 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
            <span className="text-[12px] uppercase tracking-wider text-brand-charcoal font-black block mb-1">
              {isSr ? 'OCENJENO' : isZh ? '已评分' : 'RATED'}
            </span>
            <span className="text-2xl font-black text-brand-charcoal leading-none">
              {Object.keys(ratings || {}).length}
            </span>
          </div>

          <div className="bg-white/60 border border-[#2D3025]/5 rounded-2xl p-3 flex flex-col items-center justify-center text-center">
            <span className="text-[12px] uppercase tracking-wider text-brand-charcoal font-black block mb-1">
              {isSr ? 'USKLAĐENO' : isZh ? '完美推荐' : 'ALIGNED'}
            </span>
            <span className="text-2xl font-black text-brand-charcoal leading-none">
              {Object.values(ratings || {}).filter((r: any) => r.vibe === 'like').length}
            </span>
          </div>
        </div>
      </section>

      {/* QUESTION 4: Why can I trust IDEMO? -> Trust & Privacy Expandable Card */}
      <section className="bg-brand-pearl rounded-3xl border border-[#2D3025]/10 p-5 space-y-4 shadow-[0_2px_8px_rgba(35,37,30,0.02)]" id="trust-privacy-section">
        <div className="flex items-center gap-2">
          <ShieldCheck className="text-accent-teal w-4.5 h-4.5" />
          <h2 className="text-[13px] uppercase tracking-[0.25em] font-black text-brand-charcoal">
            {isSr ? 'POVERENJE I PRIVATNOST' : isZh ? '信任与隐私' : 'TRUST & PRIVACY'}
          </h2>
        </div>

        <p className="text-[15px] leading-relaxed text-brand-charcoal font-normal">
          {isSr 
            ? 'IDEMO radi na temelju suverene arhitekture. Sva Vaša kalibrisana stanja i istorije istraživanja ostaju u potpunosti na ovom uređaju.' 
            : isZh 
            ? 'IDEMO 秉承本地主权架构。所有的探索印记、校准参数皆 100% 留存在您当前的设备中。无云端账户、无行为跟踪。' 
            : 'IDEMO operates on a zero-tracking, localized architecture. No remote databases, no profiles, no user profiling. Completely secure.'}
        </p>

        {/* Single expandable card that contains Privacy, GDPR, Legal Disclaimer, and How IDEMO Works */}
        <div className="space-y-2">
          <div className="border border-[#2D3025]/10 rounded-2xl overflow-hidden bg-white/40 shadow-sm">
            <button
              onClick={() => {
                setTrustOpen(!trustOpen);
                playHaptic(6);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left font-black tracking-wider uppercase text-[15px] text-brand-charcoal cursor-pointer hover:bg-white/60 transition-colors"
            >
              <span>{isSr ? 'Poverenje i privatnost' : isZh ? '信任与隐私' : 'Trust & Privacy'}</span>
              {trustOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            <AnimatePresence>
              {trustOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="px-4 pb-4 space-y-5 divide-y divide-[#2D3025]/10 border-t border-[#2D3025]/5 pt-4"
                >
                  {/* 1. Privacy Policy & GDPR */}
                  <div className="space-y-2">
                    <h3 className="text-[13px] uppercase tracking-[0.18em] font-black text-brand-charcoal">
                      {isSr ? '1. POLITIKA PRIVATNOSTI & GDPR' : isZh ? '1. 隐私规范 & 数据安全 (GDPR)' : '1. Privacy & GDPR'}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-brand-charcoal font-normal">
                      {isSr
                        ? 'IDEMO je dizajniran po principu potpune privatnosti. Vaša aktivnost se nikada ne prenosi na servere. Svi podaci o pretragama i ocenama se skladište isključivo lokalno.'
                        : isZh
                        ? '我们坚守最高标准的隐私原则：零云端跟踪、零广告画像。您的所有足迹及偏好数据 100% 存在手机本地沙盒中。'
                        : 'IDEMO is committed to your data sovereignty. We collect zero analytics, utilize no tracking SDKs, and store all configurations completely locally in your secure sandboxed browser storage.'}
                    </p>
                    <div className="max-h-40 overflow-y-auto text-[13px] text-brand-charcoal font-normal border border-[#2D3025]/10 p-2.5 rounded-xl bg-white/40 space-y-1.5">
                      <PrivacyPolicyContent language={language} countryId={selectedCountryId} />
                    </div>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          playHaptic([40, 20]);
                          onResetOnboarding();
                        }}
                        className="min-h-[44px] inline-flex items-center text-[12px] uppercase tracking-widest font-black text-accent-teal hover:underline cursor-pointer"
                      >
                        {isSr ? 'Resetuj uvodni vodič' : isZh ? '重置新手引导流程' : 'Reset Introduction Guide'}
                      </button>
                    </div>
                    
                    {/* Purge Memories block */}
                    <div className="border-t border-[#2D3025]/5 pt-3 space-y-2">
                      <span className="text-[12px] uppercase tracking-wider text-accent-red font-black block leading-none">
                        {isSr ? 'CRVENA ZONA: BRISANJE PODATAKA' : isZh ? '危机控制：永久抹除数据' : 'DANGER ZONE: DELETE ALL LOCAL MEMORIES'}
                      </span>
                      <p className="text-[13px] text-brand-charcoal font-medium">
                        {isSr 
                          ? 'Ova akcija je nepovratna. Trajno briše sva sačuvana mesta, istoriju ocena, kalibracije raspoloženja i vraća IDEMO na fabrička podešavanja.' 
                          : isZh 
                          ? '此操作不可逆。它将立即永久粉碎您的全部收藏轨迹、评分历史以及校准设定，使应用恢复出厂状态。' 
                          : 'Irreversibly vaporizes your ratings, saved places, calibrations, and settings from this device.'}
                      </p>

                      {confirmStep === 0 ? (
                        <button
                          onClick={() => {
                            setConfirmStep(1);
                            playHaptic(50);
                          }}
                          className="h-10 px-4 rounded-xl text-[12px] uppercase tracking-widest font-black bg-accent-red text-white hover:bg-red-700 transition-all cursor-pointer active:scale-95"
                        >
                          {isSr ? 'Obriši sve podatke' : isZh ? '申请抹除数据' : 'Purge All Local Memories'}
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 bg-red-50 border border-red-200 p-2.5 rounded-xl">
                          <AlertTriangle className="text-accent-red w-3.5 h-3.5 flex-shrink-0" />
                          <span className="text-[13px] font-bold text-accent-red">
                            {isSr ? 'Sigurni ste?' : isZh ? '确认要抹除吗？' : 'Are you 100% sure?'}
                          </span>
                          <button
                            onClick={() => {
                              onPurgeMemories();
                              setPurged(true);
                              setConfirmStep(0);
                              playHaptic([80, 80, 80]);
                              setTimeout(() => {
                                window.location.reload();
                              }, 1000);
                            }}
                            className="h-8 px-3 rounded-lg bg-red-700 text-white text-[12px] font-black uppercase cursor-pointer"
                          >
                            {isSr ? 'DA, IZBRIŠI' : isZh ? '是的，立即粉碎' : 'YES, PURGE'}
                          </button>
                          <button
                            onClick={() => {
                              setConfirmStep(0);
                              playHaptic(10);
                            }}
                            className="h-8 px-3 rounded-lg bg-gray-200 text-[#2D3025] text-[12px] font-black uppercase cursor-pointer"
                          >
                            {isSr ? 'Otkaži' : isZh ? '放弃' : 'Cancel'}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 3. Legal Disclaimer */}
                  <div className="space-y-2 pt-4">
                    <h3 className="text-[13px] uppercase tracking-[0.18em] font-black text-brand-charcoal">
                      {isSr ? '3. PRAVNE INFORMACIJE I VERZIJA' : isZh ? '3. 法律声明' : '3. Legal Disclaimer'}
                    </h3>
                    <p className="text-[14px] leading-relaxed text-brand-charcoal font-normal">
                      {isNonSerbiaCountry
                        ? isSr
                          ? `${getInvariantBrandName(selectedCountryId)} je nezavisni urednički vodič i lični planer putovanja. Informacije, dostupnost, cene i usluge trećih strana mogu se promeniti bez najave — proverite pre rezervacije ili putovanja.`
                          : `${getInvariantBrandName(selectedCountryId)} is an independent curated guide and personal travel planner. Information, availability, pricing, and third-party services may change without notice — verify before booking or travel.`
                        : isSr 
                        ? 'IDEMO je nezavisna, autentična platforma nastala u saradnji sa lokalnim turističkim kustosima i entuzijastima Beograda. Nije povezana sa, podržana od strane, niti predstavlja EXPO 2027, njegove organizatore, niti Turističku organizaciju Beograda. Informacije, dostupnost, cene i usluge trećih strana mogu se promeniti bez najave — proverite pre rezervacije ili putovanja.' 
                        : isZh 
                        ? 'IDEMO 是一款独立的精选旅行指南，与 EXPO 2027 及其主办方或贝尔格莱德官方旅游机构无任何隶属、背书或代表关系。相关信息、可订情况、价格及第三方服务如有变更恕不另行通知，请在预订或出行前核实。'
                        : isEs
                        ? 'Guía independiente curada. No afiliada, respaldada ni en representación de EXPO 2027 ni de sus organizadores. La información, disponibilidad, precios y servicios de terceros pueden cambiar sin previo aviso; verifique antes de reservar o viajar.'
                        : isDe
                        ? 'Unabhängiger kuratierter Reiseführer. Nicht verbunden mit, unterstützt von oder im Auftrag der EXPO 2027 oder ihrer Veranstalter. Angaben, Verfügbarkeit, Preise und Leistungen Dritter können sich ohne Vorankündigung ändern — bitte vor Buchung oder Reise prüfen.'
                        : isRu
                        ? 'Независимый авторский путеводитель. Не связан с EXPO 2027 или его организаторами и не представляет их. Информация, наличие мест, цены и услуги третьих лиц могут меняться без уведомления — уточняйте перед бронированием или поездкой.'
                        : 'Independent curated guide. Not affiliated with, endorsed by, or representing EXPO 2027, its organizers, or the Tourist Organization of Belgrade. Information, availability, pricing, and third-party services may change without notice — verify before booking or travel.'}
                    </p>
                    
                    {/* Non-technical version and copyright tag */}
                    <div className="bg-[#FAF9F5] border border-[#2D3025]/5 rounded-xl p-3 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[11px] uppercase tracking-widest text-brand-charcoal font-black block">
                          {isSr ? 'PREDANOST KVALITETU' : isZh ? '品质及信誉承诺' : 'COMMITMENT TO EXCELLENCE'}
                        </span>
                        <span className="text-[13px] font-extrabold text-brand-charcoal flex items-center gap-1">
                          {selectedCountryId === 'montenegro'
                            ? 'Curated with care for Montenegro'
                            : selectedCountryId === 'croatia'
                              ? 'Curated with care for Croatia'
                              : selectedCountryId === 'hungary'
                                ? 'Curated with care for Hungary'
                                : selectedCountryId === 'spain'
                                  ? 'Curated with care for Spain'
                                  : selectedCountryId === 'greece'
                                    ? 'Curated with care for Greece'
                                    : selectedCountryId === 'turkey'
                                      ? 'Curated with care for Turkey'
                                      : selectedCountryId === 'italy'
                                        ? 'Curated with care for Italy'
                                        : 'Curated with care in Belgrade'}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] font-black text-brand-charcoal bg-[#2D3025]/10 px-2.5 py-0.5 rounded-md">
                        v1.2.0
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* C. Safety & Concierge SOS Accordion (kept separate as a clean progressive-disclosure card) */}
          <div className="border border-[#2D3025]/10 rounded-2xl overflow-hidden bg-white/40 shadow-sm">
            <button
              onClick={() => {
                setSupportOpen(!supportOpen);
                playHaptic(6);
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between text-left font-black tracking-wider uppercase text-[15px] text-brand-charcoal cursor-pointer hover:bg-white/60 transition-colors"
            >
              <span>
                {isHu
                  ? 'Utazási támogatás és SOS'
                  : isSr
                    ? 'Putna podrška i SOS'
                    : isEs
                      ? 'Soporte de Viaje y SOS'
                      : isDe
                        ? 'Reiseunterstützung & SOS'
                        : isRu
                          ? 'Поддержка и SOS'
                          : isZh
                            ? '旅途安全保障救援 (SOS)'
                            : 'Travel Support & SOS'}
              </span>
              {supportOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            <AnimatePresence>
              {supportOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="px-4 pb-4 border-t border-[#2D3025]/5 pt-4"
                >
                  <ConciergeSOSHub language={language} selectedCountryId={selectedCountryId} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* D. Discreet Editorial Link to Intro Cards */}
          <div className="pt-1 flex items-center justify-between border-t border-[#2D3025]/8">
            <button
              type="button"
              data-testid="profile-open-intro-cards"
              onClick={() => {
                playHaptic(6);
                if (typeof onOpenIntroCards === 'function') {
                  onOpenIntroCards();
                } else if (typeof onResetOnboarding === 'function') {
                  onResetOnboarding();
                }
              }}
              className="w-full min-h-[44px] px-1 flex items-center justify-between text-left text-[13px] font-medium text-brand-charcoal/75 hover:text-[#800020] transition-colors cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-2">
                <Info size={14} className="text-brand-charcoal/50 shrink-0" />
                <span>{getCompanionInvitationCopy(language).profileLinkLabel}</span>
              </span>
              <ChevronRight size={15} className="text-brand-charcoal/45 shrink-0" />
            </button>
          </div>
        </div>
      </section>

      {/* Footer Tagline */}
      <footer className="pt-2 opacity-30 text-center space-y-0.5" id="profile-view-footer">
         <p className="text-[7px] uppercase tracking-[0.3em] font-black text-brand-charcoal">{t.footer_tagline}</p>
         <p className="text-[6px] uppercase tracking-[0.2em] font-bold text-brand-charcoal">v1.2.0</p>
      </footer>
    </motion.div>

    {/* Ultra-Luxury Share & Install / Download IDEMO Modal */}
    <AnimatePresence>
      {shareModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              setShareModalOpen(false);
              playHaptic(6);
            }}
            className="absolute inset-0 bg-[#1A1C16]/65 backdrop-blur-md"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="relative w-full max-w-md bg-[#FAF9F5] border border-[#2D3025]/15 rounded-[28px] shadow-2xl overflow-hidden z-10 p-6 space-y-5"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-[#2D3025]/10 pb-4">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-[0.25em] text-[#800020] font-black block">
                  {isSr ? 'PREPORUČI & INSTALIRAJ' : isZh ? '分享与一键安装' : 'SHARE & INSTALL'}
                </span>
                <h3 className="font-serif font-black text-xl text-brand-charcoal tracking-tight">
                  {isSr ? 'Podelite IDEMO sa prijateljima' : isZh ? '将 IDEMO 分享给好友' : 'Share IDEMO with Friends'}
                </h3>
                <p className="text-[12px] text-brand-charcoal/70 leading-relaxed">
                  {isSr 
                    ? 'Omogućite drugima da istraže kurirana mesta ili odmah preuzmu IDEMO na svoj telefon.'
                    : isZh
                    ? '让朋友一键打开专属塞尔维亚指南，并支持直接添加安装至手机桌面。'
                    : 'Invite friends to explore curated experiences and easily save IDEMO directly to their devices.'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShareModalOpen(false);
                  setShareChannelNotice(null);
                  playHaptic(6);
                }}
                className="w-8 h-8 rounded-full bg-white border border-[#2D3025]/10 flex items-center justify-center text-brand-charcoal hover:bg-[#F0EEE6] cursor-pointer transition-colors shrink-0 -mt-1 -mr-1"
                aria-label="Close"
              >
                <X size={15} />
              </button>
            </div>

            {/* Primary Action: Native OS Share Sheet */}
            <button
              type="button"
              onClick={handleNativeShareApp}
              className="w-full h-12 rounded-2xl bg-[#800020] hover:bg-[#660019] text-white font-mono font-black text-[13px] tracking-wider uppercase flex items-center justify-center gap-2.5 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <Share2 size={16} />
              <span>
                {isSr ? 'PODELI PREKO TELEFONA (AIRDROP / SMS / MENI)' : isZh ? '系统快捷分享 (AirDrop / 微信 / 消息)' : 'SHARE VIA SYSTEM (AIRDROP / APPS)'}
              </span>
            </button>

            {/* Direct Messaging Channels */}
            <div className="space-y-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-brand-charcoal/60 font-bold block">
                {isSr ? 'BRZI KANALI ZA SLANJE' : isZh ? '直接发送渠道' : 'INSTANT MESSAGING'}
              </span>

              <div className="grid grid-cols-3 gap-2">
                {/* WhatsApp */}
                <button
                  type="button"
                  onClick={handleShareWhatsApp}
                  className="h-11 rounded-xl bg-white hover:bg-emerald-50 border border-[#25D366]/40 text-[#075E54] font-bold text-[11.5px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-[0.97]"
                >
                  <Send size={13} className="text-[#25D366]" />
                  <span>WhatsApp</span>
                </button>

                {/* Telegram */}
                <button
                  type="button"
                  onClick={handleShareTelegram}
                  className="h-11 rounded-xl bg-white hover:bg-sky-50 border border-[#0088cc]/30 text-[#0088cc] font-bold text-[11.5px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-[0.97]"
                >
                  <Send size={13} className="text-[#0088cc]" />
                  <span>Telegram</span>
                </button>

                {/* Viber */}
                <button
                  type="button"
                  onClick={handleShareViber}
                  className="h-11 rounded-xl bg-white hover:bg-purple-50 border border-[#7360f2]/30 text-[#59267c] font-bold text-[11.5px] flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-[0.97]"
                >
                  <Send size={13} className="text-[#7360f2]" />
                  <span>Viber</span>
                </button>
              </div>
              {shareChannelNotice && (
                <div
                  role="status"
                  className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11.5px] font-medium text-emerald-900 flex items-center gap-2"
                >
                  <Check size={13} className="text-emerald-700 shrink-0" />
                  <span>{shareChannelNotice}</span>
                </div>
              )}
            </div>

            {/* Direct Link One-Tap Copy */}
            <div className="bg-white rounded-2xl border border-[#2D3025]/10 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-brand-charcoal/70 font-bold">
                  {isSr ? 'DIREKTAN WEB LINK' : isZh ? '直接网页链接' : 'DIRECT WEB LINK'}
                </span>
                <span className="text-[10px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold">
                  {copiedAppShare ? (isSr ? 'KOPIRANO!' : isZh ? '已复制！' : 'COPIED!') : 'LIVE'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`${window.location.origin}${window.location.pathname}`}
                  className="flex-1 h-9 px-3 bg-[#FAF9F5] border border-[#2D3025]/10 rounded-lg text-[11px] font-mono text-brand-charcoal select-all outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyAppShare}
                  className={`h-9 px-3 rounded-lg text-[11px] font-mono font-bold tracking-wider uppercase flex items-center gap-1.5 transition-all cursor-pointer shrink-0 ${
                    copiedAppShare 
                      ? 'bg-emerald-600 text-white' 
                      : 'bg-brand-charcoal hover:bg-black text-white'
                  }`}
                >
                  {copiedAppShare ? <Check size={12} /> : <Copy size={12} />}
                  <span>{copiedAppShare ? (isSr ? 'KOPIRANO' : isZh ? '已复制' : 'COPIED') : (isSr ? 'KOPIRAJ' : isZh ? '复制' : 'COPY')}</span>
                </button>
              </div>
            </div>

            {/* How Friends Can "Download" and Save to Home Screen */}
            <div className="bg-[#800020]/5 rounded-2xl border border-[#800020]/15 p-3.5 space-y-1.5 text-left">
              <div className="flex items-center gap-1.5 text-[#800020]">
                <Download size={14} />
                <span className="text-[11px] font-bold tracking-wider uppercase font-mono">
                  {isSr ? 'KAKO PRIJATELJ PREUZIMA APLIKACIJU?' : isZh ? '好友如何免下载安装至手机？' : 'HOW TO INSTALL ON PHONE'}
                </span>
              </div>
              <p className="text-[11.5px] text-brand-charcoal/80 leading-relaxed font-sans">
                {isSr ? (
                  <>
                    Otvaranjem linka u Safariju (iOS) ili Chrome-u (Android), prijatelj bira opciju <strong>„Dodaj na početni ekran“ (Add to Home Screen)</strong>. IDEMO odmah radi kao izvorna aplikacija sa potpunim offline pristupom.
                  </>
                ) : isZh ? (
                  <>
                    在 Safari 或 Chrome 浏览器中打开链接，点击分享并选择<strong>“添加到主屏幕” (Add to Home Screen)</strong>，无需应用商店即可立享原生流畅与离线体验。
                  </>
                ) : (
                  <>
                    When opened in mobile Safari or Chrome, tap <strong>Share → "Add to Home Screen"</strong>. IDEMO immediately installs as a native, offline-capable luxury web application with zero storage clutter.
                  </>
                )}
              </p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
    </div>
  );
}
