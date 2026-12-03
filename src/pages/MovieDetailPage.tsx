import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Check, Clock, Copy, Download, Globe, HardDrive, Magnet, Play, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import { formatDuration, isValidMagnetUri } from '../lib/validation.ts';
import type { Movie } from '../types/index.ts';
import { MediaCard } from '../components/movie/MediaCard.tsx';
import { AdSlot } from '../components/ads/AdSlot.tsx';
import { YouTubeTrailerPlayer } from '../components/player/YouTubeTrailerPlayer.tsx';

const FALLBACK_POSTER = '/src/assets/images/poster_fallback_texture_1795865245642.jpg';

export function MovieDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, viewerSessionId } = useApp();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [related, setRelated] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copiedMagnet, setCopiedMagnet] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/public/movies/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (active) setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setMovie(data.movie);
        setRelated(data.related || []);
        updatePageSeo({
          title: `${data.movie.title} (${data.movie.release_year}) Torrent & Trailer – ${
            settings.site_title || 'MovieFlix'
          }`,
          description:
            data.movie.description ||
            `Watch the YouTube trailer and download the torrent for ${data.movie.title} (${data.movie.release_year}).`,
          image: data.movie.backdrop_url || data.movie.poster_url,
          type: 'video.movie',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, settings.site_title]);

  const trackDownload = () => {
    if (!movie) return;
    fetch('/api/analytics/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'movie',
        targetId: movie.id,
        sessionId: viewerSessionId,
      }),
    }).catch(() => {});
  };

  const handleCopyMagnet = async () => {
    if (!movie?.magnet_link) return;
    try {
      await navigator.clipboard.writeText(movie.magnet_link);
      setCopiedMagnet(true);
      trackDownload();
      setTimeout(() => setCopiedMagnet(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <main className="mx-auto min-h-[75vh] max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[420px] animate-pulse rounded-2xl bg-[#111827]" />
      </main>
    );
  }

  if (notFound || !movie) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Movie Not Found</h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          This title may have been removed or is not currently published.
        </p>
        <Link
          to="/movies"
          className="mt-6 rounded-lg bg-[#E5B443] px-5 py-2.5 text-sm font-semibold text-[#080B14]"
        >
          Browse Movies
        </Link>
      </main>
    );
  }

  const safeMagnet = movie.magnet_link && isValidMagnetUri(movie.magnet_link) ? movie.magnet_link : '';

  return (
    <main className="min-h-screen bg-[#080B14]">
      {/* Backdrop Hero */}
      <section className="relative overflow-hidden border-b border-white/8">
        {(movie.backdrop_url || movie.poster_url) && (
          <img
            src={movie.backdrop_url || movie.poster_url}
            alt={movie.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/80 to-[#080B14]/50" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-8 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] items-start">
            <div className="overflow-hidden rounded-xl border border-white/12 bg-[#171E2D] shadow-2xl">
              <img
                src={movie.poster_url || FALLBACK_POSTER}
                alt={movie.title}
                referrerPolicy="no-referrer"
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl [text-wrap:balance]">
                  {movie.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-sm text-[#9CA3AF] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#E5B443]" />
                    {movie.release_year}
                  </span>
                  {movie.duration > 0 && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-[#E5B443]" />
                        {formatDuration(movie.duration)}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">&middot;</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-[#E5B443]" />
                    {movie.language}
                    {movie.country ? ` (${movie.country})` : ''}
                  </span>
                  {movie.video_quality && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-medium text-white">{movie.video_quality}</span>
                    </>
                  )}
                  {movie.torrent_size && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1">
                        <HardDrive className="h-3.5 w-3.5 text-[#E5B443]" />
                        {movie.torrent_size}
                      </span>
                    </>
                  )}
                  {movie.rating > 0 && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#E5B443]">
                        <Star className="h-4 w-4 fill-current" />
                        {movie.rating.toFixed(1)} / 10
                      </span>
                    </>
                  )}
                </div>
              </div>

              {movie.genres && movie.genres.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-[#9CA3AF]">Genres:</span>
                  {movie.genres.map((g, idx) => (
                    <span key={g.id} className="inline-flex items-center gap-2">
                      <Link
                        to={`/genre/${g.slug}`}
                        className="font-medium text-white hover:text-[#E5B443] transition-colors"
                      >
                        {g.name}
                      </Link>
                      {idx < movie.genres!.length - 1 && (
                        <span className="text-white/25" aria-hidden="true">
                          /
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}

              <p className="max-w-3xl text-sm leading-relaxed text-[#D1D5DB] sm:text-base">
                {movie.description || 'No synopsis available for this film.'}
              </p>

              <div className="grid gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-2">
                {movie.director && (
                  <div>
                    <span className="block text-xs text-[#9CA3AF]">Director</span>
                    <span className="mt-0.5 block font-medium text-white">{movie.director}</span>
                  </div>
                )}
                {movie.cast && (
                  <div>
                    <span className="block text-xs text-[#9CA3AF]">Cast</span>
                    <span className="mt-0.5 block font-medium text-white">{movie.cast}</span>
                  </div>
                )}
              </div>

              {/* Torrent Download Actions */}
              <div className="rounded-xl border border-white/12 bg-[#111827]/90 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-white">
                      Download Movie Torrent
                    </h2>
                    <p className="text-xs text-[#9CA3AF]">
                      Full movies are not streamed on-site. Use your torrent client to download.
                    </p>
                  </div>
                  {(movie.video_quality || movie.torrent_size) && (
                    <div className="text-xs font-mono text-[#E5B443] tabular-nums">
                      {[movie.video_quality, movie.torrent_size].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {movie.torrent_url && (
                    <a
                      href={movie.torrent_url}
                      download={`${movie.slug}.torrent`}
                      onClick={trackDownload}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5B443] px-6 py-2.5 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
                    >
                      <Download className="h-4 w-4" />
                      Download .torrent
                    </a>
                  )}

                  {safeMagnet && (
                    <>
                      <a
                        href={safeMagnet}
                        onClick={trackDownload}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5B443]/40 bg-[#171E2D] px-5 py-2.5 text-sm font-medium text-[#E5B443] transition-colors hover:bg-[#E5B443]/15 whitespace-nowrap shrink-0"
                      >
                        <Magnet className="h-4 w-4" />
                        Open Magnet
                      </a>
                      <button
                        type="button"
                        onClick={handleCopyMagnet}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/12 bg-[#171E2D] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:border-white/30 whitespace-nowrap shrink-0"
                      >
                        {copiedMagnet ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                            Copied Magnet
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copy Magnet
                          </>
                        )}
                      </button>
                    </>
                  )}

                  <a
                    href="#trailer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/12 bg-[#080B14] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/30 whitespace-nowrap shrink-0"
                  >
                    <Play className="h-4 w-4" />
                    Watch Trailer
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <AdSlot placement="movie_details" />

        {/* YouTube Trailer + Sidebar Ad */}
        <section id="trailer" className="grid gap-8 lg:grid-cols-[1fr_320px] items-start">
          <div className="space-y-6">
            <AdSlot placement="above_player" />
            <YouTubeTrailerPlayer youtubeUrl={movie.trailer_youtube_url} title={movie.title} />
            <AdSlot placement="below_player" />
          </div>
          <aside className="space-y-6">
            <AdSlot placement="desktop_sidebar" />
          </aside>
        </section>

        {related.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-semibold text-white">Related Movies</h2>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {related.map((m) => (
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
      </div>
    </main>
  );
}
