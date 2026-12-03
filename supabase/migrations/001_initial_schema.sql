-- ==============================================================================
-- MovieFlix PostgreSQL Schema Migration (Supabase)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ------------------------------------------------------------------------------
-- 1. Profiles (Admin & Authenticated Roles)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  password_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles(email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- ------------------------------------------------------------------------------
-- 2. Genres
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.genres (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genres_slug ON public.genres(slug);

-- ------------------------------------------------------------------------------
-- 3. Movies
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.movies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  poster_key TEXT NOT NULL DEFAULT '',
  backdrop_key TEXT NOT NULL DEFAULT '',
  video_key TEXT NOT NULL DEFAULT '',
  hls_key TEXT NOT NULL DEFAULT '',
  video_variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  torrent_key TEXT NOT NULL DEFAULT '',
  magnet_link TEXT NOT NULL DEFAULT '',
  torrent_size TEXT NOT NULL DEFAULT '',
  video_quality TEXT NOT NULL DEFAULT '1080p',
  trailer_youtube_url TEXT NOT NULL DEFAULT '',
  upload_status TEXT NOT NULL DEFAULT 'pending' CHECK (upload_status IN ('pending', 'uploading', 'uploaded', 'processing', 'ready', 'failed')),
  release_year INTEGER NOT NULL CHECK (release_year >= 1900 AND release_year <= 2100),
  duration INTEGER NOT NULL DEFAULT 0 CHECK (duration >= 0),
  language TEXT NOT NULL DEFAULT 'English',
  country TEXT NOT NULL DEFAULT 'United States',
  director TEXT NOT NULL DEFAULT '',
  "cast" TEXT NOT NULL DEFAULT '',
  rating NUMERIC(3,1) NOT NULL DEFAULT 0.0 CHECK (rating >= 0 AND rating <= 10),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_movies_slug ON public.movies(slug);
CREATE INDEX IF NOT EXISTS idx_movies_status ON public.movies(status);
CREATE INDEX IF NOT EXISTS idx_movies_featured ON public.movies(is_featured) WHERE is_featured = TRUE;
CREATE INDEX IF NOT EXISTS idx_movies_release_year ON public.movies(release_year DESC);
CREATE INDEX IF NOT EXISTS idx_movies_created_at ON public.movies(created_at DESC);

-- ------------------------------------------------------------------------------
-- 4. Web Series
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  poster_key TEXT NOT NULL DEFAULT '',
  backdrop_key TEXT NOT NULL DEFAULT '',
  torrent_key TEXT NOT NULL DEFAULT '',
  magnet_link TEXT NOT NULL DEFAULT '',
  torrent_size TEXT NOT NULL DEFAULT '',
  trailer_youtube_url TEXT NOT NULL DEFAULT '',
  release_year INTEGER NOT NULL CHECK (release_year >= 1900 AND release_year <= 2100),
  language TEXT NOT NULL DEFAULT 'English',
  country TEXT NOT NULL DEFAULT 'United States',
  director TEXT NOT NULL DEFAULT '',
  "cast" TEXT NOT NULL DEFAULT '',
  rating NUMERIC(3,1) NOT NULL DEFAULT 0.0 CHECK (rating >= 0 AND rating <= 10),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_series_slug ON public.series(slug);
CREATE INDEX IF NOT EXISTS idx_series_status ON public.series(status);
CREATE INDEX IF NOT EXISTS idx_series_created_at ON public.series(created_at DESC);

-- ------------------------------------------------------------------------------
-- 5. Seasons
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL CHECK (season_number >= 1),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (series_id, season_number)
);

CREATE INDEX IF NOT EXISTS idx_seasons_series_id ON public.seasons(series_id, season_number);

-- ------------------------------------------------------------------------------
-- 6. Episodes
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  season_id UUID NOT NULL REFERENCES public.seasons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  episode_number INTEGER NOT NULL CHECK (episode_number >= 1),
  description TEXT NOT NULL DEFAULT '',
  duration INTEGER NOT NULL DEFAULT 0 CHECK (duration >= 0),
  thumbnail_key TEXT NOT NULL DEFAULT '',
  video_key TEXT NOT NULL DEFAULT '',
  hls_key TEXT NOT NULL DEFAULT '',
  video_variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  torrent_key TEXT NOT NULL DEFAULT '',
  magnet_link TEXT NOT NULL DEFAULT '',
  torrent_size TEXT NOT NULL DEFAULT '',
  video_quality TEXT NOT NULL DEFAULT '1080p',
  trailer_youtube_url TEXT NOT NULL DEFAULT '',
  upload_status TEXT NOT NULL DEFAULT 'pending' CHECK (upload_status IN ('pending', 'uploading', 'uploaded', 'processing', 'ready', 'failed')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (season_id, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_episodes_series_id ON public.episodes(series_id);
CREATE INDEX IF NOT EXISTS idx_episodes_season_id ON public.episodes(season_id, episode_number);
CREATE INDEX IF NOT EXISTS idx_episodes_status ON public.episodes(status);

-- ------------------------------------------------------------------------------
-- 7. Genre Join Tables
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.movie_genres (
  movie_id UUID NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  genre_id UUID NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (movie_id, genre_id)
);

CREATE INDEX IF NOT EXISTS idx_movie_genres_genre_id ON public.movie_genres(genre_id);

CREATE TABLE IF NOT EXISTS public.series_genres (
  series_id UUID NOT NULL REFERENCES public.series(id) ON DELETE CASCADE,
  genre_id UUID NOT NULL REFERENCES public.genres(id) ON DELETE CASCADE,
  PRIMARY KEY (series_id, genre_id)
);

CREATE INDEX IF NOT EXISTS idx_series_genres_genre_id ON public.series_genres(genre_id);

-- ------------------------------------------------------------------------------
-- 8. Analytics View Tracking (Session Deduplicated)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.movie_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id UUID NOT NULL REFERENCES public.movies(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_movie_views_movie_id ON public.movie_views(movie_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_movie_views_session ON public.movie_views(movie_id, session_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS public.episode_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_id TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_episode_views_episode_id ON public.episode_views(episode_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_episode_views_session ON public.episode_views(episode_id, session_id, viewed_at DESC);

-- ------------------------------------------------------------------------------
-- 9. Site Settings & Adsterra Placements
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ad_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  placement TEXT NOT NULL UNIQUE,
  ad_code TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  desktop_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  mobile_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  position TEXT NOT NULL DEFAULT 'standard',
  preview_mode BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ------------------------------------------------------------------------------
-- 10. Admin Activity Audit Log
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_created_at ON public.admin_activity(created_at DESC);

-- ------------------------------------------------------------------------------
-- 11. Updated_at Trigger
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_movies_updated_at ON public.movies;
CREATE TRIGGER trg_movies_updated_at BEFORE UPDATE ON public.movies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_series_updated_at ON public.series;
CREATE TRIGGER trg_series_updated_at BEFORE UPDATE ON public.series FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_episodes_updated_at ON public.episodes;
CREATE TRIGGER trg_episodes_updated_at BEFORE UPDATE ON public.episodes FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ------------------------------------------------------------------------------
-- 12. Row Level Security (RLS)
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movie_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.series_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movie_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ad_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity ENABLE ROW LEVEL SECURITY;

-- Helper function checking admin role via auth.uid()
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Public Read Policies (Published content only)
CREATE POLICY "Public read genres" ON public.genres FOR SELECT USING (TRUE);
CREATE POLICY "Public read published movies" ON public.movies FOR SELECT USING (status = 'published');
CREATE POLICY "Public read published series" ON public.series FOR SELECT USING (status = 'published');
CREATE POLICY "Public read seasons of published series" ON public.seasons FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published')
);
CREATE POLICY "Public read published episodes" ON public.episodes FOR SELECT USING (
  status = 'published' AND EXISTS (SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published')
);
CREATE POLICY "Public read movie_genres" ON public.movie_genres FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.movies m WHERE m.id = movie_id AND m.status = 'published')
);
CREATE POLICY "Public read series_genres" ON public.series_genres FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.series s WHERE s.id = series_id AND s.status = 'published')
);
CREATE POLICY "Public read public site_settings" ON public.site_settings FOR SELECT USING (
  setting_key NOT LIKE 'private_%'
);
CREATE POLICY "Public read active ad_settings" ON public.ad_settings FOR SELECT USING (is_active = TRUE);

-- Admin Full Access Policies
CREATE POLICY "Admin full access profiles" ON public.profiles FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access genres" ON public.genres FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access movies" ON public.movies FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access series" ON public.series FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access seasons" ON public.seasons FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access episodes" ON public.episodes FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access movie_genres" ON public.movie_genres FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access series_genres" ON public.series_genres FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access site_settings" ON public.site_settings FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access ad_settings" ON public.ad_settings FOR ALL USING (public.is_admin());
CREATE POLICY "Admin full access admin_activity" ON public.admin_activity FOR ALL USING (public.is_admin());
CREATE POLICY "Admin read views" ON public.movie_views FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin read episode views" ON public.episode_views FOR SELECT USING (public.is_admin());

-- ------------------------------------------------------------------------------
-- 13. Seed Default Genres & Ad Placements (No sample movies or series)
-- ------------------------------------------------------------------------------
INSERT INTO public.genres (name, slug, description) VALUES
  ('Action', 'action', 'High-stakes sequences, martial arts, and kinetic thrills.'),
  ('Adventure', 'adventure', 'Expeditions, quests, and uncharted horizons.'),
  ('Animation', 'animation', 'Hand-drawn, stop-motion, and computer-animated storytelling.'),
  ('Comedy', 'comedy', 'Sharp wit, character humor, and ensemble farce.'),
  ('Crime', 'crime', 'Heists, investigations, and underworld dramas.'),
  ('Documentary', 'documentary', 'Non-fiction cinema exploring real lives and events.'),
  ('Drama', 'drama', 'Character-driven narratives and emotional depth.'),
  ('Family', 'family', 'Stories crafted for audiences of all ages.'),
  ('Fantasy', 'fantasy', 'Mythic worlds, folklore, and speculative wonder.'),
  ('Horror', 'horror', 'Atmospheric dread, psychological terror, and suspense.'),
  ('Mystery', 'mystery', 'Enigmas, whodunits, and investigative puzzles.'),
  ('Romance', 'romance', 'Intimate relationships and heartfelt drama.'),
  ('Science Fiction', 'science-fiction', 'Speculative futures, technology, and cosmic voyages.'),
  ('Thriller', 'thriller', 'Relentless tension, espionage, and psychological stakes.')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.ad_settings (placement, position) VALUES
  ('homepage_top', 'above_fold'),
  ('homepage_between', 'in_feed'),
  ('homepage_bottom', 'bottom'),
  ('movie_details', 'details_banner'),
  ('above_player', 'player_top'),
  ('below_player', 'player_bottom'),
  ('desktop_sidebar', 'sidebar'),
  ('series_details', 'details_banner'),
  ('episode_watch', 'player_bottom'),
  ('footer', 'footer')
ON CONFLICT (placement) DO NOTHING;

INSERT INTO public.site_settings (setting_key, setting_value) VALUES
  ('site_title', 'MovieFlix'),
  ('site_description', 'Stream curated independent movies and original web series in high definition without sign-up.'),
  ('contact_email', 'legal@movieflix.example'),
  ('footer_text', 'All content streamed on MovieFlix is authorized for distribution by its respective rights holders.'),
  ('logo_url', ''),
  ('favicon_url', ''),
  ('social_twitter', ''),
  ('social_youtube', ''),
  ('social_instagram', ''),
  ('seo_keywords', 'independent cinema, web series, streaming, hd movies')
ON CONFLICT (setting_key) DO NOTHING;
