import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'kinoatlas.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    preferred_lang TEXT NOT NULL DEFAULT 'zh-CN',
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
  CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS vod_items (
    vod_id INTEGER PRIMARY KEY,
    type_id INTEGER NOT NULL,
    type_name TEXT NOT NULL DEFAULT '',
    vod_name TEXT NOT NULL,
    vod_sub TEXT NOT NULL DEFAULT '',
    vod_pic TEXT NOT NULL DEFAULT '',
    vod_area TEXT NOT NULL DEFAULT '',
    vod_lang TEXT NOT NULL DEFAULT '',
    vod_year TEXT NOT NULL DEFAULT '',
    vod_remarks TEXT NOT NULL DEFAULT '',
    vod_score TEXT NOT NULL DEFAULT '',
    vod_douban_score TEXT NOT NULL DEFAULT '',
    vod_director TEXT NOT NULL DEFAULT '',
    vod_actor TEXT NOT NULL DEFAULT '',
    vod_class TEXT NOT NULL DEFAULT '',
    vod_content TEXT NOT NULL DEFAULT '',
    vod_play_from TEXT NOT NULL DEFAULT '',
    vod_play_url TEXT NOT NULL DEFAULT '',
    vod_time TEXT NOT NULL DEFAULT '',
    raw_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_vod_name ON vod_items(vod_name);
  CREATE INDEX IF NOT EXISTS idx_vod_type_id ON vod_items(type_id);

  CREATE TABLE IF NOT EXISTS user_favorites (
    user_id INTEGER NOT NULL,
    vod_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, vod_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vod_id) REFERENCES vod_items(vod_id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_favorites_user_time ON user_favorites(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS user_watch_later (
    user_id INTEGER NOT NULL,
    vod_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, vod_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vod_id) REFERENCES vod_items(vod_id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_watch_later_user_time ON user_watch_later(user_id, created_at DESC);

  CREATE TABLE IF NOT EXISTS user_watch_history (
    user_id INTEGER NOT NULL,
    vod_id INTEGER NOT NULL,
    episode_index INTEGER NOT NULL DEFAULT 0,
    episode_label TEXT NOT NULL DEFAULT '',
    progress_seconds REAL NOT NULL DEFAULT 0,
    watched_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, vod_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (vod_id) REFERENCES vod_items(vod_id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_history_user_time ON user_watch_history(user_id, watched_at DESC);
`);

export interface DbUser {
  id: number;
  username: string;
  email: string;
  created_at: number;
}

export interface StoredVodRecord {
  vod_id: number;
  type_id: number;
  type_name: string;
  vod_name: string;
  vod_sub?: string;
  vod_pic?: string;
  vod_area?: string;
  vod_lang?: string;
  vod_year?: string;
  vod_remarks?: string;
  vod_score?: string;
  vod_douban_score?: string;
  vod_director?: string;
  vod_actor?: string;
  vod_class?: string;
  vod_content?: string;
  vod_play_from?: string;
  vod_play_url?: string;
  vod_time?: string;
  [key: string]: unknown;
}

const SESSION_TTL_MS = 14 * 24 * 60 * 60 * 1000;

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createUserAccount(
  username: string,
  email: string,
  password: string
): { user: DbUser; token: string } {
  const now = Date.now();
  const passwordHash = hashPassword(password);

  const insertStmt = db.prepare(`
    INSERT INTO users (username, email, password_hash, preferred_lang, created_at)
    VALUES (?, ?, ?, 'zh-CN', ?)
  `);
  const result = insertStmt.run(username, email.toLowerCase(), passwordHash, now);
  const userId = Number(result.lastInsertRowid);

  const user = getUserById(userId);
  if (!user) {
    throw new Error('Failed to load created user');
  }

  const token = issueSession(userId);
  return { user, token };
}

export function authenticateUser(
  identifier: string,
  password: string
): { user: DbUser; token: string } | null {
  const normalized = identifier.trim();
  const row = db
    .prepare(
      `SELECT id, username, email, password_hash, created_at
       FROM users
       WHERE lower(email) = lower(?) OR lower(username) = lower(?)
       LIMIT 1`
    )
    .get(normalized, normalized) as
    | (DbUser & { password_hash: string })
    | undefined;

  if (!row) {
    return null;
  }

  if (!verifyPassword(password, row.password_hash)) {
    return null;
  }

  const token = issueSession(row.id);
  return {
    user: {
      id: row.id,
      username: row.username,
      email: row.email,
      created_at: row.created_at,
    },
    token,
  };
}

export function issueSession(userId: number): string {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(now);
  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`
  ).run(tokenHash, userId, expiresAt, now);

  return token;
}

export function getUserBySessionToken(token: string): DbUser | null {
  const tokenHash = hashSessionToken(token);
  const now = Date.now();

  const row = db
    .prepare(
      `SELECT u.id, u.username, u.email, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ?
       LIMIT 1`
    )
    .get(tokenHash) as (DbUser & { expires_at: number }) | undefined;

  if (!row) {
    return null;
  }
  if (row.expires_at < now) {
    db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    email: row.email,
    created_at: row.created_at,
  };
}

export function revokeSessionToken(token: string): void {
  const tokenHash = hashSessionToken(token);
  db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).run(tokenHash);
}

export function getUserById(userId: number): DbUser | null {
  const row = db
    .prepare(`SELECT id, username, email, created_at FROM users WHERE id = ? LIMIT 1`)
    .get(userId) as DbUser | undefined;
  return row ?? null;
}

export function upsertVodItem(vod: StoredVodRecord): void {
  const now = Date.now();
  const rawJson = JSON.stringify(vod);
  db.prepare(
    `INSERT INTO vod_items (
      vod_id, type_id, type_name, vod_name, vod_sub, vod_pic, vod_area,
      vod_lang, vod_year, vod_remarks, vod_score, vod_douban_score,
      vod_director, vod_actor, vod_class, vod_content, vod_play_from,
      vod_play_url, vod_time, raw_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(vod_id) DO UPDATE SET
      type_id = excluded.type_id,
      type_name = excluded.type_name,
      vod_name = excluded.vod_name,
      vod_sub = excluded.vod_sub,
      vod_pic = excluded.vod_pic,
      vod_area = excluded.vod_area,
      vod_lang = excluded.vod_lang,
      vod_year = excluded.vod_year,
      vod_remarks = excluded.vod_remarks,
      vod_score = excluded.vod_score,
      vod_douban_score = excluded.vod_douban_score,
      vod_director = excluded.vod_director,
      vod_actor = excluded.vod_actor,
      vod_class = excluded.vod_class,
      vod_content = excluded.vod_content,
      vod_play_from = excluded.vod_play_from,
      vod_play_url = excluded.vod_play_url,
      vod_time = excluded.vod_time,
      raw_json = excluded.raw_json,
      updated_at = excluded.updated_at`
  ).run(
    Number(vod.vod_id),
    Number(vod.type_id) || 0,
    String(vod.type_name ?? ''),
    String(vod.vod_name ?? ''),
    String(vod.vod_sub ?? ''),
    String(vod.vod_pic ?? ''),
    String(vod.vod_area ?? ''),
    String(vod.vod_lang ?? ''),
    String(vod.vod_year ?? ''),
    String(vod.vod_remarks ?? ''),
    String(vod.vod_score ?? ''),
    String(vod.vod_douban_score ?? ''),
    String(vod.vod_director ?? ''),
    String(vod.vod_actor ?? ''),
    String(vod.vod_class ?? ''),
    String(vod.vod_content ?? ''),
    String(vod.vod_play_from ?? ''),
    String(vod.vod_play_url ?? ''),
    String(vod.vod_time ?? ''),
    rawJson,
    now
  );
}

export function upsertVodBatch(items: StoredVodRecord[]): void {
  if (items.length === 0) return;
  db.exec('BEGIN');
  try {
    for (const item of items) {
      if (item && typeof item.vod_id === 'number' && typeof item.vod_name === 'string') {
        upsertVodItem(item);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function searchLocalVodItems(
  query: string,
  limit = 40
): StoredVodRecord[] {
  const cleaned = query.trim();
  if (!cleaned) return [];

  const pattern = `%${cleaned}%`;
  const compact = `%${cleaned.replace(/[·•\s\-_:：]+/g, '')}%`;

  const rows = db
    .prepare(
      `SELECT raw_json
       FROM vod_items
       WHERE vod_name LIKE ?
          OR replace(replace(vod_name, '·', ''), ' ', '') LIKE ?
          OR vod_sub LIKE ?
          OR vod_actor LIKE ?
          OR vod_director LIKE ?
          OR vod_class LIKE ?
          OR vod_area LIKE ?
       ORDER BY vod_time DESC
       LIMIT ?`
    )
    .all(pattern, compact, pattern, pattern, pattern, pattern, pattern, limit) as Array<{
    raw_json: string;
  }>;

  return rows.map((r) => JSON.parse(r.raw_json) as StoredVodRecord);
}

export function getTopRatedVodItems(limit = 14): StoredVodRecord[] {
  const rows = db
    .prepare(
      `SELECT raw_json
       FROM vod_items
       WHERE vod_pic != ''
         AND (CAST(vod_douban_score AS REAL) >= 7.0 OR CAST(vod_score AS REAL) >= 7.0)
       ORDER BY MAX(CAST(vod_douban_score AS REAL), CAST(vod_score AS REAL)) DESC, vod_time DESC
       LIMIT ?`
    )
    .all(limit) as Array<{ raw_json: string }>;

  return rows.map((r) => JSON.parse(r.raw_json) as StoredVodRecord);
}

export function getUserFavorites(userId: number): StoredVodRecord[] {
  const rows = db
    .prepare(
      `SELECT v.raw_json
       FROM user_favorites f
       JOIN vod_items v ON v.vod_id = f.vod_id
       WHERE f.user_id = ?
       ORDER BY f.created_at DESC`
    )
    .all(userId) as Array<{ raw_json: string }>;

  return rows.map((r) => JSON.parse(r.raw_json) as StoredVodRecord);
}

export function addFavorite(userId: number, vod: StoredVodRecord): void {
  upsertVodItem(vod);
  db.prepare(
    `INSERT INTO user_favorites (user_id, vod_id, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, vod_id) DO UPDATE SET created_at = excluded.created_at`
  ).run(userId, Number(vod.vod_id), Date.now());
}

export function removeFavorite(userId: number, vodId: number): void {
  db.prepare(`DELETE FROM user_favorites WHERE user_id = ? AND vod_id = ?`).run(
    userId,
    vodId
  );
}

export function getUserWatchLater(userId: number): StoredVodRecord[] {
  const rows = db
    .prepare(
      `SELECT v.raw_json
       FROM user_watch_later w
       JOIN vod_items v ON v.vod_id = w.vod_id
       WHERE w.user_id = ?
       ORDER BY w.created_at DESC`
    )
    .all(userId) as Array<{ raw_json: string }>;

  return rows.map((r) => JSON.parse(r.raw_json) as StoredVodRecord);
}

export function addWatchLater(userId: number, vod: StoredVodRecord): void {
  upsertVodItem(vod);
  db.prepare(
    `INSERT INTO user_watch_later (user_id, vod_id, created_at)
     VALUES (?, ?, ?)
     ON CONFLICT(user_id, vod_id) DO UPDATE SET created_at = excluded.created_at`
  ).run(userId, Number(vod.vod_id), Date.now());
}

export function removeWatchLater(userId: number, vodId: number): void {
  db.prepare(`DELETE FROM user_watch_later WHERE user_id = ? AND vod_id = ?`).run(
    userId,
    vodId
  );
}

export interface WatchHistoryRow {
  vod: StoredVodRecord;
  episodeIndex: number;
  episodeLabel: string;
  progressSeconds: number;
  watchedAt: number;
}

export function getUserWatchHistory(userId: number): WatchHistoryRow[] {
  const rows = db
    .prepare(
      `SELECT v.raw_json, h.episode_index, h.episode_label, h.progress_seconds, h.watched_at
       FROM user_watch_history h
       JOIN vod_items v ON v.vod_id = h.vod_id
       WHERE h.user_id = ?
       ORDER BY h.watched_at DESC
       LIMIT 50`
    )
    .all(userId) as Array<{
    raw_json: string;
    episode_index: number;
    episode_label: string;
    progress_seconds: number;
    watched_at: number;
  }>;

  return rows.map((r) => ({
    vod: JSON.parse(r.raw_json) as StoredVodRecord,
    episodeIndex: r.episode_index,
    episodeLabel: r.episode_label,
    progressSeconds: r.progress_seconds,
    watchedAt: r.watched_at,
  }));
}

export function upsertWatchHistory(
  userId: number,
  vod: StoredVodRecord,
  episodeIndex: number,
  episodeLabel: string,
  progressSeconds = 0
): void {
  upsertVodItem(vod);
  db.prepare(
    `INSERT INTO user_watch_history (
      user_id, vod_id, episode_index, episode_label, progress_seconds, watched_at
    ) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id, vod_id) DO UPDATE SET
      episode_index = excluded.episode_index,
      episode_label = excluded.episode_label,
      progress_seconds = excluded.progress_seconds,
      watched_at = excluded.watched_at`
  ).run(userId, Number(vod.vod_id), episodeIndex, episodeLabel, progressSeconds, Date.now());
}

export function deleteWatchHistoryItem(userId: number, vodId: number): void {
  db.prepare(`DELETE FROM user_watch_history WHERE user_id = ? AND vod_id = ?`).run(
    userId,
    vodId
  );
}

export function clearUserWatchHistory(userId: number): void {
  db.prepare(`DELETE FROM user_watch_history WHERE user_id = ?`).run(userId);
}
