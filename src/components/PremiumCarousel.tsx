/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, ReactNode } from 'react';
import { motion, useMotionValue, useTransform, animate } from 'framer-motion';

const triggerHaptic = (pattern: number | number[] = 10) => {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      navigator.vibrate(pattern);
    } catch (e) {
      // Suppress any errors
    }
  }
};

interface PremiumCarouselProps {
  items: any[];
  renderItem: (item: any, isCenter: boolean) => ReactNode;
  onSelect?: (id: string) => void;
  onIndexChange?: (index: number) => void;
  height?: string;
  itemWidth?: number;
  currentIndex?: number;
  /** 'centered' preserves existing 3D centered deck (DID_YOU_KNOW, SlangCrypt); 'editorial' renders one prominent left-aligned card with a narrow next-card glimpse on the right. */
  variant?: 'centered' | 'editorial';
}

export default function PremiumCarousel({ 
  items, 
  renderItem, 
  onSelect, 
  onIndexChange,
  height = "420px",
  itemWidth = 280,
  currentIndex,
  variant = 'centered',
}: PremiumCarouselProps) {
  const [index, setIndex] = useState(currentIndex !== undefined ? currentIndex : 0);
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth, 480) : 390
  );
  const activeItemRef = useRef<HTMLDivElement | null>(null);
  const [activeCardHeight, setActiveCardHeight] = useState<number | null>(null);

  const touchStartRef = useRef({ x: 0, y: 0 });
  const swipeDirectionRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
  const didDragRef = useRef(false);
  const onIndexChangeRef = useRef(onIndexChange);
  onIndexChangeRef.current = onIndexChange;

  const isEditorial = variant === 'editorial';
  const editorialLeftPad = 20;
  const editorialGap = 12;
  const editorialRightPeek = 22;
  const effectiveCardWidth = isEditorial
    ? Math.max(248, Math.min(368, Math.round(containerWidth - editorialLeftPad - editorialGap - editorialRightPeek)))
    : itemWidth;
  const stepWidth = isEditorial ? effectiveCardWidth + editorialGap : itemWidth;

  // The raw motion value for the carousel position
  const x = useMotionValue(-(index * stepWidth));

  useEffect(() => {
    if (!isEditorial) return;
    const node = containerRef.current;
    if (!node) return;

    const updateWidth = () => {
      const measured = node.getBoundingClientRect().width;
      if (measured > 0) {
        setContainerWidth(measured);
      }
    };

    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateWidth());
      observer.observe(node);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, [isEditorial]);

  useEffect(() => {
    if (!isEditorial) return;
    const activeNode = activeItemRef.current;
    if (!activeNode) return;

    const measureActive = () => {
      const h = activeNode.getBoundingClientRect().height;
      if (h > 0) {
        setActiveCardHeight(Math.ceil(h));
      }
    };

    measureActive();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => measureActive());
      observer.observe(activeNode);
      return () => observer.disconnect();
    }
  }, [isEditorial, index, items.length, effectiveCardWidth]);

  const commitIndex = (nextIdx: number) => {
    const safeIdx = Math.max(0, Math.min(Math.max(0, items.length - 1), nextIdx));
    setIndex(safeIdx);
    if (onIndexChangeRef.current && safeIdx !== currentIndex) {
      onIndexChangeRef.current(safeIdx);
    }
  };

  useEffect(() => {
    if (currentIndex === undefined) return;
    const safeIdx = Math.max(0, Math.min(Math.max(0, items.length - 1), currentIndex));
    setIndex((prev) => (prev === safeIdx ? prev : safeIdx));
  }, [currentIndex, items.length]);
  
  // Spring settings for the snapping animation - "Luxurious and natural"
  const snapTransition = {
    type: "spring",
    stiffness: 400, // Increased for a faster, more responsive snap
    damping: 38,   // Adjusted to maintain smooth, non-oscillating motion
    mass: 0.8,     // Lower mass for faster acceleration
    restDelta: 0.001
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      };
      swipeDirectionRef.current = 'none';
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1 || swipeDirectionRef.current === 'vertical') {
        return;
      }

      const diffX = e.touches[0].clientX - touchStartRef.current.x;
      const diffY = e.touches[0].clientY - touchStartRef.current.y;

      const absX = Math.abs(diffX);
      const absY = Math.abs(diffY);

      if (swipeDirectionRef.current === 'none') {
        // Highly responsive threshold: determine swipe intent early (after 5px of movement)
        if (absX > 5 || absY > 5) {
          if (absX > absY) {
            swipeDirectionRef.current = 'horizontal';
          } else {
            swipeDirectionRef.current = 'vertical';
          }
        }
      }

      // If we are swipe-locked horizontally, prevent the browser's default viewport vertical pan
      if (swipeDirectionRef.current === 'horizontal') {
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    };

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
    };
  }, []);

  useEffect(() => {
    // Ensure index is always within safe bounds of the items length
    const safeIndex = Math.min(index, Math.max(0, items.length - 1));
    if (safeIndex !== index) {
      setIndex(safeIndex);
      if (onIndexChangeRef.current && safeIndex !== currentIndex) {
        onIndexChangeRef.current(safeIndex);
      }
      return;
    }
    // Animate smoothly to the active index and cancel prior in-flight springs on rapid changes
    const controls = animate(x, -(safeIndex * stepWidth), snapTransition as any);
    return () => {
      controls.stop();
    };
  }, [index, items.length, stepWidth]);

  const handleDragStart = () => {
    didDragRef.current = false;
  };

  const handleDrag = (_: any, info: any) => {
    if (Math.abs(info.offset.x) > 8) {
      didDragRef.current = true;
    }
  };

  const handleDragEnd = (_: any, info: any) => {
    const velocity = info.velocity.x;
    const offset = info.offset.x;
    if (Math.abs(offset) > 8) {
      didDragRef.current = true;
    }
    
    // Predicted movement based on distance and velocity (Momentum-aware)
    const projectedOffset = offset + (velocity * 0.25);
    
    // If movement is more than 20% of step width, move to next
    const threshold = stepWidth * 0.2;
    
    let move = 0;
    if (Math.abs(projectedOffset) > threshold) {
      move = projectedOffset > 0 ? -1 : 1;
      
      // For very fast swipes, allow skipping items proportionate to velocity
      if (Math.abs(velocity) > 800) {
        move = projectedOffset > 0 
          ? -Math.ceil(Math.abs(projectedOffset) / (stepWidth * 0.8)) 
          : Math.ceil(Math.abs(projectedOffset) / (stepWidth * 0.8));
      }
    }

    const nextIndex = Math.max(0, Math.min(items.length - 1, index + move));
    
    if (nextIndex !== index) {
      triggerHaptic(8);
      commitIndex(nextIndex);
    } else {
      // If we didn't cross a threshold, snap back forcefully but smoothly
      animate(x, -(index * stepWidth), snapTransition as any);
    }

    setTimeout(() => {
      didDragRef.current = false;
    }, 80);
  };

  if (isEditorial) {
    return (
      <div
        ref={containerRef}
        data-testid="home-editorial-carousel"
        data-active-index={index}
        className="relative overflow-hidden touch-pan-y overscroll-x-contain transition-[height] duration-200 ease-out"
        style={{
          height: height === 'auto' ? (activeCardHeight ? `${activeCardHeight}px` : undefined) : height,
        }}
      >
        <motion.div
          drag="x"
          dragConstraints={{
            left: -Math.max(0, items.length - 1) * stepWidth,
            right: 0,
          }}
          dragElastic={0.18}
          dragPropagation={false}
          dragDirectionLock={true}
          style={{
            x,
            paddingLeft: editorialLeftPad,
            paddingRight: editorialLeftPad,
            gap: editorialGap,
          }}
          onDragStart={handleDragStart}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          className="flex items-start cursor-grab active:cursor-grabbing will-change-transform"
        >
          {items.map((item, i) => (
            <EditorialCarouselItem
              key={item.id || i}
              item={item}
              index={i}
              currentIndex={index}
              cardWidth={effectiveCardWidth}
              stepWidth={stepWidth}
              x={x}
              renderItem={renderItem}
              itemRef={index === i ? activeItemRef : undefined}
              onClick={() => {
                if (didDragRef.current) return;
                triggerHaptic(6);
                if (index === i && onSelect) {
                  onSelect(item.id);
                } else if (index !== i) {
                  commitIndex(i);
                }
              }}
            />
          ))}
        </motion.div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className="relative overflow-hidden touch-pan-y overscroll-x-contain" 
      style={{ height }}
    >
      <div className="absolute left-1/2 top-0 h-full flex items-center">
        <motion.div
          drag="x"
          dragConstraints={{ 
            left: -((items.length - 1) * stepWidth), 
            right: 0
          }}
          dragElastic={0.6}
          dragPropagation={false}
          dragDirectionLock={true}
          style={{ x }}
          onDragStart={handleDragStart}
          onDrag={handleDrag}
          onDragEnd={handleDragEnd}
          className="flex items-center cursor-grab active:cursor-grabbing"
        >
          {items.map((item, i) => {
            return (
              <CarouselItem 
                key={item.id || i}
                item={item}
                index={i}
                currentIndex={index}
                itemWidth={stepWidth}
                x={x}
                renderItem={renderItem}
                onClick={() => {
                  if (didDragRef.current) return;
                  triggerHaptic(6);
                  if (index === i && onSelect) onSelect(item.id);
                  else if (index !== i) commitIndex(i);
                }}
              />
            );
          })}
        </motion.div>
      </div>
    </div>
  );
}

