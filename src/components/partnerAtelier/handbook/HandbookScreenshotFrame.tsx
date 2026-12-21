/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * IDEMO Partner's Handbook — Authentic Cropped Screenshot Viewer & Lightbox
 *
 * Renders genuine, Playwright-captured screenshots of the live IDEMO application
 * (using 100% fictional demonstration data, matched to the active language) with
 * discreet oxblood highlight rings / numbered callout pins measured from the real
 * rendered DOM controls, plus a tap-to-enlarge modal for comfortable inspection.
 *
 * Strictly zero simulated HTML controls, zero AI-generated screens, zero network
 * calls (all assets served statically from /assets/handbook/{en,sr}/*.webp).
 */

import React, { useEffect, useState } from 'react';
import { Maximize2, WifiOff, X } from 'lucide-react';
import type { HandbookLang, HandbookScreenshotSpec } from './partnerHandbookContent';

export interface HandbookScreenshotFrameProps {
  screenshot: HandbookScreenshotSpec;
  lang: HandbookLang;
  onEnlarge?: (screenshot: HandbookScreenshotSpec) => void;
  isInertSnapshot?: boolean;
}

const SCREENSHOT_FRAME_COPY: Record<
  HandbookLang,
  {
    enlargePrefix: string;
    enlargeBtn: string;
    modalEyebrow: string;
    closeBtn: string;
    offlineImageNote: string;
  }
> = {
  en: {
    enlargePrefix: 'Enlarge screenshot:',
    enlargeBtn: 'Enlarge',
    modalEyebrow: 'IDEMO SCREEN · ENLARGED',
    closeBtn: 'Close',
    offlineImageNote: 'Preview image available once opened online.',
  },
  sr: {
    enlargePrefix: 'Uvećaj snimak ekrana:',
    enlargeBtn: 'Uvećaj',
    modalEyebrow: 'IDEMO EKRAN · UVEĆAN PRIKAZ',
    closeBtn: 'Zatvori',
    offlineImageNote: 'Snimak ekrana je dostupan nakon jednog otvaranja online.',
  },
  de: {
    enlargePrefix: 'Bildschirmfoto vergrößern:',
    enlargeBtn: 'Vergrößern',
    modalEyebrow: 'IDEMO-ANSICHT · VERGRÖSSERT',
    closeBtn: 'Schließen',
    offlineImageNote: 'Vorschaubild nach einmaligem Online-Öffnen verfügbar.',
  },
  es: {
    enlargePrefix: 'Ampliar captura:',
    enlargeBtn: 'Ampliar',
    modalEyebrow: 'PANTALLA IDEMO · AMPLIADA',
    closeBtn: 'Cerrar',
    offlineImageNote: 'Vista previa disponible tras abrirla una vez con conexión.',
  },
  hu: {
    enlargePrefix: 'Képernyőkép nagyítása:',
    enlargeBtn: 'Nagyítás',
    modalEyebrow: 'IDEMO KÉPERNYŐ · NAGYÍTOTT',
    closeBtn: 'Bezárás',
    offlineImageNote: 'Az előnézet egyszeri online megnyitás után érhető el.',
  },
  ru: {
    enlargePrefix: 'Увеличить снимок экрана:',
    enlargeBtn: 'Увеличить',
    modalEyebrow: 'ЭКРАН IDEMO · УВЕЛИЧЕНО',
    closeBtn: 'Закрыть',
    offlineImageNote: 'Снимок экрана станет доступен после одного открытия онлайн.',
  },
  zh: {
    enlargePrefix: '放大界面截图：',
    enlargeBtn: '放大',
    modalEyebrow: 'IDEMO 界面 · 放大视图',
    closeBtn: '关闭',
    offlineImageNote: '联网查看一次后即可离线显示界面截图。',
  },
};

/**
 * Renders the genuine cropped IDEMO screenshot inside an aspect-locked inner stage
 * so percentage-anchored oxblood callout boxes and numbered pins stay pixel-aligned
 * both inline and inside the enlarged modal.
 */
const AnnotatedScreenshotStage: React.FC<{
  screenshot: HandbookScreenshotSpec;
  offlineNote: string;
  enlarged?: boolean;
}> = ({ screenshot, offlineNote, enlarged = false }) => {
  const aspectRatio = `${screenshot.width} / ${screenshot.height}`;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [screenshot.src]);

  if (imgFailed) {
    return (
      <div
        data-testid={`handbook-screenshot-offline-fallback-${screenshot.id}`}
        className="w-full max-w-[340px] rounded-xl border border-[#2D3025]/14 bg-[#FAF9F5] px-4 py-5 flex flex-col items-center justify-center text-center gap-2 shadow-[0_2px_10px_rgba(32,26,20,0.05)]"
      >
        <div className="w-9 h-9 rounded-full bg-[#800020]/10 text-[#800020] flex items-center justify-center">
          <WifiOff size={18} strokeWidth={1.9} aria-hidden="true" />
        </div>
        <p className="font-sans text-[15px] font-semibold text-[#2D3025] leading-snug">
          {screenshot.alt}
        </p>
        <p className="font-sans text-[14px] text-[#5A584F] leading-snug">
          {offlineNote}
        </p>
      </div>
    );
  }

  return (
    <div
      className="relative max-w-full max-h-full overflow-hidden rounded-xl border border-[#2D3025]/18 bg-white shadow-[0_2px_10px_rgba(32,26,20,0.08)]"
      style={{ aspectRatio }}
    >
      <img
        src={screenshot.src}
        alt={screenshot.alt}
        width={screenshot.width}
        height={screenshot.height}
        loading="eager"
        decoding="async"
        draggable={false}
        onError={() => setImgFailed(true)}
        className="block w-full h-full object-contain select-none pointer-events-none"
      />

      {/* Discreet oxblood rings and numbered callout pins anchored to real DOM control coordinates */}
      {screenshot.callouts.map((c) => {
        const badgeTop = c.topPct > 10 ? c.topPct - 1.5 : c.topPct + 1.5;
        const badgeLeft = Math.min(92, Math.max(2, c.leftPct + c.widthPct - 5));
        return (
          <React.Fragment key={c.num}>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-lg border-[2px] border-[#800020] bg-[#800020]/[0.05] shadow-[0_0_0_1.5px_rgba(250,249,245,0.85)]"
              style={{
                left: `${c.leftPct}%`,
                top: `${c.topPct}%`,
                width: `${c.widthPct}%`,
                height: `${c.heightPct}%`,
              }}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#800020] text-[#FAF9F5] font-sans font-bold flex items-center justify-center tabular-nums shadow-md ring-2 ring-[#FAF9F5] ${
                enlarged ? 'w-7 h-7 text-[15px]' : 'w-6 h-6 text-[14px]'
              }`}
              style={{
                left: `${badgeLeft}%`,
                top: `${badgeTop}%`,
              }}
            >
              {c.num}
            </span>
          </React.Fragment>
        );
      })}
    </div>
  );
};

export const HandbookScreenshotFrame: React.FC<HandbookScreenshotFrameProps> = ({
  screenshot,
  lang,
  onEnlarge,
  isInertSnapshot = false,
}) => {
  const frameCopy = SCREENSHOT_FRAME_COPY[lang] || SCREENSHOT_FRAME_COPY.en;
  const interactive = Boolean(onEnlarge && !isInertSnapshot);

  return (
    <div
      data-testid={`handbook-screenshot-frame-${screenshot.id}`}
      className="relative w-full max-h-full min-h-0 rounded-2xl bg-[#F3EDE0] border border-[#B08D57]/50 px-2 pt-2 pb-10 sm:pb-11 flex items-center justify-center overflow-hidden"
    >
      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : -1}
        data-testid={`handbook-screenshot-trigger-${screenshot.id}`}
        aria-label={interactive ? `${frameCopy.enlargePrefix} ${screenshot.alt}` : undefined}
        onClick={interactive ? () => onEnlarge?.(screenshot) : undefined}
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onEnlarge?.(screenshot);
                }
              }
            : undefined
        }
        className={`relative w-full h-full min-h-0 flex items-center justify-center ${
          interactive
            ? 'cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020] rounded-xl'
            : ''
        }`}
      >
        <AnnotatedScreenshotStage screenshot={screenshot} offlineNote={frameCopy.offlineImageNote} />
      </div>

      {/* Discreet bottom-right enlarge badge in dedicated mount strip (zero overlap with screenshot) */}
      {interactive && (
        <button
          type="button"
          data-testid={`handbook-enlarge-btn-${screenshot.id}`}
          onClick={() => onEnlarge?.(screenshot)}
          className="absolute bottom-1.5 right-2 min-h-[30px] px-2.5 py-0.5 rounded-lg bg-[#1E2019]/84 hover:bg-[#800020] text-[#FAF9F5] font-sans text-[14px] font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors"
        >
          <Maximize2 size={14} strokeWidth={2.1} aria-hidden="true" />
          <span>{frameCopy.enlargeBtn}</span>
        </button>
      )}
    </div>
  );
};

export interface HandbookEnlargedScreenshotModalProps {
  screenshot: HandbookScreenshotSpec;
  lang: HandbookLang;
  onClose: () => void;
}

export const HandbookEnlargedScreenshotModal: React.FC<HandbookEnlargedScreenshotModalProps> = ({
  screenshot,
  lang,
  onClose,
}) => {
  const frameCopy = SCREENSHOT_FRAME_COPY[lang] || SCREENSHOT_FRAME_COPY.en;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={screenshot.alt}
      data-testid="handbook-enlarged-screenshot-modal"
      onClick={onClose}
      className="fixed inset-0 z-[140] bg-[#1C1815]/90 backdrop-blur-[4px] flex items-center justify-center p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[520px] max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FAF9F5] border-2 border-[#B08D57]/60 shadow-2xl p-3.5 sm:p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[14px] font-sans font-bold tracking-[0.06em] uppercase text-[#7D5E32]">
            {frameCopy.modalEyebrow}
          </span>
          <button
            type="button"
            data-testid="handbook-enlarged-close-btn"
            onClick={onClose}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#2D3025] text-[#FAF9F5] text-[15px] font-sans font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <X size={17} strokeWidth={2.2} aria-hidden="true" />
            <span>{frameCopy.closeBtn}</span>
          </button>
        </div>

        <div className="flex items-center justify-center rounded-xl bg-[#F3EDE0] p-2">
          <AnnotatedScreenshotStage screenshot={screenshot} offlineNote={frameCopy.offlineImageNote} enlarged />
        </div>

        <p className="font-sans text-[15px] font-semibold text-[#1E2019] leading-snug text-left">
          {screenshot.alt}
        </p>
      </div>
    </div>
  );
};
