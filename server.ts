import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  addFavorite,
  addWatchLater,
  authenticateUser,
  clearUserWatchHistory,
  createUserAccount,
  deleteWatchHistoryItem,
  getTopRatedVodItems,
  getUserBySessionToken,
  getUserFavorites,
  getUserWatchHistory,
  getUserWatchLater,
  removeFavorite,
  removeWatchLater,
  revokeSessionToken,
  searchLocalVodItems,
  upsertVodBatch,
  upsertWatchHistory,
  type DbUser,
  type StoredVodRecord,
} from './src/server/db.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPSTREAM_VOD_API = 'https://api.ffzyapi.com/api.php/provide/vod';
const BLOCKED_CATEGORY_IDS = new Set([34]);
const REQUEST_TIMEOUT_MS = 12000;

interface AuthenticatedRequest extends Request {
  authUser?: DbUser;
  authToken?: string;
}

interface CachedCategories {
  data: Array<{ type_id: number; type_pid: number; type_name: string }>;
  expiresAt: number;
}

interface CachedTrending {
  data: StoredVodRecord[];
  expiresAt: number;
}

const TOP_RATED_VOD_IDS = '11390,12156,34056,12139,5497,4916,27688,1787,3847,23260,27658,39030,31137,12048';

let categoryCache: CachedCategories | null = null;
let trendingCache: CachedTrending | null = null;

function parsePositiveInt(raw: unknown, min: number, max: number): number | null {
  if (typeof raw !== 'string' || !/^\d+$/.test(raw.trim())) {
    return null;
  }
  const num = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(num) || num < min || num > max) {
    return null;
  }
  return num;
}

function parseIdsParam(raw: unknown): string | null {
  if (typeof raw !== 'string') {
    return null;
  }
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^\d+$/.test(s))
    .slice(0, 20);
  return parts.length > 0 ? parts.join(',') : null;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+([A-Za-z0-9_-]{32,128})$/i.exec(header.trim());
  return match ? match[1] : null;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: '请先登录后再进行此操作。' });
    return;
  }
  const user = getUserBySessionToken(token);
  if (!user) {
    res.status(401).json({ error: '登录状态已过期，请重新登录。' });
    return;
  }
  req.authUser = user;
  req.authToken = token;
  next();
}

function isValidVodPayload(vod: unknown): vod is StoredVodRecord {
  return (
    typeof vod === 'object' &&
    vod !== null &&
    typeof (vod as Record<string, unknown>).vod_id === 'number' &&
    Number.isFinite((vod as Record<string, unknown>).vod_id) &&
    typeof (vod as Record<string, unknown>).vod_name === 'string'
  );
}

async function fetchUpstreamVod(params: URLSearchParams): Promise<Record<string, unknown>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const targetUrl = `${UPSTREAM_VOD_API}?${params.toString()}`;
    const response = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'KinoAtlas-VOD-Client/1.0',
      },
    });

    if (!response.ok) {
      throw new Error(`Upstream API returned status ${response.status}`);
    }

    const json = (await response.json()) as Record<string, unknown>;
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function filterAllowedItems(rawList: unknown): StoredVodRecord[] {
  if (!Array.isArray(rawList)) return [];
  return rawList.filter((item): item is StoredVodRecord => {
    if (typeof item !== 'object' || item === null) return false;
    const typeId = (item as Record<string, unknown>).type_id;
    return typeof typeId !== 'number' || !BLOCKED_CATEGORY_IDS.has(typeId);
  });
}

function normalizeForMatch(text: string): string {
  return text.toLowerCase().replace(/[·•\s\-_:：,，.。!！?？()（）【】]+/g, '');
}

