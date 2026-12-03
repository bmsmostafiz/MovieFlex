import { ExternalLink, Play } from 'lucide-react';
import { getYouTubeEmbedUrl, getYouTubeWatchUrl } from '../../lib/validation.ts';

interface YouTubeTrailerPlayerProps {
  youtubeUrl?: string;
  title: string;
}

export function YouTubeTrailerPlayer({ youtubeUrl, title }: YouTubeTrailerPlayerProps) {
  const embedUrl = youtubeUrl ? getYouTubeEmbedUrl(youtubeUrl) : null;
  const watchUrl = youtubeUrl ? getYouTubeWatchUrl(youtubeUrl) : null;

  if (!embedUrl || !watchUrl) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/10 bg-[#111827] p-6 text-center">
        <Play className="mb-2 h-8 w-8 text-[#9CA3AF]" />
        <p className="font-display text-base font-semibold text-white">
          Official Trailer Unavailable
        </p>
        <p className="mt-1 text-xs text-[#9CA3AF]">
          No YouTube trailer link has been added for &ldquo;{title}&rdquo; yet.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold text-white">
          Official Trailer (YouTube)
        </h2>
        <a
          href={watchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E5B443] hover:text-[#f0c35a] transition-colors whitespace-nowrap shrink-0"
        >
          Watch on YouTube
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#05070D]">
        <iframe
          src={embedUrl}
          title={`${title} Official Trailer`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      </div>
    </div>
  );
}
