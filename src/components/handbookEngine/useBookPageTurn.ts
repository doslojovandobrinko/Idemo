/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Shared 3D Page-Turning & Touch Gesture Hook for IDEMO Interactive Books
 *
 * Encapsulates:
 * - Page ordering and forward/backward 3D turn timing
 * - Touch horizontal swipe tracking with 24px iOS left-edge back-gesture guard
 * - Desktop keyboard navigation (Escape, ArrowLeft, ArrowRight)
 * - Automatic prefers-reduced-motion detection + manual Calm/3D toggle
 *
 * Strictly zero storage writes, zero tracking, zero external dependencies.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface ActiveBookTurn<TPageId extends string> {
  direction: 'forward' | 'backward';
  leavingPageId: TPageId;
  enteringPageId: TPageId;
  startDeg: number;
}

export interface UseBookPageTurnOptions<TPageId extends string> {
  pageOrder: readonly TPageId[];
  initialPageId: TPageId;
  isModalBlocked?: boolean;
  isContentsOpen: boolean;
  onCloseContents: () => void;
  onCloseBook: () => void;
  turnDurationMs?: number;
  coverOpenDurationMs?: number;
}

const EDGE_GUARD_PX = 24;
const SWIPE_COMMIT_PX = 54;

export function detectBookPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useBookPageTurn<TPageId extends string>({
  pageOrder,
  initialPageId,
  isModalBlocked = false,
  isContentsOpen,
  onCloseContents,
  onCloseBook,
  turnDurationMs = 440,
  coverOpenDurationMs = 530,
}: UseBookPageTurnOptions<TPageId>) {
  const [currentPageId, setCurrentPageId] = useState<TPageId>(initialPageId);
  const [reducedMotion, setReducedMotion] = useState<boolean>(detectBookPrefersReducedMotion);
  const [showCoverFlap, setShowCoverFlap] = useState<boolean>(() => !detectBookPrefersReducedMotion());
  const [activeTurn, setActiveTurn] = useState<ActiveBookTurn<TPageId> | null>(null);
  const [dragTiltDeg, setDragTiltDeg] = useState<number>(0);

  const turnTimerRef = useRef<number | null>(null);
  const touchTrackRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lockedAxis: 'none' | 'horizontal' | 'vertical';
    lastDx: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lockedAxis: 'none',
    lastDx: 0,
  });

  const currentIndex = pageOrder.indexOf(currentPageId);
  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex >= 0 && currentIndex < pageOrder.length - 1;

  useEffect(() => {
    if (!showCoverFlap) return;
    const timer = window.setTimeout(() => {
      setShowCoverFlap(false);
    }, coverOpenDurationMs);
    return () => window.clearTimeout(timer);
  }, [coverOpenDurationMs, showCoverFlap]);

  useEffect(() => {
    return () => {
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
    };
  }, []);

  const navigateToPage = useCallback(
    (targetPageId: TPageId, startDegOverride?: number) => {
      onCloseContents();
      if (targetPageId === currentPageId) return;
      if (activeTurn) return;

      const fromIdx = pageOrder.indexOf(currentPageId);
      const toIdx = pageOrder.indexOf(targetPageId);
      if (toIdx < 0) return;

      setDragTiltDeg(0);

      if (reducedMotion) {
        setCurrentPageId(targetPageId);
        return;
      }

      const direction: 'forward' | 'backward' = toIdx > fromIdx ? 'forward' : 'backward';
      const defaultStartDeg = direction === 'forward' ? 0 : -172;
      const startDeg = typeof startDegOverride === 'number' ? startDegOverride : defaultStartDeg;

      setActiveTurn({
        direction,
        leavingPageId: currentPageId,
        enteringPageId: targetPageId,
        startDeg,
      });

      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
      }
      turnTimerRef.current = window.setTimeout(() => {
        setCurrentPageId(targetPageId);
        setActiveTurn(null);
        turnTimerRef.current = null;
      }, turnDurationMs);
    },
    [activeTurn, currentPageId, onCloseContents, pageOrder, reducedMotion, turnDurationMs]
  );

  const jumpToPageImmediate = useCallback(
    (targetPageId: TPageId) => {
      onCloseContents();
      if (turnTimerRef.current !== null) {
        window.clearTimeout(turnTimerRef.current);
        turnTimerRef.current = null;
      }
      setActiveTurn(null);
      setDragTiltDeg(0);
      if (pageOrder.includes(targetPageId)) {
        setCurrentPageId(targetPageId);
      }
    },
    [onCloseContents, pageOrder]
  );

  const handleGoNext = useCallback(
    (startDegOverride?: number) => {
      if (!canGoNext) return;
      navigateToPage(pageOrder[currentIndex + 1], startDegOverride);
    },
    [canGoNext, currentIndex, navigateToPage, pageOrder]
  );

  const handleGoPrev = useCallback(
    (startDegOverride?: number) => {
      if (!canGoPrev) return;
      navigateToPage(pageOrder[currentIndex - 1], startDegOverride);
    },
    [canGoPrev, currentIndex, navigateToPage, pageOrder]
  );

  useEffect(() => {
    if (isModalBlocked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (isContentsOpen) {
          onCloseContents();
        } else {
          onCloseBook();
        }
      } else if (!isContentsOpen && e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoNext();
      } else if (!isContentsOpen && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleGoNext, handleGoPrev, isContentsOpen, isModalBlocked, onCloseBook, onCloseContents]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      if (activeTurn || showCoverFlap || isContentsOpen || e.touches.length !== 1) return;
      const touch = e.touches[0];
      if (touch.clientX < EDGE_GUARD_PX) {
        touchTrackRef.current.active = false;
        return;
      }
      touchTrackRef.current = {
        active: true,
        startX: touch.clientX,
        startY: touch.clientY,
        lockedAxis: 'none',
        lastDx: 0,
      };
    },
    [activeTurn, isContentsOpen, showCoverFlap]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const track = touchTrackRef.current;
      if (!track.active || e.touches.length !== 1) return;

      const dx = e.touches[0].clientX - track.startX;
      const dy = e.touches[0].clientY - track.startY;
      track.lastDx = dx;

      if (track.lockedAxis === 'none') {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          track.lockedAxis = 'vertical';
          setDragTiltDeg(0);
          return;
        }
        if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.35) {
          track.lockedAxis = 'horizontal';
        }
      }

      if (track.lockedAxis === 'horizontal' && !reducedMotion) {
        if (dx < 0 && canGoNext) {
          const lift = Math.max(-44, (dx / 240) * 44);
          setDragTiltDeg(lift);
        } else if (dx > 0 && canGoPrev) {
          const lift = Math.min(20, (dx / 240) * 20);
          setDragTiltDeg(lift);
        }
      }
    },
    [canGoNext, canGoPrev, reducedMotion]
  );

  const handleTouchEnd = useCallback(() => {
    const track = touchTrackRef.current;
    if (!track.active) return;
    track.active = false;

    const dx = track.lastDx;
    const currentTilt = dragTiltDeg;
    setDragTiltDeg(0);

    if (track.lockedAxis !== 'horizontal') return;

    if (dx <= -SWIPE_COMMIT_PX && canGoNext) {
      handleGoNext(currentTilt < 0 ? currentTilt : 0);
    } else if (dx >= SWIPE_COMMIT_PX && canGoPrev) {
      handleGoPrev();
    }
  }, [canGoNext, canGoPrev, dragTiltDeg, handleGoNext, handleGoPrev]);

  const basePageId: TPageId = activeTurn
    ? activeTurn.direction === 'forward'
      ? activeTurn.enteringPageId
      : activeTurn.leavingPageId
    : currentPageId;

  const turningLeafPageId: TPageId | null = activeTurn
    ? activeTurn.direction === 'forward'
      ? activeTurn.leavingPageId
      : activeTurn.enteringPageId
    : null;

  return {
    currentPageId,
    currentIndex,
    canGoPrev,
    canGoNext,
    reducedMotion,
    setReducedMotion,
    showCoverFlap,
    activeTurn,
    dragTiltDeg,
    basePageId,
    turningLeafPageId,
    navigateToPage,
    jumpToPageImmediate,
    handleGoNext,
    handleGoPrev,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  };
}
