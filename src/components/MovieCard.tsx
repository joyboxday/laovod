import React from 'react';
import { Play } from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { VodItem } from '../types/vod';
import { formatScore } from '../utils/vodParser';
import { PosterImage } from './PosterImage';

interface MovieCardProps {
  item: VodItem;
  onSelect: (item: VodItem) => void;
}

export const MovieCard: React.FC<MovieCardProps> = ({ item, onSelect }) => {
  const score = formatScore(item.vod_score, item.vod_douban_score);
  const year = item.vod_year && item.vod_year !== '0' ? item.vod_year : null;
  const area = item.vod_area || null;

  const subParts = [year, area, item.type_name].filter(Boolean) as string[];

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="group glass-card flex flex-col rounded-xl p-2 text-left transition-all duration-200 hover:-translate-y-1.5 hover:border-[#FF6196] hover:shadow-[0_0_30px_rgba(255,24,98,0.58)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] cursor-pointer"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-white/12 bg-black/30">
        <PosterImage
          src={item.vod_pic}
          alt={item.vod_name}
          title={item.vod_name}
          className="transition-transform duration-300 group-hover:scale-[1.03]"
        />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pb-2 pt-8">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-200 font-mono-tabular">
            <span className="truncate">
              {item.vod_remarks || ZH.card.episodeFallback}
            </span>
            {score && <span className="shrink-0 text-amber-300">★ {score}</span>}
          </div>
        </div>

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#FF94BA] bg-[#FF1860]/75 text-white backdrop-blur-md shadow-[0_0_24px_rgba(255,24,96,0.95)] transition-transform duration-200 group-hover:scale-110">
            <Play className="h-4 w-4 fill-current translate-x-0.5" aria-hidden="true" />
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
};
