/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Visitor Handbook & Contextual Quick Help Modal Controller
 *
 * Dual-mode architecture:
 * - mode='quick-help': Renders lightweight static VisitorQuickHelpSheet immediately
 *   with zero Suspense spinner flash and zero cover/page-turn animation.
 * - mode='full-handbook': Lazy-loads TravellersCompanionReader on demand so initial
 *   startup bundle stays lean while precached SW chunks remain 100% offline-ready.
 * - Politely preloads the active language dictionary during browser idle time after
 *   startup so tapping any `?` button renders full native content synchronously.
 * - Locks background document scroll cleanly while either overlay is open without
 *   shifting underlying scroll position.
 */

import React, { Component, Suspense, useEffect, useState } from 'react';
import type { CountryId } from '../../config/countries';
import {
  getCachedCompanionDictionary,
  getCompanionInvitationCopy,
  loadCompanionDictionary,
  normalizeCompanionUiLang,
  type CompanionActionId,
  type CompanionPageId,
} from './companionContent';
import type {
  CompanionHelpContextId,
  CompanionInstructionalPageId,
  CompanionReturnDestination,
} from './companionContextMap';
import type { CompanionPresentationMode } from './TravellersCompanionContext';
import { VisitorQuickHelpSheet } from './VisitorQuickHelpSheet';

const LazyTravellersCompanionReader = React.lazy(() => import('./TravellersCompanionReader'));

const OFFLINE_FALLBACK_COPY = {
  en: {
    heading: 'Available once connected',
    body: 'This guide chapter could not be loaded offline yet. Reconnect briefly once and it will stay saved on your device.',
    retry: 'Try again',
    close: 'Close',
  },
  sr: {
    heading: 'Dostupno nakon povezivanja',
    body: 'Ovo poglavlje vodiča još nije sačuvano za rad bez interneta. Povežite se kratko jednom da bi ostalo dostupno offline.',
    retry: 'Pokušaj ponovo',
    close: 'Zatvori',
  },
  de: {
    heading: 'Nach kurzer Verbindung verfügbar',
    body: 'Dieser Leitfaden ist noch nicht offline gespeichert. Verbinden Sie sich einmal kurz, danach bleibt er auf Ihrem Gerät.',
    retry: 'Erneut versuchen',
    close: 'Schließen',
  },
  es: {
    heading: 'Disponible al conectarse',
    body: 'Esta guía aún no está guardada sin conexión. Conéctate brevemente una vez y quedará disponible en tu dispositivo.',
    retry: 'Reintentar',
    close: 'Cerrar',
  },
  hu: {
    heading: 'Kapcsolódás után elérhető',
    body: 'Ez az útmutató még nincs elmentve offline használatra. Csatlakozzon egyszer röviden, és megmarad a készüléken.',
    retry: 'Újra',
    close: 'Bezárás',
  },
  ru: {
    heading: 'Доступно после подключения',
    body: 'Этот раздел гида ещё не сохранён для офлайн-доступа. Подключитесь один раз, и он останется на устройстве.',
    retry: 'Повторить',
    close: 'Закрыть',
  },
  zh: {
    heading: '联网一次后即可离线查看',
    body: '当前指南尚未缓存到本地。短暂联网加载一次后，即可在无网络时随时阅读。',
    retry: '重试',
    close: '关闭',
  },
} as const;

interface CompanionErrorBoundaryProps {
  language?: string | null;
  onClose: () => void;
  onRetry: () => void;
  children: React.ReactNode;
}

interface CompanionErrorBoundaryState {
  hasError: boolean;
}

class CompanionOfflineErrorBoundary extends Component<
  CompanionErrorBoundaryProps,
  CompanionErrorBoundaryState
> {
  state: CompanionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): CompanionErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const lang = normalizeCompanionUiLang(this.props.language);
    const copy = OFFLINE_FALLBACK_COPY[lang] || OFFLINE_FALLBACK_COPY.en;
    const invite = getCompanionInvitationCopy(lang);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={invite.title}
        data-testid="travellers-companion-offline-fallback"
        className="fixed inset-0 z-[260] h-[100dvh] w-full bg-[#FAF9F5] text-[#2D3025] flex items-center justify-center p-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="w-full max-w-[360px] rounded-2xl bg-white border border-[#2D3025]/12 shadow-[0_12px_32px_rgba(35,37,30,0.08)] p-6 text-center space-y-4">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-[#4E4C46]">
            {invite.title}
          </p>
          <h2 className="font-serif text-[22px] font-bold text-[#191919] leading-snug">
            {copy.heading}
          </h2>
          <p className="font-sans text-[14.5px] leading-relaxed text-[#5A584F]">
            {copy.body}
          </p>
          <div className="flex items-center justify-center gap-3 pt-1">
            <button
              type="button"
              data-testid="companion-offline-retry-btn"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onRetry();
              }}
              className="min-h-[44px] px-5 rounded-xl bg-[#596B50] text-[#FAF9F5] font-sans text-[14px] font-semibold cursor-pointer"
            >
              {copy.retry}
            </button>
            <button
              type="button"
              data-testid="companion-offline-close-btn"
              onClick={this.props.onClose}
              className="min-h-[44px] px-5 rounded-xl border border-[#2D3025]/20 text-[#2D3025] font-sans text-[14px] font-semibold cursor-pointer"
            >
              {copy.close}
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export interface TravellersCompanionModalProps {
  isOpen: boolean;
  mode?: CompanionPresentationMode;
  language?: string | null;
  countryId?: CountryId | string;
  personalRequestsEnabled: boolean;
  hasStoredPersonalRequests: boolean;
  /** Originating contextual topic when launched from any `?` button. */
  contextId?: CompanionHelpContextId | null;
  /** Target chapter ID when opened directly in full-handbook mode. */
  autoTurnToPageId?: CompanionInstructionalPageId | null;
  /** Originating screen for the Full Handbook's sticky Return button. */
  returnDestination?: CompanionReturnDestination;
  openingNonce?: number;
  onClose: () => void;
  onOpenAllTopics?: (contextId: CompanionHelpContextId) => void;
  onAction: (actionId: CompanionActionId) => void;
}

