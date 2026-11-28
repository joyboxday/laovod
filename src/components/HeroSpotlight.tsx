import React from 'react';
import { Play, Info } from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { VodItem } from '../types/vod';
import { cleanSynopsis, formatScore } from '../utils/vodParser';
import { PosterImage } from './PosterImage';

interface HeroSpotlightProps {
  item: VodItem | null;
  totalCatalogCount: number;
  onPlay: (item: VodItem) => void;
  onViewDetails: (item: VodItem) => void;
}

const HERO_BACKDROP_SRC = '/src/assets/images/cinema_theater_backdrop_1795886944601.jpg';

export const HeroSpotlight: React.FC<HeroSpotlightProps> = ({
  item,
  totalCatalogCount,
  onPlay,
  onViewDetails,
}) => {
  if (!item) {
    return null;
  }

  const synopsis = cleanSynopsis(item.vod_content || item.vod_blurb) || ZH.hero.noSynopsis;
  const score = formatScore(item.vod_score, item.vod_douban_score);

  const metaParts: string[] = [];
  if (item.vod_year && item.vod_year !== '0') metaParts.push(item.vod_year);
  if (item.vod_area) metaParts.push(item.vod_area);
  if (item.type_name) metaParts.push(item.type_name);
  if (item.vod_remarks) metaParts.push(item.vod_remarks);
  if (score) metaParts.push(`★ ${score}`);

  return (
    <section className="relative overflow-hidden border-b border-white/12">
      <div className="pointer-events-none absolute inset-0">
        <img
          src={HERO_BACKDROP_SRC}
          alt=""
          aria-hidden="true"
          className="h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#090B10]/90 via-[#090B10]/68 to-[#090B10]/45" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090B10] via-transparent to-[#090B10]/35" />
      </div>

      <div className="relative mx-auto max-w-[1440px] px-4 py-8 sm:px-8 lg:py-12">
        <div className="glass-panel relative overflow-hidden rounded-2xl p-6 sm:p-8 lg:p-10">
          {item.vod_pic && (
            <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
              <img
                src={item.vod_pic}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover opacity-22 blur-sm scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#090B10]/95 via-[#090B10]/88 to-[#090B10]/75" />
            </div>
          )}
          <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="mb-3 text-xs font-semibold tracking-wide text-[#FF5C96] drop-shadow-[0_0_12px_rgba(255,30,104,0.8)]">
                {ZH.hero.kicker}
                {totalCatalogCount > 0 && (
                  <span className="ml-3 font-mono-tabular font-normal text-slate-300">
                    · {totalCatalogCount.toLocaleString()} {ZH.hero.catalogCount}
                  </span>
                )}
              </p>

              <h1 className="font-display max-w-3xl text-3xl font-bold tracking-tight text-white text-balance sm:text-4xl lg:text-5xl">
                {item.vod_name}
              </h1>

              {metaParts.length > 0 && (
                <div className="mt-3.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-slate-200 font-mono-tabular">
                  {metaParts.map((part, idx) => (
                    <React.Fragment key={`${part}-${idx}`}>
                      {idx > 0 && (
                        <span aria-hidden="true" className="text-slate-500">
                          ·
                        </span>
                      )}
                      <span>{part}</span>
                    </React.Fragment>
                  ))}
                </div>
              )}

              <p className="mt-4 max-w-2xl line-clamp-3 text-[15px] leading-relaxed text-slate-200/90">
                {synopsis}
              </p>

              {(item.vod_director || item.vod_actor) && (
                <div className="mt-4 space-y-1 text-xs text-slate-300">
                  {item.vod_director && (
                    <p className="truncate max-w-xl">
                      <span className="text-slate-400">{ZH.detail.director}：</span>
                      <span className="text-white">{item.vod_director}</span>
                    </p>
                  )}
                  {item.vod_actor && (
                    <p className="truncate max-w-xl">
                      <span className="text-slate-400">{ZH.detail.cast}：</span>
                      <span className="text-white">{item.vod_actor}</span>
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onPlay(item)}
                  className="neon-btn-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB4] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                  {ZH.hero.watchNow}
                </button>
                <button
                  type="button"
                  onClick={() => onViewDetails(item)}
                  className="neon-btn-secondary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF70A2] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Info className="h-4 w-4" aria-hidden="true" />
                  {ZH.hero.viewDetails}
                </button>
              </div>
            </div>

            <div className="hidden lg:flex lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={() => onPlay(item)}
                aria-label={item.vod_name}
                className="group relative aspect-[3/4] w-56 overflow-hidden rounded-xl border border-white/20 bg-white/[0.05] text-left shadow-[0_12px_32px_rgba(0,0,0,0.45)] transition-all duration-200 hover:-translate-y-1.5 hover:scale-[1.02] hover:border-[#FF70A2] hover:shadow-[0_0_36px_rgba(255,24,98,0.58)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] cursor-pointer"
              >
                <PosterImage
                  src={item.vod_pic}
                  alt={item.vod_name}
                  title={item.vod_name}
                  priority
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                <div className="pointer-events-none absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full border border-[#FF94BA] bg-[#FF1860]/75 text-white backdrop-blur-md shadow-[0_0_22px_rgba(255,24,96,0.95)] opacity-0 transition-all duration-200 group-hover:scale-110 group-hover:opacity-100">
                  <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
                </div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
