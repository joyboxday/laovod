import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, SearchX, WifiOff } from 'lucide-react';
import { ZH } from './i18n/zhCN';
import type {
  UserProfile,
  VodApiResponse,
  VodCategory,
  VodItem,
  WatchHistoryEntry,
} from './types/vod';
import { TopBar, type NavSection } from './components/TopBar';
import { HeroSpotlight } from './components/HeroSpotlight';
import { SearchAndFilters } from './components/SearchAndFilters';
import { TrendingNow } from './components/TrendingNow';
import { MovieCard } from './components/MovieCard';
import { TheaterPlayerView } from './components/TheaterPlayerView';
import { LibraryView } from './components/LibraryView';
import { AuthModal } from './components/AuthModal';
import { MovieGridContainer } from './components/MovieGridContainer';
import { SocialFooter } from './components/SocialFooter';

export default function App() {
  // 认证令牌仅保存在 React 内存中（不写入 localStorage）
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authBanner, setAuthBanner] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('explore');
  const [categories, setCategories] = useState<VodCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [selectedGenre, setSelectedGenre] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  const [items, setItems] = useState<VodItem[]>([]);
  const [pageCount, setPageCount] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [trendingItems, setTrendingItems] = useState<VodItem[]>([]);
  const [isTrendingLoading, setIsTrendingLoading] = useState<boolean>(true);

  const [selectedMovie, setSelectedMovie] = useState<VodItem | null>(null);
  const [initialEpisodeIndex, setInitialEpisodeIndex] = useState<number>(0);
  const [initialProgressSeconds, setInitialProgressSeconds] = useState<number>(0);

  const [favorites, setFavorites] = useState<VodItem[]>([]);
  const [watchLater, setWatchLater] = useState<VodItem[]>([]);
  const [history, setHistory] = useState<WatchHistoryEntry[]>([]);

  const fetchUserLibrary = useCallback(async (token: string) => {
    try {
      const response = await fetch('/api/library', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        favorites?: VodItem[];
        watchLater?: VodItem[];
        history?: WatchHistoryEntry[];
      };
      setFavorites(Array.isArray(data.favorites) ? data.favorites : []);
      setWatchLater(Array.isArray(data.watchLater) ? data.watchLater : []);
      setHistory(Array.isArray(data.history) ? data.history : []);
    } catch {
      // ignore
    }
  }, []);

  const handleAuthSuccess = (signedInUser: UserProfile, token: string) => {
    setUser(signedInUser);
    setAuthToken(token);
    setAuthBanner(null);
    fetchUserLibrary(token);
  };

  const handleSignOut = () => {
    if (authToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {
        // ignore
      });
    }
    setUser(null);
    setAuthToken(null);
    setFavorites([]);
    setWatchLater([]);
    setHistory([]);
  };

  useEffect(() => {
    let cancelled = false;
    fetch('/api/categories')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsTrendingLoading(true);
    fetch('/api/trending')
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.list)) {
          setTrendingItems(data.list);
        }
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (!cancelled) {
          setIsTrendingLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const fetchCatalog = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);

    const params = new URLSearchParams();
    params.set('ac', 'detail');
    params.set('pg', String(page));
    if (selectedCategoryId !== null) {
      params.set('t', String(selectedCategoryId));
    }
    if (selectedArea !== null) {
      params.set('area', selectedArea);
    }
    if (selectedGenre !== null) {
      params.set('class', selectedGenre);
    }
    if (activeQuery.trim().length > 0) {
      params.set('wd', activeQuery.trim());
    }

    try {
      const response = await fetch(`/api/vod?${params.toString()}`);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const data = (await response.json()) as VodApiResponse & { error?: string };
      if (data.code === 0 && data.error) {
        throw new Error(data.error);
      }

      setItems(Array.isArray(data.list) ? data.list : []);
      setPageCount(Math.max(1, Number(data.pagecount) || 1));
      setTotalCount(Number(data.total) || 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request failed');
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [page, selectedCategoryId, selectedArea, selectedGenre, activeQuery]);

  useEffect(() => {
    if (activeSection !== 'library') {
      fetchCatalog();
    }
  }, [fetchCatalog, activeSection]);

  const handleSelectSection = (section: NavSection) => {
    setSelectedMovie(null);
    setActiveSection(section);
    setPage(1);
    setActiveQuery('');
    setSearchInput('');
    setSelectedArea(null);
    setSelectedGenre(null);

    if (section === 'explore') {
      setSelectedCategoryId(null);
    } else if (section === 'movies') {
      setSelectedCategoryId(6);
    } else if (section === 'series') {
      setSelectedCategoryId(13);
    } else if (section === 'anime') {
      setSelectedCategoryId(4);
    }
  };

  const handleSubmitSearch = (overrideQuery?: string) => {
    const nextQuery = (overrideQuery !== undefined ? overrideQuery : searchInput).trim();
    setSelectedMovie(null);
    setActiveSection('explore');
    setSelectedCategoryId(null);
    setSelectedArea(null);
    setSelectedGenre(null);
    setPage(1);
    setActiveQuery(nextQuery);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveQuery('');
    setPage(1);
  };

  const handleSelectArea = (area: string | null) => {
    setSelectedArea(area);
    setPage(1);
  };

  const handleSelectGenre = (genre: string | null) => {
    setSelectedGenre(genre);
    if (genre !== null) {
      setSelectedCategoryId(null);
    }
    setPage(1);
  };

  const handleOpenMovie = (item: VodItem, epIndex = 0, progressSeconds = 0) => {
    const existingHistory = history.find((h) => h.vod.vod_id === item.vod_id);
    const targetEpIndex =
      epIndex > 0 ? epIndex : existingHistory ? existingHistory.episodeIndex : 0;
    const targetProgress =
      progressSeconds > 0
        ? progressSeconds
        : existingHistory
        ? existingHistory.progressSeconds ?? 0
        : 0;

    setInitialEpisodeIndex(targetEpIndex);
    setInitialProgressSeconds(targetProgress);
    setSelectedMovie(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requireAuthModal = () => {
    setAuthBanner(ZH.auth.authRequiredBody);
    setIsAuthModalOpen(true);
  };

  const handleToggleFavorite = useCallback(
    async (item: VodItem) => {
      if (!authToken) {
        requireAuthModal();
        return;
      }

      const exists = favorites.some((v) => v.vod_id === item.vod_id);
      if (exists) {
        setFavorites((prev) => prev.filter((v) => v.vod_id !== item.vod_id));
        await fetch(`/api/library/favorites/${item.vod_id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } else {
        setFavorites((prev) => [item, ...prev.filter((v) => v.vod_id !== item.vod_id)]);
        await fetch(`/api/library/favorites/${item.vod_id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ vod: item }),
        });
      }
    },
    [authToken, favorites]
  );

  const handleRemoveFavorite = useCallback(
    async (vodId: number) => {
      if (!authToken) return;
      setFavorites((prev) => prev.filter((v) => v.vod_id !== vodId));
      await fetch(`/api/library/favorites/${vodId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    },
    [authToken]
  );

  const handleToggleWatchLater = useCallback(
    async (item: VodItem) => {
      if (!authToken) {
        requireAuthModal();
        return;
      }

      const exists = watchLater.some((v) => v.vod_id === item.vod_id);
      if (exists) {
        setWatchLater((prev) => prev.filter((v) => v.vod_id !== item.vod_id));
        await fetch(`/api/library/watch-later/${item.vod_id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        });
      } else {
        setWatchLater((prev) => [item, ...prev.filter((v) => v.vod_id !== item.vod_id)]);
        await fetch(`/api/library/watch-later/${item.vod_id}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ vod: item }),
        });
      }
    },
    [authToken, watchLater]
  );

  const handleRemoveWatchLater = useCallback(
    async (vodId: number) => {
      if (!authToken) return;
      setWatchLater((prev) => prev.filter((v) => v.vod_id !== vodId));
      await fetch(`/api/library/watch-later/${vodId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    },
    [authToken]
  );

  const handleRecordHistory = useCallback(
    async (
      item: VodItem,
      episodeIndex: number,
      episodeLabel: string,
      progressSeconds = 0
    ) => {
      if (!authToken) return;

      setHistory((prev) => {
        const filtered = prev.filter((entry) => entry.vod.vod_id !== item.vod_id);
        return [
          {
            vod: item,
            episodeIndex,
            episodeLabel,
            progressSeconds,
            watchedAt: Date.now(),
          },
          ...filtered,
        ].slice(0, 50);
      });

      await fetch('/api/library/history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          vod: item,
          episodeIndex,
          episodeLabel,
          progressSeconds,
        }),
      }).catch(() => {
        // ignore
      });
    },
    [authToken]
  );

  const handleRemoveHistoryItem = useCallback(
    async (vodId: number) => {
      if (!authToken) return;
      setHistory((prev) => prev.filter((entry) => entry.vod.vod_id !== vodId));
      await fetch(`/api/library/history/${vodId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    },
    [authToken]
  );

  const handleClearHistory = useCallback(async () => {
    if (!authToken) return;
    setHistory([]);
    await fetch('/api/library/history', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` },
    });
  }, [authToken]);

  const spotlightItem = useMemo(() => {
    if (items.length === 0) return null;
    return (
      items.find((v) => v.vod_pic && (v.vod_content || v.vod_blurb)) ?? items[0]
    );
  }, [items]);

  const showHero =
    !selectedMovie &&
    activeSection !== 'library' &&
    activeQuery.length === 0 &&
    page === 1 &&
    !isLoading &&
    !errorMsg &&
    spotlightItem !== null;

  const isSelectedFavorited = selectedMovie
    ? favorites.some((v) => v.vod_id === selectedMovie.vod_id)
    : false;
  const isSelectedWatchLater = selectedMovie
    ? watchLater.some((v) => v.vod_id === selectedMovie.vod_id)
    : false;

  const selectedFilterParts = [
    selectedArea,
    selectedGenre,
    selectedCategoryId !== null
      ? categories.find((c) => c.type_id === selectedCategoryId)?.type_name
      : null,
  ].filter(Boolean) as string[];

  const selectedCategoryName =
    selectedFilterParts.length > 0
      ? selectedFilterParts.join(' · ')
      : ZH.filters.recentUpdates;

  return (
    <div className="relative flex min-h-screen flex-col text-[#F5F7FA]">
      {/* 玻璃态柔和环境背景光影（让半透明毛玻璃能够自然透出并柔化模糊背景） */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#090B10]"
      >
        <div className="absolute -left-24 -top-16 h-[540px] w-[540px] rounded-full bg-slate-300/12 blur-[140px]" />
        <div className="absolute right-[-8%] top-[18%] h-[500px] w-[500px] rounded-full bg-indigo-400/12 blur-[150px]" />
        <div className="absolute bottom-[-12%] left-[25%] h-[480px] w-[560px] rounded-full bg-[#FF2E6C]/12 blur-[150px]" />
      </div>

      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        user={user}
        onOpenAuth={() => {
          setAuthBanner(null);
          setIsAuthModalOpen(true);
        }}
      />

      <main className="flex-1">
        {selectedMovie ? (
          <TheaterPlayerView
            item={selectedMovie}
            initialEpisodeIndex={initialEpisodeIndex}
            initialProgressSeconds={initialProgressSeconds}
            isFavorited={isSelectedFavorited}
            isWatchLater={isSelectedWatchLater}
            onToggleFavorite={handleToggleFavorite}
            onToggleWatchLater={handleToggleWatchLater}
            onRecordHistory={handleRecordHistory}
            onBack={() => setSelectedMovie(null)}
          />
        ) : activeSection === 'library' ? (
          <LibraryView
            user={user}
            favorites={favorites}
            watchLater={watchLater}
            history={history}
            onSelectMovie={handleOpenMovie}
            onRemoveFavorite={handleRemoveFavorite}
            onRemoveWatchLater={handleRemoveWatchLater}
            onRemoveHistoryItem={handleRemoveHistoryItem}
            onClearHistory={handleClearHistory}
            onBrowseCatalog={() => handleSelectSection('explore')}
            onOpenAuth={() => {
              setAuthBanner(null);
              setIsAuthModalOpen(true);
            }}
          />
        ) : (
          <>
            {showHero && (
              <HeroSpotlight
                item={spotlightItem}
                totalCatalogCount={totalCount}
                onPlay={(vod) => handleOpenMovie(vod, 0)}
                onViewDetails={(vod) => handleOpenMovie(vod, 0)}
              />
            )}

            <SearchAndFilters
              searchInput={searchInput}
              onSearchInputChange={setSearchInput}
              onSubmitSearch={handleSubmitSearch}
              onClearSearch={handleClearSearch}
              activeQuery={activeQuery}
              selectedArea={selectedArea}
              onSelectArea={handleSelectArea}
              selectedGenre={selectedGenre}
              onSelectGenre={handleSelectGenre}
            />

            <TrendingNow
              items={trendingItems}
              isLoading={isTrendingLoading}
              onSelect={(vod) => handleOpenMovie(vod, 0)}
            />

            <section className="mx-auto max-w-[1440px] px-4 py-7 sm:px-8">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h2 className="font-display text-xl font-bold text-white">
                    {activeQuery
                      ? `${ZH.search.resultsFor}：“${activeQuery}”`
                      : selectedCategoryName}
                  </h2>
                  {!isLoading && !errorMsg && (
                    <span className="text-xs text-[#FF78A8] font-mono-tabular">
                      {totalCount.toLocaleString()} {ZH.search.totalFound}
                    </span>
                  )}
                </div>

                {(activeQuery || selectedCategoryId !== null || selectedArea !== null || selectedGenre !== null) && (
                  <button
                    type="button"
                    onClick={() => handleSelectSection('explore')}
                    className="neon-btn-secondary rounded-lg px-3.5 py-1.5 text-xs font-medium cursor-pointer"
                  >
                    {ZH.search.resetFilter}
                  </button>
                )}
              </div>

              {isLoading ? (
                <MovieGridContainer
                  aria-label={ZH.states.loading}
                  className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
                >
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <div key={idx} className="glass-card flex flex-col rounded-xl p-2">
                      <div className="aspect-[3/4] w-full animate-pulse rounded-lg bg-white/[0.06]" />
                      <div className="mt-2.5 h-4 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                      <div className="mt-1.5 h-3 w-1/2 animate-pulse rounded bg-white/[0.05]" />
                    </div>
                  ))}
                </MovieGridContainer>
              ) : errorMsg ? (
                <div className="glass-panel my-8 rounded-2xl px-6 py-16 text-center">
                  <WifiOff className="mx-auto mb-3 h-9 w-9 text-[#FF3B7F]" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-white">
                    {ZH.states.errorTitle}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-300">
                    {ZH.states.errorBody}
                  </p>
                  <button
                    type="button"
                    onClick={fetchCatalog}
                    className="neon-btn-primary mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    {ZH.states.retry}
                  </button>
                </div>
              ) : items.length === 0 ? (
                <div className="glass-panel my-8 rounded-2xl px-6 py-16 text-center">
                  <SearchX className="mx-auto mb-3 h-9 w-9 text-slate-400" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-white">
                    {ZH.states.emptyTitle}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-300">
                    {ZH.states.emptyBody}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectSection('explore')}
                    className="neon-btn-primary mt-5 inline-flex min-h-[42px] items-center rounded-xl px-5 py-2 text-sm font-semibold cursor-pointer"
                  >
                    {ZH.search.resetFilter}
                  </button>
                </div>
              ) : (
                <>
                  <MovieGridContainer className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                    {items.map((item) => (
                      <MovieCard
                        key={item.vod_id}
                        item={item}
                        onSelect={(vod) => handleOpenMovie(vod, 0)}
                      />
                    ))}
                  </MovieGridContainer>

                  {pageCount > 1 && (
                    <div className="mt-10 flex items-center justify-center gap-4 border-t border-white/12 pt-6">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => {
                          setPage((p) => Math.max(1, p - 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="neon-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        {ZH.states.prevPage}
                      </button>

                      <span className="glass-card rounded-xl px-4 py-2 text-sm text-slate-200 font-mono-tabular">
                        {ZH.states.pageIndicator} {page} / {pageCount.toLocaleString()}{' '}
                        {ZH.states.pageSuffix}
                      </span>

                      <button
                        type="button"
                        disabled={page >= pageCount}
                        onClick={() => {
                          setPage((p) => Math.min(pageCount, p + 1));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="neon-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        {ZH.states.nextPage}
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </main>

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        user={user}
        initialBanner={authBanner}
        onAuthSuccess={handleAuthSuccess}
        onSignOut={handleSignOut}
      />

      <SocialFooter />
    </div>
  );
}