export const TravellersCompanionModal: React.FC<TravellersCompanionModalProps> = ({
  isOpen,
  mode = 'full-handbook',
  language,
  countryId,
  personalRequestsEnabled,
  hasStoredPersonalRequests,
  contextId = null,
  autoTurnToPageId = null,
  returnDestination = 'previous',
  openingNonce = 0,
  onClose,
  onOpenAllTopics,
  onAction,
}) => {
  const [retryKey, setRetryKey] = useState(0);

  // Polite post-startup idle preload of ONLY the active language's lightweight dictionary
  // so Contextual Quick Help opens synchronously in 0ms with zero spinner flash.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const normLang = normalizeCompanionUiLang(language);
    if (getCachedCompanionDictionary(normLang)) return;

    let cancelled = false;
    const preload = () => {
      if (cancelled) return;
      void loadCompanionDictionary(normLang).catch(() => {});
    };

    const timer = window.setTimeout(() => {
      if ('requestIdleCallback' in window) {
        (window as unknown as { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
          preload,
          { timeout: 3000 }
        );
      } else {
        preload();
      }
    }, 1800);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [language]);

  // Clean body scroll lock while overlay is open without altering underlying scroll position
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.documentElement.style.overscrollBehaviorY;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehaviorY = 'contain';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overscrollBehaviorY = prevOverscroll;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  if (mode === 'quick-help' && contextId) {
    return (
      <VisitorQuickHelpSheet
        contextId={contextId}
        language={language}
        personalRequestsEnabled={personalRequestsEnabled}
        onDismiss={onClose}
        onOpenAllTopics={(cid) => {
          if (onOpenAllTopics) {
            onOpenAllTopics(cid);
          }
        }}
      />
    );
  }

  return (
    <CompanionOfflineErrorBoundary
      key={`${language || 'en'}-${retryKey}`}
      language={language}
      onClose={onClose}
      onRetry={() => setRetryKey((k) => k + 1)}
    >
      <Suspense
        fallback={
          <div
            role="dialog"
            aria-modal="true"
            data-testid="travellers-companion-loading"
            className="fixed inset-0 z-[260] h-[100dvh] bg-[#FAF9F5]"
          />
        }
      >
        <LazyTravellersCompanionReader
          language={language}
          countryId={countryId}
          personalRequestsEnabled={personalRequestsEnabled}
          hasStoredPersonalRequests={hasStoredPersonalRequests}
          initialChapterId={autoTurnToPageId}
          initialTopicId={contextId}
          returnDestination={returnDestination}
          autoTurnToPageId={autoTurnToPageId}
          openingNonce={openingNonce}
          onClose={onClose}
          onAction={onAction}
        />
      </Suspense>
    </CompanionOfflineErrorBoundary>
  );
};

export { TravellersCompanionShelfCard } from './TravellersCompanionCover';
export { CompanionHelpButton } from './CompanionHelpButton';
export { VisitorQuickHelpSheet } from './VisitorQuickHelpSheet';
export {
  TravellersCompanionProvider,
  useTravellersCompanionHelp,
} from './TravellersCompanionContext';
export type { CompanionPresentationMode } from './TravellersCompanionContext';
export {
  COMPANION_HELP_CONTEXT_MAP,
  CHAPTER_TOPICS_MAP,
  ALL_COMPANION_CONTEXT_IDS,
  resolveCompanionHelpContext,
  getPrimaryTopicForChapter,
  getCompanionHelpAriaLabel,
  getCompanionOneMinuteLabel,
} from './companionContextMap';
export type {
  CompanionHelpContextId,
  CompanionInstructionalPageId,
  CompanionReturnDestination,
} from './companionContextMap';
export { getCompanionInvitationCopy } from './companionContent';
export type { CompanionActionId, CompanionPageId } from './companionContent';
