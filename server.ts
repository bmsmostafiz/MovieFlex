import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  createRateLimiter,
  hashPassword,
  isAuthorizedAdminEmail,
  safeCompareSecret,
  sanitizeAdCode,
  signAdminToken,
  verifyAdminToken,
  verifyMediaAccessToken,
  verifyPassword,
} from './src/server/security.ts';
import {
  db,
  getIntegrationStatus,
  getSupabaseAdmin,
  isSupabaseConfigured,
} from './src/server/db.ts';
import { extractBearerToken, requireAdmin, type AuthenticatedRequest } from './src/server/auth.ts';
import {
  abortMultipart,
  completeMultipart,
  createMultipartPartTarget,
  createSingleUploadTarget,
  deleteStorageObject,
  generateStorageKey,
  initiateMultipart,
  isR2Configured,
  resolveLocalMediaPath,
  resolvePublicMediaUrl,
  writeLocalMultipartChunk,
  writeLocalSingleFile,
} from './src/server/storage.ts';
import {
  extractYouTubeVideoId,
  isValidMagnetUri,
  isValidSlug,
  slugify,
  validateUploadMetadata,
  type UploadMediaKind,
} from './src/lib/validation.ts';

const PORT = Number(process.env.PORT || 3000);

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 30,
  message: 'Too many authentication attempts. Please wait 15 minutes.',
});

const viewLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Rate limit exceeded for analytics.',
});

const searchLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 90,
});

function getSafeMediaMime(filePath: string): string | null {
  const ext = path.extname(filePath).toLowerCase();
  const map: Record<string, string> = {
    '.torrent': 'application/x-bittorrent',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
  };
  return map[ext] || null;
}