async function startServer(): Promise<void> {
  const app = express();
  const PORT = 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  // --- SQLite 用户认证接口 ---

  app.post('/api/auth/register', (req: Request, res: Response) => {
    try {
      const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (username.length < 2 || username.length > 32) {
        res.status(400).json({ error: '用户名长度需在 2 至 32 个字符之间。' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
        res.status(400).json({ error: '请输入有效的电子邮箱地址。' });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({ error: '密码长度至少需要 6 个字符。' });
        return;
      }

      const { user, token } = createUserAccount(username, email, password);
      res.status(201).json({ user, token });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('UNIQUE constraint failed')) {
        res.status(409).json({ error: '该用户名或邮箱已被注册。' });
        return;
      }
      console.error('Registration error:', error);
      res.status(500).json({ error: '注册失败，请稍后重试。' });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    try {
      const identifier =
        typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!identifier || !password) {
        res.status(400).json({ error: '请输入用户名/邮箱和密码。' });
        return;
      }

      const result = authenticateUser(identifier, password);
      if (!result) {
        res.status(401).json({ error: '账号或密码不正确。' });
        return;
      }

      res.json(result);
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: '登录失败，请稍后重试。' });
    }
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      revokeSessionToken(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  // --- SQLite 用户片单与观看记录接口 ---

  app.get('/api/library', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const userId = req.authUser!.id;
    res.json({
      favorites: getUserFavorites(userId),
      watchLater: getUserWatchLater(userId),
      history: getUserWatchHistory(userId),
    });
  });

  app.post('/api/library/favorites/:vodId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vodId = parsePositiveInt(req.params.vodId, 1, 999999999);
    const vod = req.body?.vod;
    if (!vodId || !isValidVodPayload(vod) || vod.vod_id !== vodId) {
      res.status(400).json({ error: '影片数据格式无效。' });
      return;
    }
    addFavorite(req.authUser!.id, vod);
    res.json({ ok: true });
  });

  app.delete('/api/library/favorites/:vodId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vodId = parsePositiveInt(req.params.vodId, 1, 999999999);
    if (!vodId) {
      res.status(400).json({ error: '无效的影片编号。' });
      return;
    }
    removeFavorite(req.authUser!.id, vodId);
    res.json({ ok: true });
  });

  app.post('/api/library/watch-later/:vodId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vodId = parsePositiveInt(req.params.vodId, 1, 999999999);
    const vod = req.body?.vod;
    if (!vodId || !isValidVodPayload(vod) || vod.vod_id !== vodId) {
      res.status(400).json({ error: '影片数据格式无效。' });
      return;
    }
    addWatchLater(req.authUser!.id, vod);
    res.json({ ok: true });
  });

  app.delete('/api/library/watch-later/:vodId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vodId = parsePositiveInt(req.params.vodId, 1, 999999999);
    if (!vodId) {
      res.status(400).json({ error: '无效的影片编号。' });
      return;
    }
    removeWatchLater(req.authUser!.id, vodId);
    res.json({ ok: true });
  });

  app.post('/api/library/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vod = req.body?.vod;
    const episodeIndex =
      typeof req.body?.episodeIndex === 'number' && Number.isFinite(req.body.episodeIndex)
        ? Math.max(0, Math.floor(req.body.episodeIndex))
        : 0;
    const episodeLabel =
      typeof req.body?.episodeLabel === 'string'
        ? req.body.episodeLabel.trim().slice(0, 80)
        : '';
    const progressSeconds =
      typeof req.body?.progressSeconds === 'number' && Number.isFinite(req.body.progressSeconds)
        ? Math.max(0, req.body.progressSeconds)
        : 0;

    if (!isValidVodPayload(vod)) {
      res.status(400).json({ error: '影片数据格式无效。' });
      return;
    }

    upsertWatchHistory(
      req.authUser!.id,
      vod,
      episodeIndex,
      episodeLabel,
      progressSeconds
    );
    res.json({ ok: true });
  });

  app.delete('/api/library/history/:vodId', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const vodId = parsePositiveInt(req.params.vodId, 1, 999999999);
    if (!vodId) {
      res.status(400).json({ error: '无效的影片编号。' });
      return;
    }
    deleteWatchHistoryItem(req.authUser!.id, vodId);
    res.json({ ok: true });
  });

  app.delete('/api/library/history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    clearUserWatchHistory(req.authUser!.id);
    res.json({ ok: true });
  });

  // --- 分类与影视搜索接口（上游 ffzyapi + SQLite 混合检索） ---

  app.get('/api/categories', async (_req, res) => {
    try {
      const now = Date.now();
      if (categoryCache && categoryCache.expiresAt > now) {
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.json({ code: 1, categories: categoryCache.data });
        return;
      }

      const params = new URLSearchParams({ ac: 'list', pg: '1' });
      const data = await fetchUpstreamVod(params);
      const rawClasses = Array.isArray(data.class) ? data.class : [];

      const sanitized = rawClasses
        .filter((item): item is { type_id: number; type_pid: number; type_name: string } => {
          return (
            typeof item === 'object' &&
            item !== null &&
            typeof (item as Record<string, unknown>).type_id === 'number' &&
            typeof (item as Record<string, unknown>).type_name === 'string' &&
            !BLOCKED_CATEGORY_IDS.has((item as Record<string, unknown>).type_id as number)
          );
        })
        .map((item) => ({
          type_id: item.type_id,
          type_pid: typeof item.type_pid === 'number' ? item.type_pid : 0,
          type_name: item.type_name,
        }));

      categoryCache = {
        data: sanitized,
        expiresAt: now + 60 * 60 * 1000,
      };

      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({ code: 1, categories: sanitized });
    } catch (error) {
      console.error('Failed to load VOD categories:', error);
      res.status(502).json({
        code: 0,
        error: '无法获取影片分类列表。',
      });
    }
  });

  app.get('/api/trending', async (_req, res) => {
    try {
      const now = Date.now();
      if (trendingCache && trendingCache.expiresAt > now) {
        res.setHeader('Cache-Control', 'public, max-age=300');
        res.json({ code: 1, list: trendingCache.data });
        return;
      }

      const params = new URLSearchParams({
        ac: 'detail',
        ids: TOP_RATED_VOD_IDS,
      });

      const data = await fetchUpstreamVod(params);
      const list = filterAllowedItems(data.list)
        .filter((item) => Boolean(item.vod_pic))
        .sort((a, b) => {
          const scoreA = Math.max(
            Number.parseFloat(String(a.vod_douban_score ?? '0')) || 0,
            Number.parseFloat(String(a.vod_score ?? '0')) || 0
          );
          const scoreB = Math.max(
            Number.parseFloat(String(b.vod_douban_score ?? '0')) || 0,
            Number.parseFloat(String(b.vod_score ?? '0')) || 0
          );
          return scoreB - scoreA;
        });

      if (list.length > 0) {
        try {
          upsertVodBatch(list);
        } catch (dbErr) {
          console.error('SQLite trending cache warning:', dbErr);
        }
        trendingCache = {
          data: list,
          expiresAt: now + 60 * 60 * 1000,
        };
      }

      const resultList = list.length > 0 ? list : getTopRatedVodItems(14);
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json({ code: 1, list: resultList });
    } catch (error) {
      console.error('Failed to load trending top-rated films:', error);
      try {
        const fallback = getTopRatedVodItems(14);
        if (fallback.length > 0) {
          res.json({ code: 1, list: fallback });
          return;
        }
      } catch {
        // ignore
      }
      res.status(502).json({
        code: 0,
        error: '暂时无法获取高分热映片单。',
      });
    }
  });

  app.get('/api/vod', async (req, res) => {
    try {
      const rawAc = typeof req.query.ac === 'string' ? req.query.ac.trim() : 'detail';
      const ac = rawAc === 'list' || rawAc === 'detail' ? rawAc : 'detail';

      const pg = parsePositiveInt(req.query.pg, 1, 5000) ?? 1;
      const t = parsePositiveInt(req.query.t, 1, 999);
      const h = parsePositiveInt(req.query.h, 1, 720);
      const ids = parseIdsParam(req.query.ids);
      const wdRaw = typeof req.query.wd === 'string' ? req.query.wd.trim().slice(0, 100) : '';
      const areaRaw = typeof req.query.area === 'string' ? req.query.area.trim().slice(0, 30) : '';
      const classRaw = typeof req.query.class === 'string' ? req.query.class.trim().slice(0, 30) : '';

      if (t !== null && BLOCKED_CATEGORY_IDS.has(t)) {
        res.status(400).json({ code: 0, error: '该分类暂不可用。' });
        return;
      }

      const params = new URLSearchParams();
      params.set('ac', ac);
      params.set('pg', String(pg));
      if (t !== null) {
        params.set('t', String(t));
      }
      if (wdRaw.length > 0) {
        params.set('wd', wdRaw);
      }
      if (areaRaw.length > 0) {
        params.set('area', areaRaw);
      }
      if (classRaw.length > 0) {
        params.set('class', classRaw);
      }
      if (ids !== null) {
        params.set('ids', ids);
      }
      if (h !== null) {
        params.set('h', String(h));
      }

      const data = await fetchUpstreamVod(params);
      let filteredList = filterAllowedItems(data.list);
      let effectivePageCount = Number(data.pagecount) || 1;
      let effectiveTotal = Number(data.total) || filteredList.length;

      // 当关键词包含空格、标点或较长片名且上游精准匹配为空时，智能拆词回退检索并合并本地 SQLite 演员/导演/别名索引
      if (wdRaw.length > 0 && pg === 1) {
        if (filteredList.length === 0) {
          const compactQuery = normalizeForMatch(wdRaw);
          const candidateTokens = Array.from(
            new Set(
              [
                wdRaw.split(/[·•\s\-_:：]+/)[0],
                wdRaw.length >= 4 ? wdRaw.slice(0, 2) : '',
              ].filter((tok) => tok && tok.length >= 2 && tok !== wdRaw)
            )
          );

          for (const token of candidateTokens) {
            const fallbackParams = new URLSearchParams();
            fallbackParams.set('ac', 'detail');
            fallbackParams.set('pg', '1');
            fallbackParams.set('wd', token);
            if (t !== null) fallbackParams.set('t', String(t));
            if (areaRaw.length > 0) fallbackParams.set('area', areaRaw);
            if (classRaw.length > 0) fallbackParams.set('class', classRaw);

            const fallbackData = await fetchUpstreamVod(fallbackParams);
            const fallbackItems = filterAllowedItems(fallbackData.list);
            if (fallbackItems.length > 0) {
              // 优先保留包含完整无标点关键词的结果
              const strictMatches = fallbackItems.filter((item) => {
                const hay = normalizeForMatch(
                  `${item.vod_name} ${item.vod_sub ?? ''} ${item.vod_actor ?? ''} ${item.vod_director ?? ''}`
                );
                return hay.includes(compactQuery);
              });
              filteredList = strictMatches.length > 0 ? strictMatches : fallbackItems;
              effectiveTotal = filteredList.length;
              effectivePageCount = 1;
              break;
            }
          }
        }

        // 合并本地 SQLite 多字段搜索结果（支持搜索已缓存影片的主演、导演、别名）
        try {
          const localMatches = searchLocalVodItems(wdRaw, 20).filter(
            (item) =>
              (t === null || item.type_id === t || item.type_id_1 === t) &&
              (!areaRaw || (item.vod_area || '').includes(areaRaw)) &&
              (!classRaw || (item.vod_class || '').includes(classRaw))
          );
          if (localMatches.length > 0) {
            const seenIds = new Set(filteredList.map((v) => v.vod_id));
            const extra = localMatches.filter((v) => !seenIds.has(v.vod_id));
            if (extra.length > 0) {
              filteredList = [...filteredList, ...extra];
              effectiveTotal = Math.max(effectiveTotal, filteredList.length);
            }
          }
        } catch (dbSearchErr) {
          console.error('SQLite local search warning:', dbSearchErr);
        }
      }

      // 将详情结果缓存进 SQLite 以便后续快速检索与收藏关联
      if (ac === 'detail' && filteredList.length > 0) {
        try {
          upsertVodBatch(filteredList);
        } catch (dbErr) {
          console.error('SQLite vod_items cache warning:', dbErr);
        }
      }

      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({
        code: data.code ?? 1,
        msg: typeof data.msg === 'string' ? data.msg : 'ok',
        page: Number(data.page) || pg,
        pagecount: effectivePageCount,
        limit: Number(data.limit) || 20,
        total: effectiveTotal,
        list: filteredList,
      });
    } catch (error) {
      console.error('VOD proxy request failed:', error);
      res.status(502).json({
        code: 0,
        error: '影视资源服务器响应超时，请稍后重试。',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`影图视界 KinoAtlas 服务已启动: http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
