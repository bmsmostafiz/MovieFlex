export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 140;
}

export function isSafeUrl(url: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isValidMagnetUri(uri: string): boolean {
  if (!uri) return true;
  const trimmed = uri.trim();
  return /^magnet:\?xt=urn:(btih|btmh):[a-zA-Z0-9]+/i.test(trimmed) && trimmed.length <= 4096;
}

export function extractYouTubeVideoId(input: string): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    let candidate: string | null = null;
    if (host === 'youtu.be') {
      candidate = url.pathname.slice(1).split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (url.pathname === '/watch') {
        candidate = url.searchParams.get('v');
      } else if (url.pathname.startsWith('/embed/') || url.pathname.startsWith('/shorts/')) {
        candidate = url.pathname.split('/')[2] || null;
      }
    }
    if (candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function getYouTubeEmbedUrl(input: string): string | null {
  const id = extractYouTubeVideoId(input);
  if (!id) return null;
  return `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`;
}

export function getYouTubeWatchUrl(input: string): string | null {
  const id = extractYouTubeVideoId(input);
  if (!id) return null;
  return `https://www.youtube.com/watch?v=${id}`;
}

export type UploadMediaKind =
  | 'torrent'
  | 'poster'
  | 'backdrop'
  | 'thumbnail'
  | 'brand'
  | 'video'
  | 'hls';

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'avif']);
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const ALLOWED_TORRENT_MIMES = new Set([
  'application/x-bittorrent',
  'application/octet-stream',
  '',
]);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB
export const MAX_TORRENT_BYTES = 25 * 1024 * 1024; // 25 MB

export function validateUploadMetadata(params: {
  kind: UploadMediaKind;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}): { valid: true; ext: string } | { valid: false; error: string } {
  const { kind, filename, mimeType, sizeBytes } = params;
  if (!filename || typeof filename !== 'string') {
    return { valid: false, error: 'Missing file name.' };
  }
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (!ext) {
    return { valid: false, error: 'File must have a valid extension.' };
  }
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return { valid: false, error: 'File size must be greater than zero.' };
  }

  const normalizedMime = (mimeType || '').toLowerCase().split(';')[0].trim();

  if (kind === 'torrent') {
    if (ext !== 'torrent') {
      return {
        valid: false,
        error: `Unsupported torrent file ".${ext}". Only .torrent files are allowed.`,
      };
    }
    if (!ALLOWED_TORRENT_MIMES.has(normalizedMime)) {
      return {
        valid: false,
        error: `Unsupported torrent MIME type "${normalizedMime}".`,
      };
    }
    if (sizeBytes > MAX_TORRENT_BYTES) {
      return {
        valid: false,
        error: 'Torrent file exceeds maximum 25 MB size limit.',
      };
    }
    return { valid: true, ext };
  }

  if (kind === 'video' || kind === 'hls') {
    return {
      valid: false,
      error: 'Direct video streaming uploads are disabled. Upload a .torrent file and YouTube trailer URL instead.',
    };
  }

  if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported image format ".${ext}". Allowed: JPG, PNG, WebP, AVIF.`,
    };
  }
  if (normalizedMime && !ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
    return {
      valid: false,
      error: `Unsupported image MIME type "${normalizedMime}".`,
    };
  }
  if (sizeBytes > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: 'Image file exceeds maximum 15 MB size limit.',
    };
  }
  return { valid: true, ext };
}

export function formatDuration(minutes: number): string {
  if (!minutes || minutes <= 0) return '—';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}
