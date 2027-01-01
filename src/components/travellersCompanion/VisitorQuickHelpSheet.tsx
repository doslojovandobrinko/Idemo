/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Contextual Quick Help Bottom Sheet (Approved Concept A)
 *
 * Opens immediately on any of the 17 contextual `?` buttons with ONLY the help
 * content relevant to that exact feature:
 * - Warm ivory (#FAF9F5) compact bottom sheet with soft rounded upper corners
 * - Discreet drag handle with smooth drag-down-to-dismiss gesture
 * - Upper-right close × (44×44px target), Escape key, backdrop tap, swipe down
 * - Small uppercase VISITOR HANDBOOK kicker, ink-black (#191919) serif title, italic benefit
 * - Up to 3 concise actionable instructions with crisp dark-sage (#596B50) icons
 * - Dark-sage "Got it" primary dismissal button + "All topics →" link into the
 *   Full Illustrated Visitor Handbook (with originating chapter & topic active)
 * - Preserves originating screen, nested modals, form drafts, and scroll state
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  FileText,
  KeyRound,
  Layers,
  MapPin,
  Maximize2,
  Move,
  QrCode,
  RotateCw,
  Route,
  Send,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Store,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  getCachedCompanionDictionary,
  getCompanionInvitationCopy,
  loadCompanionDictionary,
  normalizeCompanionUiLang,
  type CompanionDictionary,
  type CompanionStepIconId,
} from './companionContent';
import {
  getCompanionHelpAriaLabel,
  type CompanionHelpContextId,
} from './companionContextMap';
import './travellersCompanion.css';

export interface VisitorQuickHelpSheetProps {
  contextId: CompanionHelpContextId;
  language?: string | null;
  personalRequestsEnabled: boolean;
  onDismiss: () => void;
  onOpenAllTopics: (contextId: CompanionHelpContextId) => void;
}

const STEP_ICON_MAP: Record<CompanionStepIconId, LucideIcon> = {
  'map-pin': MapPin,
  clock: Clock,
  route: Route,
  compass: Compass,
  move: Move,
  maximize: Maximize2,
  rotate: RotateCw,
  sliders: SlidersHorizontal,
  layers: Layers,
  eye: Eye,
  bookmark: Bookmark,
  calendar: Calendar,
  send: Send,
  'file-text': FileText,
  shield: Shield,
  bell: Bell,
  'check-circle': CheckCircle2,
  'book-open': BookOpen,
  'qr-code': QrCode,
  'wifi-off': WifiOff,
  key: KeyRound,
  sparkles: Sparkles,
  store: Store,
};

const QUICK_HELP_FALLBACK_CHROME = {
  en: { kicker: 'VISITOR HANDBOOK', gotIt: 'Got it', allTopics: 'All topics', closeAria: 'Close Quick Help' },
  sr: { kicker: 'VODIČ ZA POSETIOCE', gotIt: 'Razumem', allTopics: 'Sve teme', closeAria: 'Zatvori brzu pomoć' },
  de: { kicker: 'BESUCHERHANDBUCH', gotIt: 'Verstanden', allTopics: 'Alle Themen', closeAria: 'Kurzhilfe schließen' },
  es: { kicker: 'GUÍA DEL VISITANTE', gotIt: 'Entendido', allTopics: 'Todos los temas', closeAria: 'Cerrar ayuda rápida' },
  hu: { kicker: 'LÁTOGATÓI KÉZIKÖNYV', gotIt: 'Értem', allTopics: 'Minden téma', closeAria: 'Gyors súgó bezárása' },
  ru: { kicker: 'СПРАВОЧНИК ПУТЕШЕСТВЕННИКА', gotIt: 'Понятно', allTopics: 'Все темы', closeAria: 'Закрыть справку' },
  zh: { kicker: '访客手册', gotIt: '知道了', allTopics: '全部主题', closeAria: '关闭快速帮助' },
} as const;

export const VisitorQuickHelpSheet: React.FC<VisitorQuickHelpSheetProps> = ({
  contextId,
  language,
  personalRequestsEnabled,
  onDismiss,
  onOpenAllTopics,
}) => {
  const normLang = normalizeCompanionUiLang(language);
  const [dict, setDict] = useState<CompanionDictionary | null>(() => getCachedCompanionDictionary(normLang));
  const [dragOffsetY, setDragOffsetY] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const dragStartTimeRef = useRef<number>(0);
  const dragOffsetRef = useRef<number>(0);

  // Hydrate locale dictionary cleanly without blocking or flashing a spinner
  useEffect(() => {
    const cached = getCachedCompanionDictionary(normLang);
    if (cached) {
      setDict(cached);
      return;
    }
    let cancelled = false;
    void loadCompanionDictionary(normLang)
      .then((loaded) => {
        if (!cancelled) setDict(loaded);
      })
      .catch(async () => {
        try {
          const fallbackEn = await loadCompanionDictionary('en');
          if (!cancelled) setDict(fallbackEn);
        } catch {
          // Remain gracefully readable with lightweight localized fallback chrome
        }
      });
    return () => {
      cancelled = true;
    };
  }, [normLang]);

  // Move keyboard focus safely into the sheet without scrolling or drawing a pointer focus ring on Got it
  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      try {
        sheetRef.current?.focus({ preventScroll: true });
      } catch {
        sheetRef.current?.focus();
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [contextId]);

  // Dismiss on Escape without propagating to underlying modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onDismiss();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onDismiss]);

  // Tactile drag-down-to-dismiss on the top handle / header zone
  const handleDragStart = useCallback((clientY: number) => {
    dragStartYRef.current = clientY;
    dragStartTimeRef.current = Date.now();
    dragOffsetRef.current = 0;
    setIsDragging(true);
  }, []);

  const handleDragMove = useCallback((clientY: number) => {
    if (dragStartYRef.current === null) return;
    const delta = Math.max(0, clientY - dragStartYRef.current);
    dragOffsetRef.current = delta;
    setDragOffsetY(delta);
  }, []);

  const handleDragEnd = useCallback(() => {
    if (dragStartYRef.current === null) return;
    const delta = dragOffsetRef.current;
    const elapsed = Math.max(1, Date.now() - dragStartTimeRef.current);
    const velocity = delta / elapsed; // px per ms
    dragStartYRef.current = null;
    dragOffsetRef.current = 0;
    setIsDragging(false);

    if (delta >= 68 || (delta >= 34 && velocity >= 0.35)) {
      setDragOffsetY(0);
      onDismiss();
    } else {
      setDragOffsetY(0);
    }
  }, [onDismiss]);

  const fallbackChrome = QUICK_HELP_FALLBACK_CHROME[normLang] || QUICK_HELP_FALLBACK_CHROME.en;
  const inviteCopy = getCompanionInvitationCopy(normLang);
  const topic = dict?.topics?.[contextId] ?? null;

  const isUnavailablePersonalRequests =
    contextId === 'personal_requests' && !personalRequestsEnabled && Boolean(dict);

  const kicker = dict?.handbookUi?.kicker || fallbackChrome.kicker;
  const gotItLabel = dict?.handbookUi?.gotIt || fallbackChrome.gotIt;
  const allTopicsLabel = dict?.handbookUi?.allTopics || fallbackChrome.allTopics;
  const closeAria = dict?.handbookUi?.closeAria || fallbackChrome.closeAria;

  const title =
    topic?.title ||
    getCompanionHelpAriaLabel(contextId, normLang).replace(/^How\s+/i, '').replace(/\s+works$/i, '') ||
    inviteCopy.title;
  const benefit = topic?.benefit || inviteCopy.invitation;

  const instructions = isUnavailablePersonalRequests && dict
    ? dict.personalRequests.unavailableSteps.slice(0, 3).map((s, idx) => ({
        num: s.num,
        icon: (idx === 0 ? 'shield' : idx === 1 ? 'compass' : 'bookmark') as CompanionStepIconId,
        heading: s.text,
      }))
    : (topic?.instructions || []).slice(0, 3);

  const note = isUnavailablePersonalRequests && dict
    ? dict.personalRequests.unavailableNote
    : topic?.note;

  return (
    <div
      data-testid="visitor-quick-help-backdrop"
      data-help-context={contextId}
      className="tc-quick-help-backdrop fixed inset-0 z-[260] flex flex-col justify-end bg-[#1D1F19]/40 backdrop-blur-[1.5px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          e.stopPropagation();
          onDismiss();
        }
      }}
    >
      <div
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="visitor-quick-help-title"
        data-testid="visitor-quick-help-sheet"
        data-help-context={contextId}
        data-chapter-id={topic?.chapterId || ''}
        className={`tc-quick-help-sheet relative w-full max-w-[520px] mx-auto bg-[#FAF9F5] text-[#1D1F19] rounded-t-[26px] shadow-[0_-12px_40px_rgba(24,26,20,0.24)] border-t border-[#2D3025]/10 flex flex-col max-h-[82dvh] focus:outline-none ${
          isDragging ? '' : 'tc-quick-help-sheet-enter'
        }`}
        style={
          dragOffsetY > 0
            ? {
                transform: `translateY(${dragOffsetY}px)`,
                transition: isDragging ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle Zone */}
        <div
          data-testid="visitor-quick-help-drag-handle"
          aria-label={dict?.handbookUi?.dragToDismissAria || 'Swipe down to dismiss'}
          className="shrink-0 w-full pt-2.5 pb-1 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing select-none"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            handleDragStart(e.clientY);
          }}
          onPointerMove={(e) => handleDragMove(e.clientY)}
          onPointerUp={() => handleDragEnd()}
          onPointerCancel={() => handleDragEnd()}
        >
          <span className="block w-11 h-[4.5px] rounded-full bg-[#2D3025]/24" aria-hidden="true" />
        </div>

        {/* Upper-Right Close X (44x44px accessible target) */}
        <button
          type="button"
          data-testid="visitor-quick-help-close-btn"
          aria-label={closeAria}
          onClick={onDismiss}
          className="absolute top-2.5 right-2.5 z-10 min-w-[44px] min-h-[44px] w-[44px] h-[44px] rounded-full inline-flex items-center justify-center text-[#191919]/85 hover:text-[#596B50] hover:bg-[#191919]/5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50]"
        >
          <X size={21} strokeWidth={2.0} aria-hidden="true" />
        </button>

        {/* Scrollable Content Area (fits naturally without scrolling on standard viewports) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-6 pt-1 pb-2">
          {/* Kicker + Title + Italic Benefit */}
          <div className="pr-9 space-y-1">
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.15em] text-[#4E4C46] leading-none">
              {kicker}
            </p>
            <h2
              id="visitor-quick-help-title"
              data-testid="visitor-quick-help-title"
              className="font-serif font-bold text-[#191919] text-[27px] min-[390px]:text-[30px] leading-[1.08] tracking-[-0.015em]"
            >
              {title}
            </h2>
            <p
              data-testid="visitor-quick-help-benefit"
              className="font-serif italic text-[#4A4944] text-[15.5px] min-[390px]:text-[16.5px] leading-[1.28] pt-0.5"
            >
              {benefit}
            </p>
          </div>

          {/* Max 3 Concise Actionable Instructions with Sage Outline Icons & Hairline Dividers */}
          {instructions.length > 0 && (
            <ul
              data-testid="visitor-quick-help-instructions"
              className="mt-3.5 divide-y divide-[#E4E0D6] border-t border-b border-[#E4E0D6]"
            >
              {instructions.map((step) => {
                const IconComp = STEP_ICON_MAP[step.icon] || Compass;
                return (
                  <li
                    key={`${contextId}-${step.num}`}
                    className="py-2.5 flex items-center gap-3.5"
                  >
                    <span
                      className="shrink-0 w-7 h-7 inline-flex items-center justify-center text-[#596B50]"
                      aria-hidden="true"
                    >
                      <IconComp size={22} strokeWidth={1.85} />
                    </span>
                    <span className="font-sans text-[15px] min-[390px]:text-[16px] font-semibold text-[#191919] leading-[1.3]">
                      {step.heading}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Optional Understated Practical / Privacy Note */}
          {note && (
            <p
              data-testid="visitor-quick-help-note"
              className="mt-2.5 font-sans text-[12.5px] leading-[1.4] text-[#525449]"
            >
              {note}
            </p>
          )}
        </div>

        {/* Bottom Primary CTA ("Got it") + Secondary "All topics →" Link */}
        <div className="shrink-0 px-5 sm:px-6 pt-2.5 pb-[calc(14px+env(safe-area-inset-bottom))] flex flex-col items-center gap-1.5">
          <button
            type="button"
            data-testid="visitor-quick-help-got-it-btn"
            onClick={onDismiss}
            className="w-full min-h-[48px] px-5 rounded-[13px] bg-[#596B50] hover:bg-[#4B5B43] active:bg-[#404F39] text-[#FAF9F5] font-sans text-[16px] font-semibold tracking-[0.01em] shadow-[0_2px_6px_rgba(45,56,40,0.18)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F5]"
          >
            {gotItLabel}
          </button>

          <button
            type="button"
            data-testid="visitor-quick-help-all-topics-btn"
            onClick={() => onOpenAllTopics(contextId)}
            className="min-h-[44px] px-3 inline-flex items-center justify-center gap-2 text-[#47593F] hover:text-[#2F3E28] font-sans text-[15px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#596B50] rounded-lg"
          >
            <BookOpen size={18} strokeWidth={1.85} className="text-[#596B50] shrink-0" aria-hidden="true" />
            <span className="underline underline-offset-[4px] decoration-[#596B50]/65">
              {allTopicsLabel}
            </span>
            <ArrowRight size={16} strokeWidth={2.1} className="text-[#596B50] shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
