import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import type { Series } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';

export function AdminSeriesPage() {
  const { adminFetch } = useApp();
  const [seriesList, setSeriesList] = useState<Series[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<Series | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    updatePageSeo({
      title: 'Manage Web Series – MovieFlix Admin',
      description: 'Manage web series, seasons, and episodes on MovieFlix.',
      noIndex: true,
    });
  }, []);

  const loadSeries = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: statusFilter, limit: '50' });
      if (search.trim()) qs.set('search', search.trim());
      const res = await adminFetch(`/api/admin/series?${qs.toString()}`);
      const data = await res.json();
      setSeriesList(data.items || []);
    } finally {
      setLoading(false);
    }
  }, [adminFetch, search, statusFilter]);

  useEffect(() => {
    loadSeries();
  }, [loadSeries]);

  const togglePublish = async (s: Series) => {
    const nextStatus = s.status === 'published' ? 'draft' : 'published';
    const res = await adminFetch(`/api/admin/series/${s.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) loadSeries();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/series/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDeleteTarget(null);
        loadSeries();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Manage Web Series</h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Create series, organize seasons, and upload individual episodes.
          </p>
        </div>
        <Link
          to="/admin/series/new"
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#E5B443] px-4 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a]"
        >
          <Plus className="h-4 w-4" />
          New Web Series
        </Link>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/8 bg-[#111827] p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search series…"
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
          <div className="p-8 text-center text-sm text-[#9CA3AF]">Loading web series…</div>
        ) : seriesList.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="font-display text-lg font-semibold text-white">No web series found</p>
            <p className="text-sm text-[#9CA3AF]">
              Create a web series first, then add seasons and episode videos.
            </p>
            <Link
              to="/admin/series/new"
              className="inline-flex rounded-lg bg-[#E5B443] px-4 py-2 text-sm font-semibold text-[#080B14]"
            >
              Create Web Series
            </Link>
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/8 text-xs text-[#9CA3AF]">
                <th className="px-4 py-3 font-medium">Series</th>
                <th className="px-4 py-3 font-medium">Seasons / Episodes</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Views</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {seriesList.map((s) => (
                <tr key={s.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          s.poster_url ||
                          '/src/assets/images/poster_fallback_texture_1795865245642.jpg'
                        }
                        alt={s.title}
                        referrerPolicy="no-referrer"
                        className="h-12 w-9 shrink-0 rounded object-cover bg-[#171E2D]"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{s.title}</div>
                        <div className="truncate text-xs text-[#9CA3AF] font-mono">
                          /series/{s.slug}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#9CA3AF] tabular-nums">
                    {s.seasons_count || 0} Seasons &middot; {s.episodes_count || 0} Episodes
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <button
                      type="button"
                      onClick={() => togglePublish(s)}
                      className={`font-medium ${
                        s.status === 'published'
                          ? 'text-emerald-400 hover:text-emerald-300'
                          : 'text-amber-400 hover:text-amber-300'
                      }`}
                    >
                      {s.status === 'published' ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-[#9CA3AF] tabular-nums">
                    {(s.views_count || 0).toLocaleString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {s.status === 'published' && (
                        <Link
                          to={`/series/${s.slug}`}
                          target="_blank"
                          className="rounded-md p-2 text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white"
                          title="View public page"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                      )}
                      <Link
                        to={`/admin/series/${s.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-[#171E2D] px-2.5 py-1.5 text-xs font-medium text-white hover:border-[#E5B443]/60"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Manage Episodes
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(s)}
                        className="rounded-md p-2 text-red-400 hover:bg-red-500/10"
                        title="Delete series"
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
        title="Delete Web Series"
        description={`Delete "${deleteTarget?.title}" and all its seasons, episodes, and unreferenced video files?`}
        confirmLabel="Delete Series"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
