import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AdPlacementKey,
  AdSetting,
  AdminActivity,
  AnalyticsOverview,
  ContentStatus,
  Episode,
  Genre,
  HomeCatalogData,
  IntegrationStatus,
  Movie,
  PaginatedResult,
  Season,
  Series,
  SiteSettings,
  UploadStatus,
  VideoVariant,
} from '../types/index.ts';
import { isR2Configured, resolvePublicMediaUrl } from './storage.ts';
import { seedDemoCatalog } from './seedDemo.ts';
import { slugify } from '../lib/validation.ts';
import { isAuthorizedAdminEmail } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function isSupabaseConfigured(): boolean {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return Boolean(url && serviceKey && url.startsWith('http'));
}

let supabaseAdminClient: SupabaseClient | null = null;
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!supabaseAdminClient) {
    const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
    supabaseAdminClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return supabaseAdminClient;
}

export function getIntegrationStatus(): IntegrationStatus {
  const supabase = isSupabaseConfigured();
  const r2 = isR2Configured();
  return {
    database: supabase ? 'supabase' : 'sqlite_local',
    storage: r2 ? 'cloudflare_r2' : 'local_disk',
    authMode: supabase ? 'supabase' : 'local_scrypt',
    r2PublicDomainConfigured: Boolean(process.env.R2_PUBLIC_DOMAIN?.trim()),
    supabaseConfigured: supabase,
    r2Configured: r2,
  };
}

// ==============================================================================
// SQLite Local Database Initialization
// ==============================================================================
const sqlite = new Database(path.join(DATA_DIR, 'movieflix.db'));
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

sqlite.exec(`
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
    password_hash TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS genres (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS movies (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    poster_key TEXT NOT NULL DEFAULT '',
    backdrop_key TEXT NOT NULL DEFAULT '',
    video_key TEXT NOT NULL DEFAULT '',
    hls_key TEXT NOT NULL DEFAULT '',
    video_variants TEXT NOT NULL DEFAULT '[]',
    torrent_key TEXT NOT NULL DEFAULT '',
    magnet_link TEXT NOT NULL DEFAULT '',
    torrent_size TEXT NOT NULL DEFAULT '',
    video_quality TEXT NOT NULL DEFAULT '1080p',
    trailer_youtube_url TEXT NOT NULL DEFAULT '',
    upload_status TEXT NOT NULL DEFAULT 'pending',
    release_year INTEGER NOT NULL,
    duration INTEGER NOT NULL DEFAULT 0,
    language TEXT NOT NULL DEFAULT 'English',
    country TEXT NOT NULL DEFAULT 'United States',
    director TEXT NOT NULL DEFAULT '',
    cast_list TEXT NOT NULL DEFAULT '',
    rating REAL NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS series (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    poster_key TEXT NOT NULL DEFAULT '',
    backdrop_key TEXT NOT NULL DEFAULT '',
    torrent_key TEXT NOT NULL DEFAULT '',
    magnet_link TEXT NOT NULL DEFAULT '',
    torrent_size TEXT NOT NULL DEFAULT '',
    trailer_youtube_url TEXT NOT NULL DEFAULT '',
    release_year INTEGER NOT NULL,
    language TEXT NOT NULL DEFAULT 'English',
    country TEXT NOT NULL DEFAULT 'United States',
    director TEXT NOT NULL DEFAULT '',
    cast_list TEXT NOT NULL DEFAULT '',
    rating REAL NOT NULL DEFAULT 0,
    is_featured INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS seasons (
    id TEXT PRIMARY KEY,
    series_id TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    season_number INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (series_id, season_number)
  );

  CREATE TABLE IF NOT EXISTS episodes (
    id TEXT PRIMARY KEY,
    series_id TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    season_id TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    episode_number INTEGER NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    duration INTEGER NOT NULL DEFAULT 0,
    thumbnail_key TEXT NOT NULL DEFAULT '',
    video_key TEXT NOT NULL DEFAULT '',
    hls_key TEXT NOT NULL DEFAULT '',
    video_variants TEXT NOT NULL DEFAULT '[]',
    torrent_key TEXT NOT NULL DEFAULT '',
    magnet_link TEXT NOT NULL DEFAULT '',
    torrent_size TEXT NOT NULL DEFAULT '',
    video_quality TEXT NOT NULL DEFAULT '1080p',
    trailer_youtube_url TEXT NOT NULL DEFAULT '',
    upload_status TEXT NOT NULL DEFAULT 'pending',
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (season_id, episode_number)
  );

  CREATE TABLE IF NOT EXISTS movie_genres (
    movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (movie_id, genre_id)
  );

  CREATE TABLE IF NOT EXISTS series_genres (
    series_id TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
    genre_id TEXT NOT NULL REFERENCES genres(id) ON DELETE CASCADE,
    PRIMARY KEY (series_id, genre_id)
  );

  CREATE TABLE IF NOT EXISTS movie_views (
    id TEXT PRIMARY KEY,
    movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
    session_id TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS episode_views (
    id TEXT PRIMARY KEY,
    episode_id TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
    viewed_at TEXT NOT NULL DEFAULT (datetime('now')),
    session_id TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS site_settings (
    id TEXT PRIMARY KEY,
    setting_key TEXT NOT NULL UNIQUE,
    setting_value TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ad_settings (
    id TEXT PRIMARY KEY,
    placement TEXT NOT NULL UNIQUE,
    ad_code TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 0,
    desktop_enabled INTEGER NOT NULL DEFAULT 1,
    mobile_enabled INTEGER NOT NULL DEFAULT 1,
    position TEXT NOT NULL DEFAULT 'standard',
    preview_mode INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS admin_activity (
    id TEXT PRIMARY KEY,
    admin_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    resource_type TEXT NOT NULL,
    resource_id TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_movies_status ON movies(status);
  CREATE INDEX IF NOT EXISTS idx_movies_slug ON movies(slug);
  CREATE INDEX IF NOT EXISTS idx_series_status ON series(status);
  CREATE INDEX IF NOT EXISTS idx_series_slug ON series(slug);
  CREATE INDEX IF NOT EXISTS idx_episodes_season ON episodes(season_id, episode_number);
  CREATE INDEX IF NOT EXISTS idx_movie_views_movie ON movie_views(movie_id, viewed_at);
  CREATE INDEX IF NOT EXISTS idx_episode_views_ep ON episode_views(episode_id, viewed_at);
`);

