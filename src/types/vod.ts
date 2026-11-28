export interface UserProfile {
  id: number;
  username: string;
  email: string;
  created_at: number;
}

export interface VodCategory {
  type_id: number;
  type_pid: number;
  type_name: string;
}

export interface VodItem {
  vod_id: number;
  type_id: number;
  type_id_1?: number;
  type_name: string;
  vod_name: string;
  vod_sub?: string;
  vod_en?: string;
  vod_letter?: string;
  vod_class?: string;
  vod_pic: string;
  vod_pic_thumb?: string;
  vod_pic_slide?: string;
  vod_actor?: string;
  vod_director?: string;
  vod_writer?: string;
  vod_blurb?: string;
  vod_remarks?: string;
  vod_pubdate?: string;
  vod_total?: number;
  vod_serial?: string;
  vod_area?: string;
  vod_lang?: string;
  vod_year?: string;
  vod_state?: string;
  vod_duration?: string;
  vod_score?: string;
  vod_douban_id?: number;
  vod_douban_score?: string;
  vod_time?: string;
  vod_content?: string;
  vod_play_from?: string;
  vod_play_url?: string;
}

export interface VodApiResponse {
  code: number;
  msg: string;
  page: number;
  pagecount: number;
  limit: number;
  total: number;
  list: VodItem[];
}

export interface VodEpisode {
  index: number;
  label: string;
  url: string;
}

export interface PlaySource {
  id: string;
  name: string;
  kind: 'hls' | 'embed';
  episodes: VodEpisode[];
}

export interface WatchHistoryEntry {
  vod: VodItem;
  episodeIndex: number;
  episodeLabel: string;
  progressSeconds?: number;
  watchedAt: number;
}
