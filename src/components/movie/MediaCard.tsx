import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Star } from 'lucide-react';
import { formatDuration } from '../../lib/validation.ts';

interface MediaCardProps {
  type: 'movie' | 'series';
  slug: string;
  title: string;
  posterUrl?: string;
  releaseYear: number;
  duration?: number;
  seasonsCount?: number;
  rating?: number;
  language?: string;
  quality?: string;
}

const FALLBACK_POSTER = '/src/assets/images/poster_fallback_texture_1795865245642.jpg';

export function MediaCard({
  type,
  slug,
  title,
  posterUrl,
  releaseYear,
  duration,
  seasonsCount,
  rating,
  language,
  quality,
}: MediaCardProps) {
  const [imgError, setImgError] = useState(false);
  const href = type === 'movie' ? `/movie/${slug}` : `/series/${slug}`;
  const activeSrc = !imgError && posterUrl ? posterUrl : FALLBACK_POSTER;

  return (
    <Link
      to={href}
      className="group block rounded-xl border border-white/8 bg-[#171E2D] p-2.5 transition-transform duration-200 hover:-translate-y-1 hover:border-[#E5B443]/40 focus-visible:outline-2 focus-visible:outline-[#E5B443]"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#111827]">
        <img
          src={activeSrc}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080B14]/85 via-transparent to-transparent opacity-80 transition-opacity group-hover:opacity-100" />

        {(!posterUrl || imgError) && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
            <span className="font-display text-sm font-semibold text-white/90 line-clamp-3">
              {title}
            </span>
          </div>
        )}

        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#E5B443] text-[#080B14] shadow-lg">
            <Download className="h-5 w-5" />
          </span>
        </div>
      </div>

      <div className="mt-3 space-y-1 px-0.5">
        <h3 className="truncate font-display text-sm font-semibold text-white group-hover:text-[#E5B443] transition-colors">
          {title}
        </h3>
        <div className="flex items-center gap-1.5 text-xs text-[#9CA3AF] tabular-nums truncate">
          <span>{releaseYear}</span>
          {type === 'movie' && duration ? (
            <>
              <span aria-hidden="true">&middot;</span>
              <span>{formatDuration(duration)}</span>
            </>
          ) : null}
          {type === 'series' && seasonsCount !== undefined ? (
            <>
              <span aria-hidden="true">&middot;</span>
              <span>
                {seasonsCount} {seasonsCount === 1 ? 'Season' : 'Seasons'}
              </span>
            </>
          ) : null}
          {quality ? (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="text-white/80">{quality}</span>
            </>
          ) : null}
          {rating && rating > 0 ? (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="inline-flex items-center gap-0.5 text-[#E5B443]">
                <Star className="h-3 w-3 fill-current" />
                {rating.toFixed(1)}
              </span>
            </>
          ) : language ? (
            <>
              <span aria-hidden="true">&middot;</span>
              <span className="truncate">{language}</span>
            </>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