function sendTorrentAttachment(res: express.Response, torrentKey: string, downloadFilename: string) {
  const safeName = `${slugify(downloadFilename) || 'movieflix'}.torrent`;
  const localPath = resolveLocalMediaPath(torrentKey);
  if (!localPath || !fs.existsSync(localPath)) {
    return res.status(404).json({ error: 'Torrent file not found.' });
  }
  res.setHeader('Content-Type', 'application/x-bittorrent');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'public, max-age=3600');
  fs.createReadStream(localPath).pipe(res);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.path.startsWith('/admin') || req.path.startsWith('/api/admin')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  // Raw binary upload endpoints for local storage fallback
  app.put(
    '/api/admin/uploads/local-put',
    requireAdmin,
    express.raw({ type: '*/*', limit: '26mb' }),
    (req, res) => {
      try {
        const key = String(req.query.key || '');
        if (!key || !Buffer.isBuffer(req.body)) {
          return res.status(400).json({ error: 'Missing storage key or binary payload.' });
        }
        writeLocalSingleFile(key, req.body);
        return res.json({ ok: true, key });
      } catch (err: any) {
        return res.status(400).json({ error: err.message || 'Upload failed.' });
      }
    }
  );

  app.put(
    '/api/admin/uploads/local-part',
    requireAdmin,
    express.raw({ type: '*/*', limit: '26mb' }),
    (req, res) => {
      try {
        const uploadId = String(req.query.uploadId || '');
        const partNumber = Number(req.query.partNumber || 0);
        if (!uploadId || !Number.isInteger(partNumber) || partNumber < 1 || !Buffer.isBuffer(req.body)) {
          return res.status(400).json({ error: 'Invalid upload part request.' });
        }
        const etag = writeLocalMultipartChunk(uploadId, partNumber, req.body);
        res.setHeader('ETag', etag);
        return res.json({ etag, partNumber });
      } catch (err: any) {
        return res.status(400).json({ error: err.message || 'Chunk upload failed.' });
      }
    }
  );

  app.use(express.json({ limit: '2mb' }));

  // ============================================================================
  // Media Serving (Artwork & .torrent files only — no full-movie video streaming)
  // ============================================================================
  app.get(/^\/api\/media\/(.+)$/, (req, res) => {
    const rawKey = decodeURIComponent((req.params as any)[0] || '');
    const localPath = resolveLocalMediaPath(rawKey);
    if (!localPath) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }

    const contentType = getSafeMediaMime(localPath);
    if (!contentType) {
      return res.status(403).json({
        error: 'Direct video streaming is disabled. Only artwork and .torrent files are served.',
      });
    }

    if (!fs.existsSync(localPath)) {
      return res.status(404).json({ error: 'Media asset not found.' });
    }

    const isPublic = db.isMediaKeyPubliclyPublished(rawKey);
    if (!isPublic) {
      const token = String(req.query.token || '');
      const exp = String(req.query.exp || '');
      const bearer = extractBearerToken(req);
      const validAdmin = bearer ? Boolean(verifyAdminToken(bearer)) : false;
      const validSigned = token && exp ? verifyMediaAccessToken(rawKey, token, exp) : false;
      if (!validAdmin && !validSigned) {
        return res.status(403).json({ error: 'Signed token required for draft assets.' });
      }
    }

    const stat = fs.statSync(localPath);
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'Cache-Control': isPublic ? 'public, max-age=3600' : 'private, no-store',
    });
    fs.createReadStream(localPath).pipe(res);
  });

  // ============================================================================
  // Public Torrent Download Endpoints (No Login Required)
  // ============================================================================
  app.get('/api/public/download/movie/:slug', async (req, res) => {
    const movie = await db.getMovieBySlug(req.params.slug, false);
    if (!movie || !movie.torrent_key) {
      return res.status(404).json({ error: 'Movie torrent file not found.' });
    }
    const localPath = resolveLocalMediaPath(movie.torrent_key);
    if (localPath && fs.existsSync(localPath)) {
      return sendTorrentAttachment(res, movie.torrent_key, `${movie.slug}-${movie.release_year}`);
    }
    if (isR2Configured()) {
      const signed = await resolvePublicMediaUrl(movie.torrent_key, { isPrivateDraft: false });
      return res.redirect(signed);
    }
    return res.status(404).json({ error: 'Torrent file not found.' });
  });

  app.get('/api/public/download/series/:slug', async (req, res) => {
    const series = await db.getSeriesBySlug(req.params.slug, false);
    if (!series || !series.torrent_key) {
      return res.status(404).json({ error: 'Series torrent file not found.' });
    }
    const localPath = resolveLocalMediaPath(series.torrent_key);
    if (localPath && fs.existsSync(localPath)) {
      return sendTorrentAttachment(res, series.torrent_key, `${series.slug}-${series.release_year}`);
    }
    if (isR2Configured()) {
      const signed = await resolvePublicMediaUrl(series.torrent_key, { isPrivateDraft: false });
      return res.redirect(signed);
    }
    return res.status(404).json({ error: 'Torrent file not found.' });
  });

  app.get('/api/public/download/episode/:episodeId', async (req, res) => {
    const ep = db.getPublishedEpisodeTorrent(req.params.episodeId);
    if (!ep || !ep.torrent_key) {
      return res.status(404).json({ error: 'Episode torrent file not found.' });
    }
    const localPath = resolveLocalMediaPath(ep.torrent_key);
    if (localPath && fs.existsSync(localPath)) {
      return sendTorrentAttachment(res, ep.torrent_key, ep.title);
    }
    if (isR2Configured()) {
      const signed = await resolvePublicMediaUrl(ep.torrent_key, { isPrivateDraft: false });
      return res.redirect(signed);
    }
    return res.status(404).json({ error: 'Torrent file not found.' });
  });

  // ============================================================================
  // SEO: Sitemap & Robots.txt
  // ============================================================================
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.APP_URL ||
      `${req.protocol}://${req.get('host')}`
    ).replace(/\/+$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.APP_URL ||
      `${req.protocol}://${req.get('host')}`
    ).replace(/\/+$/, '');
    const entries = db.getSitemapEntries();
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries
  .map(
    (entry) => `  <url>
    <loc>${baseUrl}${entry.url}</loc>
    <lastmod>${new Date(entry.lastmod).toISOString()}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // ============================================================================
  // Public API Routes
  // ============================================================================
  app.get('/api/public/bootstrap', (_req, res) => {
    res.json({
      settings: db.getSiteSettings(),
      ads: db.getAdSettings(true),
      genres: db.getGenres(),
    });
  });

  app.get('/api/public/home', async (_req, res) => {
    try {
      const data = await db.getPublicHomeData();
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to load homepage catalog.' });
    }
  });

  app.get('/api/public/movies', async (req, res) => {
    try {
      const result = await db.listMovies({
        status: 'published',
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        genreSlug: typeof req.query.genre === 'string' ? req.query.genre : undefined,
        year: req.query.year ? Number(req.query.year) : undefined,
        language: typeof req.query.language === 'string' ? req.query.language : undefined,
        sort:
          req.query.sort === 'popular' || req.query.sort === 'rating'
            ? req.query.sort
            : 'newest',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 18,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to load movies.' });
    }
  });

  app.get('/api/public/movies/:slug', async (req, res) => {
    try {
      const movie = await db.getMovieBySlug(req.params.slug, false);
      if (!movie) return res.status(404).json({ error: 'Movie not found.' });
      const genreIds = (movie.genres || []).map((g) => g.id);
      const related = await db.getRelatedMovies(movie.id, genreIds);
      res.json({ movie, related });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to load movie.' });
    }
  });

  app.get('/api/public/series', async (req, res) => {
    try {
      const result = await db.listSeries({
        status: 'published',
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        genreSlug: typeof req.query.genre === 'string' ? req.query.genre : undefined,
        year: req.query.year ? Number(req.query.year) : undefined,
        language: typeof req.query.language === 'string' ? req.query.language : undefined,
        sort:
          req.query.sort === 'popular' || req.query.sort === 'rating'
            ? req.query.sort
            : 'newest',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 18,
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to load web series.' });
    }
  });

  app.get('/api/public/series/:slug', async (req, res) => {
    try {
      const series = await db.getSeriesBySlug(req.params.slug, false);
      if (!series) return res.status(404).json({ error: 'Web series not found.' });
      res.json({ series });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to load web series.' });
    }
  });

  app.get('/api/public/genres', (_req, res) => {
    res.json({ genres: db.getGenres() });
  });

  app.get('/api/public/genres/:slug', async (req, res) => {
    const genre = db.getGenreBySlug(req.params.slug);
    if (!genre) return res.status(404).json({ error: 'Genre not found.' });
    const [movies, series] = await Promise.all([
      db.listMovies({ status: 'published', genreSlug: genre.slug, limit: 24 }),
      db.listSeries({ status: 'published', genreSlug: genre.slug, limit: 24 }),
    ]);
    res.json({ genre, movies: movies.items, series: series.items });
  });

  app.get('/api/public/search', searchLimiter, async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const results = await db.searchCatalog(q);
    res.json(results);
  });

  app.post('/api/analytics/view', viewLimiter, (req, res) => {
    const { type, targetId, sessionId } = req.body || {};
    if ((type !== 'movie' && type !== 'episode') || typeof targetId !== 'string' || typeof sessionId !== 'string') {
      return res.status(400).json({ error: 'Invalid analytics payload.' });
    }
    const recorded = db.recordView(type, targetId, sessionId);
    res.json({ recorded });
  });

  // ============================================================================
  // Admin Auth Routes
  // ============================================================================
  app.get('/api/admin/auth/status', (_req, res) => {
    const info = db.getAuthInfo();
    const integrations = getIntegrationStatus();
    res.json({
      hasAdminAccount: info.hasAdminAccount,
      envPasscodeConfigured: info.envPasscodeConfigured,
      requiresSetup: !info.hasAdminAccount && !info.envPasscodeConfigured && !isSupabaseConfigured(),
      integrations,
    });
  });

  app.post('/api/admin/auth/setup', authLimiter, (req, res) => {
    try {
      const { email, password } = req.body || {};
      const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!normalizedEmail || !normalizedEmail.includes('@') || typeof password !== 'string' || password.length < 8) {
        return res.status(400).json({ error: 'Valid email and password (minimum 8 characters) required.' });
      }
      if (!isAuthorizedAdminEmail(normalizedEmail)) {
        return res.status(403).json({
          error: 'Registration blocked: only the authorized site owner can initialize the admin console.',
        });
      }
      const info = db.getAuthInfo();
      if (info.hasAdminAccount || info.envPasscodeConfigured || isSupabaseConfigured()) {
        return res.status(409).json({ error: 'Administrator account is already configured.' });
      }
      const passwordHash = hashPassword(password);
      const admin = db.claimFirstAdmin(normalizedEmail, passwordHash);
      const token = signAdminToken({ sub: admin.id, email: admin.email, role: 'admin' });
      db.logAdminActivity({
        adminId: admin.id,
        action: 'admin_setup',
        resourceType: 'profile',
        resourceId: admin.id,
        details: `Initialized primary administrator (${admin.email})`,
      });
      return res.status(201).json({
        token,
        admin: { id: admin.id, email: admin.email, role: 'admin' },
      });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Setup failed.' });
    }
  });

  app.post('/api/admin/auth/login', authLimiter, async (req, res) => {
    try {
      const { email, password } = req.body || {};
      if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const normalizedEmail = email.trim().toLowerCase();
      if (!isAuthorizedAdminEmail(normalizedEmail)) {
        return res.status(403).json({
          error: 'Access denied: only the authorized site owner can sign in to the admin console.',
        });
      }

      const envPasscode = process.env.ADMIN_PASSCODE?.trim();
      if (envPasscode && safeCompareSecret(password, envPasscode)) {
        const token = signAdminToken({
          sub: 'env-admin',
          email: normalizedEmail,
          role: 'admin',
        });
        return res.json({
          token,
          admin: { id: 'env-admin', email: normalizedEmail, role: 'admin' },
        });
      }

      const supabase = getSupabaseAdmin();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (!error && data.user) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('id, email, role')
            .eq('id', data.user.id)
            .single();
          if (profile?.role === 'admin' && isAuthorizedAdminEmail(profile.email)) {
            const token = signAdminToken({
              sub: profile.id,
              email: profile.email,
              role: 'admin',
            });
            return res.json({
              token,
              admin: { id: profile.id, email: profile.email, role: 'admin' },
            });
          }
          return res.status(403).json({ error: 'Account does not have administrator permissions.' });
        }
      }

      const admin = db.findAdminByEmail(normalizedEmail);
      if (!admin || !admin.password_hash || !verifyPassword(password, admin.password_hash)) {
        return res.status(401).json({ error: 'Invalid administrator credentials.' });
      }

      const token = signAdminToken({ sub: admin.id, email: admin.email, role: 'admin' });
      db.logAdminActivity({
        adminId: admin.id,
        action: 'login',
        resourceType: 'session',
        details: `Admin login (${admin.email})`,
      });
      return res.json({
        token,
        admin: { id: admin.id, email: admin.email, role: 'admin' },
      });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Authentication failed.' });
    }
  });

  app.get('/api/admin/auth/me', requireAdmin, (req: AuthenticatedRequest, res) => {
    res.json({ admin: req.admin });
  });

  // ============================================================================
  // Protected Admin Routes
  // ============================================================================
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    res.json({
      analytics: db.getAdminDashboardStats(),
      integrations: getIntegrationStatus(),
    });
  });

  app.post('/api/admin/uploads/sign-single', requireAdmin, async (req, res) => {
    try {
      const { kind, filename, mimeType, sizeBytes } = req.body || {};
      const check = validateUploadMetadata({
        kind: kind as UploadMediaKind,
        filename,
        mimeType,
        sizeBytes: Number(sizeBytes),
      });
      if (check.valid === false) {
        return res.status(400).json({ error: check.error });
      }
      const key = generateStorageKey(kind, filename, check.ext);
      const target = await createSingleUploadTarget({
        key,
        contentType: mimeType || 'application/octet-stream',
      });
      return res.json(target);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to sign upload URL.' });
    }
  });

  app.post('/api/admin/uploads/initiate', requireAdmin, async (req, res) => {
    try {
      const { kind, filename, mimeType, sizeBytes } = req.body || {};
      const check = validateUploadMetadata({
        kind: kind as UploadMediaKind,
        filename,
        mimeType,
        sizeBytes: Number(sizeBytes),
      });
      if (check.valid === false) {
        return res.status(400).json({ error: check.error });
      }
      const key = generateStorageKey(kind, filename, check.ext);
      const session = await initiateMultipart({
        key,
        contentType: mimeType || 'application/x-bittorrent',
      });
      return res.json(session);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to initiate upload.' });
    }
  });

  app.post('/api/admin/uploads/part-url', requireAdmin, async (req, res) => {
    try {
      const { key, uploadId, partNumber } = req.body || {};
      if (!key || !uploadId || !Number.isInteger(Number(partNumber))) {
        return res.status(400).json({ error: 'Invalid part upload request.' });
      }
      const target = await createMultipartPartTarget({
        key,
        uploadId,
        partNumber: Number(partNumber),
      });
      return res.json(target);
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to sign part URL.' });
    }
  });

  app.post('/api/admin/uploads/complete', requireAdmin, async (req, res) => {
    try {
      const { key, uploadId, parts } = req.body || {};
      if (!key || !uploadId || !Array.isArray(parts) || parts.length === 0) {
        return res.status(400).json({ error: 'Invalid multipart completion payload.' });
      }
      await completeMultipart({ key, uploadId, parts });
      return res.json({ ok: true, key });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to complete upload.' });
    }
  });

  app.post('/api/admin/uploads/abort', requireAdmin, async (req, res) => {
    try {
      const { key, uploadId } = req.body || {};
      if (key && uploadId) {
        await abortMultipart({ key, uploadId });
      }
      return res.json({ ok: true });
    } catch (err: any) {
      return res.status(500).json({ error: err.message || 'Failed to abort upload.' });
    }
  });

  // --- Admin Movies CRUD ---
  app.get('/api/admin/movies', requireAdmin, async (req, res) => {
    const result = await db.listMovies({
      status:
        req.query.status === 'published' || req.query.status === 'draft'
          ? req.query.status
          : 'all',
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });
    res.json(result);
  });

  app.get('/api/admin/movies/:id', requireAdmin, async (req, res) => {
    const movie = await db.getMovieById(req.params.id);
    if (!movie) return res.status(404).json({ error: 'Movie not found.' });
    res.json({ movie });
  });

  app.post('/api/admin/movies', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (!body.title || typeof body.title !== 'string') {
        return res.status(400).json({ error: 'Movie title is required.' });
      }
      const slug = slugify(body.slug || body.title);
      if (!isValidSlug(slug)) {
        return res.status(400).json({ error: 'Invalid movie slug format.' });
      }
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format (must start with magnet:?xt=urn:btih:).' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL or video ID.' });
      }
      const movie = await db.createMovie({
        title: body.title,
        slug,
        description: body.description || '',
        poster_key: body.poster_key || '',
        backdrop_key: body.backdrop_key || '',
        torrent_key: body.torrent_key || '',
        magnet_link: body.magnet_link || '',
        torrent_size: body.torrent_size || '',
        video_quality: body.video_quality || '1080p',
        trailer_youtube_url: body.trailer_youtube_url || '',
        upload_status: body.upload_status || (body.torrent_key || body.magnet_link ? 'ready' : 'pending'),
        release_year: Number(body.release_year || new Date().getFullYear()),
        duration: Number(body.duration || 0),
        language: body.language || 'English',
        country: body.country || 'United States',
        director: body.director || '',
        cast: body.cast || '',
        rating: Number(body.rating || 0),
        is_featured: Boolean(body.is_featured),
        status: body.status === 'published' ? 'published' : 'draft',
        genre_ids: Array.isArray(body.genre_ids) ? body.genre_ids : [],
      });
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'create_movie',
        resourceType: 'movie',
        resourceId: movie.id,
        details: `Created movie torrent "${movie.title}" (${movie.status})`,
      });
      return res.status(201).json({ movie });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to create movie.' });
    }
  });

  app.patch('/api/admin/movies/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format.' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL or video ID.' });
      }
      const { movie, orphanKeys } = await db.updateMovie(req.params.id, body);
      if (!movie) return res.status(404).json({ error: 'Movie not found.' });
      await Promise.all(orphanKeys.map(deleteStorageObject));
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'update_movie',
        resourceType: 'movie',
        resourceId: movie.id,
        details: `Updated movie "${movie.title}"`,
      });
      return res.json({ movie });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to update movie.' });
    }
  });

  app.delete('/api/admin/movies/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const existing = await db.getMovieById(req.params.id);
    const { deleted, orphanKeys } = db.deleteMovie(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Movie not found.' });
    await Promise.all(orphanKeys.map(deleteStorageObject));
    db.logAdminActivity({
      adminId: req.admin?.sub || null,
      action: 'delete_movie',
      resourceType: 'movie',
      resourceId: req.params.id,
      details: `Deleted movie "${existing?.title || req.params.id}"`,
    });
    res.json({ ok: true });
  });

  // --- Admin Series, Seasons & Episodes ---
  app.get('/api/admin/series', requireAdmin, async (req, res) => {
    const result = await db.listSeries({
      status:
        req.query.status === 'published' || req.query.status === 'draft'
          ? req.query.status
          : 'all',
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
      page: req.query.page ? Number(req.query.page) : 1,
      limit: req.query.limit ? Number(req.query.limit) : 25,
    });
    res.json(result);
  });

  app.get('/api/admin/series/:id', requireAdmin, async (req, res) => {
    const series = await db.getSeriesById(req.params.id);
    if (!series) return res.status(404).json({ error: 'Series not found.' });
    res.json({ series });
  });

  app.post('/api/admin/series', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (!body.title || typeof body.title !== 'string') {
        return res.status(400).json({ error: 'Series title is required.' });
      }
      const slug = slugify(body.slug || body.title);
      if (!isValidSlug(slug)) {
        return res.status(400).json({ error: 'Invalid series slug.' });
      }
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format.' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL.' });
      }
      const series = await db.createSeries({
        title: body.title,
        slug,
        description: body.description || '',
        poster_key: body.poster_key || '',
        backdrop_key: body.backdrop_key || '',
        torrent_key: body.torrent_key || '',
        magnet_link: body.magnet_link || '',
        torrent_size: body.torrent_size || '',
        trailer_youtube_url: body.trailer_youtube_url || '',
        release_year: Number(body.release_year || new Date().getFullYear()),
        language: body.language || 'English',
        country: body.country || 'United States',
        director: body.director || '',
        cast: body.cast || '',
        rating: Number(body.rating || 0),
        is_featured: Boolean(body.is_featured),
        status: body.status === 'published' ? 'published' : 'draft',
        genre_ids: Array.isArray(body.genre_ids) ? body.genre_ids : [],
      });
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'create_series',
        resourceType: 'series',
        resourceId: series.id,
        details: `Created web series "${series.title}"`,
      });
      return res.status(201).json({ series });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to create series.' });
    }
  });

  app.patch('/api/admin/series/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format.' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL.' });
      }
      const { series, orphanKeys } = await db.updateSeries(req.params.id, body);
      if (!series) return res.status(404).json({ error: 'Series not found.' });
      await Promise.all(orphanKeys.map(deleteStorageObject));
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'update_series',
        resourceType: 'series',
        resourceId: series.id,
        details: `Updated web series "${series.title}"`,
      });
      return res.json({ series });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to update series.' });
    }
  });

  app.delete('/api/admin/series/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const existing = await db.getSeriesById(req.params.id);
    const { deleted, orphanKeys } = db.deleteSeries(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Series not found.' });
    await Promise.all(orphanKeys.map(deleteStorageObject));
    db.logAdminActivity({
      adminId: req.admin?.sub || null,
      action: 'delete_series',
      resourceType: 'series',
      resourceId: req.params.id,
      details: `Deleted web series "${existing?.title || req.params.id}"`,
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/series/:seriesId/seasons', requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const { season_number, title, description } = req.body || {};
      const season = db.createSeason({
        series_id: req.params.seriesId,
        season_number: Number(season_number || 1),
        title: title || `Season ${season_number || 1}`,
        description: description || '',
      });
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'create_season',
        resourceType: 'season',
        resourceId: season.id,
        details: `Added ${season.title}`,
      });
      return res.status(201).json({ season });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to create season.' });
    }
  });

  app.patch('/api/admin/seasons/:id', requireAdmin, (req, res) => {
    try {
      const season = db.updateSeason(req.params.id, req.body || {});
      if (!season) return res.status(404).json({ error: 'Season not found.' });
      res.json({ season });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update season.' });
    }
  });

  app.delete('/api/admin/seasons/:id', requireAdmin, async (req, res) => {
    const { deleted, orphanKeys } = db.deleteSeason(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Season not found.' });
    await Promise.all(orphanKeys.map(deleteStorageObject));
    res.json({ ok: true });
  });

  app.post('/api/admin/episodes', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (!body.series_id || !body.season_id || !body.title) {
        return res.status(400).json({ error: 'Series, season, and episode title are required.' });
      }
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format.' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL.' });
      }
      const episode = await db.createEpisode({
        series_id: body.series_id,
        season_id: body.season_id,
        title: body.title,
        episode_number: Number(body.episode_number || 1),
        description: body.description || '',
        duration: Number(body.duration || 0),
        thumbnail_key: body.thumbnail_key || '',
        torrent_key: body.torrent_key || '',
        magnet_link: body.magnet_link || '',
        torrent_size: body.torrent_size || '',
        video_quality: body.video_quality || '1080p',
        trailer_youtube_url: body.trailer_youtube_url || '',
        upload_status: body.upload_status || (body.torrent_key || body.magnet_link ? 'ready' : 'pending'),
        status: body.status === 'published' ? 'published' : 'draft',
      });
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'create_episode',
        resourceType: 'episode',
        resourceId: episode.id,
        details: `Added Episode ${episode.episode_number}: "${episode.title}"`,
      });
      return res.status(201).json({ episode });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to create episode.' });
    }
  });

  app.patch('/api/admin/episodes/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body || {};
      if (body.magnet_link && !isValidMagnetUri(body.magnet_link)) {
        return res.status(400).json({ error: 'Invalid magnet URI format.' });
      }
      if (body.trailer_youtube_url && !extractYouTubeVideoId(body.trailer_youtube_url)) {
        return res.status(400).json({ error: 'Invalid YouTube trailer URL.' });
      }
      const { episode, orphanKeys } = await db.updateEpisode(req.params.id, body);
      if (!episode) return res.status(404).json({ error: 'Episode not found.' });
      await Promise.all(orphanKeys.map(deleteStorageObject));
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'update_episode',
        resourceType: 'episode',
        resourceId: episode.id,
        details: `Updated episode "${episode.title}"`,
      });
      return res.json({ episode });
    } catch (err: any) {
      return res.status(400).json({ error: err.message || 'Failed to update episode.' });
    }
  });

  app.delete('/api/admin/episodes/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
    const { deleted, orphanKeys } = db.deleteEpisode(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Episode not found.' });
    await Promise.all(orphanKeys.map(deleteStorageObject));
    db.logAdminActivity({
      adminId: req.admin?.sub || null,
      action: 'delete_episode',
      resourceType: 'episode',
      resourceId: req.params.id,
      details: `Deleted episode ${req.params.id}`,
    });
    res.json({ ok: true });
  });

  // --- Admin Genres ---
  app.get('/api/admin/genres', requireAdmin, (_req, res) => {
    res.json({ genres: db.getGenres() });
  });

  app.post('/api/admin/genres', requireAdmin, (req: AuthenticatedRequest, res) => {
    try {
      const genre = db.createGenre(req.body || {});
      db.logAdminActivity({
        adminId: req.admin?.sub || null,
        action: 'create_genre',
        resourceType: 'genre',
        resourceId: genre.id,
        details: `Created genre "${genre.name}"`,
      });
      res.status(201).json({ genre });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to create genre.' });
    }
  });

  app.patch('/api/admin/genres/:id', requireAdmin, (req, res) => {
    try {
      const genre = db.updateGenre(req.params.id, req.body || {});
      if (!genre) return res.status(404).json({ error: 'Genre not found.' });
      res.json({ genre });
    } catch (err: any) {
      res.status(400).json({ error: err.message || 'Failed to update genre.' });
    }
  });

  app.delete('/api/admin/genres/:id', requireAdmin, (req, res) => {
    const deleted = db.deleteGenre(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Genre not found.' });
    res.json({ ok: true });
  });

  // --- Admin Adsterra Management ---
  app.get('/api/admin/advertisements', requireAdmin, (_req, res) => {
    res.json({ placements: db.getAdSettings(false) });
  });

  app.put('/api/admin/advertisements/:placement', requireAdmin, (req: AuthenticatedRequest, res) => {
    const body = req.body || {};
    const updated = db.updateAdSetting(req.params.placement, {
      ad_code: body.ad_code !== undefined ? sanitizeAdCode(body.ad_code) : undefined,
      is_active: body.is_active,
      desktop_enabled: body.desktop_enabled,
      mobile_enabled: body.mobile_enabled,
      preview_mode: body.preview_mode,
    });
    if (!updated) return res.status(404).json({ error: 'Ad placement not found.' });
    db.logAdminActivity({
      adminId: req.admin?.sub || null,
      action: 'update_ad_placement',
      resourceType: 'ad_settings',
      resourceId: updated.placement,
      details: `Updated Adsterra placement "${updated.placement}" (active: ${updated.is_active})`,
    });
    res.json({ placement: updated });
  });

  // --- Admin Website Settings ---
  app.get('/api/admin/settings', requireAdmin, (_req, res) => {
    res.json({
      settings: db.getSiteSettings(),
      integrations: getIntegrationStatus(),
    });
  });

  app.put('/api/admin/settings', requireAdmin, (req: AuthenticatedRequest, res) => {
    const settings = db.updateSiteSettings(req.body || {});
    db.logAdminActivity({
      adminId: req.admin?.sub || null,
      action: 'update_site_settings',
      resourceType: 'site_settings',
      details: 'Updated public website & SEO settings',
    });
    res.json({ settings });
  });

  // ============================================================================
  // Vite Middleware (Dev) or Static Dist Serving (Prod)
  // ============================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MovieFlix server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MovieFlix server:', err);
  process.exit(1);
});