// Idempotent column migration for existing SQLite databases
function ensureColumn(table: string, column: string, definition: string) {
  const cols = sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('movies', 'torrent_key', "TEXT NOT NULL DEFAULT ''");
ensureColumn('movies', 'magnet_link', "TEXT NOT NULL DEFAULT ''");
ensureColumn('movies', 'torrent_size', "TEXT NOT NULL DEFAULT ''");
ensureColumn('movies', 'video_quality', "TEXT NOT NULL DEFAULT '1080p'");
ensureColumn('movies', 'trailer_youtube_url', "TEXT NOT NULL DEFAULT ''");

ensureColumn('series', 'torrent_key', "TEXT NOT NULL DEFAULT ''");
ensureColumn('series', 'magnet_link', "TEXT NOT NULL DEFAULT ''");
ensureColumn('series', 'torrent_size', "TEXT NOT NULL DEFAULT ''");
ensureColumn('series', 'trailer_youtube_url', "TEXT NOT NULL DEFAULT ''");

ensureColumn('episodes', 'torrent_key', "TEXT NOT NULL DEFAULT ''");
ensureColumn('episodes', 'magnet_link', "TEXT NOT NULL DEFAULT ''");
ensureColumn('episodes', 'torrent_size', "TEXT NOT NULL DEFAULT ''");
ensureColumn('episodes', 'video_quality', "TEXT NOT NULL DEFAULT '1080p'");
ensureColumn('episodes', 'trailer_youtube_url', "TEXT NOT NULL DEFAULT ''");

// Seed default genres, ad placements, and site settings
const DEFAULT_GENRES: Array<[string, string, string]> = [
  ['Action', 'action', 'High-stakes sequences, martial arts, and kinetic thrills.'],
  ['Adventure', 'adventure', 'Expeditions, quests, and uncharted horizons.'],
  ['Animation', 'animation', 'Hand-drawn, stop-motion, and computer-animated storytelling.'],
  ['Comedy', 'comedy', 'Sharp wit, character humor, and ensemble farce.'],
  ['Crime', 'crime', 'Heists, investigations, and underworld dramas.'],
  ['Documentary', 'documentary', 'Non-fiction cinema exploring real lives and events.'],
  ['Drama', 'drama', 'Character-driven narratives and emotional depth.'],
  ['Family', 'family', 'Stories crafted for audiences of all ages.'],
  ['Fantasy', 'fantasy', 'Mythic worlds, folklore, and speculative wonder.'],
  ['Horror', 'horror', 'Atmospheric dread, psychological terror, and suspense.'],
  ['Mystery', 'mystery', 'Enigmas, whodunits, and investigative puzzles.'],
  ['Romance', 'romance', 'Intimate relationships and heartfelt drama.'],
  ['Science Fiction', 'science-fiction', 'Speculative futures, technology, and cosmic voyages.'],
  ['Thriller', 'thriller', 'Relentless tension, espionage, and psychological stakes.'],
];

const insertGenreStmt = sqlite.prepare(
  'INSERT OR IGNORE INTO genres (id, name, slug, description) VALUES (?, ?, ?, ?)'
);
for (const [name, slug, description] of DEFAULT_GENRES) {
  insertGenreStmt.run(crypto.randomUUID(), name, slug, description);
}

const DEFAULT_AD_PLACEMENTS: Array<[AdPlacementKey, string]> = [
  ['homepage_top', 'above_fold'],
  ['homepage_between', 'in_feed'],
  ['homepage_bottom', 'bottom'],
  ['movie_details', 'details_banner'],
  ['above_player', 'trailer_top'],
  ['below_player', 'trailer_bottom'],
  ['desktop_sidebar', 'sidebar'],
  ['series_details', 'details_banner'],
  ['episode_watch', 'episode_list'],
  ['footer', 'footer'],
];

const insertAdStmt = sqlite.prepare(
  'INSERT OR IGNORE INTO ad_settings (id, placement, position) VALUES (?, ?, ?)'
);
for (const [placement, position] of DEFAULT_AD_PLACEMENTS) {
  insertAdStmt.run(crypto.randomUUID(), placement, position);
}

const DEFAULT_SITE_SETTINGS: Record<string, string> = {
  site_title: 'MovieFlix',
  site_description:
    'Browse movies and web series, watch official trailers from YouTube, and download verified torrent releases.',
  contact_email: 'legal@movieflix.example',
  footer_text:
    'MovieFlix provides YouTube trailers and authorized .torrent / magnet downloads. Full movies are not streamed on this website.',
  logo_url: '',
  favicon_url: '',
  social_twitter: '',
  social_youtube: '',
  social_instagram: '',
  seo_keywords: 'movie torrents, youtube trailers, web series torrents, torrent downloads',
};

const insertSettingStmt = sqlite.prepare(
  'INSERT OR IGNORE INTO site_settings (id, setting_key, setting_value) VALUES (?, ?, ?)'
);
for (const [k, v] of Object.entries(DEFAULT_SITE_SETTINGS)) {
  insertSettingStmt.run(crypto.randomUUID(), k, v);
}

seedDemoCatalog(sqlite);

function parseVariants(raw: unknown): VideoVariant[] {
  if (Array.isArray(raw)) return raw as VideoVariant[];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function hydrateMovie(row: any): Promise<Movie> {
  const isDraft = row.status !== 'published';
  const genres = sqlite
    .prepare(
      `SELECT g.* FROM genres g
       INNER JOIN movie_genres mg ON mg.genre_id = g.id
       WHERE mg.movie_id = ?
       ORDER BY g.name ASC`
    )
    .all(row.id) as Genre[];

  const viewCountRow = sqlite
    .prepare('SELECT COUNT(*) as cnt FROM movie_views WHERE movie_id = ?')
    .get(row.id) as { cnt: number };

  const torrentUrl = row.torrent_key
    ? isDraft
      ? await resolvePublicMediaUrl(row.torrent_key, { isPrivateDraft: true })
      : `/api/public/download/movie/${encodeURIComponent(row.slug)}`
    : '';

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description || '',
    poster_key: row.poster_key || '',
    backdrop_key: row.backdrop_key || '',
    video_key: row.video_key || '',
    hls_key: row.hls_key || '',
    video_variants: parseVariants(row.video_variants),
    torrent_key: row.torrent_key || '',
    magnet_link: row.magnet_link || '',
    torrent_size: row.torrent_size || '',
    video_quality: row.video_quality || '',
    trailer_youtube_url: row.trailer_youtube_url || '',
    upload_status: row.upload_status || 'pending',
    release_year: Number(row.release_year),
    duration: Number(row.duration || 0),
    language: row.language || 'English',
    country: row.country || '',
    director: row.director || '',
    cast: row.cast_list ?? row.cast ?? '',
    rating: Number(row.rating || 0),
    is_featured: Boolean(row.is_featured),
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    genres,
    views_count: Number(viewCountRow?.cnt || 0),
    poster_url: await resolvePublicMediaUrl(row.poster_key || '', { isPrivateDraft: isDraft }),
    backdrop_url: await resolvePublicMediaUrl(row.backdrop_key || '', { isPrivateDraft: isDraft }),
    torrent_url: torrentUrl,
  };
}

async function hydrateEpisode(row: any, seriesStatus?: string): Promise<Episode> {
  const isDraft = row.status !== 'published' || (seriesStatus && seriesStatus !== 'published');
  const viewCountRow = sqlite
    .prepare('SELECT COUNT(*) as cnt FROM episode_views WHERE episode_id = ?')
    .get(row.id) as { cnt: number };

  const torrentUrl = row.torrent_key
    ? isDraft
      ? await resolvePublicMediaUrl(row.torrent_key, { isPrivateDraft: true })
      : `/api/public/download/episode/${encodeURIComponent(row.id)}`
    : '';

  return {
    id: row.id,
    series_id: row.series_id,
    season_id: row.season_id,
    season_number: row.season_number !== undefined ? Number(row.season_number) : undefined,
    title: row.title,
    episode_number: Number(row.episode_number),
    description: row.description || '',
    duration: Number(row.duration || 0),
    thumbnail_key: row.thumbnail_key || '',
    video_key: row.video_key || '',
    hls_key: row.hls_key || '',
    video_variants: parseVariants(row.video_variants),
    torrent_key: row.torrent_key || '',
    magnet_link: row.magnet_link || '',
    torrent_size: row.torrent_size || '',
    video_quality: row.video_quality || '',
    trailer_youtube_url: row.trailer_youtube_url || '',
    upload_status: row.upload_status || 'pending',
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    views_count: Number(viewCountRow?.cnt || 0),
    thumbnail_url: await resolvePublicMediaUrl(row.thumbnail_key || '', {
      isPrivateDraft: Boolean(isDraft),
    }),
    torrent_url: torrentUrl,
  };
}

async function hydrateSeries(row: any, includeSeasons = false): Promise<Series> {
  const isDraft = row.status !== 'published';
  const genres = sqlite
    .prepare(
      `SELECT g.* FROM genres g
       INNER JOIN series_genres sg ON sg.genre_id = g.id
       WHERE sg.series_id = ?
       ORDER BY g.name ASC`
    )
    .all(row.id) as Genre[];

  const counts = sqlite
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM seasons WHERE series_id = ?) as seasons_count,
         (SELECT COUNT(*) FROM episodes WHERE series_id = ?) as episodes_count,
         (SELECT COUNT(*) FROM episode_views ev INNER JOIN episodes e ON e.id = ev.episode_id WHERE e.series_id = ?) as views_count`
    )
    .get(row.id, row.id, row.id) as {
    seasons_count: number;
    episodes_count: number;
    views_count: number;
  };

  let seasons: Season[] | undefined;
  if (includeSeasons) {
    const seasonRows = sqlite
      .prepare('SELECT * FROM seasons WHERE series_id = ? ORDER BY season_number ASC')
      .all(row.id) as any[];

    seasons = await Promise.all(
      seasonRows.map(async (s) => {
        const epRows = sqlite
          .prepare(
            `SELECT e.*, s.season_number
             FROM episodes e
             INNER JOIN seasons s ON s.id = e.season_id
             WHERE e.season_id = ?
             ORDER BY e.episode_number ASC`
          )
          .all(s.id) as any[];
        const episodes = await Promise.all(
          epRows.map((ep) => hydrateEpisode(ep, row.status))
        );
        return {
          id: s.id,
          series_id: s.series_id,
          season_number: Number(s.season_number),
          title: s.title,
          description: s.description || '',
          created_at: s.created_at,
          episodes,
        };
      })
    );
  }

  const torrentUrl = row.torrent_key
    ? isDraft
      ? await resolvePublicMediaUrl(row.torrent_key, { isPrivateDraft: true })
      : `/api/public/download/series/${encodeURIComponent(row.slug)}`
    : '';

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    description: row.description || '',
    poster_key: row.poster_key || '',
    backdrop_key: row.backdrop_key || '',
    torrent_key: row.torrent_key || '',
    magnet_link: row.magnet_link || '',
    torrent_size: row.torrent_size || '',
    trailer_youtube_url: row.trailer_youtube_url || '',
    release_year: Number(row.release_year),
    language: row.language || 'English',
    country: row.country || '',
    director: row.director || '',
    cast: row.cast_list ?? row.cast ?? '',
    rating: Number(row.rating || 0),
    is_featured: Boolean(row.is_featured),
    status: row.status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    genres,
    seasons,
    seasons_count: Number(counts?.seasons_count || 0),
    episodes_count: Number(counts?.episodes_count || 0),
    views_count: Number(counts?.views_count || 0),
    poster_url: await resolvePublicMediaUrl(row.poster_key || '', { isPrivateDraft: isDraft }),
    backdrop_url: await resolvePublicMediaUrl(row.backdrop_key || '', { isPrivateDraft: isDraft }),
    torrent_url: torrentUrl,
  };
}

export const db = {
  getAuthInfo(): { hasAdminAccount: boolean; envPasscodeConfigured: boolean } {
    const row = sqlite
      .prepare("SELECT COUNT(*) as cnt FROM profiles WHERE role = 'admin'")
      .get() as { cnt: number };
    return {
      hasAdminAccount: Number(row?.cnt || 0) > 0,
      envPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    };
  },

  findAdminByEmail(
    email: string
  ): { id: string; email: string; role: string; password_hash: string | null } | null {
    if (!isAuthorizedAdminEmail(email)) {
      return null;
    }
    const row = sqlite
      .prepare(
        "SELECT id, email, role, password_hash FROM profiles WHERE lower(email) = lower(?) AND role = 'admin'"
      )
      .get(email.trim()) as any;
    return row || null;
  },

  claimFirstAdmin(email: string, passwordHash: string): { id: string; email: string } {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isAuthorizedAdminEmail(normalizedEmail)) {
      throw new Error('Registration blocked: only the authorized site owner can register.');
    }
    const tx = sqlite.transaction(() => {
      const existing = sqlite
        .prepare("SELECT COUNT(*) as cnt FROM profiles WHERE role = 'admin'")
        .get() as { cnt: number };
      if (Number(existing.cnt) > 0) {
        throw new Error('Administrator account already initialized.');
      }
      const id = crypto.randomUUID();
      sqlite
        .prepare("INSERT INTO profiles (id, email, role, password_hash) VALUES (?, ?, 'admin', ?)")
        .run(id, normalizedEmail, passwordHash);
      return { id, email: normalizedEmail };
    });
    return tx();
  },

  logAdminActivity(params: {
    adminId: string | null;
    action: string;
    resourceType: string;
    resourceId?: string;
    details?: string;
  }) {
    sqlite
      .prepare(
        'INSERT INTO admin_activity (id, admin_id, action, resource_type, resource_id, details) VALUES (?, ?, ?, ?, ?, ?)'
      )
      .run(
        crypto.randomUUID(),
        params.adminId || null,
        params.action,
        params.resourceType,
        params.resourceId || '',
        params.details || ''
      );
  },

  getGenres(): Genre[] {
    return sqlite
      .prepare(
        `SELECT g.*,
           (SELECT COUNT(*) FROM movie_genres mg INNER JOIN movies m ON m.id = mg.movie_id WHERE mg.genre_id = g.id AND m.status = 'published') as movie_count,
           (SELECT COUNT(*) FROM series_genres sg INNER JOIN series s ON s.id = sg.series_id WHERE sg.genre_id = g.id AND s.status = 'published') as series_count
         FROM genres g
         ORDER BY g.name ASC`
      )
      .all() as Genre[];
  },

  getGenreBySlug(slug: string): Genre | null {
    const row = sqlite.prepare('SELECT * FROM genres WHERE slug = ?').get(slug) as Genre | undefined;
    return row || null;
  },

  createGenre(data: { name: string; slug?: string; description?: string }): Genre {
    const id = crypto.randomUUID();
    const finalSlug = slugify(data.slug || data.name);
    if (!finalSlug) throw new Error('Invalid genre name or slug.');
    sqlite
      .prepare('INSERT INTO genres (id, name, slug, description) VALUES (?, ?, ?, ?)')
      .run(id, data.name.trim(), finalSlug, (data.description || '').trim());
    return sqlite.prepare('SELECT * FROM genres WHERE id = ?').get(id) as Genre;
  },

  updateGenre(id: string, data: { name?: string; slug?: string; description?: string }): Genre | null {
    const existing = sqlite.prepare('SELECT * FROM genres WHERE id = ?').get(id) as Genre | undefined;
    if (!existing) return null;
    const name = data.name !== undefined ? data.name.trim() : existing.name;
    const slug = data.slug !== undefined ? slugify(data.slug) : existing.slug;
    const description =
      data.description !== undefined ? data.description.trim() : existing.description;
    sqlite
      .prepare('UPDATE genres SET name = ?, slug = ?, description = ? WHERE id = ?')
      .run(name, slug, description, id);
    return sqlite.prepare('SELECT * FROM genres WHERE id = ?').get(id) as Genre;
  },

  deleteGenre(id: string): boolean {
    const res = sqlite.prepare('DELETE FROM genres WHERE id = ?').run(id);
    return res.changes > 0;
  },

  async getPublicHomeData(): Promise<HomeCatalogData> {
    const featuredMovieRow = sqlite
      .prepare(
        "SELECT * FROM movies WHERE status = 'published' AND is_featured = 1 ORDER BY updated_at DESC LIMIT 1"
      )
      .get() as any;

    let featured: HomeCatalogData['featured'] = null;
    if (featuredMovieRow) {
      featured = { ...(await hydrateMovie(featuredMovieRow)), content_type: 'movie' };
    } else {
      const featuredSeriesRow = sqlite
        .prepare(
          "SELECT * FROM series WHERE status = 'published' AND is_featured = 1 ORDER BY updated_at DESC LIMIT 1"
        )
        .get() as any;
      if (featuredSeriesRow) {
        featured = { ...(await hydrateSeries(featuredSeriesRow)), content_type: 'series' };
      } else {
        const latestMovieRow = sqlite
          .prepare("SELECT * FROM movies WHERE status = 'published' ORDER BY created_at DESC LIMIT 1")
          .get() as any;
        if (latestMovieRow) {
          featured = { ...(await hydrateMovie(latestMovieRow)), content_type: 'movie' };
        }
      }
    }

    const latestMovieRows = sqlite
      .prepare("SELECT * FROM movies WHERE status = 'published' ORDER BY created_at DESC LIMIT 12")
      .all() as any[];

    const trendingMovieRows = sqlite
      .prepare(
        `SELECT m.*, COUNT(mv.id) as recent_views
         FROM movies m
         LEFT JOIN movie_views mv ON mv.movie_id = m.id AND mv.viewed_at >= datetime('now', '-7 days')
         WHERE m.status = 'published'
         GROUP BY m.id
         ORDER BY recent_views DESC, m.rating DESC, m.created_at DESC
         LIMIT 12`
      )
      .all() as any[];

    const popularMovieRows = sqlite
      .prepare(
        `SELECT m.*, COUNT(mv.id) as total_views
         FROM movies m
         LEFT JOIN movie_views mv ON mv.movie_id = m.id
         WHERE m.status = 'published'
         GROUP BY m.id
         ORDER BY total_views DESC, m.rating DESC, m.created_at DESC
         LIMIT 12`
      )
      .all() as any[];

    const recommendedMovieRows = sqlite
      .prepare(
        "SELECT * FROM movies WHERE status = 'published' ORDER BY rating DESC, is_featured DESC, created_at DESC LIMIT 12"
      )
      .all() as any[];

    const latestSeriesRows = sqlite
      .prepare("SELECT * FROM series WHERE status = 'published' ORDER BY created_at DESC LIMIT 12")
      .all() as any[];

    const trendingSeriesRows = sqlite
      .prepare(
        `SELECT s.*, COUNT(ev.id) as recent_views
         FROM series s
         LEFT JOIN episodes e ON e.series_id = s.id
         LEFT JOIN episode_views ev ON ev.episode_id = e.id AND ev.viewed_at >= datetime('now', '-7 days')
         WHERE s.status = 'published'
         GROUP BY s.id
         ORDER BY recent_views DESC, s.rating DESC, s.created_at DESC
         LIMIT 12`
      )
      .all() as any[];

    const [
      latestMovies,
      trendingMovies,
      popularMovies,
      recommendedMovies,
      latestSeries,
      trendingSeries,
    ] = await Promise.all([
      Promise.all(latestMovieRows.map(hydrateMovie)),
      Promise.all(trendingMovieRows.map(hydrateMovie)),
      Promise.all(popularMovieRows.map(hydrateMovie)),
      Promise.all(recommendedMovieRows.map(hydrateMovie)),
      Promise.all(latestSeriesRows.map((r) => hydrateSeries(r, false))),
      Promise.all(trendingSeriesRows.map((r) => hydrateSeries(r, false))),
    ]);

    const recentlyAdded = [
      ...latestMovies.slice(0, 6).map((m) => ({ ...m, content_type: 'movie' as const })),
      ...latestSeries.slice(0, 6).map((s) => ({ ...s, content_type: 'series' as const })),
    ]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 12);

    return {
      featured,
      trendingMovies,
      latestMovies,
      popularMovies,
      latestSeries,
      trendingSeries,
      recommendedMovies,
      recentlyAdded,
      genres: this.getGenres(),
    };
  },

  async listMovies(params: {
    status?: ContentStatus | 'all';
    search?: string;
    genreSlug?: string;
    year?: number;
    language?: string;
    sort?: 'newest' | 'popular' | 'rating';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Movie>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(48, Math.max(1, params.limit || 18));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];

    if (params.status && params.status !== 'all') {
      conditions.push('m.status = ?');
      values.push(params.status);
    } else if (!params.status) {
      conditions.push("m.status = 'published'");
    }

    if (params.search?.trim()) {
      conditions.push('(lower(m.title) LIKE ? OR lower(m.director) LIKE ? OR lower(m.cast_list) LIKE ?)');
      const term = `%${params.search.trim().toLowerCase()}%`;
      values.push(term, term, term);
    }

    if (params.year) {
      conditions.push('m.release_year = ?');
      values.push(params.year);
    }

    if (params.language?.trim()) {
      conditions.push('lower(m.language) = lower(?)');
      values.push(params.language.trim());
    }

    let joinClause = '';
    if (params.genreSlug?.trim()) {
      joinClause =
        'INNER JOIN movie_genres mg ON mg.movie_id = m.id INNER JOIN genres g ON g.id = mg.genre_id';
      conditions.push('g.slug = ?');
      values.push(params.genreSlug.trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = sqlite
      .prepare(`SELECT COUNT(DISTINCT m.id) as total FROM movies m ${joinClause} ${whereClause}`)
      .get(...values) as { total: number };
    const total = Number(countRow?.total || 0);

    let orderClause = 'ORDER BY m.created_at DESC';
    if (params.sort === 'popular') {
      orderClause = 'ORDER BY views_cnt DESC, m.rating DESC, m.created_at DESC';
    } else if (params.sort === 'rating') {
      orderClause = 'ORDER BY m.rating DESC, m.created_at DESC';
    }

    const rows = sqlite
      .prepare(
        `SELECT DISTINCT m.*,
           (SELECT COUNT(*) FROM movie_views mv WHERE mv.movie_id = m.id) as views_cnt
         FROM movies m
         ${joinClause}
         ${whereClause}
         ${orderClause}
         LIMIT ? OFFSET ?`
      )
      .all(...values, limit, offset) as any[];

    const items = await Promise.all(rows.map(hydrateMovie));
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async getMovieBySlug(slug: string, includeDraft = false): Promise<Movie | null> {
    const sql = includeDraft
      ? 'SELECT * FROM movies WHERE slug = ?'
      : "SELECT * FROM movies WHERE slug = ? AND status = 'published'";
    const row = sqlite.prepare(sql).get(slug) as any;
    if (!row) return null;
    return hydrateMovie(row);
  },

  async getMovieById(id: string): Promise<Movie | null> {
    const row = sqlite.prepare('SELECT * FROM movies WHERE id = ?').get(id) as any;
    if (!row) return null;
    return hydrateMovie(row);
  },

  async getRelatedMovies(movieId: string, genreIds: string[]): Promise<Movie[]> {
    let rows: any[] = [];
    if (genreIds.length > 0) {
      const placeholders = genreIds.map(() => '?').join(',');
      rows = sqlite
        .prepare(
          `SELECT DISTINCT m.* FROM movies m
           INNER JOIN movie_genres mg ON mg.movie_id = m.id
           WHERE m.status = 'published' AND m.id != ? AND mg.genre_id IN (${placeholders})
           ORDER BY m.rating DESC, m.created_at DESC
           LIMIT 8`
        )
        .all(movieId, ...genreIds) as any[];
    }
    if (rows.length < 4) {
      const existingIds = new Set([movieId, ...rows.map((r) => r.id)]);
      const extra = sqlite
        .prepare("SELECT * FROM movies WHERE status = 'published' ORDER BY created_at DESC LIMIT 12")
        .all() as any[];
      for (const r of extra) {
        if (!existingIds.has(r.id) && rows.length < 8) {
          rows.push(r);
          existingIds.add(r.id);
        }
      }
    }
    return Promise.all(rows.map(hydrateMovie));
  },

  async createMovie(input: {
    title: string;
    slug: string;
    description: string;
    poster_key: string;
    backdrop_key: string;
    torrent_key: string;
    magnet_link: string;
    torrent_size: string;
    video_quality: string;
    trailer_youtube_url: string;
    upload_status: UploadStatus;
    release_year: number;
    duration: number;
    language: string;
    country: string;
    director: string;
    cast: string;
    rating: number;
    is_featured: boolean;
    status: ContentStatus;
    genre_ids: string[];
  }): Promise<Movie> {
    const hasTorrent = Boolean(input.torrent_key || input.magnet_link.trim());
    if (input.status === 'published' && !hasTorrent) {
      throw new Error('Cannot publish a movie without a .torrent file or magnet link.');
    }
    const id = crypto.randomUUID();
    const finalSlug = slugify(input.slug || input.title);
    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO movies (
             id, title, slug, description, poster_key, backdrop_key,
             torrent_key, magnet_link, torrent_size, video_quality, trailer_youtube_url,
             upload_status, release_year, duration, language, country,
             director, cast_list, rating, is_featured, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          input.title.trim(),
          finalSlug,
          input.description.trim(),
          input.poster_key,
          input.backdrop_key,
          input.torrent_key || '',
          input.magnet_link.trim(),
          input.torrent_size.trim(),
          input.video_quality.trim() || '1080p',
          input.trailer_youtube_url.trim(),
          hasTorrent ? 'ready' : input.upload_status || 'pending',
          input.release_year,
          input.duration,
          input.language.trim(),
          input.country.trim(),
          input.director.trim(),
          input.cast.trim(),
          input.rating,
          input.is_featured ? 1 : 0,
          input.status
        );

      const insertMg = sqlite.prepare(
        'INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)'
      );
      for (const gid of input.genre_ids) {
        insertMg.run(id, gid);
      }
    });
    tx();
    return (await this.getMovieById(id))!;
  },

  async updateMovie(
    id: string,
    input: Partial<{
      title: string;
      slug: string;
      description: string;
      poster_key: string;
      backdrop_key: string;
      torrent_key: string;
      magnet_link: string;
      torrent_size: string;
      video_quality: string;
      trailer_youtube_url: string;
      upload_status: UploadStatus;
      release_year: number;
      duration: number;
      language: string;
      country: string;
      director: string;
      cast: string;
      rating: number;
      is_featured: boolean;
      status: ContentStatus;
      genre_ids: string[];
    }>
  ): Promise<{ movie: Movie | null; orphanKeys: string[] }> {
    const existing = sqlite.prepare('SELECT * FROM movies WHERE id = ?').get(id) as any;
    if (!existing) return { movie: null, orphanKeys: [] };

    const nextTorrentKey = input.torrent_key !== undefined ? input.torrent_key : existing.torrent_key;
    const nextMagnet = input.magnet_link !== undefined ? input.magnet_link.trim() : existing.magnet_link;
    const nextStatus = input.status !== undefined ? input.status : existing.status;

    if (nextStatus === 'published' && !nextTorrentKey && !nextMagnet) {
      throw new Error('Cannot publish a movie without a .torrent file or magnet link.');
    }

    const orphanCandidates: string[] = [];
    if (input.poster_key && input.poster_key !== existing.poster_key && existing.poster_key) {
      orphanCandidates.push(existing.poster_key);
    }
    if (input.backdrop_key && input.backdrop_key !== existing.backdrop_key && existing.backdrop_key) {
      orphanCandidates.push(existing.backdrop_key);
    }
    if (input.torrent_key && input.torrent_key !== existing.torrent_key && existing.torrent_key) {
      orphanCandidates.push(existing.torrent_key);
    }

    const nextUploadStatus =
      nextTorrentKey || nextMagnet
        ? 'ready'
        : input.upload_status !== undefined
        ? input.upload_status
        : existing.upload_status;

    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `UPDATE movies SET
             title = ?, slug = ?, description = ?, poster_key = ?, backdrop_key = ?,
             torrent_key = ?, magnet_link = ?, torrent_size = ?, video_quality = ?,
             trailer_youtube_url = ?, upload_status = ?, release_year = ?, duration = ?,
             language = ?, country = ?, director = ?, cast_list = ?, rating = ?,
             is_featured = ?, status = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(
          input.title !== undefined ? input.title.trim() : existing.title,
          input.slug !== undefined ? slugify(input.slug) : existing.slug,
          input.description !== undefined ? input.description.trim() : existing.description,
          input.poster_key !== undefined ? input.poster_key : existing.poster_key,
          input.backdrop_key !== undefined ? input.backdrop_key : existing.backdrop_key,
          nextTorrentKey,
          nextMagnet,
          input.torrent_size !== undefined ? input.torrent_size.trim() : existing.torrent_size,
          input.video_quality !== undefined ? input.video_quality.trim() : existing.video_quality,
          input.trailer_youtube_url !== undefined
            ? input.trailer_youtube_url.trim()
            : existing.trailer_youtube_url,
          nextUploadStatus,
          input.release_year !== undefined ? input.release_year : existing.release_year,
          input.duration !== undefined ? input.duration : existing.duration,
          input.language !== undefined ? input.language.trim() : existing.language,
          input.country !== undefined ? input.country.trim() : existing.country,
          input.director !== undefined ? input.director.trim() : existing.director,
          input.cast !== undefined ? input.cast.trim() : existing.cast_list,
          input.rating !== undefined ? input.rating : existing.rating,
          input.is_featured !== undefined ? (input.is_featured ? 1 : 0) : existing.is_featured,
          nextStatus,
          id
        );

      if (input.genre_ids !== undefined) {
        sqlite.prepare('DELETE FROM movie_genres WHERE movie_id = ?').run(id);
        const insertMg = sqlite.prepare(
          'INSERT OR IGNORE INTO movie_genres (movie_id, genre_id) VALUES (?, ?)'
        );
        for (const gid of input.genre_ids) {
          insertMg.run(id, gid);
        }
      }
    });
    tx();

    const orphanKeys = orphanCandidates.filter((k) => !this.isStorageKeyReferenced(k));
    return { movie: await this.getMovieById(id), orphanKeys };
  },

  deleteMovie(id: string): { deleted: boolean; orphanKeys: string[] } {
    const existing = sqlite.prepare('SELECT * FROM movies WHERE id = ?').get(id) as any;
    if (!existing) return { deleted: false, orphanKeys: [] };

    const candidateKeys = [
      existing.poster_key,
      existing.backdrop_key,
      existing.torrent_key,
      existing.video_key,
      existing.hls_key,
    ].filter(Boolean);

    sqlite.prepare('DELETE FROM movies WHERE id = ?').run(id);
    const orphanKeys = candidateKeys.filter((k) => !this.isStorageKeyReferenced(k));
    return { deleted: true, orphanKeys };
  },

  // --- Series, Seasons & Episodes ---
  async listSeries(params: {
    status?: ContentStatus | 'all';
    search?: string;
    genreSlug?: string;
    year?: number;
    language?: string;
    sort?: 'newest' | 'popular' | 'rating';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResult<Series>> {
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(48, Math.max(1, params.limit || 18));
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];

    if (params.status && params.status !== 'all') {
      conditions.push('s.status = ?');
      values.push(params.status);
    } else if (!params.status) {
      conditions.push("s.status = 'published'");
    }

    if (params.search?.trim()) {
      conditions.push('(lower(s.title) LIKE ? OR lower(s.director) LIKE ? OR lower(s.cast_list) LIKE ?)');
      const term = `%${params.search.trim().toLowerCase()}%`;
      values.push(term, term, term);
    }

    if (params.year) {
      conditions.push('s.release_year = ?');
      values.push(params.year);
    }

    if (params.language?.trim()) {
      conditions.push('lower(s.language) = lower(?)');
      values.push(params.language.trim());
    }

    let joinClause = '';
    if (params.genreSlug?.trim()) {
      joinClause =
        'INNER JOIN series_genres sg ON sg.series_id = s.id INNER JOIN genres g ON g.id = sg.genre_id';
      conditions.push('g.slug = ?');
      values.push(params.genreSlug.trim());
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const countRow = sqlite
      .prepare(`SELECT COUNT(DISTINCT s.id) as total FROM series s ${joinClause} ${whereClause}`)
      .get(...values) as { total: number };
    const total = Number(countRow?.total || 0);

    let orderClause = 'ORDER BY s.created_at DESC';
    if (params.sort === 'popular') {
      orderClause = 'ORDER BY views_cnt DESC, s.rating DESC, s.created_at DESC';
    } else if (params.sort === 'rating') {
      orderClause = 'ORDER BY s.rating DESC, s.created_at DESC';
    }

    const rows = sqlite
      .prepare(
        `SELECT DISTINCT s.*,
           (SELECT COUNT(*) FROM episode_views ev INNER JOIN episodes e ON e.id = ev.episode_id WHERE e.series_id = s.id) as views_cnt
         FROM series s
         ${joinClause}
         ${whereClause}
         ${orderClause}
         LIMIT ? OFFSET ?`
      )
      .all(...values, limit, offset) as any[];

    const items = await Promise.all(rows.map((r) => hydrateSeries(r, false)));
    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  },

  async getSeriesBySlug(slug: string, includeDraft = false): Promise<Series | null> {
    const sql = includeDraft
      ? 'SELECT * FROM series WHERE slug = ?'
      : "SELECT * FROM series WHERE slug = ? AND status = 'published'";
    const row = sqlite.prepare(sql).get(slug) as any;
    if (!row) return null;
    const hydrated = await hydrateSeries(row, true);
    if (!includeDraft && hydrated.seasons) {
      hydrated.seasons = hydrated.seasons.map((season) => ({
        ...season,
        episodes: (season.episodes || []).filter((ep) => ep.status === 'published'),
      }));
    }
    return hydrated;
  },

  async getSeriesById(id: string): Promise<Series | null> {
    const row = sqlite.prepare('SELECT * FROM series WHERE id = ?').get(id) as any;
    if (!row) return null;
    return hydrateSeries(row, true);
  },

  async createSeries(input: {
    title: string;
    slug: string;
    description: string;
    poster_key: string;
    backdrop_key: string;
    torrent_key?: string;
    magnet_link?: string;
    torrent_size?: string;
    trailer_youtube_url?: string;
    release_year: number;
    language: string;
    country: string;
    director: string;
    cast: string;
    rating: number;
    is_featured: boolean;
    status: ContentStatus;
    genre_ids: string[];
  }): Promise<Series> {
    const id = crypto.randomUUID();
    const finalSlug = slugify(input.slug || input.title);
    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `INSERT INTO series (
             id, title, slug, description, poster_key, backdrop_key,
             torrent_key, magnet_link, torrent_size, trailer_youtube_url,
             release_year, language, country, director, cast_list, rating, is_featured, status
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          input.title.trim(),
          finalSlug,
          input.description.trim(),
          input.poster_key,
          input.backdrop_key,
          input.torrent_key || '',
          (input.magnet_link || '').trim(),
          (input.torrent_size || '').trim(),
          (input.trailer_youtube_url || '').trim(),
          input.release_year,
          input.language.trim(),
          input.country.trim(),
          input.director.trim(),
          input.cast.trim(),
          input.rating,
          input.is_featured ? 1 : 0,
          input.status
        );
      const insertSg = sqlite.prepare(
        'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
      );
      for (const gid of input.genre_ids) {
        insertSg.run(id, gid);
      }
    });
    tx();
    return (await this.getSeriesById(id))!;
  },

  async updateSeries(
    id: string,
    input: Partial<{
      title: string;
      slug: string;
      description: string;
      poster_key: string;
      backdrop_key: string;
      torrent_key: string;
      magnet_link: string;
      torrent_size: string;
      trailer_youtube_url: string;
      release_year: number;
      language: string;
      country: string;
      director: string;
      cast: string;
      rating: number;
      is_featured: boolean;
      status: ContentStatus;
      genre_ids: string[];
    }>
  ): Promise<{ series: Series | null; orphanKeys: string[] }> {
    const existing = sqlite.prepare('SELECT * FROM series WHERE id = ?').get(id) as any;
    if (!existing) return { series: null, orphanKeys: [] };

    const orphanCandidates: string[] = [];
    if (input.poster_key && input.poster_key !== existing.poster_key && existing.poster_key) {
      orphanCandidates.push(existing.poster_key);
    }
    if (input.backdrop_key && input.backdrop_key !== existing.backdrop_key && existing.backdrop_key) {
      orphanCandidates.push(existing.backdrop_key);
    }
    if (input.torrent_key && input.torrent_key !== existing.torrent_key && existing.torrent_key) {
      orphanCandidates.push(existing.torrent_key);
    }

    const tx = sqlite.transaction(() => {
      sqlite
        .prepare(
          `UPDATE series SET
             title = ?, slug = ?, description = ?, poster_key = ?, backdrop_key = ?,
             torrent_key = ?, magnet_link = ?, torrent_size = ?, trailer_youtube_url = ?,
             release_year = ?, language = ?, country = ?, director = ?, cast_list = ?,
             rating = ?, is_featured = ?, status = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
        .run(
          input.title !== undefined ? input.title.trim() : existing.title,
          input.slug !== undefined ? slugify(input.slug) : existing.slug,
          input.description !== undefined ? input.description.trim() : existing.description,
          input.poster_key !== undefined ? input.poster_key : existing.poster_key,
          input.backdrop_key !== undefined ? input.backdrop_key : existing.backdrop_key,
          input.torrent_key !== undefined ? input.torrent_key : existing.torrent_key,
          input.magnet_link !== undefined ? input.magnet_link.trim() : existing.magnet_link,
          input.torrent_size !== undefined ? input.torrent_size.trim() : existing.torrent_size,
          input.trailer_youtube_url !== undefined
            ? input.trailer_youtube_url.trim()
            : existing.trailer_youtube_url,
          input.release_year !== undefined ? input.release_year : existing.release_year,
          input.language !== undefined ? input.language.trim() : existing.language,
          input.country !== undefined ? input.country.trim() : existing.country,
          input.director !== undefined ? input.director.trim() : existing.director,
          input.cast !== undefined ? input.cast.trim() : existing.cast_list,
          input.rating !== undefined ? input.rating : existing.rating,
          input.is_featured !== undefined ? (input.is_featured ? 1 : 0) : existing.is_featured,
          input.status !== undefined ? input.status : existing.status,
          id
        );

      if (input.genre_ids !== undefined) {
        sqlite.prepare('DELETE FROM series_genres WHERE series_id = ?').run(id);
        const insertSg = sqlite.prepare(
          'INSERT OR IGNORE INTO series_genres (series_id, genre_id) VALUES (?, ?)'
        );
        for (const gid of input.genre_ids) {
          insertSg.run(id, gid);
        }
      }
    });
    tx();

    const orphanKeys = orphanCandidates.filter((k) => !this.isStorageKeyReferenced(k));
    return { series: await this.getSeriesById(id), orphanKeys };
  },

  deleteSeries(id: string): { deleted: boolean; orphanKeys: string[] } {
    const existing = sqlite.prepare('SELECT * FROM series WHERE id = ?').get(id) as any;
    if (!existing) return { deleted: false, orphanKeys: [] };

    const episodeRows = sqlite
      .prepare('SELECT thumbnail_key, torrent_key, video_key, hls_key FROM episodes WHERE series_id = ?')
      .all(id) as any[];

    const candidateKeys: string[] = [
      existing.poster_key,
      existing.backdrop_key,
      existing.torrent_key,
    ].filter(Boolean);
    for (const ep of episodeRows) {
      if (ep.thumbnail_key) candidateKeys.push(ep.thumbnail_key);
      if (ep.torrent_key) candidateKeys.push(ep.torrent_key);
      if (ep.video_key) candidateKeys.push(ep.video_key);
      if (ep.hls_key) candidateKeys.push(ep.hls_key);
    }

    sqlite.prepare('DELETE FROM series WHERE id = ?').run(id);
    const orphanKeys = [...new Set(candidateKeys)].filter((k) => !this.isStorageKeyReferenced(k));
    return { deleted: true, orphanKeys };
  },

  createSeason(input: {
    series_id: string;
    season_number: number;
    title: string;
    description?: string;
  }): Season {
    const id = crypto.randomUUID();
    sqlite
      .prepare(
        'INSERT INTO seasons (id, series_id, season_number, title, description) VALUES (?, ?, ?, ?, ?)'
      )
      .run(
        id,
        input.series_id,
        input.season_number,
        input.title.trim(),
        (input.description || '').trim()
      );
    return sqlite.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season;
  },

  updateSeason(
    id: string,
    input: Partial<{ season_number: number; title: string; description: string }>
  ): Season | null {
    const existing = sqlite.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as any;
    if (!existing) return null;
    sqlite
      .prepare('UPDATE seasons SET season_number = ?, title = ?, description = ? WHERE id = ?')
      .run(
        input.season_number ?? existing.season_number,
        input.title !== undefined ? input.title.trim() : existing.title,
        input.description !== undefined ? input.description.trim() : existing.description,
        id
      );
    return sqlite.prepare('SELECT * FROM seasons WHERE id = ?').get(id) as Season;
  },

  deleteSeason(id: string): { deleted: boolean; orphanKeys: string[] } {
    const epRows = sqlite
      .prepare('SELECT thumbnail_key, torrent_key, video_key, hls_key FROM episodes WHERE season_id = ?')
      .all(id) as any[];
    const candidateKeys: string[] = [];
    for (const ep of epRows) {
      if (ep.thumbnail_key) candidateKeys.push(ep.thumbnail_key);
      if (ep.torrent_key) candidateKeys.push(ep.torrent_key);
      if (ep.video_key) candidateKeys.push(ep.video_key);
      if (ep.hls_key) candidateKeys.push(ep.hls_key);
    }
    const res = sqlite.prepare('DELETE FROM seasons WHERE id = ?').run(id);
    const orphanKeys = [...new Set(candidateKeys)].filter((k) => !this.isStorageKeyReferenced(k));
    return { deleted: res.changes > 0, orphanKeys };
  },

  async createEpisode(input: {
    series_id: string;
    season_id: string;
    title: string;
    episode_number: number;
    description: string;
    duration: number;
    thumbnail_key: string;
    torrent_key: string;
    magnet_link: string;
    torrent_size: string;
    video_quality: string;
    trailer_youtube_url: string;
    upload_status: UploadStatus;
    status: ContentStatus;
  }): Promise<Episode> {
    const hasTorrent = Boolean(input.torrent_key || input.magnet_link.trim());
    if (input.status === 'published' && !hasTorrent) {
      throw new Error('Cannot publish an episode without a .torrent file or magnet link.');
    }
    const id = crypto.randomUUID();
    sqlite
      .prepare(
        `INSERT INTO episodes (
           id, series_id, season_id, title, episode_number, description, duration,
           thumbnail_key, torrent_key, magnet_link, torrent_size, video_quality,
           trailer_youtube_url, upload_status, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        input.series_id,
        input.season_id,
        input.title.trim(),
        input.episode_number,
        input.description.trim(),
        input.duration,
        input.thumbnail_key,
        input.torrent_key || '',
        input.magnet_link.trim(),
        input.torrent_size.trim(),
        input.video_quality.trim() || '1080p',
        input.trailer_youtube_url.trim(),
        hasTorrent ? 'ready' : input.upload_status || 'pending',
        input.status
      );
    const row = sqlite
      .prepare(
        `SELECT e.*, s.season_number
         FROM episodes e INNER JOIN seasons s ON s.id = e.season_id
         WHERE e.id = ?`
      )
      .get(id) as any;
    return hydrateEpisode(row);
  },

  async updateEpisode(
    id: string,
    input: Partial<{
      title: string;
      episode_number: number;
      description: string;
      duration: number;
      thumbnail_key: string;
      torrent_key: string;
      magnet_link: string;
      torrent_size: string;
      video_quality: string;
      trailer_youtube_url: string;
      upload_status: UploadStatus;
      status: ContentStatus;
    }>
  ): Promise<{ episode: Episode | null; orphanKeys: string[] }> {
    const existing = sqlite.prepare('SELECT * FROM episodes WHERE id = ?').get(id) as any;
    if (!existing) return { episode: null, orphanKeys: [] };

    const nextTorrentKey = input.torrent_key !== undefined ? input.torrent_key : existing.torrent_key;
    const nextMagnet = input.magnet_link !== undefined ? input.magnet_link.trim() : existing.magnet_link;
    const nextStatus = input.status !== undefined ? input.status : existing.status;

    if (nextStatus === 'published' && !nextTorrentKey && !nextMagnet) {
      throw new Error('Cannot publish an episode without a .torrent file or magnet link.');
    }

    const orphanCandidates: string[] = [];
    if (input.thumbnail_key && input.thumbnail_key !== existing.thumbnail_key && existing.thumbnail_key) {
      orphanCandidates.push(existing.thumbnail_key);
    }
    if (input.torrent_key && input.torrent_key !== existing.torrent_key && existing.torrent_key) {
      orphanCandidates.push(existing.torrent_key);
    }

    const nextUploadStatus =
      nextTorrentKey || nextMagnet
        ? 'ready'
        : input.upload_status !== undefined
        ? input.upload_status
        : existing.upload_status;

    sqlite
      .prepare(
        `UPDATE episodes SET
           title = ?, episode_number = ?, description = ?, duration = ?,
           thumbnail_key = ?, torrent_key = ?, magnet_link = ?, torrent_size = ?,
           video_quality = ?, trailer_youtube_url = ?, upload_status = ?, status = ?,
           updated_at = datetime('now')
         WHERE id = ?`
      )
      .run(
        input.title !== undefined ? input.title.trim() : existing.title,
        input.episode_number ?? existing.episode_number,
        input.description !== undefined ? input.description.trim() : existing.description,
        input.duration ?? existing.duration,
        input.thumbnail_key !== undefined ? input.thumbnail_key : existing.thumbnail_key,
        nextTorrentKey,
        nextMagnet,
        input.torrent_size !== undefined ? input.torrent_size.trim() : existing.torrent_size,
        input.video_quality !== undefined ? input.video_quality.trim() : existing.video_quality,
        input.trailer_youtube_url !== undefined
          ? input.trailer_youtube_url.trim()
          : existing.trailer_youtube_url,
        nextUploadStatus,
        nextStatus,
        id
      );

    const row = sqlite
      .prepare(
        `SELECT e.*, s.season_number
         FROM episodes e INNER JOIN seasons s ON s.id = e.season_id
         WHERE e.id = ?`
      )
      .get(id) as any;
    const orphanKeys = orphanCandidates.filter((k) => !this.isStorageKeyReferenced(k));
    return { episode: await hydrateEpisode(row), orphanKeys };
  },

  deleteEpisode(id: string): { deleted: boolean; orphanKeys: string[] } {
    const existing = sqlite.prepare('SELECT * FROM episodes WHERE id = ?').get(id) as any;
    if (!existing) return { deleted: false, orphanKeys: [] };

    const candidateKeys = [
      existing.thumbnail_key,
      existing.torrent_key,
      existing.video_key,
      existing.hls_key,
    ].filter(Boolean);

    sqlite.prepare('DELETE FROM episodes WHERE id = ?').run(id);
    const orphanKeys = candidateKeys.filter((k) => !this.isStorageKeyReferenced(k));
    return { deleted: true, orphanKeys };
  },

  getPublishedEpisodeTorrent(episodeId: string): { id: string; title: string; torrent_key: string } | null {
    const row = sqlite
      .prepare(
        `SELECT e.id, e.title, e.torrent_key
         FROM episodes e
         INNER JOIN series s ON s.id = e.series_id
         WHERE e.id = ? AND e.status = 'published' AND s.status = 'published'`
      )
      .get(episodeId) as any;
    return row || null;
  },

  async getEpisodeWatchContext(
    episodeId: string,
    includeDraft = false
  ): Promise<{
    episode: Episode;
    series: Series;
    previousEpisode: Episode | null;
    nextEpisode: Episode | null;
  } | null> {
    const epRow = sqlite
      .prepare(
        `SELECT e.*, s.season_number
         FROM episodes e
         INNER JOIN seasons s ON s.id = e.season_id
         WHERE e.id = ?`
      )
      .get(episodeId) as any;
    if (!epRow) return null;

    const seriesRow = sqlite.prepare('SELECT * FROM series WHERE id = ?').get(epRow.series_id) as any;
    if (!seriesRow) return null;
    if (!includeDraft && (seriesRow.status !== 'published' || epRow.status !== 'published')) {
      return null;
    }

    const series = await hydrateSeries(seriesRow, true);
    const allEpisodes: Episode[] = [];
    for (const season of series.seasons || []) {
      for (const ep of season.episodes || []) {
        if (includeDraft || ep.status === 'published') {
          allEpisodes.push(ep);
        }
      }
    }

    if (!includeDraft && series.seasons) {
      series.seasons = series.seasons.map((season) => ({
        ...season,
        episodes: (season.episodes || []).filter((ep) => ep.status === 'published'),
      }));
    }

    const idx = allEpisodes.findIndex((e) => e.id === episodeId);
    const episode = idx >= 0 ? allEpisodes[idx] : await hydrateEpisode(epRow, seriesRow.status);
    const previousEpisode = idx > 0 ? allEpisodes[idx - 1] : null;
    const nextEpisode = idx >= 0 && idx < allEpisodes.length - 1 ? allEpisodes[idx + 1] : null;

    return { episode, series, previousEpisode, nextEpisode };
  },

  async searchCatalog(query: string): Promise<{
    movies: Movie[];
    series: Series[];
    genres: Genre[];
  }> {
    const term = `%${query.trim().toLowerCase()}%`;
    if (!query.trim()) return { movies: [], series: [], genres: [] };

    const movieRows = sqlite
      .prepare(
        `SELECT DISTINCT m.* FROM movies m
         LEFT JOIN movie_genres mg ON mg.movie_id = m.id
         LEFT JOIN genres g ON g.id = mg.genre_id
         WHERE m.status = 'published'
           AND (lower(m.title) LIKE ? OR lower(m.description) LIKE ? OR lower(m.director) LIKE ? OR lower(m.cast_list) LIKE ? OR lower(g.name) LIKE ?)
         ORDER BY m.rating DESC, m.created_at DESC
         LIMIT 24`
      )
      .all(term, term, term, term, term) as any[];

    const seriesRows = sqlite
      .prepare(
        `SELECT DISTINCT s.* FROM series s
         LEFT JOIN series_genres sg ON sg.series_id = s.id
         LEFT JOIN genres g ON g.id = sg.genre_id
         WHERE s.status = 'published'
           AND (lower(s.title) LIKE ? OR lower(s.description) LIKE ? OR lower(s.director) LIKE ? OR lower(s.cast_list) LIKE ? OR lower(g.name) LIKE ?)
         ORDER BY s.rating DESC, s.created_at DESC
         LIMIT 24`
      )
      .all(term, term, term, term, term) as any[];

    const genreRows = sqlite
      .prepare(
        `SELECT * FROM genres
         WHERE lower(name) LIKE ? OR lower(description) LIKE ?
         ORDER BY name ASC`
      )
      .all(term, term) as Genre[];

    const [movies, series] = await Promise.all([
      Promise.all(movieRows.map(hydrateMovie)),
      Promise.all(seriesRows.map((r) => hydrateSeries(r, false))),
    ]);

    return { movies, series, genres: genreRows };
  },

  recordView(type: 'movie' | 'episode', targetId: string, sessionId: string): boolean {
    if (!sessionId || sessionId.length > 128) return false;
    if (type === 'movie') {
      const exists = sqlite
        .prepare("SELECT id FROM movies WHERE id = ? AND status = 'published'")
        .get(targetId);
      if (!exists) return false;

      const recent = sqlite
        .prepare(
          "SELECT id FROM movie_views WHERE movie_id = ? AND session_id = ? AND viewed_at >= datetime('now', '-30 minutes') LIMIT 1"
        )
        .get(targetId, sessionId);
      if (recent) return false;

      sqlite
        .prepare('INSERT INTO movie_views (id, movie_id, session_id) VALUES (?, ?, ?)')
        .run(crypto.randomUUID(), targetId, sessionId);
      return true;
    }

    const exists = sqlite
      .prepare(
        `SELECT e.id FROM episodes e
         INNER JOIN series s ON s.id = e.series_id
         WHERE e.id = ? AND e.status = 'published' AND s.status = 'published'`
      )
      .get(targetId);
    if (!exists) return false;

    const recent = sqlite
      .prepare(
        "SELECT id FROM episode_views WHERE episode_id = ? AND session_id = ? AND viewed_at >= datetime('now', '-30 minutes') LIMIT 1"
      )
      .get(targetId, sessionId);
    if (recent) return false;

    sqlite
      .prepare('INSERT INTO episode_views (id, episode_id, session_id) VALUES (?, ?, ?)')
      .run(crypto.randomUUID(), targetId, sessionId);
    return true;
  },

  getAdSettings(activeOnly = false): AdSetting[] {
    const sql = activeOnly
      ? 'SELECT * FROM ad_settings WHERE is_active = 1 ORDER BY placement ASC'
      : 'SELECT * FROM ad_settings ORDER BY placement ASC';
    const rows = sqlite.prepare(sql).all() as any[];
    return rows.map((r) => ({
      id: r.id,
      placement: r.placement,
      ad_code: r.ad_code || '',
      is_active: Boolean(r.is_active),
      desktop_enabled: Boolean(r.desktop_enabled),
      mobile_enabled: Boolean(r.mobile_enabled),
      position: r.position || 'standard',
      preview_mode: Boolean(r.preview_mode),
      updated_at: r.updated_at,
    }));
  },

  updateAdSetting(
    placement: string,
    data: {
      ad_code?: string;
      is_active?: boolean;
      desktop_enabled?: boolean;
      mobile_enabled?: boolean;
      preview_mode?: boolean;
    }
  ): AdSetting | null {
    const existing = sqlite
      .prepare('SELECT * FROM ad_settings WHERE placement = ?')
      .get(placement) as any;
    if (!existing) return null;

    sqlite
      .prepare(
        `UPDATE ad_settings SET
           ad_code = ?, is_active = ?, desktop_enabled = ?, mobile_enabled = ?,
           preview_mode = ?, updated_at = datetime('now')
         WHERE placement = ?`
      )
      .run(
        data.ad_code !== undefined ? data.ad_code : existing.ad_code,
        data.is_active !== undefined ? (data.is_active ? 1 : 0) : existing.is_active,
        data.desktop_enabled !== undefined
          ? data.desktop_enabled
            ? 1
            : 0
          : existing.desktop_enabled,
        data.mobile_enabled !== undefined
          ? data.mobile_enabled
            ? 1
            : 0
          : existing.mobile_enabled,
        data.preview_mode !== undefined ? (data.preview_mode ? 1 : 0) : existing.preview_mode,
        placement
      );

    const updated = sqlite
      .prepare('SELECT * FROM ad_settings WHERE placement = ?')
      .get(placement) as any;
    return {
      id: updated.id,
      placement: updated.placement,
      ad_code: updated.ad_code || '',
      is_active: Boolean(updated.is_active),
      desktop_enabled: Boolean(updated.desktop_enabled),
      mobile_enabled: Boolean(updated.mobile_enabled),
      position: updated.position || 'standard',
      preview_mode: Boolean(updated.preview_mode),
      updated_at: updated.updated_at,
    };
  },

  getSiteSettings(): SiteSettings {
    const rows = sqlite
      .prepare("SELECT setting_key, setting_value FROM site_settings WHERE setting_key NOT LIKE 'private_%'")
      .all() as Array<{ setting_key: string; setting_value: string }>;
    const map: Record<string, string> = { ...DEFAULT_SITE_SETTINGS };
    for (const row of rows) {
      map[row.setting_key] = row.setting_value;
    }
    return map as SiteSettings;
  },

  updateSiteSettings(updates: Record<string, string>): SiteSettings {
    const upsert = sqlite.prepare(
      `INSERT INTO site_settings (id, setting_key, setting_value, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(setting_key) DO UPDATE SET
         setting_value = excluded.setting_value,
         updated_at = datetime('now')`
    );
    const tx = sqlite.transaction(() => {
      for (const [key, value] of Object.entries(updates)) {
        if (key.startsWith('private_')) continue;
        if (typeof value === 'string') {
          upsert.run(crypto.randomUUID(), key, value.trim());
        }
      }
    });
    tx();
    return this.getSiteSettings();
  },

  getAdminDashboardStats(): AnalyticsOverview {
    const counts = sqlite
      .prepare(
        `SELECT
           (SELECT COUNT(*) FROM movies) as totalMovies,
           (SELECT COUNT(*) FROM series) as totalSeries,
           (SELECT COUNT(*) FROM seasons) as totalSeasons,
           (SELECT COUNT(*) FROM episodes) as totalEpisodes,
           (SELECT COUNT(*) FROM movies WHERE status = 'published') +
           (SELECT COUNT(*) FROM series WHERE status = 'published') as publishedCount,
           (SELECT COUNT(*) FROM movies WHERE status = 'draft') +
           (SELECT COUNT(*) FROM series WHERE status = 'draft') as draftCount,
           (SELECT COUNT(*) FROM movie_views) + (SELECT COUNT(*) FROM episode_views) as totalViews,
           (SELECT COUNT(*) FROM movie_views WHERE viewed_at >= datetime('now', '-1 day')) +
           (SELECT COUNT(*) FROM episode_views WHERE viewed_at >= datetime('now', '-1 day')) as dailyViews,
           (SELECT COUNT(*) FROM movie_views WHERE viewed_at >= datetime('now', '-7 days')) +
           (SELECT COUNT(*) FROM episode_views WHERE viewed_at >= datetime('now', '-7 days')) as weeklyViews,
           (SELECT COUNT(*) FROM movie_views WHERE viewed_at >= datetime('now', '-30 days')) +
           (SELECT COUNT(*) FROM episode_views WHERE viewed_at >= datetime('now', '-30 days')) as monthlyViews`
      )
      .get() as any;

    const topMovies = sqlite
      .prepare(
        `SELECT m.id, m.title, m.slug, COUNT(mv.id) as views
         FROM movies m
         LEFT JOIN movie_views mv ON mv.movie_id = m.id
         GROUP BY m.id
         ORDER BY views DESC, m.created_at DESC
         LIMIT 5`
      )
      .all() as Array<{ id: string; title: string; slug: string; views: number }>;

    const topEpisodes = sqlite
      .prepare(
        `SELECT e.id, e.title, s2.title as series_title, sn.season_number, e.episode_number, COUNT(ev.id) as views
         FROM episodes e
         INNER JOIN series s2 ON s2.id = e.series_id
         INNER JOIN seasons sn ON sn.id = e.season_id
         LEFT JOIN episode_views ev ON ev.episode_id = e.id
         GROUP BY e.id
         ORDER BY views DESC, e.created_at DESC
         LIMIT 5`
      )
      .all() as AnalyticsOverview['topEpisodes'];

    const recentMovies = sqlite
      .prepare(
        "SELECT id, 'movie' as type, title, status, upload_status, created_at FROM movies ORDER BY created_at DESC LIMIT 6"
      )
      .all() as any[];

    const recentEpisodes = sqlite
      .prepare(
        "SELECT id, 'episode' as type, title, status, upload_status, created_at FROM episodes ORDER BY created_at DESC LIMIT 6"
      )
      .all() as any[];

    const recentUploads = [...recentMovies, ...recentEpisodes]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 8);

    const recentActivity = sqlite
      .prepare(
        `SELECT a.*, p.email as admin_email
         FROM admin_activity a
         LEFT JOIN profiles p ON p.id = a.admin_id
         ORDER BY a.created_at DESC
         LIMIT 12`
      )
      .all() as AdminActivity[];

    return {
      totalMovies: Number(counts.totalMovies || 0),
      totalSeries: Number(counts.totalSeries || 0),
      totalSeasons: Number(counts.totalSeasons || 0),
      totalEpisodes: Number(counts.totalEpisodes || 0),
      totalViews: Number(counts.totalViews || 0),
      dailyViews: Number(counts.dailyViews || 0),
      weeklyViews: Number(counts.weeklyViews || 0),
      monthlyViews: Number(counts.monthlyViews || 0),
      publishedCount: Number(counts.publishedCount || 0),
      draftCount: Number(counts.draftCount || 0),
      topMovies,
      topEpisodes,
      recentUploads,
      recentActivity,
    };
  },

  isStorageKeyReferenced(key: string): boolean {
    if (!key) return false;
    const movieRef = sqlite
      .prepare(
        'SELECT 1 FROM movies WHERE poster_key = ? OR backdrop_key = ? OR torrent_key = ? OR video_key = ? OR hls_key = ? LIMIT 1'
      )
      .get(key, key, key, key, key);
    if (movieRef) return true;

    const seriesRef = sqlite
      .prepare(
        'SELECT 1 FROM series WHERE poster_key = ? OR backdrop_key = ? OR torrent_key = ? LIMIT 1'
      )
      .get(key, key, key);
    if (seriesRef) return true;

    const episodeRef = sqlite
      .prepare(
        'SELECT 1 FROM episodes WHERE thumbnail_key = ? OR torrent_key = ? OR video_key = ? OR hls_key = ? LIMIT 1'
      )
      .get(key, key, key, key);
    if (episodeRef) return true;

    return false;
  },

  isMediaKeyPubliclyPublished(key: string): boolean {
    if (!key) return false;
    const moviePub = sqlite
      .prepare(
        "SELECT 1 FROM movies WHERE status = 'published' AND (poster_key = ? OR backdrop_key = ? OR torrent_key = ?) LIMIT 1"
      )
      .get(key, key, key);
    if (moviePub) return true;

    const seriesPub = sqlite
      .prepare(
        "SELECT 1 FROM series WHERE status = 'published' AND (poster_key = ? OR backdrop_key = ? OR torrent_key = ?) LIMIT 1"
      )
      .get(key, key, key);
    if (seriesPub) return true;

    const epPub = sqlite
      .prepare(
        `SELECT 1 FROM episodes e
         INNER JOIN series s ON s.id = e.series_id
         WHERE e.status = 'published' AND s.status = 'published'
           AND (e.thumbnail_key = ? OR e.torrent_key = ?)
         LIMIT 1`
      )
      .get(key, key);
    if (epPub) return true;

    const settingRef = sqlite
      .prepare(
        "SELECT 1 FROM site_settings WHERE setting_key IN ('logo_url', 'favicon_url') AND setting_value LIKE ? LIMIT 1"
      )
      .get(`%${key}%`);
    return Boolean(settingRef);
  },

  getSitemapEntries(): Array<{ url: string; lastmod: string }> {
    const movies = sqlite
      .prepare("SELECT slug, updated_at FROM movies WHERE status = 'published'")
      .all() as Array<{ slug: string; updated_at: string }>;
    const series = sqlite
      .prepare("SELECT slug, updated_at FROM series WHERE status = 'published'")
      .all() as Array<{ slug: string; updated_at: string }>;
    const genres = sqlite.prepare('SELECT slug, created_at FROM genres').all() as Array<{
      slug: string;
      created_at: string;
    }>;

    return [
      { url: '/', lastmod: new Date().toISOString() },
      { url: '/movies', lastmod: new Date().toISOString() },
      { url: '/series', lastmod: new Date().toISOString() },
      { url: '/genres', lastmod: new Date().toISOString() },
      ...genres.map((g) => ({ url: `/genre/${g.slug}`, lastmod: g.created_at })),
      ...movies.map((m) => ({ url: `/movie/${m.slug}`, lastmod: m.updated_at })),
      ...series.map((s) => ({ url: `/series/${s.slug}`, lastmod: s.updated_at })),
    ];
  },
};
