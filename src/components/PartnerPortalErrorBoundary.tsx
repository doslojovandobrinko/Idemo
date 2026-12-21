/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO — Partner Portal Error Boundary
 *
 * Isolates runtime render or chunk-loading exceptions inside PartnersScreen
 * and its child components so the outer application shell and bottom navigation
 * remain intact and usable. Always logs the underlying error and component stack
 * via console.error and never silently swallows exceptions.
 */

import React, { Component, type ErrorInfo, type ReactNode } from 'react';

export type PartnerBoundaryLanguage = 'en' | 'sr' | 'de' | 'es' | 'hu' | 'ru' | 'zh';

export interface PartnerPortalBoundaryCopy {
  eyebrow: string;
  heading: string;
  body: string;
  retry: string;
  returnHome: string;
}

export const PARTNER_PORTAL_ERROR_COPY: Record<PartnerBoundaryLanguage, PartnerPortalBoundaryCopy> = {
  en: {
    eyebrow: 'Partner Portal',
    heading: 'Unable to open the Partner Portal right now',
    body: 'An unexpected display issue occurred while loading this workspace. Your navigation remains active—you can retry or return home.',
    retry: 'Retry',
    returnHome: 'Return Home',
  },
  sr: {
    eyebrow: 'Partner Portal',
    heading: 'Partner portal trenutno nije moguće otvoriti',
    body: 'Došlo je do neočekivane greške pri prikazu ovog ekrana. Navigacija ostaje aktivna — možete pokušati ponovo ili se vratiti na početnu.',
    retry: 'Pokušaj ponovo',
    returnHome: 'Nazad na početnu',
  },
  de: {
    eyebrow: 'Partner-Portal',
    heading: 'Das Partner-Portal konnte nicht geöffnet werden',
    body: 'Beim Laden dieses Bereichs ist ein unerwarteter Anzeigefehler aufgetreten. Die Navigation bleibt aktiv — bitte erneut versuchen oder zur Startseite zurückkehren.',
    retry: 'Erneut versuchen',
    returnHome: 'Zur Startseite',
  },
  es: {
    eyebrow: 'Portal de Socios',
    heading: 'No se pudo abrir el Portal de Socios en este momento',
    body: 'Ocurrió un error inesperado al mostrar esta sección. La navegación sigue activa: puedes reintentar o volver al inicio.',
    retry: 'Reintentar',
    returnHome: 'Volver al inicio',
  },
  hu: {
    eyebrow: 'Partner Portál',
    heading: 'A Partner Portál jelenleg nem nyitható meg',
    body: 'Váratlan megjelenítési hiba történt a felület betöltése közben. A navigáció aktív maradt — próbálja újra, vagy térjen vissza a kezdőlapra.',
    retry: 'Újra',
    returnHome: 'Vissza a kezdőlapra',
  },
  ru: {
    eyebrow: 'Портал партнёров',
    heading: 'Не удалось открыть портал партнёров',
    body: 'Произошла непредвиденная ошибка при отображении этого раздела. Навигация остаётся доступной — повторите попытку или вернитесь на главную.',
    retry: 'Повторить',
    returnHome: 'На главную',
  },
  zh: {
    eyebrow: '合作伙伴门户',
    heading: '暂时无法打开合作伙伴门户',
    body: '加载此界面时发生意外显示错误。底部导航仍可正常使用，您可以重试或返回首页。',
    retry: '重试',
    returnHome: '返回首页',
  },
};

export function normalizePartnerBoundaryLang(language?: string | null): PartnerBoundaryLanguage {
  const short = String(language || 'en').trim().toLowerCase().slice(0, 2);
  if (
    short === 'en' ||
    short === 'sr' ||
    short === 'de' ||
    short === 'es' ||
    short === 'hu' ||
    short === 'ru' ||
    short === 'zh'
  ) {
    return short;
  }
  return 'en';
}

export interface PartnerPortalErrorBoundaryProps {
  language?: string | null;
  countryId?: string;
  onReturnHome: () => void;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  children: ReactNode;
}

interface PartnerPortalErrorBoundaryState {
  hasError: boolean;
  retryAttempt: number;
}

export class PartnerPortalErrorBoundary extends Component<
  PartnerPortalErrorBoundaryProps,
  PartnerPortalErrorBoundaryState
> {
  state: PartnerPortalErrorBoundaryState = {
    hasError: false,
    retryAttempt: 0,
  };

  static getDerivedStateFromError(): Partial<PartnerPortalErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Preserve full diagnostic visibility — never conceal underlying exceptions
    console.error('[IDEMO PartnerPortalErrorBoundary] Partner Portal render error:', error, {
      countryId: this.props.countryId,
      componentStack: errorInfo?.componentStack,
    });
    if (this.props.onError) {
      try {
        this.props.onError(error, errorInfo);
      } catch (callbackErr) {
        console.error('[IDEMO PartnerPortalErrorBoundary] onError callback threw:', callbackErr);
      }
    }
  }

  componentDidUpdate(prevProps: PartnerPortalErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.countryId !== this.props.countryId) {
      this.setState((prev) => ({
        hasError: false,
        retryAttempt: prev.retryAttempt + 1,
      }));
    }
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      retryAttempt: prev.retryAttempt + 1,
    }));
  };

  private handleReturnHome = (): void => {
    this.setState((prev) => ({
      hasError: false,
      retryAttempt: prev.retryAttempt + 1,
    }));
    this.props.onReturnHome();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return (
        <React.Fragment key={`partner-portal-attempt-${this.state.retryAttempt}`}>
          {this.props.children}
        </React.Fragment>
      );
    }

    const lang = normalizePartnerBoundaryLang(this.props.language);
    const copy = PARTNER_PORTAL_ERROR_COPY[lang] || PARTNER_PORTAL_ERROR_COPY.en;

    return (
      <section
        role="alert"
        aria-live="polite"
        data-testid="partner-portal-error-boundary-fallback"
        className="min-h-[68vh] w-full flex items-center justify-center px-5 py-10 pb-28 bg-[#FAF9F5] text-[#2D3025]"
      >
        <div className="w-full max-w-[380px] rounded-2xl bg-white border border-[#2D3025]/12 shadow-[0_12px_32px_rgba(35,37,30,0.06)] p-6 text-center space-y-4">
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-[#800020]">
            {copy.eyebrow}
          </p>
          <h2 className="font-serif text-[21px] font-semibold text-[#2D3025] leading-snug">
            {copy.heading}
          </h2>
          <p className="font-sans text-[14.5px] leading-relaxed text-[#5A584F]">
            {copy.body}
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              data-testid="partner-portal-error-retry-btn"
              onClick={this.handleRetry}
              className="min-h-[48px] px-5 rounded-xl bg-[#800020] text-[#FAF9F5] font-sans text-[14px] font-semibold tracking-wide cursor-pointer touch-manipulation active:scale-[0.98] transition-transform"
            >
              {copy.retry}
            </button>
            <button
              type="button"
              data-testid="partner-portal-error-home-btn"
              onClick={this.handleReturnHome}
              className="min-h-[48px] px-5 rounded-xl bg-[#FAF9F5] border border-[#2D3025]/20 text-[#2D3025] font-sans text-[14px] font-semibold tracking-wide cursor-pointer touch-manipulation active:scale-[0.98] transition-transform"
            >
              {copy.returnHome}
            </button>
          </div>
        </div>
      </section>
    );
  }
}

export default PartnerPortalErrorBoundary;
