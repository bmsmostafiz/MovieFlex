import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import type { Genre, Movie, Series } from '../types/index.ts';
import { MediaCard } from '../components/movie/MediaCard.tsx';

export function SearchPage() {
  const { settings } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQ);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    movies: Movie[];
    series: Series[];
    genres: Genre[];
  }>({ movies: [], series: [], genres: [] });

  useEffect(() => {
    updatePageSeo({
      title: query
        ? `Search: ${query} – ${settings.site_title || 'MovieFlix'}`
        : `Search – ${settings.site_title || 'MovieFlix'}`,
      description: 'Search movies, web series, directors, cast, and genres on MovieFlix.',
    });
  }, [query, settings.site_title]);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setQuery(q);
    if (!q.trim()) {
      setResults({ movies: [], series: [], genres: [] });
      return;
    }

    let active = true;
    setLoading(true);
    fetch(`/api/public/search?q=${encodeURIComponent(q.trim())}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) {
          setResults({
            movies: data.movies || [],
            series: data.series || [],
            genres: data.genres || [],
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchParams(query.trim() ? { q: query.trim() } : {});
  };

  const hasAny =
    results.movies.length > 0 || results.series.length > 0 || results.genres.length > 0;

  return (
    <main className="mx-auto min-h-[75vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 space-y-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">
          Search Catalog
        </h1>
        <form onSubmit={handleSubmit} className="flex max-w-2xl gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, directors, cast members, or genres..."
              className="w-full rounded-lg border border-white/12 bg-[#111827] py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#9CA3AF] focus:border-[#E5B443] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="min-h-[42px] rounded-lg bg-[#E5B443] px-5 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
          >
            Search
          </button>
        </form>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-[#171E2D]" />
          ))}
        </div>
      ) : !searchParams.get('q')?.trim() ? (
        <div className="rounded-2xl border border-white/8 bg-[#111827] px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-white">
            Enter a title, person, or genre to search
          </p>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Search across all published movies and web series.
          </p>
        </div>
      ) : !hasAny ? (
        <div className="rounded-2xl border border-white/8 bg-[#111827] px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-white">
            No results for &ldquo;{searchParams.get('q')}&rdquo;
          </p>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Try a different keyword or browse our genres directory.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {results.genres.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-white">Matching Genres</h2>
              <div className="flex flex-wrap gap-3">
                {results.genres.map((g) => (
                  <Link
                    key={g.id}
                    to={`/genre/${g.slug}`}
                    className="rounded-lg border border-white/10 bg-[#171E2D] px-4 py-2 text-sm font-medium text-white hover:border-[#E5B443]/60 hover:text-[#E5B443]"
                  >
                    {g.name}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.movies.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Movies</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {results.movies.map((m) => (
                  <MediaCard
                    key={m.id}
                    type="movie"
                    slug={m.slug}
                    title={m.title}
                    posterUrl={m.poster_url}
                    releaseYear={m.release_year}
                    duration={m.duration}
                    rating={m.rating}
                    quality={m.video_quality}
                  />
                ))}
              </div>
            </section>
          )}

          {results.series.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Web Series</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {results.series.map((s) => (
                  <MediaCard
                    key={s.id}
                    type="series"
                    slug={s.slug}
                    title={s.title}
                    posterUrl={s.poster_url}
                    releaseYear={s.release_year}
                    seasonsCount={s.seasons_count}
                    rating={s.rating}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
