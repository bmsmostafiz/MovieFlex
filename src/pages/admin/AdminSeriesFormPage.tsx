import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Magnet,
  Plus,
  Trash2,
  UploadCloud,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import {
  extractYouTubeVideoId,
  formatDuration,
  isValidMagnetUri,
  slugify,
} from '../../lib/validation.ts';
import { uploadMediaFile, type UploadProgress } from '../../lib/uploader.ts';
import type { ContentStatus, Episode, Season, UploadStatus } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';
import { YouTubeTrailerPlayer } from '../../components/player/YouTubeTrailerPlayer.tsx';

export function AdminSeriesFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { adminToken, adminFetch, genres } = useApp();

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState('');
  const [releaseYear, setReleaseYear] = useState(new Date().getFullYear());
  const [language, setLanguage] = useState('English');
  const [country, setCountry] = useState('United States');
  const [director, setDirector] = useState('');
  const [cast, setCast] = useState('');
  const [rating, setRating] = useState(8.0);
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<ContentStatus>('draft');
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [posterKey, setPosterKey] = useState('');
  const [posterPreview, setPosterPreview] = useState('');
  const [backdropKey, setBackdropKey] = useState('');
  const [backdropPreview, setBackdropPreview] = useState('');
  const [seriesTorrentKey, setSeriesTorrentKey] = useState('');
  const [seriesMagnetLink, setSeriesMagnetLink] = useState('');
  const [seriesTorrentSize, setSeriesTorrentSize] = useState('');
  const [seriesTrailerUrl, setSeriesTrailerUrl] = useState('');
  const [seriesTorrentUploading, setSeriesTorrentUploading] = useState(false);
  const [seasons, setSeasons] = useState<Season[]>([]);

  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Season creation state
  const [newSeasonNum, setNewSeasonNum] = useState(1);
  const [newSeasonTitle, setNewSeasonTitle] = useState('Season 1');

  // Episode creation state
  const [activeSeasonForEp, setActiveSeasonForEp] = useState<string>('');
  const [epTitle, setEpTitle] = useState('');
  const [epNum, setEpNum] = useState(1);
  const [epDesc, setEpDesc] = useState('');
  const [epDuration, setEpDuration] = useState(45);
  const [epThumbKey, setEpThumbKey] = useState('');
  const [epTorrentKey, setEpTorrentKey] = useState('');
  const [epMagnetLink, setEpMagnetLink] = useState('');
  const [epTorrentSize, setEpTorrentSize] = useState('');
  const [epVideoQuality, setEpVideoQuality] = useState('1080p WEB-DL');
  const [epTrailerUrl, setEpTrailerUrl] = useState('');
  const [epUploadStatus, setEpUploadStatus] = useState<UploadStatus>('pending');
  const [epStatus, setEpStatus] = useState<ContentStatus>('draft');
  const [epProgress, setEpProgress] = useState<UploadProgress | null>(null);
  const [savingEp, setSavingEp] = useState(false);

  const [deleteConfirm, setDeleteConfirm] = useState<{
    type: 'season' | 'episode';
    id: string;
    label: string;
  } | null>(null);

  useEffect(() => {
    updatePageSeo({
      title: isEditing ? 'Manage Web Series Torrents – MovieFlix Admin' : 'New Web Series – MovieFlix Admin',
      description: 'Manage web series packs, episode torrents, and YouTube trailers.',
      noIndex: true,
    });
  }, [isEditing]);

  const loadSeries = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await adminFetch(`/api/admin/series/${id}`);
      const data = await res.json();
      const s = data.series;
      if (!s) return;
      setTitle(s.title);
      setSlug(s.slug);
      setSlugTouched(true);
      setDescription(s.description);
      setReleaseYear(s.release_year);
      setLanguage(s.language);
      setCountry(s.country);
      setDirector(s.director);
      setCast(s.cast);
      setRating(s.rating);
      setIsFeatured(s.is_featured);
      setStatus(s.status);
      setSelectedGenres((s.genres || []).map((g: any) => g.id));
      setPosterKey(s.poster_key || '');
      setPosterPreview(s.poster_url || '');
      setBackdropKey(s.backdrop_key || '');
      setBackdropPreview(s.backdrop_url || '');
      setSeriesTorrentKey(s.torrent_key || '');
      setSeriesMagnetLink(s.magnet_link || '');
      setSeriesTorrentSize(s.torrent_size || '');
      setSeriesTrailerUrl(s.trailer_youtube_url || '');
      setSeasons(s.seasons || []);
      const nextNum = (s.seasons?.length || 0) + 1;
      setNewSeasonNum(nextNum);
      setNewSeasonTitle(`Season ${nextNum}`);
      if (s.seasons?.[0] && !activeSeasonForEp) {
        setActiveSeasonForEp(s.seasons[0].id);
        setEpNum((s.seasons[0].episodes?.length || 0) + 1);
      }
    } finally {
      setLoading(false);
    }
  }, [id, adminFetch]);

  useEffect(() => {
    loadSeries();
  }, [loadSeries]);

  const handleImageUpload = async (file: File | undefined, kind: 'poster' | 'backdrop') => {
    if (!file) return;
    setError('');
    try {
      const res = await uploadMediaFile({
        file,
        kind,
        adminToken,
        onProgress: () => {},
      });
      if (kind === 'poster') {
        setPosterKey(res.key);
        setPosterPreview(URL.createObjectURL(file));
      } else {
        setBackdropKey(res.key);
        setBackdropPreview(URL.createObjectURL(file));
      }
    } catch (err: any) {
      setError(err.message || 'Image upload failed.');
    }
  };

  const handleSeriesTorrentUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setSeriesTorrentUploading(true);
    try {
      const { key } = await uploadMediaFile({
        file,
        kind: 'torrent',
        adminToken,
        onProgress: () => {},
      });
      setSeriesTorrentKey(key);
    } catch (err: any) {
      setError(err.message || 'Series torrent upload failed.');
    } finally {
      setSeriesTorrentUploading(false);
    }
  };

  const handleSaveSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (seriesMagnetLink.trim() && !isValidMagnetUri(seriesMagnetLink.trim())) {
      setError('Invalid series magnet URI format.');
      return;
    }
    if (seriesTrailerUrl.trim() && !extractYouTubeVideoId(seriesTrailerUrl.trim())) {
      setError('Invalid YouTube trailer URL or ID.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        slug: slug || slugify(title),
        description,
        poster_key: posterKey,
        backdrop_key: backdropKey,
        torrent_key: seriesTorrentKey,
        magnet_link: seriesMagnetLink.trim(),
        torrent_size: seriesTorrentSize.trim(),
        trailer_youtube_url: seriesTrailerUrl.trim(),
        release_year: Number(releaseYear),
        language,
        country,
        director,
        cast,
        rating: Number(rating),
        is_featured: isFeatured,
        status,
        genre_ids: selectedGenres,
      };
      const res = await adminFetch(isEditing ? `/api/admin/series/${id}` : '/api/admin/series', {
        method: isEditing ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save web series.');
        return;
      }
      if (!isEditing) {
        navigate(`/admin/series/${data.series.id}`);
      } else {
        setSuccessMsg('Series details updated.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAddSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError('');
    const res = await adminFetch(`/api/admin/series/${id}/seasons`, {
      method: 'POST',
      body: JSON.stringify({
        season_number: Number(newSeasonNum),
        title: newSeasonTitle,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add season.');
      return;
    }
    setActiveSeasonForEp(data.season.id);
    loadSeries();
  };

  const handleEpisodeTorrentUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setEpUploadStatus('uploading');
    try {
      const { key } = await uploadMediaFile({
        file,
        kind: 'torrent',
        adminToken,
        onProgress: (p) => {
          setEpProgress(p);
          if (p.phase === 'completing') setEpUploadStatus('processing');
        },
      });
      setEpTorrentKey(key);
      setEpUploadStatus('ready');
    } catch (err: any) {
      setEpUploadStatus('failed');
      setError(err.message || 'Episode torrent upload failed.');
    }
  };

  const handleEpisodeThumbUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { key } = await uploadMediaFile({
        file,
        kind: 'thumbnail',
        adminToken,
        onProgress: () => {},
      });
      setEpThumbKey(key);
    } catch (err: any) {
      setError(err.message || 'Thumbnail upload failed.');
    }
  };

  const handleCreateEpisode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !activeSeasonForEp) return;
    setError('');

    if (epMagnetLink.trim() && !isValidMagnetUri(epMagnetLink.trim())) {
      setError('Invalid episode magnet URI format.');
      return;
    }
    if (epTrailerUrl.trim() && !extractYouTubeVideoId(epTrailerUrl.trim())) {
      setError('Invalid episode YouTube trailer URL.');
      return;
    }

    const hasEpTorrent = Boolean(epTorrentKey.trim() || epMagnetLink.trim());
    if (epStatus === 'published' && !hasEpTorrent) {
      setError('Upload a .torrent file or provide a magnet URI before publishing an episode.');
      return;
    }

    setSavingEp(true);
    try {
      const res = await adminFetch('/api/admin/episodes', {
        method: 'POST',
        body: JSON.stringify({
          series_id: id,
          season_id: activeSeasonForEp,
          title: epTitle,
          episode_number: Number(epNum),
          description: epDesc,
          duration: Number(epDuration),
          thumbnail_key: epThumbKey,
          torrent_key: epTorrentKey,
          magnet_link: epMagnetLink.trim(),
          torrent_size: epTorrentSize.trim(),
          video_quality: epVideoQuality.trim() || '1080p',
          trailer_youtube_url: epTrailerUrl.trim(),
          upload_status: hasEpTorrent ? 'ready' : epUploadStatus,
          status: epStatus,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to add episode.');
        return;
      }
      setEpTitle('');
      setEpDesc('');
      setEpThumbKey('');
      setEpTorrentKey('');
      setEpMagnetLink('');
      setEpTorrentSize('');
      setEpTrailerUrl('');
      setEpUploadStatus('pending');
      setEpProgress(null);
      setEpNum((n) => n + 1);
      loadSeries();
    } finally {
      setSavingEp(false);
    }
  };

  const toggleEpisodeStatus = async (ep: Episode) => {
    setError('');
    const next = ep.status === 'published' ? 'draft' : 'published';
    const res = await adminFetch(`/api/admin/episodes/${ep.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not update episode status.');
      return;
    }
    loadSeries();
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirm) return;
    const url =
      deleteConfirm.type === 'season'
        ? `/api/admin/seasons/${deleteConfirm.id}`
        : `/api/admin/episodes/${deleteConfirm.id}`;
    const res = await adminFetch(url, { method: 'DELETE' });
    if (res.ok) {
      setDeleteConfirm(null);
      loadSeries();
    }
  };

  const seriesTrailerValid = seriesTrailerUrl.trim()
    ? Boolean(extractYouTubeVideoId(seriesTrailerUrl.trim()))
    : false;

  if (loading) {
    return <div className="h-96 animate-pulse rounded-xl bg-[#111827]" />;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div>
        <Link
          to="/admin/series"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9CA3AF] hover:text-[#E5B443]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Web Series
        </Link>
        <h1 className="mt-1 font-display text-2xl font-bold text-white">
          {isEditing ? `Manage Series: ${title}` : 'Create New Web Series'}
        </h1>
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

      {/* Series Details Form */}
      <form onSubmit={handleSaveSeries} className="space-y-6 rounded-xl border border-white/10 bg-[#111827] p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Series Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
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
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white focus:border-[#E5B443] focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Release Year</label>
            <input
              type="number"
              value={releaseYear}
              onChange={(e) => setReleaseYear(Number(e.target.value))}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Rating</label>
            <input
              type="number"
              step="0.1"
              min={0}
              max={10}
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Language</label>
            <input
              type="text"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Country</label>
            <input
              type="text"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Director / Creator</label>
            <input
              type="text"
              value={director}
              onChange={(e) => setDirector(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Cast</label>
            <input
              type="text"
              value={cast}
              onChange={(e) => setCast(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>

        {/* Series-wide Torrent Pack + YouTube Trailer */}
        <div className="rounded-xl border border-white/10 bg-[#080B14] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Complete Series Torrent Pack &amp; YouTube Trailer (Optional)
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Provide a full-series .torrent pack or magnet link in addition to individual episode torrents.
              </p>
            </div>
            <label className="cursor-pointer rounded-md bg-[#E5B443] px-3 py-1.5 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a]">
              {seriesTorrentUploading
                ? 'Uploading…'
                : seriesTorrentKey
                ? 'Replace Pack .torrent'
                : 'Upload Pack .torrent'}
              <input
                type="file"
                accept=".torrent,application/x-bittorrent"
                className="sr-only"
                onChange={(e) => handleSeriesTorrentUpload(e.target.files?.[0])}
              />
            </label>
          </div>

          {seriesTorrentKey && (
            <div className="flex items-center justify-between rounded-md bg-[#111827] px-3 py-1.5 text-xs text-emerald-300">
              <span className="truncate font-mono">Stored pack: {seriesTorrentKey}</span>
              <button
                type="button"
                onClick={() => setSeriesTorrentKey('')}
                className="ml-3 text-[#9CA3AF] hover:text-white"
              >
                Clear
              </button>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label className="flex items-center gap-1 text-xs text-[#D1D5DB]">
                <Magnet className="h-3.5 w-3.5 text-[#E5B443]" />
                Series Magnet URI
              </label>
              <input
                type="text"
                value={seriesMagnetLink}
                onChange={(e) => setSeriesMagnetLink(e.target.value)}
                placeholder="magnet:?xt=urn:btih:..."
                className="w-full rounded-lg border border-white/12 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-[#6B7280]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#D1D5DB]">Pack Size</label>
              <input
                type="text"
                value={seriesTorrentSize}
                onChange={(e) => setSeriesTorrentSize(e.target.value)}
                placeholder="e.g., 14.2 GB"
                className="w-full rounded-lg border border-white/12 bg-[#111827] px-3 py-2 text-xs text-white placeholder-[#6B7280]"
              />
            </div>

            <div className="space-y-1">
              <label className="flex items-center gap-1 text-xs text-[#D1D5DB]">
                <Youtube className="h-3.5 w-3.5 text-red-400" />
                Official YouTube Trailer
              </label>
              <input
                type="text"
                value={seriesTrailerUrl}
                onChange={(e) => setSeriesTrailerUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full rounded-lg border border-white/12 bg-[#111827] px-3 py-2 font-mono text-xs text-white placeholder-[#6B7280]"
              />
            </div>
          </div>

          {seriesTrailerValid && (
            <div className="max-w-md pt-1">
              <YouTubeTrailerPlayer youtubeUrl={seriesTrailerUrl} title={title || 'Series'} />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-white/8 bg-[#080B14] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-white">
              <span>Poster Image</span>
              {posterKey && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
            </div>
            {posterPreview && (
              <img src={posterPreview} alt="Poster" className="h-32 w-22 rounded object-cover" />
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#171E2D] px-3 py-1.5 text-xs text-white">
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Poster
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'poster')}
              />
            </label>
          </div>

          <div className="space-y-2 rounded-lg border border-white/8 bg-[#080B14] p-4">
            <div className="flex items-center justify-between text-xs font-medium text-white">
              <span>Backdrop Image</span>
              {backdropKey && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
            </div>
            {backdropPreview && (
              <img src={backdropPreview} alt="Backdrop" className="h-32 w-56 rounded object-cover" />
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-[#171E2D] px-3 py-1.5 text-xs text-white">
              <UploadCloud className="h-3.5 w-3.5" />
              Upload Backdrop
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => handleImageUpload(e.target.files?.[0], 'backdrop')}
              />
            </label>
          </div>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-medium text-[#D1D5DB]">Genres</span>
          <div className="flex flex-wrap gap-2">
            {genres.map((g) => {
              const active = selectedGenres.includes(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() =>
                    setSelectedGenres((prev) =>
                      prev.includes(g.id) ? prev.filter((x) => x !== g.id) : [...prev, g.id]
                    )
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    active
                      ? 'border-[#E5B443] bg-[#E5B443]/15 text-[#E5B443]'
                      : 'border-white/10 bg-[#080B14] text-[#9CA3AF]'
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-4">
          <div className="flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-sm text-white cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#E5B443]"
              />
              Featured Series
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ContentStatus)}
              className="rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 text-sm text-white"
            >
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[42px] rounded-lg bg-[#E5B443] px-6 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a] disabled:opacity-50"
          >
            {saving ? 'Saving…' : isEditing ? 'Update Series Details' : 'Create Series & Add Seasons'}
          </button>
        </div>
      </form>

      {/* Seasons & Episodes Manager (available once series exists) */}
      {isEditing && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-white/10 bg-[#111827] p-6">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">Seasons</h2>
              <p className="text-xs text-[#9CA3AF]">
                Add a season, then attach .torrent files or magnet links for each episode.
              </p>
            </div>
            <form onSubmit={handleAddSeason} className="flex flex-wrap items-center gap-2">
              <input
                type="number"
                min={1}
                value={newSeasonNum}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setNewSeasonNum(n);
                  setNewSeasonTitle(`Season ${n}`);
                }}
                className="w-20 rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums"
                aria-label="Season number"
              />
              <input
                type="text"
                required
                value={newSeasonTitle}
                onChange={(e) => setNewSeasonTitle(e.target.value)}
                placeholder="Season title"
                className="rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E5B443] px-4 py-2 text-xs font-semibold text-[#080B14]"
              >
                <Plus className="h-4 w-4" />
                Add Season
              </button>
            </form>
          </div>

          {seasons.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-[1fr_400px] items-start">
              {/* Existing Seasons & Episodes List */}
              <div className="space-y-4">
                {seasons.map((season) => (
                  <div
                    key={season.id}
                    className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between border-b border-white/8 pb-3">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-white">
                          Season {season.season_number}: {season.title}
                        </h3>
                        <p className="text-xs text-[#9CA3AF] tabular-nums">
                          {(season.episodes || []).length} Episodes
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeleteConfirm({
                            type: 'season',
                            id: season.id,
                            label: season.title,
                          })
                        }
                        className="rounded-md p-2 text-red-400 hover:bg-red-500/10"
                        title="Delete season"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {!season.episodes || season.episodes.length === 0 ? (
                      <p className="text-xs text-[#9CA3AF]">
                        No episodes added to this season yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/8">
                        {season.episodes.map((ep) => (
                          <div
                            key={ep.id}
                            className="flex items-center justify-between gap-3 py-3 text-sm"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-medium text-white">
                                E{ep.episode_number}. {ep.title}
                              </div>
                              <div className="text-xs text-[#9CA3AF] tabular-nums">
                                {formatDuration(ep.duration)}
                                {ep.video_quality ? ` · ${ep.video_quality}` : ''}
                                {ep.torrent_size ? ` · ${ep.torrent_size}` : ''}
                                {ep.torrent_key || ep.magnet_link ? ' · Torrent Ready' : ' · Missing Torrent'}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleEpisodeStatus(ep)}
                                className={`text-xs font-medium ${
                                  ep.status === 'published' ? 'text-emerald-400' : 'text-amber-400'
                                }`}
                              >
                                {ep.status === 'published' ? 'Published' : 'Draft'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteConfirm({
                                    type: 'episode',
                                    id: ep.id,
                                    label: ep.title,
                                  })
                                }
                                className="rounded p-1.5 text-red-400 hover:bg-red-500/10"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Add Episode Form */}
              <form
                onSubmit={handleCreateEpisode}
                className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-4"
              >
                <h3 className="font-display text-lg font-semibold text-white">
                  Add Episode Torrent
                </h3>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#D1D5DB]">Target Season</label>
                  <select
                    value={activeSeasonForEp}
                    onChange={(e) => setActiveSeasonForEp(e.target.value)}
                    className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
                  >
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        Season {s.season_number}: {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs text-[#D1D5DB]">Ep #</label>
                    <input
                      type="number"
                      min={1}
                      value={epNum}
                      onChange={(e) => setEpNum(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums"
                    />
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="block text-xs text-[#D1D5DB]">Duration (min)</label>
                    <input
                      type="number"
                      min={0}
                      value={epDuration}
                      onChange={(e) => setEpDuration(Number(e.target.value))}
                      className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-[#D1D5DB]">Episode Title *</label>
                  <input
                    type="text"
                    required
                    value={epTitle}
                    onChange={(e) => setEpTitle(e.target.value)}
                    className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-[#D1D5DB]">Description</label>
                  <textarea
                    rows={2}
                    value={epDesc}
                    onChange={(e) => setEpDesc(e.target.value)}
                    className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
                  />
                </div>

                <div className="space-y-2 rounded-lg border border-dashed border-white/15 bg-[#080B14] p-3.5 text-center">
                  <Download className="mx-auto h-6 w-6 text-[#E5B443]" />
                  <p className="text-xs text-[#9CA3AF]">
                    {epTorrentKey ? `Ready: ${epTorrentKey}` : 'Upload episode .torrent file'}
                  </p>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-[#E5B443] px-3 py-1.5 text-xs font-semibold text-[#080B14]">
                    Select .torrent
                    <input
                      type="file"
                      accept=".torrent,application/x-bittorrent"
                      className="sr-only"
                      onChange={(e) => handleEpisodeTorrentUpload(e.target.files?.[0])}
                    />
                  </label>
                  {epProgress && (
                    <div className="space-y-1 pt-2 text-left">
                      <div className="flex justify-between text-[11px] text-[#9CA3AF]">
                        <span>{epProgress.message || epProgress.phase}</span>
                        <span className="font-mono text-[#E5B443] tabular-nums">
                          {epProgress.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#171E2D]">
                        <div
                          className="h-full bg-[#E5B443] transition-all"
                          style={{ width: `${epProgress.percent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-xs text-[#D1D5DB]">Quality</label>
                    <input
                      type="text"
                      value={epVideoQuality}
                      onChange={(e) => setEpVideoQuality(e.target.value)}
                      placeholder="1080p WEB-DL"
                      className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs text-[#D1D5DB]">File Size</label>
                    <input
                      type="text"
                      value={epTorrentSize}
                      onChange={(e) => setEpTorrentSize(e.target.value)}
                      placeholder="1.1 GB"
                      className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 text-xs text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#D1D5DB]">Magnet URI (Optional)</label>
                  <input
                    type="text"
                    value={epMagnetLink}
                    onChange={(e) => setEpMagnetLink(e.target.value)}
                    placeholder="magnet:?xt=urn:btih:..."
                    className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 font-mono text-xs text-white placeholder-[#6B7280]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-[#D1D5DB]">YouTube Trailer URL (Optional)</label>
                  <input
                    type="text"
                    value={epTrailerUrl}
                    onChange={(e) => setEpTrailerUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-1.5 font-mono text-xs text-white placeholder-[#6B7280]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <label className="cursor-pointer text-xs font-medium text-[#E5B443] hover:underline">
                    {epThumbKey ? 'Thumbnail Uploaded ✓' : '+ Upload Thumbnail'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => handleEpisodeThumbUpload(e.target.files?.[0])}
                    />
                  </label>

                  <select
                    value={epStatus}
                    onChange={(e) => setEpStatus(e.target.value as ContentStatus)}
                    className="rounded-md border border-white/12 bg-[#080B14] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={savingEp}
                  className="min-h-[40px] w-full rounded-lg bg-[#E5B443] px-4 py-2 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a] disabled:opacity-50"
                >
                  {savingEp ? 'Saving Episode…' : 'Save Episode'}
                </button>
              </form>
            </div>
          )}
        </section>
      )}

      <ConfirmDialog
        open={Boolean(deleteConfirm)}
        title={`Delete ${deleteConfirm?.type === 'season' ? 'Season' : 'Episode'}`}
        description={`Are you sure you want to delete "${deleteConfirm?.label}" and clean up its unreferenced media files?`}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