function EditorialCarouselItem({
  item,
  index,
  currentIndex,
  cardWidth,
  stepWidth,
  x,
  renderItem,
  itemRef,
  onClick,
}: any) {
  const targetPos = -(index * stepWidth);
  const distance = useTransform(x, (val: number) => Math.abs(val - targetPos));
  const opacity = useTransform(distance, [0, stepWidth], [1, 0.88]);

  return (
    <motion.div
      ref={itemRef}
      style={{
        width: cardWidth,
        opacity,
        willChange: 'transform, opacity',
      }}
      onClick={onClick}
      className="shrink-0 cursor-pointer select-none"
    >
      {renderItem(item, currentIndex === index)}
    </motion.div>
  );
}

function CarouselItem({ item, index, currentIndex, itemWidth, x, renderItem, onClick }: any) {
  // Center pos is just index * itemWidth because x starts at 0 at index 0 and moves left
  const targetPos = -(index * itemWidth);
  
  // Calculate distance from center for scaling/opacity
  const distance = useTransform(x, (val: number) => Math.abs(val - targetPos));
  
  const scale = useTransform(distance, [0, itemWidth], [1.0, 0.9]);
  const opacity = useTransform(distance, [0, itemWidth * 1.2], [1, 0.65]);
  const blurValue = useTransform(distance, [0, itemWidth], [0, 0.5]);
  const filter = useTransform(blurValue, (v) => `blur(${v}px)`);
  const zIndex = useTransform(distance, [0, itemWidth], [20, 10]);
  
  // Subtle rotation as it moves away from center
  const rotateY = useTransform(x, (val: number) => {
    const d = val - targetPos;
    return d / 15;
  });

  return (
    <motion.div
      whileTap={{ y: 4 }}
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
      style={{
        width: itemWidth,
        scale,
        rotateY,
        opacity,
        filter,
        zIndex,
        perspective: 1000,
        x: -itemWidth / 2, // Shift left by half width to center the first card
        willChange: "transform, opacity",
      }}
      onClick={onClick}
      className="px-2 h-full cursor-pointer origin-center flex-shrink-0"
    >
      {renderItem(item, currentIndex === index)}
    </motion.div>
  );
}
