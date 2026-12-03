import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import type { Genre, Movie, Series } from '../types/index.ts';
import { MediaCard } from '../components/movie/MediaCard.tsx';

export function GenreDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { settings } = useApp();
  const [genre, setGenre] = useState<Genre | null>(null);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [series, setSeries] = useState<Series[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/public/genres/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (active) setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setGenre(data.genre);
        setMovies(data.movies || []);
        setSeries(data.series || []);
        updatePageSeo({
          title: `${data.genre.name} Movies & Series – ${settings.site_title || 'MovieFlix'}`,
          description:
            data.genre.description ||
            `Watch ${data.genre.name} movies and web series on MovieFlix.`,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, settings.site_title]);

  if (loading) {
    return (
      <main className="mx-auto min-h-[70vh] max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-[#171E2D]" />
        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-[#171E2D]" />
          ))}
        </div>
      </main>
    );
  }

  if (notFound || !genre) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Genre Not Found</h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          The genre you requested does not exist in our directory.
        </p>
        <Link
          to="/genres"
          className="mt-6 rounded-lg bg-[#E5B443] px-5 py-2.5 text-sm font-semibold text-[#080B14]"
        >
          Browse All Genres
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[75vh] max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/8 pb-6">
        <Link
          to="/genres"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#E5B443]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Genres
        </Link>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">
          {genre.name}
        </h1>
        {genre.description && (
          <p className="mt-1.5 max-w-2xl text-sm text-[#9CA3AF]">{genre.description}</p>
        )}
      </div>

      {movies.length === 0 && series.length === 0 ? (
        <div className="rounded-2xl border border-white/8 bg-[#111827] px-6 py-14 text-center">
          <p className="font-display text-lg font-semibold text-white">
            No published {genre.name} titles yet
          </p>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Check back soon or explore another category.
          </p>
        </div>
      ) : (
        <>
          {movies.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Movies</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {movies.map((m) => (
                  <MediaCard
                    key={m.id}
                    type="movie"
                    slug={m.slug}
                    title={m.title}
                    posterUrl={m.poster_url}
                    releaseYear={m.release_year}
                    duration={m.duration}
                    rating={m.rating}
                  />
                ))}
              </div>
            </section>
          )}

          {series.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-semibold text-white">Web Series</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {series.map((s) => (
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
        </>
      )}
    </main>
  );
}
