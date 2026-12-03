import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';

export function GenresPage() {
  const { genres, settings } = useApp();

  useEffect(() => {
    updatePageSeo({
      title: `Genres – ${settings.site_title || 'MovieFlix'}`,
      description: 'Browse all cinema and web series genres available on MovieFlix.',
    });
  }, [settings.site_title]);

  return (
    <main className="mx-auto min-h-[75vh] max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-white/8 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Genres</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Explore films and web series organized by category.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {genres.map((genre) => {
          const total = (genre.movie_count || 0) + (genre.series_count || 0);
          return (
            <Link
              key={genre.id}
              to={`/genre/${genre.slug}`}
              className="group flex flex-col justify-between rounded-xl border border-white/8 bg-[#171E2D] p-6 transition-colors hover:border-[#E5B443]/50 hover:bg-[#1C2436]"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl font-semibold text-white group-hover:text-[#E5B443] transition-colors">
                    {genre.name}
                  </h2>
                  <ArrowRight className="h-4 w-4 text-[#9CA3AF] transition-transform group-hover:translate-x-1 group-hover:text-[#E5B443]" />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#9CA3AF]">
                  {genre.description || `Stream ${genre.name.toLowerCase()} movies and series.`}
                </p>
              </div>
              <div className="mt-5 flex items-center gap-2 text-xs text-[#9CA3AF] tabular-nums">
                <span>{genre.movie_count || 0} Movies</span>
                <span aria-hidden="true">&middot;</span>
                <span>{genre.series_count || 0} Series</span>
                <span aria-hidden="true">&middot;</span>
                <span className="text-[#E5B443]">{total} Total</span>
              </div>
            </Link>
          );
        })}
      </div>
    </main>
  );
}
