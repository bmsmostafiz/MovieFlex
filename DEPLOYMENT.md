# MovieFlix – Setup, Architecture & Deployment Guide

## 1. Local & Preview Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```
3. Start the full-stack server (port `3000`):
   ```bash
   npm run dev
   ```
4. Open `/admin/login` in your browser. On first run (when `ADMIN_PASSCODE` and Supabase are not yet configured), MovieFlix displays the one-time **Initialize Administrator Account** form. Create your admin email and password (minimum 8 characters). Public registration is disabled.

---

## 2. Public Download & Trailer Architecture

- **No Full-Movie Streaming**: Visitors cannot watch full movies or episodes directly on MovieFlix. Direct video uploads (`kind: 'video'` / `'hls'`) are disabled and rejected server-side.
- **Torrent Downloads**: Administrators upload `.torrent` files (stored privately/securely in Cloudflare R2 or local disk) and/or attach `magnet:` URIs with quality and file-size metadata. Visitors download `.torrent` attachments via `/api/public/download/...`.
- **YouTube Trailers**: Official trailers are embedded via YouTube's privacy-enhanced iframe (`youtube-nocookie.com/embed/<VIDEO_ID>`) and linked to YouTube.

---

## 3. Supabase PostgreSQL & Auth Setup

1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and execute the complete migration file:
   `supabase/migrations/001_initial_schema.sql`
   This creates all 13 tables (`profiles`, `movies`, `series`, `seasons`, `episodes`, `genres`, `movie_genres`, `series_genres`, `movie_views`, `episode_views`, `site_settings`, `ad_settings`, `admin_activity`), indexes, foreign keys, cascades, and Row Level Security (RLS) policies.
3. Create your initial administrator user in **Authentication → Users** (disable public signups in **Authentication → Providers → Email**), then promote that user in the SQL Editor:
   ```sql
   INSERT INTO public.profiles (id, email, role)
   VALUES ('<AUTH_USER_UUID>', 'admin@yourdomain.com', 'admin')
   ON CONFLICT (email) DO UPDATE SET role = 'admin';
   ```
4. Set these environment variables (keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-side):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`

---

## 4. Cloudflare R2 `.torrent` & Artwork Storage Setup

MovieFlix uploads `.torrent` files, posters, backdrops, and thumbnails from the admin dashboard directly to Cloudflare R2 using short-lived server-signed S3 upload URLs (`@aws-sdk/client-s3`).

1. In the Cloudflare Dashboard, go to **R2 Object Storage → Create bucket** (e.g., `movieflix-media`).
2. Under **Settings → CORS Policy**, add a policy allowing direct browser `PUT` uploads from your domain:
   ```json
   [
     {
       "AllowedOrigins": ["https://your-domain.com", "http://localhost:3000"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag", "Content-Length", "Content-Range"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
3. Under **Settings → Public Access**, connect a custom domain (e.g. `https://cdn.your-domain.com`) for public artwork and `.torrent` delivery, and set `R2_PUBLIC_DOMAIN`.
4. Under **R2 → Manage R2 API Tokens**, create an API token with **Object Read & Write** permissions for your bucket, and configure:
   - `CLOUDFLARE_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET_NAME`
   - `R2_PUBLIC_DOMAIN`

---

## 5. Adsterra Advertising Integration

1. Open `/admin/advertisements` in the MovieFlix Admin Console.
2. Select any of the 10 placements (`homepage_top`, `homepage_between`, `homepage_bottom`, `movie_details`, `above_player`, `below_player`, `desktop_sidebar`, `series_details`, `episode_watch`, `footer`).
3. Paste your official Adsterra script code, configure Desktop / Mobile visibility, and toggle **Active**.
4. Each ad renders inside an isolated sandboxed container to prevent script duplication and protect site navigation.

---

## 6. Production Build & Vercel Deployment

1. Push your repository to GitHub.
2. Test production build locally:
   ```bash
   npm run build
   npm run lint
   NODE_ENV=production npm start
   ```
3. Import the GitHub repository into **Vercel**, add all environment variables from `.env.example`, and attach your custom domain.
4. Set `NEXT_PUBLIC_SITE_URL` and `APP_URL` to your production `https://` domain so `sitemap.xml`, `robots.txt`, and OpenGraph canonical URLs point to your live domain.
