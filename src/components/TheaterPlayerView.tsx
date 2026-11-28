import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ArrowLeft,
  Heart,
  Clock,
  ChevronLeft,
  ChevronRight,
  Film,
  AlertTriangle,
  MonitorPlay,
  Image as ImageIcon,
} from 'lucide-react';
import { ZH } from '../i18n/zhCN';
import type { PlaySource, VodItem } from '../types/vod';
import {
  cleanSynopsis,
  formatScore,
  isSafeHttpUrl,
  parsePlaySources,
  splitMetadataList,
} from '../utils/vodParser';
import { PosterImage } from './PosterImage';

const PROMO_BANNER_SRC = '/src/assets/images/player_promo_banner_1795890582812.jpg';

interface TheaterPlayerViewProps {
  item: VodItem;
  initialEpisodeIndex?: number;
  initialProgressSeconds?: number;
  isFavorited: boolean;
  isWatchLater: boolean;
  onToggleFavorite: (item: VodItem) => void;
  onToggleWatchLater: (item: VodItem) => void;
  onRecordHistory: (
    item: VodItem,
    episodeIndex: number,
    episodeLabel: string,
    progressSeconds?: number
  ) => void;
  onBack: () => void;
}

export const TheaterPlayerView: React.FC<TheaterPlayerViewProps> = ({
  item,
  initialEpisodeIndex = 0,
  initialProgressSeconds = 0,
  isFavorited,
  isWatchLater,
  onToggleFavorite,
  onToggleWatchLater,
  onRecordHistory,
  onBack,
}) => {
  const sources: PlaySource[] = useMemo(
    () => parsePlaySources(item.vod_play_from, item.vod_play_url),
    [item.vod_play_from, item.vod_play_url]
  );

  const [selectedSourceIdx, setSelectedSourceIdx] = useState<number>(0);
  const [selectedEpisodeIdx, setSelectedEpisodeIdx] = useState<number>(initialEpisodeIndex);
  const [hlsError, setHlsError] = useState<boolean>(false);
  const [isStreamLoading, setIsStreamLoading] = useState<boolean>(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const initialSeekAppliedRef = useRef<boolean>(false);

  const activeSource = sources[selectedSourceIdx] ?? null;
  const activeEpisode =
    activeSource?.episodes[selectedEpisodeIdx] ?? activeSource?.episodes[0] ?? null;

  const embedFallbackSourceIndex = useMemo(
    () => sources.findIndex((s) => s.kind === 'embed'),
    [sources]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  useEffect(() => {
    setSelectedSourceIdx(0);
    setSelectedEpisodeIdx(initialEpisodeIndex);
    setHlsError(false);
    initialSeekAppliedRef.current = false;
  }, [item.vod_id, initialEpisodeIndex]);

  useEffect(() => {
    if (activeEpisode) {
      onRecordHistory(item, activeEpisode.index, activeEpisode.label, 0);
    }
  }, [item, activeEpisode, onRecordHistory]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !activeEpisode || !activeSource || activeSource.kind !== 'hls') {
      return;
    }

    let lastSavedTime = -1;
    const interval = window.setInterval(() => {
      if (!videoEl.paused && Number.isFinite(videoEl.currentTime)) {
        const current = Math.floor(videoEl.currentTime);
        if (current > 0 && Math.abs(current - lastSavedTime) >= 10) {
          lastSavedTime = current;
          onRecordHistory(item, activeEpisode.index, activeEpisode.label, current);
        }
      }
    }, 10000);

    return () => window.clearInterval(interval);
  }, [item, activeEpisode, activeSource, onRecordHistory]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !activeSource) return;

    const handleEnded = () => {
      if (selectedEpisodeIdx < activeSource.episodes.length - 1) {
        setSelectedEpisodeIdx((i) => i + 1);
        setHlsError(false);
      }
    };

    videoEl.addEventListener('ended', handleEnded);
    return () => {
      videoEl.removeEventListener('ended', handleEnded);
    };
  }, [activeSource, selectedEpisodeIdx]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl || !activeSource || !activeEpisode || activeSource.kind !== 'hls') {
      return;
    }

    const streamUrl = activeEpisode.url;
    if (!isSafeHttpUrl(streamUrl)) {
      setHlsError(true);
      return;
    }

    setHlsError(false);
    setIsStreamLoading(true);

    let hlsInstance: Hls | null = null;

    const applyInitialSeek = () => {
      if (!initialSeekAppliedRef.current && initialProgressSeconds > 3) {
        initialSeekAppliedRef.current = true;
        try {
          videoEl.currentTime = initialProgressSeconds;
        } catch {
          // ignore
        }
      }
    };

    if (streamUrl.toLowerCase().includes('.m3u8')) {
      if (Hls.isSupported()) {
        hlsInstance = new Hls({
          enableWorker: true,
          lowLatencyMode: false,
        });
        hlsInstance.loadSource(streamUrl);
        hlsInstance.attachMedia(videoEl);

        hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
          setIsStreamLoading(false);
          applyInitialSeek();
          videoEl.play().catch(() => {
            // Autoplay blocked by browser policy
          });
        });

        hlsInstance.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setIsStreamLoading(false);
            setHlsError(true);
          }
        });
      } else if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = streamUrl;
        const onCanPlay = () => {
          setIsStreamLoading(false);
          applyInitialSeek();
        };
        const onErr = () => {
          setIsStreamLoading(false);
          setHlsError(true);
        };
        videoEl.addEventListener('canplay', onCanPlay);
        videoEl.addEventListener('error', onErr);
        return () => {
          videoEl.removeEventListener('canplay', onCanPlay);
          videoEl.removeEventListener('error', onErr);
        };
      } else {
        setIsStreamLoading(false);
        setHlsError(true);
      }
    } else {
      videoEl.src = streamUrl;
      setIsStreamLoading(false);
      applyInitialSeek();
    }

    return () => {
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [activeSource, activeEpisode, initialProgressSeconds]);

  const handleSelectSource = (idx: number) => {
    setSelectedSourceIdx(idx);
    setHlsError(false);
    const targetSource = sources[idx];
    if (targetSource && selectedEpisodeIdx >= targetSource.episodes.length) {
      setSelectedEpisodeIdx(0);
    }
  };

  const handleSwitchToEmbed = () => {
    if (embedFallbackSourceIndex !== -1) {
      handleSelectSource(embedFallbackSourceIndex);
    }
  };

  const synopsis = cleanSynopsis(item.vod_content || item.vod_blurb) || ZH.hero.noSynopsis;
  const score = formatScore(item.vod_score, item.vod_douban_score);
  const directors = splitMetadataList(item.vod_director);
  const actors = splitMetadataList(item.vod_actor);
  const genres = splitMetadataList(item.vod_class);

  const hasPrevEp = activeSource && selectedEpisodeIdx > 0;
  const hasNextEp = activeSource && selectedEpisodeIdx < activeSource.episodes.length - 1;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-stretch">
        {/* 左侧主播放区：顶部控制栏 + 视频播放器 + 选集 */}
        <div className="min-w-0 flex-1">
          {/* 玻璃态影院顶部栏 */}
          <div className="glass-panel mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="neon-btn-secondary inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {ZH.detail.backToCatalog}
          </button>

          <div className="min-w-0">
            <h1 className="font-display truncate text-lg font-bold text-white sm:text-2xl">
              {item.vod_name}
            </h1>
            {activeEpisode && (
              <p className="text-xs text-[#FF78A8] font-mono-tabular">
                {ZH.detail.nowPlaying}：{activeEpisode.label}
              </p>
            )}
          </div>
        </div>

        {/* 霓虹收藏 + 稍后观看按钮 */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(item)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF85B3] whitespace-nowrap shrink-0 cursor-pointer ${
              isFavorited ? 'neon-btn-accent' : 'neon-btn-secondary'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isFavorited ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
            {isFavorited ? ZH.detail.favorited : ZH.detail.favorite}
          </button>

          <button
            type="button"
            onClick={() => onToggleWatchLater(item)}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] whitespace-nowrap shrink-0 cursor-pointer ${
              isWatchLater ? 'neon-btn-primary' : 'neon-btn-secondary'
            }`}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            {isWatchLater ? ZH.detail.inWatchLater : ZH.detail.watchLater}
          </button>
        </div>
      </div>

      {/* 玻璃态影院播放器容器 */}
      <div className="glass-panel overflow-hidden rounded-2xl">
        <div className="relative aspect-video w-full bg-black">
          {!activeSource || !activeEpisode ? (
            <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
              <Film className="mb-3 h-10 w-10 text-slate-500" aria-hidden="true" />
              <p className="text-sm text-slate-300">{ZH.detail.noPlayableStream}</p>
            </div>
          ) : activeSource.kind === 'hls' ? (
            <>
              <video
                ref={videoRef}
                controls
                playsInline
                poster={isSafeHttpUrl(item.vod_pic) ? item.vod_pic : undefined}
                className="h-full w-full bg-black"
              />
              {isStreamLoading && !hlsError && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                  <p className="text-sm font-medium text-[#FF94BA]">{ZH.detail.loadingStream}</p>
                </div>
              )}
              {hlsError && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#090B10]/90 p-6 text-center backdrop-blur-md">
                  <AlertTriangle className="mb-3 h-9 w-9 text-[#FF70A2]" aria-hidden="true" />
                  <h2 className="font-display text-lg font-semibold text-white">
                    {ZH.detail.hlsBlockedTitle}
                  </h2>
                  <p className="mt-2 max-w-md text-sm text-slate-300">
                    {ZH.detail.hlsBlockedBody}
                  </p>
                  {embedFallbackSourceIndex !== -1 && (
                    <button
                      type="button"
                      onClick={handleSwitchToEmbed}
                      className="neon-btn-primary mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8AB4] cursor-pointer"
                    >
                      <MonitorPlay className="h-4 w-4" aria-hidden="true" />
                      {ZH.detail.switchToEmbed}
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <iframe
              key={activeEpisode.url}
              src={activeEpisode.url}
              title={`${item.vod_name} — ${activeEpisode.label}`}
              allowFullScreen
              referrerPolicy="no-referrer"
              allow="autoplay; fullscreen; picture-in-picture"
              className="h-full w-full border-0 bg-black"
            />
          )}
        </div>

        {/* 线路切换与选集列表 */}
        {sources.length > 0 && (
          <div className="border-t border-white/12 bg-white/[0.03] p-4 sm:p-5">
            <div className="relative overflow-hidden rounded-xl border border-white/25 shadow-[0_8px_24px_rgba(0,0,0,0.5)] mb-4">
              <img
                src={PROMO_BANNER_SRC}
                alt="Cinema Banner"
                className="h-28 w-full object-cover sm:h-36"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/45 to-transparent flex items-center px-6">
                <div>
                  <span className="rounded-md bg-[#FF1860]/85 px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                    IMAX EXCLUSIVE
                  </span>
                  <h3 className="mt-1 font-display text-base font-bold text-white sm:text-lg">
                    {item.vod_name} · 独家超高清影院专享
                  </h3>
                  <p className="text-xs text-slate-300">
                    沉浸式杜比全景声与 8K 臻彩画质，尽享极致视听盛宴
                  </p>
                </div>
              </div>
            </div>



            {activeSource && activeSource.episodes.length > 0 && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="text-xs font-semibold text-slate-200">
                    {ZH.detail.episodes}
                  </h2>
                  <span className="text-xs text-[#FF78A8] font-mono-tabular">
                    共 {activeSource.episodes.length} 集
                  </span>
                </div>
                <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 cinema-scroll">
                  {activeSource.episodes.map((ep) => {
                    const isCurrent = ep.index === selectedEpisodeIdx;
                    return (
                      <button
                        key={`${ep.index}-${ep.label}`}
                        type="button"
                        onClick={() => {
                          setSelectedEpisodeIdx(ep.index);
                          setHlsError(false);
                        }}
                        className={`min-h-[36px] truncate rounded-lg px-2.5 py-1.5 text-xs font-medium font-mono-tabular focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF5992] cursor-pointer ${
                          isCurrent ? 'neon-btn-primary' : 'neon-tab-inactive'
                        }`}
                        title={ep.label}
                      >
                        {ep.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
          </div>
        </div>

        {/* 右侧竖线分隔：图片广告位 */}
        <aside
          aria-label={ZH.detail.adSlotLabel}
          className="flex w-full shrink-0 flex-col border-t border-white/15 pt-5 lg:w-[300px] lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 xl:w-[320px]"
        >
          <div className="glass-panel flex flex-1 flex-col rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-bold tracking-wide bg-gradient-to-r from-white via-[#FF8AB4] to-white bg-clip-text text-transparent animate-pulse drop-shadow-[0_0_12px_rgba(255,40,110,0.9)]">
                WhatsApp ID : joybox
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">AD</span>
            </div>

            <div className="flex flex-1 flex-col gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7].map((slot) => (
                <div
                  key={slot}
                  className="flex min-h-[72px] flex-1 items-center justify-between gap-3 rounded-xl border border-dashed border-white/25 bg-white/[0.03] px-3.5 py-2.5 transition-colors hover:border-white/40 hover:bg-white/[0.06]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] text-slate-300">
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      广告位 0{slot}
                    </p>
                    <p className="mt-0.5 truncate font-mono-tabular text-[11px] text-slate-400">
                      图片广告 · 280 × 76 px
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-slate-400">
                    AD {slot}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* 玻璃态影片详情信息面板 + 右侧同款图片广告位 */}
      <div className="mt-8 flex flex-col gap-6 lg:flex-row lg:items-stretch">
        <section className="glass-panel grid min-w-0 flex-1 grid-cols-1 gap-8 rounded-2xl p-6 sm:p-8 md:grid-cols-12">
        <div className="md:col-span-4 lg:col-span-3">
          <div className="aspect-[3/4] w-full max-w-[280px] overflow-hidden rounded-xl border border-white/18 bg-black/30 shadow-[0_12px_32px_rgba(0,0,0,0.4)]">
            <PosterImage
              src={item.vod_pic}
              alt={item.vod_name}
              title={item.vod_name}
              priority
            />
          </div>
        </div>

        <div className="md:col-span-8 lg:col-span-9">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {item.vod_name}
            </h2>
            {score && (
              <span className="font-mono-tabular text-base font-semibold text-amber-300">
                ★ {score}
              </span>
            )}
          </div>

          {item.vod_sub && (
            <p className="mt-1.5 text-sm text-slate-300">
              <span className="text-slate-400">{ZH.detail.altTitles}：</span>
              {item.vod_sub}
            </p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-y border-white/12 py-5 text-sm sm:grid-cols-3 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.genre}</dt>
              <dd className="mt-1 font-medium text-white">
                {genres.length > 0 ? genres.join(' · ') : item.type_name || ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.region}</dt>
              <dd className="mt-1 font-medium text-white">
                {item.vod_area || ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.language}</dt>
              <dd className="mt-1 font-medium text-white">
                {item.vod_lang || ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.releaseDate}</dt>
              <dd className="mt-1 font-medium text-white font-mono-tabular">
                {item.vod_pubdate || item.vod_year || ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.status}</dt>
              <dd className="mt-1 font-medium text-white">
                {item.vod_remarks || item.vod_state || ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.totalEpisodes}</dt>
              <dd className="mt-1 font-medium text-white font-mono-tabular">
                {item.vod_total && item.vod_total > 0
                  ? item.vod_total
                  : activeSource?.episodes.length || 1}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.rating}</dt>
              <dd className="mt-1 font-medium text-white font-mono-tabular">
                {score ? `${score} / 10` : ZH.detail.noInfo}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">{ZH.detail.updatedAt}</dt>
              <dd className="mt-1 font-medium text-white font-mono-tabular">
                {item.vod_time ? item.vod_time.slice(0, 10) : ZH.detail.noInfo}
              </dd>
            </div>
          </dl>

          <div className="mt-5 space-y-2.5 text-sm">
            <div>
              <span className="text-slate-400">{ZH.detail.director}：</span>
              <span className="text-slate-100">
                {directors.length > 0 ? directors.join('，') : ZH.detail.noInfo}
              </span>
            </div>
            <div>
              <span className="text-slate-400">{ZH.detail.cast}：</span>
              <span className="leading-relaxed text-slate-100">
                {actors.length > 0 ? actors.join('，') : ZH.detail.noInfo}
              </span>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold text-white">{ZH.detail.synopsis}</h3>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-slate-200/90 max-w-3xl">
              {synopsis}
            </p>
          </div>
        </div>
        </section>

        {/* 右侧竖线分隔：同款图片广告位 */}
        <aside
          aria-label={ZH.detail.adSlotLabel}
          className="flex w-full shrink-0 flex-col border-t border-white/15 pt-5 lg:w-[300px] lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0 xl:w-[320px]"
        >
          <div className="glass-panel flex flex-1 flex-col rounded-2xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[13px] font-bold tracking-wide bg-gradient-to-r from-white via-[#FF8AB4] to-white bg-clip-text text-transparent animate-pulse drop-shadow-[0_0_12px_rgba(255,40,110,0.9)]">
                WhatsApp ID : joybox
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">AD</span>
            </div>

            <div className="flex flex-1 flex-col gap-3">
              {[1, 2, 3].map((slot) => (
                <div
                  key={slot}
                  className="flex min-h-[104px] flex-1 items-center justify-between gap-3 rounded-xl border border-dashed border-white/25 bg-white/[0.03] px-4 py-3 transition-colors hover:border-white/40 hover:bg-white/[0.06]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-slate-300">
                    <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-white">
                      广告位 0{slot}
                    </p>
                    <p className="mt-1 truncate font-mono-tabular text-[11px] text-slate-400">
                      图片广告 · 280 × 120 px
                    </p>
                  </div>
                  <span className="shrink-0 font-mono-tabular text-[11px] text-slate-400">
                    AD {slot}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
