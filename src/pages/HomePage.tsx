import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Film, Play, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import { formatDuration } from '../lib/validation.ts';
import type { HomeCatalogData } from '../types/index.ts';
import { MediaCard } from '../components/movie/MediaCard.tsx';
import { CatalogRow } from '../components/movie/CatalogRow.tsx';
import { AdSlot } from '../components/ads/AdSlot.tsx';

const HERO_FALLBACK = '/src/assets/images/cinema_empty_hero_1795865245287.jpg';

export function HomePage() {
  const { settings } = useApp();
  const [data, setData] = useState<HomeCatalogData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    updatePageSeo({
      title: `${settings.site_title || 'MovieFlix'} – Movie Torrents & Official YouTube Trailers`,
      description: settings.site_description,
    });
  }, [settings.site_title, settings.site_description]);

  useEffect(() => {
    let active = true;
    fetch('/api/public/home')
      .then((res) => res.json())
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => console.error('Home load failed:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasCatalogContent = Boolean(
    data &&
      (data.featured ||
        data.latestMovies.length > 0 ||
        data.latestSeries.length > 0 ||
        data.trendingMovies.length > 0)
  );

  const featured = data?.featured;

  return (
    <main className="min-h-screen bg-[#080B14]">
      {/* Hero Banner */}
      {loading ? (
        <section className="relative h-[68vh] min-h-[480px] w-full animate-pulse bg-[#111827]" />
      ) : featured ? (
        <section className="relative overflow-hidden border-b border-white/8">
          <div className="relative min-h-[540px] lg:min-h-[620px] flex items-end">
            <img
              src={featured.backdrop_url || featured.poster_url || HERO_FALLBACK}
              alt={featured.title}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/65 to-[#080B14]/30" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080B14] via-[#080B14]/70 to-transparent" />

            <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
              <div className="max-w-2xl space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#E5B443]">
                  <span>Featured {featured.content_type === 'movie' ? 'Film' : 'Web Series'}</span>
                  <span aria-hidden="true" className="text-white/30">
                    &middot;
                  </span>
                  <span className="text-[#9CA3AF] tabular-nums">{featured.release_year}</span>
                  {featured.content_type === 'movie' && featured.duration > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/30">
                        &middot;
                      </span>
                      <span className="text-[#9CA3AF] tabular-nums">
                        {formatDuration(featured.duration)}
                      </span>
                    </>
                  )}
                  {featured.content_type === 'movie' && featured.video_quality && (
                    <>
                      <span aria-hidden="true" className="text-white/30">
                        &middot;
                      </span>
                      <span className="text-white">{featured.video_quality}</span>
                    </>
                  )}
                  {featured.rating > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/30">
                        &middot;
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#E5B443] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        {featured.rating.toFixed(1)}
                      </span>
                    </>
                  )}
                </div>

                <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl [text-wrap:balance]">
                  {featured.title}
                </h1>

                {featured.genres && featured.genres.length > 0 && (
                  <p className="text-xs font-medium text-[#9CA3AF]">
                    {featured.genres.map((g) => g.name).join(' · ')}
                  </p>
                )}

                <p className="line-clamp-3 max-w-xl text-sm leading-relaxed text-[#9CA3AF] sm:text-base">
                  {featured.description}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    to={
                      featured.content_type === 'movie'
                        ? `/movie/${featured.slug}`
                        : `/series/${featured.slug}`
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5B443] px-6 py-2.5 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4" />
                    Download Torrent
                  </Link>
                  <Link
                    to={
                      featured.content_type === 'movie'
                        ? `/movie/${featured.slug}#trailer`
                        : `/series/${featured.slug}#trailer`
                    }
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#111827]/85 px-5 py-2.5 text-sm font-medium text-white backdrop-blur-xs transition-colors hover:border-white/35 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4" />
                    Watch Trailer
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative overflow-hidden border-b border-white/8">
          <div className="relative min-h-[500px] flex items-center">
            <img
              src={HERO_FALLBACK}
              alt="Private cinema screening room"
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/75 to-[#080B14]/45" />
            <div className="relative z-10 mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
              <div className="max-w-2xl space-y-5">
                <div className="inline-flex items-center gap-2 text-xs font-medium text-[#E5B443]">
                  <Film className="h-4 w-4" />
                  <span>{settings.site_title || 'MovieFlix'} Torrent &amp; Trailer Catalog</span>
                </div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-5xl [text-wrap:balance]">
                  Download verified movie torrents &amp; preview YouTube trailers
                </h1>
                <p className="text-sm leading-relaxed text-[#9CA3AF] sm:text-base">
                  No releases have been published yet. Sign in to the administrator console to
                  upload .torrent files, attach YouTube trailer links, and publish your catalog.
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    to="/admin"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5B443] px-6 py-2.5 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
                  >
                    Open Admin Console
                  </Link>
                  <Link
                    to="/genres"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#111827]/80 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/35 whitespace-nowrap shrink-0"
                  >
                    Explore Genres
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Body */}
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-10 sm:px-6 lg:px-8">
        <AdSlot placement="homepage_top" />

        {hasCatalogContent && data && (
          <>
            {data.trendingMovies.length > 0 && (
              <CatalogRow title="Trending Movies" viewAllHref="/movies?sort=popular">
                {data.trendingMovies.map((movie) => (
                  <MediaCard
                    key={movie.id}
                    type="movie"
                    slug={movie.slug}
                    title={movie.title}
                    posterUrl={movie.poster_url}
                    releaseYear={movie.release_year}
                    duration={movie.duration}
                    rating={movie.rating}
                    quality={movie.video_quality}
                  />
                ))}
              </CatalogRow>
            )}

            {data.latestMovies.length > 0 && (
              <CatalogRow title="Latest Movies" viewAllHref="/movies?sort=newest">
                {data.latestMovies.map((movie) => (
                  <MediaCard
                    key={movie.id}
                    type="movie"
                    slug={movie.slug}
                    title={movie.title}
                    posterUrl={movie.poster_url}
                    releaseYear={movie.release_year}
                    duration={movie.duration}
                    rating={movie.rating}
                    quality={movie.video_quality}
                  />
                ))}
              </CatalogRow>
            )}

            <AdSlot placement="homepage_between" />

            {data.popularMovies.length > 0 && (
              <CatalogRow title="Most Downloaded Movies" viewAllHref="/movies?sort=popular">
                {data.popularMovies.map((movie) => (
                  <MediaCard
                    key={movie.id}
                    type="movie"
                    slug={movie.slug}
                    title={movie.title}
                    posterUrl={movie.poster_url}
                    releaseYear={movie.release_year}
                    duration={movie.duration}
                    rating={movie.rating}
                    quality={movie.video_quality}
                  />
                ))}
              </CatalogRow>
            )}

            {data.latestSeries.length > 0 && (
              <CatalogRow title="Latest Web Series" viewAllHref="/series?sort=newest">
                {data.latestSeries.map((series) => (
                  <MediaCard
                    key={series.id}
                    type="series"
                    slug={series.slug}
                    title={series.title}
                    posterUrl={series.poster_url}
                    releaseYear={series.release_year}
                    seasonsCount={series.seasons_count}
                    rating={series.rating}
                    language={series.language}
                  />
                ))}
              </CatalogRow>
            )}

            {data.trendingSeries.length > 0 && (
              <CatalogRow title="Trending Web Series" viewAllHref="/series?sort=popular">
                {data.trendingSeries.map((series) => (
                  <MediaCard
                    key={series.id}
                    type="series"
                    slug={series.slug}
                    title={series.title}
                    posterUrl={series.poster_url}
                    releaseYear={series.release_year}
                    seasonsCount={series.seasons_count}
                    rating={series.rating}
                    language={series.language}
                  />
                ))}
              </CatalogRow>
            )}

            {data.recommendedMovies.length > 0 && (
              <CatalogRow title="Recommended Movies" viewAllHref="/movies?sort=rating">
                {data.recommendedMovies.map((movie) => (
                  <MediaCard
                    key={movie.id}
                    type="movie"
                    slug={movie.slug}
                    title={movie.title}
                    posterUrl={movie.poster_url}
                    releaseYear={movie.release_year}
                    duration={movie.duration}
                    rating={movie.rating}
                    quality={movie.video_quality}
                  />
                ))}
              </CatalogRow>
            )}

            {data.recentlyAdded.length > 0 && (
              <CatalogRow title="Recently Added" viewAllHref="/latest">
                {data.recentlyAdded.map((item) =>
                  item.content_type === 'movie' ? (
                    <MediaCard
                      key={`m-${item.id}`}
                      type="movie"
                      slug={item.slug}
                      title={item.title}
                      posterUrl={item.poster_url}
                      releaseYear={item.release_year}
                      duration={item.duration}
                      rating={item.rating}
                      quality={item.video_quality}
                    />
                  ) : (
                    <MediaCard
                      key={`s-${item.id}`}
                      type="series"
                      slug={item.slug}
                      title={item.title}
                      posterUrl={item.poster_url}
                      releaseYear={item.release_year}
                      seasonsCount={item.seasons_count}
                      rating={item.rating}
                    />
                  )
                )}
              </CatalogRow>
            )}
          </>
        )}

        {/* Browse by Genre */}
        {data && data.genres.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Browse by Genre
              </h2>
              <Link
                to="/genres"
                className="text-xs font-medium text-[#E5B443] hover:text-[#f0c35a] transition-colors"
              >
                All genres
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
              {data.genres.map((genre) => (
                <Link
                  key={genre.id}
                  to={`/genre/${genre.slug}`}
                  className="group rounded-xl border border-white/8 bg-[#171E2D] p-4 transition-colors hover:border-[#E5B443]/45 hover:bg-[#1E273B]"
                >
                  <div className="font-display text-sm font-semibold text-white group-hover:text-[#E5B443] transition-colors">
                    {genre.name}
                  </div>
                  <div className="mt-1 text-xs text-[#9CA3AF] tabular-nums">
                    {(genre.movie_count || 0) + (genre.series_count || 0)} titles
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <AdSlot placement="homepage_bottom" />
      </div>
    </main>
  );
}
