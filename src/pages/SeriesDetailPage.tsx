import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, Download, Globe, HardDrive, Layers, Magnet, Play, Star } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';
import { formatDuration, isValidMagnetUri } from '../lib/validation.ts';
import type { Series } from '../types/index.ts';
import { AdSlot } from '../components/ads/AdSlot.tsx';
import { YouTubeTrailerPlayer } from '../components/player/YouTubeTrailerPlayer.tsx';

const FALLBACK_POSTER = '/src/assets/images/poster_fallback_texture_1795865245642.jpg';

export function SeriesDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { settings, viewerSessionId } = useApp();
  const [series, setSeries] = useState<Series | null>(null);
  const [activeSeasonId, setActiveSeasonId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetch(`/api/public/series/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          if (active) setNotFound(true);
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active || !data) return;
        setSeries(data.series);
        const firstSeason = data.series?.seasons?.[0];
        if (firstSeason) setActiveSeasonId(firstSeason.id);
        updatePageSeo({
          title: `${data.series.title} Torrents & Trailer – ${
            settings.site_title || 'MovieFlix'
          }`,
          description:
            data.series.description ||
            `Watch the YouTube trailer and download episode torrents for ${data.series.title}.`,
          image: data.series.backdrop_url || data.series.poster_url,
          type: 'video.tv_show',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, settings.site_title]);

  const trackEpisodeDownload = (episodeId: string) => {
    fetch('/api/analytics/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'episode',
        targetId: episodeId,
        sessionId: viewerSessionId,
      }),
    }).catch(() => {});
  };

  if (loading) {
    return (
      <main className="mx-auto min-h-[75vh] max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[420px] animate-pulse rounded-2xl bg-[#111827]" />
      </main>
    );
  }

  if (notFound || !series) {
    return (
      <main className="mx-auto flex min-h-[65vh] max-w-2xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-display text-2xl font-bold text-white">Web Series Not Found</h1>
        <p className="mt-2 text-sm text-[#9CA3AF]">
          This web series is unavailable or not currently published.
        </p>
        <Link
          to="/series"
          className="mt-6 rounded-lg bg-[#E5B443] px-5 py-2.5 text-sm font-semibold text-[#080B14]"
        >
          Browse Web Series
        </Link>
      </main>
    );
  }

  const seasons = series.seasons || [];
  const activeSeason = seasons.find((s) => s.id === activeSeasonId) || seasons[0];
  const seriesMagnet =
    series.magnet_link && isValidMagnetUri(series.magnet_link) ? series.magnet_link : '';

  return (
    <main className="min-h-screen bg-[#080B14]">
      <section className="relative overflow-hidden border-b border-white/8">
        {(series.backdrop_url || series.poster_url) && (
          <img
            src={series.backdrop_url || series.poster_url}
            alt={series.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#080B14] via-[#080B14]/80 to-[#080B14]/50" />

        <div className="relative z-10 mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid gap-8 md:grid-cols-[240px_1fr] lg:grid-cols-[280px_1fr] items-start">
            <div className="overflow-hidden rounded-xl border border-white/12 bg-[#171E2D] shadow-2xl">
              <img
                src={series.poster_url || FALLBACK_POSTER}
                alt={series.title}
                referrerPolicy="no-referrer"
                className="aspect-[2/3] w-full object-cover"
              />
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl [text-wrap:balance]">
                  {series.title}
                </h1>
                <div className="flex flex-wrap items-center gap-3 text-sm text-[#9CA3AF] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#E5B443]" />
                    {series.release_year}
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-[#E5B443]" />
                    {series.seasons_count || seasons.length} Seasons &middot;{' '}
                    {series.episodes_count || 0} Episodes
                  </span>
                  <span aria-hidden="true">&middot;</span>
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="h-4 w-4 text-[#E5B443]" />
                    {series.language}
                    {series.country ? ` (${series.country})` : ''}
                  </span>
                  {series.rating > 0 && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1 font-medium text-[#E5B443]">
                        <Star className="h-4 w-4 fill-current" />
                        {series.rating.toFixed(1)} / 10
                      </span>
                    </>
                  )}
                </div>
              </div>

              {series.genres && series.genres.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-[#9CA3AF]">Genres:</span>
                  {series.genres.map((g, idx) => (
                    <span key={g.id} className="inline-flex items-center gap-2">
                      <Link
                        to={`/genre/${g.slug}`}
                        className="font-medium text-white hover:text-[#E5B443] transition-colors"
                      >
                        {g.name}
                      </Link>
                      {idx < series.genres!.length - 1 && (
                        <span className="text-white/25" aria-hidden="true">
                          /
                        </span>
                      )}
                    </span>
                  ))}
                </div>
              )}

              <p className="max-w-3xl text-sm leading-relaxed text-[#D1D5DB] sm:text-base">
                {series.description || 'No synopsis available for this series.'}
              </p>

              <div className="grid gap-4 border-t border-white/10 pt-5 text-sm sm:grid-cols-2">
                {series.director && (
                  <div>
                    <span className="block text-xs text-[#9CA3AF]">Creator / Director</span>
                    <span className="mt-0.5 block font-medium text-white">{series.director}</span>
                  </div>
                )}
                {series.cast && (
                  <div>
                    <span className="block text-xs text-[#9CA3AF]">Cast</span>
                    <span className="mt-0.5 block font-medium text-white">{series.cast}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {series.torrent_url && (
                  <a
                    href={series.torrent_url}
                    download={`${series.slug}-pack.torrent`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#E5B443] px-6 py-2.5 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4" />
                    Download Full Pack .torrent{series.torrent_size ? ` (${series.torrent_size})` : ''}
                  </a>
                )}
                {seriesMagnet && (
                  <a
                    href={seriesMagnet}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#E5B443]/40 bg-[#171E2D] px-5 py-2.5 text-sm font-medium text-[#E5B443] transition-colors hover:bg-[#E5B443]/15 whitespace-nowrap shrink-0"
                  >
                    <Magnet className="h-4 w-4" />
                    Pack Magnet Link
                  </a>
                )}
                <a
                  href="#trailer"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-[#111827] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:border-white/35 whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4" />
                  Watch Trailer
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
        <AdSlot placement="series_details" />

        {/* YouTube Trailer */}
        <section id="trailer" className="grid gap-8 lg:grid-cols-[1fr_320px] items-start">
          <YouTubeTrailerPlayer youtubeUrl={series.trailer_youtube_url} title={series.title} />
          <aside>
            <AdSlot placement="desktop_sidebar" />
          </aside>
        </section>

        {/* Seasons & Episodes Torrent Downloads */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                Episode Torrent Downloads
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Download individual episode .torrent files or magnet links for your torrent client.
              </p>
            </div>
            {seasons.length > 0 && (
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#111827] p-1 border border-white/8">
                {seasons.map((season) => (
                  <button
                    key={season.id}
                    type="button"
                    onClick={() => setActiveSeasonId(season.id)}
                    className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeSeason?.id === season.id
                        ? 'bg-[#E5B443] text-[#080B14] font-semibold'
                        : 'text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    Season {season.season_number}
                  </button>
                ))}
              </div>
            )}
          </div>

          <AdSlot placement="episode_watch" />

          {!activeSeason || !activeSeason.episodes || activeSeason.episodes.length === 0 ? (
            <div className="rounded-xl border border-white/8 bg-[#111827] p-8 text-center text-sm text-[#9CA3AF]">
              No published episodes are available in this season yet.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {activeSeason.episodes.map((ep) => {
                const epMagnet =
                  ep.magnet_link && isValidMagnetUri(ep.magnet_link) ? ep.magnet_link : '';
                return (
                  <div
                    key={ep.id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-white/8 bg-[#171E2D] p-4"
                  >
                    <div className="flex gap-4">
                      <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-[#111827] sm:w-40">
                        <img
                          src={ep.thumbnail_url || series.backdrop_url || FALLBACK_POSTER}
                          alt={ep.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#E5B443] tabular-nums">
                          <span>
                            S{activeSeason.season_number} &middot; Episode {ep.episode_number}
                          </span>
                          {ep.duration > 0 && (
                            <span className="text-[#9CA3AF]">
                              &middot; {formatDuration(ep.duration)}
                            </span>
                          )}
                          {ep.video_quality && (
                            <span className="text-white">&middot; {ep.video_quality}</span>
                          )}
                        </div>
                        <h3 className="truncate font-display text-base font-semibold text-white">
                          {ep.title}
                        </h3>
                        <p className="line-clamp-2 text-xs leading-relaxed text-[#9CA3AF]">
                          {ep.description || 'Verified episode torrent download.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-3">
                      <span className="inline-flex items-center gap-1 text-xs text-[#9CA3AF] tabular-nums">
                        <HardDrive className="h-3.5 w-3.5" />
                        {ep.torrent_size || 'Torrent release'}
                      </span>
                      <div className="flex items-center gap-2">
                        {ep.torrent_url && (
                          <a
                            href={ep.torrent_url}
                            download={`${series.slug}-s${activeSeason.season_number}e${ep.episode_number}.torrent`}
                            onClick={() => trackEpisodeDownload(ep.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5B443] px-3.5 py-1.5 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a] whitespace-nowrap"
                          >
                            <Download className="h-3.5 w-3.5" />
                            .torrent
                          </a>
                        )}
                        {epMagnet && (
                          <a
                            href={epMagnet}
                            onClick={() => trackEpisodeDownload(ep.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#111827] px-3 py-1.5 text-xs font-medium text-white hover:border-[#E5B443]/60 whitespace-nowrap"
                          >
                            <Magnet className="h-3.5 w-3.5 text-[#E5B443]" />
                            Magnet
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
