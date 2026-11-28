import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { VodItem } from '../types/vod';
import { formatScore } from '../utils/vodParser';
import { PosterImage } from './PosterImage';

interface TrendingNowProps {
  items: VodItem[];
  isLoading: boolean;
  onSelect: (item: VodItem) => void;
}

export const TrendingNow: React.FC<TrendingNowProps> = ({
  items,
  isLoading,
  onSelect,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(maxScroll - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollRef.current;
    if (!el) return;

    const handleResize = () => updateScrollButtons();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [items, isLoading, updateScrollButtons]);

  const scrollByAmount = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const delta = Math.max(360, Math.floor(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -delta : delta,
      behavior: 'smooth',
    });
  };

  if (!isLoading && items.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={ZH.trending.title}
      className="mx-auto max-w-[1440px] px-4 pt-7 pb-1 sm:px-8"
    >
      <div className="mb-3 flex items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="font-display text-xl font-bold text-white">
            {ZH.trending.title}
          </h2>
          <span className="text-xs text-slate-400">
            {ZH.trending.subtitle}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollByAmount('left')}
            disabled={!canScrollLeft}
            aria-label={ZH.trending.scrollLeft}
            className="neon-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByAmount('right')}
            disabled={!canScrollRight}
            aria-label={ZH.trending.scrollRight}
            className="neon-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-lg disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={scrollRef}
        onScroll={updateScrollButtons}
        aria-label={isLoading ? ZH.trending.loading : ZH.trending.title}
        className="flex gap-4 overflow-x-auto pt-2 pb-3 scroll-smooth snap-x snap-mandatory cinema-scroll"
      >
        {isLoading
          ? Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="glass-card flex w-[164px] shrink-0 snap-start flex-col rounded-xl p-2 sm:w-[180px] lg:w-[196px]"
              >
                <div className="aspect-[3/4] w-full animate-pulse rounded-lg bg-white/[0.06]" />
                <div className="mt-2.5 h-4 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-white/[0.05]" />
              </div>
            ))
          : items.map((item, idx) => {
              const score = formatScore(item.vod_score, item.vod_douban_score);
              const year =
                item.vod_year && item.vod_year !== '0' ? item.vod_year : null;
              const area = item.vod_area || null;
              const subParts = [year, area, item.type_name].filter(
                Boolean
              ) as string[];
              const rankText = String(idx + 1).padStart(2, '0');

              return (
                <button
                  key={item.vod_id}
                  type="button"
                  onClick={() => onSelect(item)}
                  className="group glass-card flex w-[164px] shrink-0 snap-start flex-col rounded-xl p-2 text-left transition-all duration-200 hover:-translate-y-1.5 hover:border-[#FF6196] hover:shadow-[0_0_30px_rgba(255,24,98,0.58)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] sm:w-[180px] lg:w-[196px] cursor-pointer"
                >
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/12 bg-black/30">
                    <PosterImage
                      src={item.vod_pic}
                      alt={item.vod_name}
                      title={item.vod_name}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/48 to-transparent px-2.5 pb-2 pt-9">
                      <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-200 font-mono-tabular">
                        <span className="truncate">
                          {rankText} · {item.vod_remarks || ZH.card.episodeFallback}
                        </span>
                        {score && (
                          <span className="shrink-0 text-amber-300">
                            ★ {score}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#FF94BA] bg-[#FF1860]/75 text-white backdrop-blur-md shadow-[0_0_24px_rgba(255,24,96,0.95)] transition-transform duration-200 group-hover:scale-110">
                        <Play
                          className="h-4 w-4 fill-current translate-x-0.5"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-2.5 px-1 line-clamp-1 text-sm font-semibold text-white transition-colors group-hover:text-[#FF85B3]">
                    {item.vod_name}
                  </h3>
                  {subParts.length > 0 && (
                    <p className="mt-0.5 px-1 pb-0.5 truncate text-xs text-slate-400 font-mono-tabular">
                      {subParts.join(' · ')}
                    </p>
                  )}
                </button>
              );
            })}
      </div>
    </section>
  );
};
