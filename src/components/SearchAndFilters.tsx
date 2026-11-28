import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  X,
  Globe,
  MapPin,
  Building2,
  Mountain,
  Flag,
  Cherry,
  Sparkles,
  Crown,
  Palette,
  Sun,
  Layers,
  BookOpen,
  Smile,
  Heart,
  Zap,
  Film,
  ShieldAlert,
  Eye,
  Ghost,
  Rocket,
  Swords,
  Tv,
} from 'lucide-react';
import { ZH } from '../i18n/zhCN';

interface SearchAndFiltersProps {
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  onSubmitSearch: (query?: string) => void;
  onClearSearch: () => void;
  activeQuery: string;
  selectedArea: string | null;
  onSelectArea: (area: string | null) => void;
  selectedGenre: string | null;
  onSelectGenre: (genre: string | null) => void;
}

const REGION_ICONS: Record<string, React.ElementType> = {
  大陆: MapPin,
  香港: Building2,
  台湾: Mountain,
  美国: Flag,
  日本: Cherry,
  韩国: Sparkles,
  英国: Crown,
  法国: Palette,
  泰国: Sun,
};

const GENRE_ICONS: Record<string, React.ElementType> = {
  剧情: BookOpen,
  喜剧: Smile,
  爱情: Heart,
  动作: Zap,
  动画: Film,
  犯罪: ShieldAlert,
  悬疑: Eye,
  恐怖: Ghost,
  科幻: Rocket,
  古装: Crown,
  战争: Swords,
  纪录: Tv,
};

