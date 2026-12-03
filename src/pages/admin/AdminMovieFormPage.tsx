import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Magnet,
  RefreshCw,
  UploadCloud,
  XCircle,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import {
  extractYouTubeVideoId,
  isValidMagnetUri,
  slugify,
} from '../../lib/validation.ts';
import { uploadMediaFile, type UploadProgress } from '../../lib/uploader.ts';
import type { ContentStatus, UploadStatus } from '../../types/index.ts';
import { YouTubeTrailerPlayer } from '../../components/player/YouTubeTrailerPlayer.tsx';

export function AdminMovieFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { adminToken, adminFetch, genres } = useApp();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [duration, setDuration] = useState(90);
  const [language, setLanguage] = useState('English');
  const [country, setCountry] = useState('United States');
  const [director, setDirector] = useState('');
  const [cast, setCast] = useState('');
  const [rating, setRating] = useState(7.5);
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<ContentStatus>('draft');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);

  const [posterKey, setPosterKey] = useState('');
  const [posterPreview, setPosterPreview] = useState('');
  const [backdropKey, setBackdropKey] = useState('');
  const [backdropPreview, setBackdropPreview] = useState('');

  const [torrentKey, setTorrentKey] = useState('');
  const [magnetLink, setMagnetLink] = useState('');
  const [torrentSize, setTorrentSize] = useState('');
  const [videoQuality, setVideoQuality] = useState('1080p BluRay');
  const [trailerYoutubeUrl, setTrailerYoutubeUrl] = useState('');
  const [uploadStatus, setUploadStatus] = useState<UploadStatus>('pending');

  const [torrentProgress, setTorrentProgress] = useState<UploadProgress | null>(null);
  const [posterUploading, setPosterUploading] = useState(false);
  const [backdropUploading, setBackdropUploading] = useState(false);
  const [lastTorrentFile, setLastTorrentFile] = useState<File | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    updatePageSeo({
      title: isEditing ? 'Edit Movie Torrent – MovieFlix Admin' : 'Add Movie Torrent – MovieFlix Admin',
      description: 'Upload authorized .torrent files, magnet links, and YouTube trailers.',
      noIndex: true,
    });
  }, [isEditing]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    adminFetch(`/api/admin/movies/${id}`)
      .then((res) => res.json())
      .then((data) => {
        const m = data.movie;
        if (!m) return;
        setTitle(m.title);
        setSlug(m.slug);
        setSlugTouched(true);
        setDescription(m.description);
        setReleaseYear(m.release_year);
        setDuration(m.duration);
        setLanguage(m.language);
        setCountry(m.country);
        setDirector(m.director);
        setCast(m.cast);
        setRating(m.rating);
        setIsFeatured(m.is_featured);
        setStatus(m.status);
        setSelectedGenres((m.genres || []).map((g: any) => g.id));
        setPosterKey(m.poster_key || '');
        setPosterPreview(m.poster_url || '');
        setBackdropKey(m.backdrop_key || '');
        setBackdropPreview(m.backdrop_url || '');
        setTorrentKey(m.torrent_key || '');
        setMagnetLink(m.magnet_link || '');
        setTorrentSize(m.torrent_size || '');
        setVideoQuality(m.video_quality || '1080p');
        setTrailerYoutubeUrl(m.trailer_youtube_url || '');
        setUploadStatus(m.upload_status || 'pending');
      })
      .finally(() => setLoading(false));
  }, [id, adminFetch]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugTouched) {
      setSlug(slugify(val));
    }
  };

  const handlePosterUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setPosterUploading(true);
    try {
      const res = await uploadMediaFile({
        file,
        kind: 'poster',
        adminToken,
        onProgress: () => {},
      });
      setPosterKey(res.key);
      setPosterPreview(URL.createObjectURL(file));
    } catch (err: any) {
      setError(err.message || 'Poster upload failed.');
    } finally {
      setPosterUploading(false);
    }
  };

  const handleBackdropUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setBackdropUploading(true);
    try {
      const res = await uploadMediaFile({
        file,
        kind: 'backdrop',
        adminToken,
        onProgress: () => {},
      });
      setBackdropKey(res.key);
      setBackdropPreview(URL.createObjectURL(file));
    } catch (err: any) {
      setError(err.message || 'Backdrop upload failed.');
    } finally {
      setBackdropUploading(false);
    }
  };

  const startTorrentUpload = async (file: File) => {
    setError('');
    setLastTorrentFile(file);
    setUploadStatus('uploading');
    abortRef.current = new AbortController();

    try {
      const { key } = await uploadMediaFile({
        file,
        kind: 'torrent',
        adminToken,
        signal: abortRef.current.signal,
        onProgress: (p) => {
          setTorrentProgress(p);
          if (p.phase === 'completing') setUploadStatus('processing');
        },
      });
      setTorrentKey(key);
      setUploadStatus('ready');
    } catch (err: any) {
      setUploadStatus('failed');
      setTorrentProgress({
        percent: 0,
        uploadedBytes: 0,
        totalBytes: file.size,
        phase: 'failed',
        message: err.message || 'Torrent upload failed.',
      });
      setError(err.message || 'Torrent upload failed.');
    }
  };

  const toggleGenre = (genreId: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genreId) ? prev.filter((g) => g !== genreId) : [...prev, genreId]
    );
  };

  const hasDownloadSource = Boolean(torrentKey.trim() || magnetLink.trim());
  const trailerPreviewId = trailerYoutubeUrl.trim()
    ? extractYouTubeVideoId(trailerYoutubeUrl.trim())
    : null;

  const handleSubmit = async (e: React.FormEvent, overrideStatus?: ContentStatus) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (magnetLink.trim() && !isValidMagnetUri(magnetLink.trim())) {
      setError('Invalid magnet URI format (must begin with magnet:?xt=urn:btih:).');
      return;
    }

    if (trailerYoutubeUrl.trim() && !trailerPreviewId) {
      setError('Please enter a valid YouTube trailer URL or 11-character YouTube video ID.');
      return;
    }

    const targetStatus = overrideStatus || status;
    if (targetStatus === 'published' && !hasDownloadSource) {
      setError('Upload a .torrent file or provide a valid magnet link before publishing.');
      return;
    }

    setSaving(true);
    try {
      const resolvedUploadStatus: UploadStatus = hasDownloadSource ? 'ready' : uploadStatus;
      const payload = {
        title,
        slug: slug || slugify(title),
        description,
        poster_key: posterKey,
        backdrop_key: backdropKey,
        torrent_key: torrentKey,
        magnet_link: magnetLink.trim(),
        torrent_size: torrentSize.trim(),
        video_quality: videoQuality.trim() || '1080p',
        trailer_youtube_url: trailerYoutubeUrl.trim(),
        upload_status: resolvedUploadStatus,
        release_year: Number(releaseYear),
        duration: Number(duration),
        language,
        country,
        director,
        cast,
        rating: Number(rating),
        is_featured: isFeatured,
        status: targetStatus,
        genre_ids: selectedGenres,
      };

      const res = await adminFetch(isEditing ? `/api/admin/movies/${id}` : '/api/admin/movies', {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save movie release.');
        return;
      }

      if (!isEditing) {
        navigate('/admin/movies');
      } else {
        setStatus(data.movie.status);
        setUploadStatus(data.movie.upload_status);
        setSuccessMsg('Movie torrent release saved successfully.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-[#111827]" />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/movies"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#E5B443]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Movies
          </Link>
          <h1 className="font-display text-2xl font-bold text-white">
            {isEditing ? `Edit Movie: ${title}` : 'Add Movie Torrent'}
          </h1>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {successMsg}
        </div>
      )}

      <form onSubmit={(e) => handleSubmit(e)} className="space-y-8">
        {/* Torrent Download & Magnet Section */}
        <section className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Torrent Release (.torrent File &amp; Magnet Link)
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Visitors download the .torrent file or copy the magnet URI. Full movies are never streamed on-site.
              </p>
            </div>
            <span
              className={`text-xs font-semibold capitalize ${
                hasDownloadSource
                  ? 'text-emerald-400'
                  : uploadStatus === 'failed'
                  ? 'text-red-400'
                  : 'text-[#9CA3AF]'
              }`}
            >
              {hasDownloadSource ? 'Download Ready' : `Status: ${uploadStatus}`}
            </span>
          </div>

          <div className="rounded-xl border border-dashed border-white/15 bg-[#080B14] p-6 text-center">
            <Download className="mx-auto mb-2 h-8 w-8 text-[#E5B443]" />
            <p className="text-sm font-medium text-white">
              {torrentKey ? `Stored .torrent key: ${torrentKey}` : 'Upload an authorized .torrent file'}
            </p>
            <p className="mt-1 text-xs text-[#9CA3AF]">
              Only upload releases you own or are authorized to distribute (max 25 MB).
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <label className="cursor-pointer rounded-lg bg-[#E5B443] px-4 py-2 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a]">
                {torrentKey ? 'Replace .torrent File' : 'Select .torrent File'}
                <input
                  type="file"
                  accept=".torrent,application/x-bittorrent"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) startTorrentUpload(f);
                  }}
                />
              </label>

              {torrentKey && (
                <button
                  type="button"
                  onClick={() => setTorrentKey('')}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-[#9CA3AF] hover:text-white"
                >
                  Clear File
                </button>
              )}

              {uploadStatus === 'failed' && lastTorrentFile && (
                <button
                  type="button"
                  onClick={() => startTorrentUpload(lastTorrentFile)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/40 bg-red-500/15 px-3.5 py-2 text-xs font-medium text-red-300 hover:bg-red-500/25"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Retry Upload
                </button>
              )}
            </div>

            {torrentProgress && (
              <div className="mx-auto mt-5 max-w-lg space-y-1.5 text-left">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#D1D5DB]">{torrentProgress.message || torrentProgress.phase}</span>
                  <span className="font-mono text-[#E5B443] tabular-nums">
                    {torrentProgress.percent}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#171E2D]">
                  <div
                    className={`h-full transition-all duration-200 ${
                      torrentProgress.phase === 'failed'
                        ? 'bg-red-500'
                        : torrentProgress.phase === 'ready'
                        ? 'bg-emerald-500'
                        : 'bg-[#E5B443]'
                    }`}
                    style={{ width: `${torrentProgress.percent}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5 sm:col-span-1">
              <label className="block text-xs font-medium text-[#D1D5DB]">Release Quality</label>
              <input
                type="text"
                value={videoQuality}
                onChange={(e) => setVideoQuality(e.target.value)}
                placeholder="e.g., 1080p BluRay, 4K UHD"
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="block text-xs font-medium text-[#D1D5DB]">Torrent File Size</label>
              <input
                type="text"
                value={torrentSize}
                onChange={(e) => setTorrentSize(e.target.value)}
                placeholder="e.g., 2.4 GB"
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white placeholder-[#6B7280] focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-1">
              <label className="flex items-center gap-1.5 text-xs font-medium text-[#D1D5DB]">
                <Magnet className="h-3.5 w-3.5 text-[#E5B443]" />
                Magnet URI (Optional)
              </label>
              <input
                type="text"
                value={magnetLink}
                onChange={(e) => setMagnetLink(e.target.value)}
                placeholder="magnet:?xt=urn:btih:..."
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 font-mono text-xs text-white placeholder-[#6B7280] focus:border-[#E5B443] focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* YouTube Trailer Section */}
        <section className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Youtube className="h-5 w-5 text-red-400" />
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Official YouTube Trailer
              </h2>
              <p className="text-xs text-[#9CA3AF]">
                Paste a YouTube link (`youtube.com/watch?v=...`, `youtu.be/...`) or 11-character video ID. Visitors watch trailers via YouTube only.
              </p>
            </div>
          </div>

          <input
            type="text"
            value={trailerYoutubeUrl}
            onChange={(e) => setTrailerYoutubeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=dQw4w9WgXcQ"
            className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#6B7280] focus:border-[#E5B443] focus:outline-none"
          />

          {trailerYoutubeUrl.trim() && !trailerPreviewId && (
            <p className="text-xs text-amber-400">
              Could not extract a valid 11-character YouTube video ID from that URL.
            </p>
          )}

          {trailerPreviewId && (
            <div className="max-w-xl pt-2">
              <YouTubeTrailerPlayer
                youtubeUrl={trailerYoutubeUrl}
                title={title || 'Movie'}
              />
            </div>
          )}
        </section>

        {/* Artwork Uploads */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Poster Image (2:3)</span>
              {posterKey && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
            </div>
            {posterPreview && (
              <img
                src={posterPreview}
                alt="Poster preview"
                className="h-48 w-32 rounded-lg object-cover border border-white/10"
              />
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/12 bg-[#171E2D] px-4 py-2 text-xs font-medium text-white hover:border-[#E5B443]">
              <UploadCloud className="h-4 w-4" />
              {posterUploading ? 'Uploading Poster…' : posterKey ? 'Replace Poster' : 'Upload Poster'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => handlePosterUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-white">Backdrop Image (16:9)</span>
              {backdropKey && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
            </div>
            {backdropPreview && (
              <img
                src={backdropPreview}
                alt="Backdrop preview"
                className="aspect-video w-full max-w-xs rounded-lg object-cover border border-white/10"
              />
            )}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/12 bg-[#171E2D] px-4 py-2 text-xs font-medium text-white hover:border-[#E5B443]">
              <UploadCloud className="h-4 w-4" />
              {backdropUploading
                ? 'Uploading Backdrop…'
                : backdropKey
                ? 'Replace Backdrop'
                : 'Upload Backdrop'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => handleBackdropUpload(e.target.files?.[0])}
              />
            </label>
          </div>
        </section>

        {/* Metadata Fields */}
        <section className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-5">
          <h2 className="font-display text-lg font-semibold text-white">Movie Metadata</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Movie Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">URL Slug *</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 font-mono text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Description</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Release Year</label>
              <input
                type="number"
                min={1900}
                max={2100}
                value={releaseYear}
                onChange={(e) => setReleaseYear(Number(e.target.value))}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Duration (min)</label>
              <input
                type="number"
                min={0}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Rating (0–10)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={10}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Language</label>
              <input
                type="text"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">Director</label>
              <input
                type="text"
                value={director}
                onChange={(e) => setDirector(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">
                Cast (comma separated)
              </label>
              <input
                type="text"
                value={cast}
                onChange={(e) => setCast(e.target.value)}
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              />
            </div>
          </div>

          {/* Genres Selection */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#D1D5DB]">Genres</span>
            <div className="flex flex-wrap gap-2">
              {genres.map((g) => {
                const active = selectedGenres.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGenre(g.id)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[#E5B443] bg-[#E5B443]/15 text-[#E5B443]'
                        : 'border-white/10 bg-[#080B14] text-[#9CA3AF] hover:text-white'
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 border-t border-white/8 pt-4">
            <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 rounded accent-[#E5B443]"
              />
              Feature on Homepage Hero
            </label>

            <div className="flex items-center gap-2 text-sm">
              <span className="text-[#9CA3AF]">Publication Status:</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContentStatus)}
                className="rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 text-sm text-white focus:border-[#E5B443] focus:outline-none"
              >
                <option value="draft">Draft (Private)</option>
                <option value="published">Published (Public)</option>
              </select>
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          {!hasDownloadSource && (
            <span className="mr-auto inline-flex items-center gap-1.5 text-xs text-amber-400">
              <XCircle className="h-4 w-4" />
              Save as Draft is available now; a .torrent file or magnet URI is required to publish.
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={(e) => handleSubmit(e, 'draft')}
            className="min-h-[42px] rounded-lg border border-white/15 bg-[#111827] px-5 py-2 text-sm font-medium text-white hover:border-white/35 disabled:opacity-50"
          >
            Save as Draft
          </button>
          <button
            type="button"
            disabled={saving || !hasDownloadSource}
            onClick={(e) => handleSubmit(e, 'published')}
            className="min-h-[42px] rounded-lg bg-[#E5B443] px-6 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {saving ? 'Saving…' : 'Publish Movie'}
          </button>
        </div>
      </form>
    </div>
  );
}
