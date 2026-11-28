import React, { useMemo, useState } from 'react';
import { Heart, Clock, History, Trash2, Play, LogIn, X, BarChart3 } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { ZH } from '../i18n/zhCN';
import type { UserProfile, VodItem, WatchHistoryEntry } from '../types/vod';
import { splitMetadataList } from '../utils/vodParser';
import { MovieCard } from './MovieCard';
import { PosterImage } from './PosterImage';
import { MovieGridContainer } from './MovieGridContainer';

interface LibraryViewProps {
  user: UserProfile | null;
  favorites: VodItem[];
  watchLater: VodItem[];
  history: WatchHistoryEntry[];
  onSelectMovie: (item: VodItem, episodeIndex?: number, progressSeconds?: number) => void;
  onRemoveFavorite: (vodId: number) => void;
  onRemoveWatchLater: (vodId: number) => void;
  onRemoveHistoryItem: (vodId: number) => void;
  onClearHistory: () => void;
  onBrowseCatalog: () => void;
  onOpenAuth: () => void;
}

const CHART_COLORS = [
  '#FF1860',
  '#FF5992',
  '#FF8AB4',
  '#F59E0B',
  '#6366F1',
  '#3B82F6',
  '#10B981',
];

export const LibraryView: React.FC<LibraryViewProps> = ({
  user,
  favorites,
  watchLater,
  history,
  onSelectMovie,
  onRemoveFavorite,
  onRemoveWatchLater,
  onRemoveHistoryItem,
  onClearHistory,
  onBrowseCatalog,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<'favorites' | 'watchLater' | 'history'>('favorites');

  const genreChartData = useMemo(() => {
    const map = new Map<string, number>();
    const allItems = [
      ...favorites,
      ...watchLater,
      ...history.map((h) => h.vod),
    ];
    const seen = new Set<number>();

    allItems.forEach((item) => {
      if (!item || seen.has(item.vod_id)) return;
      seen.add(item.vod_id);

      const genres = [
        ...splitMetadataList(item.vod_class),
        item.type_name,
      ].filter(Boolean);

      if (genres.length === 0) {
        genres.push('其他');
      }

      genres.forEach((g) => {
        const cleaned = g.trim();
        if (!cleaned || cleaned === '内详') return;
        map.set(cleaned, (map.get(cleaned) || 0) + 1);
      });
    });

    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 7);
  }, [favorites, watchLater, history]);

  if (!user) {
    return (
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-8">
        <div className="glass-panel mx-auto max-w-lg rounded-2xl p-8 text-center">
          <Heart className="mx-auto mb-3 h-10 w-10 text-[#FF3B7F] drop-shadow-[0_0_16px_rgba(255,36,106,0.9)]" aria-hidden="true" />
          <h1 className="font-display text-xl font-bold text-white">
            {ZH.library.signInPromptTitle}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
            {ZH.library.signInPromptBody}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenAuth}
              className="neon-btn-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              {ZH.auth.signIn} / {ZH.auth.signUp}
            </button>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="neon-btn-secondary inline-flex min-h-[42px] items-center rounded-xl px-5 py-2 text-sm font-medium cursor-pointer"
            >
              {ZH.search.resetFilter}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 space-y-8">
      {/* 片库数据图表分析区 (Recharts) */}
      <div className="glass-panel rounded-2xl p-6 sm:p-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-[#FF5992]" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {ZH.library.chartTitle}
              </h2>
              <p className="text-xs text-slate-400">
                {ZH.library.chartSubtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-300 font-mono-tabular">
            <span className="glass-card rounded-lg px-3 py-1">
              收藏: {favorites.length}
            </span>
            <span className="glass-card rounded-lg px-3 py-1">
              待看: {watchLater.length}
            </span>
            <span className="glass-card rounded-lg px-3 py-1">
              记录: {history.length}
            </span>
          </div>
        </div>

        {genreChartData.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-400">
            {ZH.library.emptyChart}
          </div>
        ) : (
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={genreChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={65}
                  outerRadius={95}
                  paddingAngle={4}
                  dataKey="value"
                  label={({ name, percent = 0 }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {genreChartData.map((_, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={CHART_COLORS[index % CHART_COLORS.length]}
                      stroke="rgba(255,255,255,0.15)"
                      strokeWidth={1}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'rgba(11, 14, 22, 0.9)',
                    backdropFilter: 'blur(16px)',
                    border: '1px solid rgba(255, 255, 255, 0.2)',
                    borderRadius: '12px',
                    color: '#ffffff',
                    boxShadow: '0 12px 32px rgba(0,0,0,0.5)',
                  }}
                  itemStyle={{ color: '#FF8AB4', fontSize: '13px' }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={36}
                  formatter={(value) => <span className="text-xs text-slate-300">{value}</span>}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* 选项卡导航与内容区 */}
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:px-6">
        <div role="tablist" className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'favorites'}
            onClick={() => setTab('favorites')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
              tab === 'favorites' ? 'neon-btn-accent' : 'neon-tab-inactive'
            }`}
          >
            <Heart className="h-4 w-4" aria-hidden="true" />
            {ZH.library.favoritesTitle}
            <span className="font-mono-tabular text-xs opacity-85">
              ({favorites.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'watchLater'}
            onClick={() => setTab('watchLater')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
              tab === 'watchLater' ? 'neon-btn-primary' : 'neon-tab-inactive'
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {ZH.library.watchLaterTitle}
            <span className="font-mono-tabular text-xs opacity-85">
              ({watchLater.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium cursor-pointer ${
              tab === 'history' ? 'neon-btn-primary' : 'neon-tab-inactive'
            }`}
          >
            <History className="h-4 w-4" aria-hidden="true" />
            {ZH.library.historyTitle}
            <span className="font-mono-tabular text-xs opacity-85">
              ({history.length})
            </span>
          </button>
        </div>

        {tab === 'history' && history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="neon-btn-secondary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {ZH.library.clearHistory}
          </button>
        )}
      </div>

      {tab === 'favorites' &&
        (favorites.length === 0 ? (
          <div className="glass-panel my-10 rounded-2xl px-6 py-16 text-center">
            <Heart className="mx-auto mb-3 h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mx-auto max-w-md text-sm text-slate-300">
              {ZH.library.emptyFavorites}
            </p>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="neon-btn-primary mt-5 inline-flex min-h-[40px] items-center rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {ZH.search.resetFilter}
            </button>
          </div>
        ) : (
          <MovieGridContainer className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {favorites.map((item) => (
              <div key={item.vod_id} className="group relative flex flex-col">
                <MovieCard item={item} onSelect={(vod) => onSelectMovie(vod)} />
                <button
                  type="button"
                  onClick={() => onRemoveFavorite(item.vod_id)}
                  title={ZH.library.removeItem}
                  aria-label={`${ZH.library.removeItem}：${item.vod_name}`}
                  className="mt-1.5 self-start px-1 text-[11px] text-rose-200/70 transition-all duration-150 hover:translate-x-0.5 hover:text-[#FF70A2] cursor-pointer"
                >
                  {ZH.library.removeItem}
                </button>
              </div>
            ))}
          </MovieGridContainer>
        ))}

      {tab === 'watchLater' &&
        (watchLater.length === 0 ? (
          <div className="glass-panel my-10 rounded-2xl px-6 py-16 text-center">
            <Clock className="mx-auto mb-3 h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mx-auto max-w-md text-sm text-slate-300">
              {ZH.library.emptyWatchLater}
            </p>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="neon-btn-primary mt-5 inline-flex min-h-[40px] items-center rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {ZH.search.resetFilter}
            </button>
          </div>
        ) : (
          <MovieGridContainer className="mt-6 grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {watchLater.map((item) => (
              <div key={item.vod_id} className="group relative flex flex-col">
                <MovieCard item={item} onSelect={(vod) => onSelectMovie(vod)} />
                <button
                  type="button"
                  onClick={() => onRemoveWatchLater(item.vod_id)}
                  title={ZH.library.removeItem}
                  aria-label={`${ZH.library.removeItem}：${item.vod_name}`}
                  className="mt-1.5 self-start px-1 text-[11px] text-rose-200/70 transition-all duration-150 hover:translate-x-0.5 hover:text-[#FF70A2] cursor-pointer"
                >
                  {ZH.library.removeItem}
                </button>
              </div>
            ))}
          </MovieGridContainer>
        ))}

      {tab === 'history' &&
        (history.length === 0 ? (
          <div className="glass-panel my-10 rounded-2xl px-6 py-16 text-center">
            <History className="mx-auto mb-3 h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mx-auto max-w-md text-sm text-slate-300">
              {ZH.library.emptyHistory}
            </p>
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="neon-btn-primary mt-5 inline-flex min-h-[40px] items-center rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {ZH.search.resetFilter}
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((entry) => (
              <div
                key={entry.vod.vod_id}
                className="glass-card relative flex items-center gap-4 rounded-2xl p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#FF6196] hover:shadow-[0_0_26px_rgba(255,24,98,0.45)]"
              >
                <button
                  type="button"
                  onClick={() =>
                    onSelectMovie(
                      entry.vod,
                      entry.episodeIndex,
                      entry.progressSeconds ?? 0
                    )
                  }
                  className="flex min-w-0 flex-1 items-center gap-4 text-left cursor-pointer"
                >
                  <div className="aspect-[3/4] w-20 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/30">
                    <PosterImage
                      src={entry.vod.vod_pic}
                      alt={entry.vod.vod_name}
                      title={entry.vod.vod_name}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-semibold text-white">
                      {entry.vod.vod_name}
                    </h3>
                    <p className="mt-1 truncate text-xs text-slate-300 font-mono-tabular">
                      {ZH.library.resumeEp}：{entry.episodeLabel}
                      {entry.progressSeconds && entry.progressSeconds > 5
                        ? ` · ${Math.floor(entry.progressSeconds / 60)}分${Math.floor(
                            entry.progressSeconds % 60
                          )}秒`
                        : ''}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#FF70A2]">
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      {ZH.hero.watchNow}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onRemoveHistoryItem(entry.vod.vod_id)}
                  aria-label={ZH.library.removeItem}
                  className="self-start rounded-lg p-1.5 text-rose-200/75 transition-all duration-150 hover:scale-110 hover:bg-[#FF246A]/30 hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        ))}
    </section>
  );
};
