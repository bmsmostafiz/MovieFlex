import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Film, Search, Tv } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import type { Movie, PaginatedResult, Series } from '../types/index.ts';
import { MediaCard } from '../components/movie/MediaCard.tsx';

interface CatalogPageProps {
  mode: 'movies' | 'series' | 'latest';
}

export function CatalogPage({ mode }: CatalogPageProps) {
  const { settings, genres } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [genreSlug, setGenreSlug] = useState(searchParams.get('genre') || '');
  const [year, setYear] = useState(searchParams.get('year') || '');
  const [language, setLanguage] = useState(searchParams.get('language') || '');
  const [sort, setSort] = useState<'newest' | 'popular' | 'rating'>(
    (searchParams.get('sort') as any) || 'newest'
  );
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  const [moviesResult, setMoviesResult] = useState<PaginatedResult<Movie> | null>(null);
  const [seriesResult, setSeriesResult] = useState<PaginatedResult<Series> | null>(null);
  const [loading, setLoading] = useState(true);

  const pageTitle =
    mode === 'movies' ? 'Movies' : mode === 'series' ? 'Web Series' : 'Latest Releases';

  useEffect(() => {
    updatePageSeo({
      title: `${pageTitle} – ${settings.site_title || 'MovieFlix'}`,
      description: `Browse ${pageTitle.toLowerCase()} torrents and official YouTube trailers on ${
        settings.site_title || 'MovieFlix'
      }. Filter by genre, release year, and language.`,
    });
  }, [pageTitle, settings.site_title]);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const qs = new URLSearchParams();
    if (search.trim()) qs.set('search', search.trim());
    if (genreSlug) qs.set('genre', genreSlug);
    if (year) qs.set('year', year);
    if (language) qs.set('language', language);
    qs.set('sort', sort);
    qs.set('page', String(page));
    qs.set('limit', mode === 'latest' ? '12' : '18');

    const load = async () => {
      try {
        if (mode === 'movies') {
          const res = await fetch(`/api/public/movies?${qs.toString()}`);
          const data = await res.json();
          if (active) {
            setMoviesResult(data);
            setSeriesResult(null);
          }
        } else if (mode === 'series') {
          const res = await fetch(`/api/public/series?${qs.toString()}`);
          const data = await res.json();
          if (active) {
            setSeriesResult(data);
            setMoviesResult(null);
          }
        } else {
          const [mRes, sRes] = await Promise.all([
            fetch(`/api/public/movies?${qs.toString()}`),
            fetch(`/api/public/series?${qs.toString()}`),
          ]);
          const [mData, sData] = await Promise.all([mRes.json(), sRes.json()]);
          if (active) {
            setMoviesResult(mData);
            setSeriesResult(sData);
          }
        }
      } catch (err) {
        console.error('Catalog fetch failed:', err);
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [mode, search, genreSlug, year, language, sort, page]);

  const applyParams = (updates: Record<string, string>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    setSearchParams(next, { replace: true });
  };

  const currentYears = Array.from({ length: 35 }, (_, i) => new Date().getFullYear() - i);

  const activeResult = mode === 'series' ? seriesResult : moviesResult;
  const totalItems =
    mode === 'latest'
      ? (moviesResult?.items.length || 0) + (seriesResult?.items.length || 0)
      : activeResult?.items.length || 0;

  return (
    <main className="mx-auto min-h-[75vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 border-b border-white/8 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white">
            {pageTitle}
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            {mode === 'movies' && 'Feature film torrent releases with official YouTube trailers.'}
            {mode === 'series' && 'Multi-season web series packs and per-episode torrent downloads.'}
            {mode === 'latest' && 'Recently published film and web series torrents across the catalog.'}
          </p>
        </div>

        {activeResult && mode !== 'latest' && (
          <div className="text-xs font-medium text-[#9CA3AF] tabular-nums">
            Showing {activeResult.items.length} of {activeResult.total} titles
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      {mode !== 'latest' && (
        <div className="mb-8 grid gap-3 rounded-xl border border-white/8 bg-[#111827] p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
                applyParams({ search: e.target.value, page: '1' });
              }}
              placeholder={`Search ${pageTitle.toLowerCase()} by title, cast, director…`}
              className="w-full rounded-lg border border-white/10 bg-[#080B14] py-2 pl-9 pr-3 text-sm text-white placeholder-[#9CA3AF] focus:border-[#E5B443] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by genre"
            value={genreSlug}
            onChange={(e) => {
              setGenreSlug(e.target.value);
              setPage(1);
              applyParams({ genre: e.target.value, page: '1' });
            }}
            className="rounded-lg border border-white/10 bg-[#080B14] px-3 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
          >
            <option value="">All Genres</option>
            {genres.map((g) => (
              <option key={g.id} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by release year"
              value={year}
              onChange={(e) => {
                setYear(e.target.value);
                setPage(1);
                applyParams({ year: e.target.value, page: '1' });
              }}
              className="rounded-lg border border-white/10 bg-[#080B14] px-2.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none tabular-nums"
            >
              <option value="">All Years</option>
              {currentYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <input
              type="text"
              aria-label="Filter by language"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setPage(1);
                applyParams({ language: e.target.value, page: '1' });
              }}
              placeholder="Language"
              className="rounded-lg border border-white/10 bg-[#080B14] px-2.5 py-2 text-sm text-white placeholder-[#9CA3AF] focus:border-[#E5B443] focus:outline-none"
            />
          </div>

          <select
            aria-label="Sort catalog"
            value={sort}
            onChange={(e) => {
              const val = e.target.value as 'newest' | 'popular' | 'rating';
              setSort(val);
              setPage(1);
              applyParams({ sort: val, page: '1' });
            }}
            className="rounded-lg border border-white/10 bg-[#080B14] px-3 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
          >
            <option value="newest">Sort: Newest</option>
            <option value="popular">Sort: Most Popular</option>
            <option value="rating">Sort: Highest Rated</option>
          </select>
        </div>
      )}

      {/* Content Grid */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] animate-pulse rounded-xl bg-[#171E2D]" />
          ))}
        </div>
      ) : totalItems === 0 ? (
        <div className="rounded-2xl border border-white/8 bg-[#111827] px-6 py-16 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#171E2D] text-[#E5B443]">
            {mode === 'series' ? <Tv className="h-6 w-6" /> : <Film className="h-6 w-6" />}
          </div>
          <h2 className="font-display text-xl font-semibold text-white">
            No matching {pageTitle.toLowerCase()} found
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9CA3AF]">
            Try clearing your search filters, or upload and publish new content in the admin
            dashboard.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {(search || genreSlug || year || language) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setGenreSlug('');
                  setYear('');
                  setLanguage('');
                  setPage(1);
                  setSearchParams({});
                }}
                className="rounded-lg border border-white/15 bg-[#171E2D] px-4 py-2 text-sm font-medium text-white hover:border-[#E5B443]"
              >
                Reset Filters
              </button>
            )}
            <Link
              to="/"
              className="rounded-lg bg-[#E5B443] px-4 py-2 text-sm font-semibold text-[#080B14]"
            >
              Back to Home
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {moviesResult && moviesResult.items.length > 0 && (
            <section className="space-y-4">
              {mode === 'latest' && (
                <h2 className="font-display text-xl font-semibold text-white">Latest Movies</h2>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {moviesResult.items.map((movie) => (
                  <MediaCard
                    key={movie.id}
                    type="movie"
                    slug={movie.slug}
                    title={movie.title}
                    posterUrl={movie.poster_url}
                    releaseYear={movie.release_year}
                    duration={movie.duration}
                    rating={movie.rating}
                    language={movie.language}
                    quality={movie.video_quality}
                  />
                ))}
              </div>
            </section>
          )}

          {seriesResult && seriesResult.items.length > 0 && (
            <section className="space-y-4">
              {mode === 'latest' && (
                <h2 className="font-display text-xl font-semibold text-white">
                  Latest Web Series
                </h2>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {seriesResult.items.map((s) => (
                  <MediaCard
                    key={s.id}
                    type="series"
                    slug={s.slug}
                    title={s.title}
                    posterUrl={s.poster_url}
                    releaseYear={s.release_year}
                    seasonsCount={s.seasons_count}
                    rating={s.rating}
                    language={s.language}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Pagination */}
          {activeResult && mode !== 'latest' && activeResult.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  const next = page - 1;
                  setPage(next);
                  applyParams({ page: String(next) });
                }}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#111827] px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Previous
              </button>
              <span className="px-3 text-xs text-[#9CA3AF] tabular-nums">
                Page {page} of {activeResult.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= activeResult.totalPages}
                onClick={() => {
                  const next = page + 1;
                  setPage(next);
                  applyParams({ page: String(next) });
                }}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#111827] px-4 py-2 text-sm text-white disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
