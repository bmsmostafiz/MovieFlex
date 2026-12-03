export type ContentStatus = 'draft' | 'published';

export type UploadStatus =
  | 'pending'
  | 'uploading'
  | 'uploaded'
  | 'processing'
  | 'ready'
  | 'failed';

export interface VideoVariant {
  label: string;
  key: string;
  mimeType: string;
  url?: string;
}

export interface Genre {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
  movie_count?: number;
  series_count?: number;
}

export interface Movie {
  id: string;
  title: string;
  slug: string;
  description: string;
  poster_key: string;
  backdrop_key: string;
  video_key: string;
  hls_key: string;
  video_variants: VideoVariant[];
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
  created_at: string;
  updated_at: string;
  genres?: Genre[];
  views_count?: number;
  poster_url?: string;
  backdrop_url?: string;
  torrent_url?: string;
}

export interface Episode {
  id: string;
  series_id: string;
  season_id: string;
  season_number?: number;
  title: string;
  episode_number: number;
  description: string;
  duration: number;
  thumbnail_key: string;
  video_key: string;
  hls_key: string;
  video_variants: VideoVariant[];
  torrent_key: string;
  magnet_link: string;
  torrent_size: string;
  video_quality: string;
  trailer_youtube_url: string;
  upload_status: UploadStatus;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
  views_count?: number;
  thumbnail_url?: string;
  torrent_url?: string;
}

export interface Season {
  id: string;
  series_id: string;
  season_number: number;
  title: string;
  description: string;
  created_at: string;
  episodes?: Episode[];
}

export interface Series {
  id: string;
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
  created_at: string;
  updated_at: string;
  genres?: Genre[];
  seasons?: Season[];
  seasons_count?: number;
  episodes_count?: number;
  views_count?: number;
  poster_url?: string;
  backdrop_url?: string;
  torrent_url?: string;
}

export type AdPlacementKey =
  | 'homepage_top'
  | 'homepage_between'
  | 'homepage_bottom'
  | 'movie_details'
  | 'above_player'
  | 'below_player'
  | 'desktop_sidebar'
  | 'series_details'
  | 'episode_watch'
  | 'footer';

export interface AdSetting {
  id: string;
  placement: AdPlacementKey;
  ad_code: string;
  is_active: boolean;
  desktop_enabled: boolean;
  mobile_enabled: boolean;
  position: string;
  preview_mode: boolean;
  updated_at: string;
}

export interface SiteSettings {
  site_title: string;
  site_description: string;
  contact_email: string;
  footer_text: string;
  logo_url: string;
  favicon_url: string;
  social_twitter: string;
  social_youtube: string;
  social_instagram: string;
  seo_keywords: string;
  [key: string]: string;
}

export interface AdminActivity {
  id: string;
  admin_id: string | null;
  admin_email?: string;
  action: string;
  resource_type: string;
  resource_id: string;
  details: string;
  created_at: string;
}

export interface AnalyticsOverview {
  totalMovies: number;
  totalSeries: number;
  totalSeasons: number;
  totalEpisodes: number;
  totalViews: number;
  dailyViews: number;
  weeklyViews: number;
  monthlyViews: number;
  publishedCount: number;
  draftCount: number;
  topMovies: Array<{ id: string; title: string; slug: string; views: number }>;
  topEpisodes: Array<{
    id: string;
    title: string;
    series_title: string;
    season_number: number;
    episode_number: number;
    views: number;
  }>;
  recentUploads: Array<{
    id: string;
    type: 'movie' | 'episode';
    title: string;
    status: ContentStatus;
    upload_status: UploadStatus;
    created_at: string;
  }>;
  recentActivity: AdminActivity[];
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HomeCatalogData {
  featured: (Movie & { content_type: 'movie' }) | (Series & { content_type: 'series' }) | null;
  trendingMovies: Movie[];
  latestMovies: Movie[];
  popularMovies: Movie[];
  latestSeries: Series[];
  trendingSeries: Series[];
  recommendedMovies: Movie[];
  recentlyAdded: Array<(Movie & { content_type: 'movie' }) | (Series & { content_type: 'series' })>;
  genres: Genre[];
}

export interface IntegrationStatus {
  database: 'supabase' | 'sqlite_local';
  storage: 'cloudflare_r2' | 'local_disk';
  authMode: 'supabase' | 'local_scrypt';
  r2PublicDomainConfigured: boolean;
  supabaseConfigured: boolean;
  r2Configured: boolean;
}
