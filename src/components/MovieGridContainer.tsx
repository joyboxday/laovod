import React, { useRef } from 'react';

interface MovieGridContainerProps {
  children: React.ReactNode;
  className?: string;
}

export const MovieGridContainer: React.FC<MovieGridContainerProps> = ({
  children,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (!el) return;

    const cards = Array.from(
      el.querySelectorAll('button[type="button"], a')
    ) as HTMLElement[];
    if (cards.length === 0) return;

    const currentIndex = cards.indexOf(document.activeElement as HTMLElement);
    if (currentIndex === -1) {
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
        e.preventDefault();
        cards[0]?.focus();
      }
      return;
    }

    let cols = 6;
    const width = el.clientWidth;
    if (width < 640) cols = 2;
    else if (width < 768) cols = 3;
    else if (width < 1024) cols = 4;
    else if (width < 1280) cols = 5;

    let nextIndex = currentIndex;

    switch (e.key) {
      case 'ArrowRight':
        nextIndex = Math.min(cards.length - 1, currentIndex + 1);
        break;
      case 'ArrowLeft':
        nextIndex = Math.max(0, currentIndex - 1);
        break;
      case 'ArrowDown':
        nextIndex = Math.min(cards.length - 1, currentIndex + cols);
        break;
      case 'ArrowUp':
        nextIndex = Math.max(0, currentIndex - cols);
        break;
      case 'Home':
        nextIndex = 0;
        break;
      case 'End':
        nextIndex = cards.length - 1;
        break;
      default:
        return;
    }

    if (nextIndex !== currentIndex) {
      e.preventDefault();
      cards[nextIndex]?.focus();
    }
  };

  return (
    <div
      ref={containerRef}
      onKeyDown={handleKeyDown}
      className={className}
    >
      {children}
    </div>
  );
};
