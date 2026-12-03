import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import { formatDuration } from '../../lib/validation.ts';
import type { Movie } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';

export function AdminMoviesPage() {
  const { adminFetch } = useApp();
  const [movies, setMovies] = useState<Movie[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Movie | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    updatePageSeo({
      title: 'Manage Movies – MovieFlix Admin',
      description: 'Manage uploaded movies on MovieFlix.',
      noIndex: true,
    });
  }, []);

  const loadMovies = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, limit: '50' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await adminFetch(`/api/admin/movies?${qs.toString()}`);
      const data = await res.json();
      setMovies(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [adminFetch, search, statusFilter]);

  useEffect(() => {
    loadMovies();
  }, [loadMovies]);

  const togglePublish = async (movie: Movie) => {
    setError('');
    const nextStatus = movie.status === 'published' ? 'draft' : 'published';
    const res = await adminFetch(`/api/admin/movies/${movie.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not change publication status.');
      return;
    }
    loadMovies();
  };

  const toggleFeature = async (movie: Movie) => {
    setError('');
    const res = await adminFetch(`/api/admin/movies/${movie.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_featured: !movie.is_featured }),
    });
    if (res.ok) loadMovies();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/movies/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDeleteTarget(null);
        loadMovies();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Manage Movies</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Add, edit, publish, feature, or remove movie .torrent releases, magnet links, and trailers.
          </p>
        </div>
        <Link
          to="/admin/movies/new"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5B443] px-4 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a]"
        >
          <Plus className="h-4 w-4" />
          Add Movie Torrent
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-[#111827] p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search movies by title, director, cast…"
            className="w-full rounded-lg border border-white/10 bg-[#080B14] py-2 pl-9 pr-3 text-sm text-white placeholder-[#9CA3AF] focus:border-[#E5B443] focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#080B14] p-1 border border-white/10">
          {(['all', 'published', 'draft'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-[#E5B443] text-[#080B14] font-semibold'
                  : 'text-[#9CA3AF] hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/8 bg-[#111827]">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#9CA3AF]">Loading movies…</div>
        ) : movies.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-white">No movies found</p>
            <p className="text-sm text-[#9CA3AF]">
              Upload your first movie to start building your catalog.
            </p>
            <Link
              to="/admin/movies/new"
              className="inline-flex rounded-lg bg-[#E5B443] px-4 py-2 text-sm font-semibold text-[#080B14]"
            >
              Upload Movie
            </Link>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/8 text-xs text-[#9CA3AF]">
                <th className="px-4 py-3 font-medium">Movie</th>
                <th className="px-4 py-3 font-medium">Year / Duration</th>
                <th className="px-4 py-3 font-medium">Release Info</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Downloads</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {movies.map((m) => (
                <tr key={m.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          m.poster_url ||
                          '/src/assets/images/poster_fallback_texture_1795865245642.jpg'
                        }
                        alt={m.title}
                        referrerPolicy="no-referrer"
                        className="h-12 w-9 shrink-0 rounded object-cover bg-[#171E2D]"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{m.title}</div>
                        <div className="truncate text-xs text-[#9CA3AF] font-mono">
                          /movie/{m.slug}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#9CA3AF] tabular-nums">
                    {m.release_year} &middot; {formatDuration(m.duration)}
                  </td>
                  <td className="px-4 py-3 text-xs text-[#D1D5DB]">
                    {m.torrent_key || m.magnet_link ? (
                      <span className="text-emerald-400">
                        {m.video_quality || '1080p'}
                        {m.torrent_size ? ` · ${m.torrent_size}` : ''}
                      </span>
                    ) : (
                      <span className="capitalize text-[#9CA3AF]">{m.upload_status}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <button
                      type="button"
                      onClick={() => togglePublish(m)}
                      className={`font-medium ${
                        m.status === 'published'
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-amber-400 hover:text-amber-300'
                      }`}
                    >
                      {m.status === 'published' ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#9CA3AF] tabular-nums">
                    {(m.views_count || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => toggleFeature(m)}
                        title={m.is_featured ? 'Unfeature' : 'Feature on homepage'}
                        className={`rounded-md p-2 transition-colors ${
                          m.is_featured
                            ? 'bg-[#E5B443]/20 text-[#E5B443]'
                            : 'text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white'
                        }`}
                      >
                        <Star className={`h-4 w-4 ${m.is_featured ? 'fill-current' : ''}`} />
                      </button>
                      {m.status === 'published' && (
                        <Link
                          to={`/movie/${m.slug}`}
                          target="_blank"
                          title="View on public site"
                          className="rounded-md p-2 text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                      )}
                      <Link
                        to={`/admin/movies/${m.id}`}
                        title="Edit movie"
                        className="rounded-md p-2 text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(m)}
                        title="Delete movie"
                        className="rounded-md p-2 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Movie"
        description={`Are you sure you want to permanently delete "${deleteTarget?.title}"? Unreferenced .torrent, poster, and backdrop files will also be removed from storage.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