export const SearchAndFilters: React.FC<SearchAndFiltersProps> = ({
  searchInput,
  onSearchInputChange,
  onSubmitSearch,
  onClearSearch,
  activeQuery,
  selectedArea,
  onSelectArea,
  selectedGenre,
  onSelectGenre,
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('kinoatlas_recent_searches');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((s) => typeof s === 'string').slice(0, 5));
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const saveQueryToRecent = (query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;
    try {
      const updated = [
        trimmed,
        ...recentSearches.filter((s) => s !== trimmed),
      ].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem('kinoatlas_recent_searches', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleClearRecent = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem('kinoatlas_recent_searches');
    } catch {
      // ignore
    }
  };

  const handleRemoveOneRecent = (e: React.MouseEvent, q: string) => {
    e.stopPropagation();
    const updated = recentSearches.filter((s) => s !== q);
    setRecentSearches(updated);
    try {
      localStorage.setItem('kinoatlas_recent_searches', JSON.stringify(updated));
    } catch {
      // ignore
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      saveQueryToRecent(searchInput);
    }
    onSubmitSearch();
    setIsFocused(false);
  };

  return (
    <section className="border-b border-white/12 bg-white/[0.03] backdrop-blur-xl">
      <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-8">
        {/* 搜索框 */}
        <form onSubmit={handleFormSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1" ref={containerRef}>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              onFocus={() => setIsFocused(true)}
              onBlur={() => {
                setTimeout(() => {
                  if (!containerRef.current?.contains(document.activeElement)) {
                    setIsFocused(false);
                  }
                }, 200);
              }}
              placeholder={ZH.search.placeholder}
              aria-label={ZH.search.button}
              className="h-11 w-full rounded-xl border border-white/18 bg-white/[0.06] pl-10 pr-10 text-sm text-white backdrop-blur-md placeholder:text-slate-400 transition-all focus:border-white/40 focus:bg-white/[0.1] focus:shadow-[0_0_20px_rgba(255,255,255,0.12)] focus:outline-none"
            />
            {(searchInput || activeQuery) && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label={ZH.search.clear}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-rose-200 transition-all duration-150 hover:scale-110 hover:bg-[#FF246A]/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            {/* 最近搜索下拉列表 */}
            {isFocused && recentSearches.length > 0 && (
              <div className="absolute inset-x-0 top-full z-30 mt-2 glass-panel rounded-xl p-2.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
                <div className="mb-2 flex items-center justify-between px-2 text-xs text-slate-400">
                  <span>{ZH.search.recentSearchesLabel}</span>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={handleClearRecent}
                    className="text-rose-300/80 hover:text-white transition-colors cursor-pointer"
                  >
                    {ZH.search.clearRecent}
                  </button>
                </div>
                <div className="flex flex-col gap-1">
                  {recentSearches.map((q) => (
                    <div
                      key={q}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        onSearchInputChange(q);
                        saveQueryToRecent(q);
                        onSubmitSearch(q);
                        setIsFocused(false);
                      }}
                      className="group flex items-center justify-between rounded-lg px-3 py-2 text-xs text-slate-200 hover:bg-[#FF1860]/25 hover:text-white transition-all cursor-pointer"
                    >
                      <span className="truncate">{q}</span>
                      <button
                        type="button"
                        onClick={(e) => handleRemoveOneRecent(e, q)}
                        aria-label="删除"
                        className="opacity-0 group-hover:opacity-100 rounded p-0.5 text-slate-400 hover:text-white transition-opacity cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="neon-btn-primary inline-flex h-11 items-center justify-center rounded-xl px-6 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {ZH.search.button}
          </button>
        </form>

        {/* 热门搜索推荐词 */}
        <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs">
          <span className="text-slate-400 whitespace-nowrap">{ZH.search.quickLabel}：</span>
          {ZH.search.quickKeywords.map((kw) => (
            <button
              key={kw}
              type="button"
              onClick={() => {
                onSearchInputChange(kw);
                saveQueryToRecent(kw);
                onSubmitSearch(kw);
              }}
              className="neon-tab-inactive rounded-md px-2.5 py-1 text-xs whitespace-nowrap cursor-pointer"
            >
              {kw}
            </button>
          ))}
        </div>

        {/* 分类筛选：地区 & 类型 */}
        <div className="mt-4 space-y-2">
          {/* 地区 */}
          <div className="flex items-center gap-2.5">
            <span className="w-9 shrink-0 text-xs font-medium text-slate-400 whitespace-nowrap">
              {ZH.filters.regionLabel}
            </span>
            <div
              role="tablist"
              aria-label={ZH.filters.regionLabel}
              className="flex h-[40px] flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden py-0.5 cinema-scroll"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedArea === null}
                onClick={() => onSelectArea(null)}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-medium leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedArea === null ? 'neon-btn-primary' : 'neon-tab-inactive'
                }`}
              >
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {ZH.filters.all}
              </button>
              {ZH.filters.regions.map((region) => {
                const isSelected = selectedArea === region;
                const IconComponent = REGION_ICONS[region] || Globe;
                return (
                  <button
                    key={region}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectArea(region)}
                    className={`inline-flex h-[30px] items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-medium leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected ? 'neon-btn-primary' : 'neon-tab-inactive'
                    }`}
                  >
                    <IconComponent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {region}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 类型 */}
          <div className="flex items-center gap-2.5">
            <span className="w-9 shrink-0 text-xs font-medium text-slate-400 whitespace-nowrap">
              {ZH.filters.genreLabel}
            </span>
            <div
              role="tablist"
              aria-label={ZH.filters.genreLabel}
              className="flex h-[40px] flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden py-0.5 cinema-scroll"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedGenre === null}
                onClick={() => onSelectGenre(null)}
                className={`inline-flex h-[30px] items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-medium leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedGenre === null ? 'neon-btn-primary' : 'neon-tab-inactive'
                }`}
              >
                <Layers className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {ZH.filters.all}
              </button>
              {ZH.filters.genres.map((genre) => {
                const isSelected = selectedGenre === genre;
                const IconComponent = GENRE_ICONS[genre] || Film;
                return (
                  <button
                    key={genre}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectGenre(genre)}
                    className={`inline-flex h-[30px] items-center gap-1.5 rounded-lg px-3.5 py-1 text-xs font-medium leading-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected ? 'neon-btn-primary' : 'neon-tab-inactive'
                    }`}
                  >
                    <IconComponent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {genre}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
