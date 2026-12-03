import { useEffect, useState } from 'react';
import { Edit3, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import { slugify } from '../../lib/validation.ts';
import type { Genre } from '../../types/index.ts';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.tsx';

export function AdminGenresPage() {
  const { adminFetch, refreshBootstrap } = useApp();
  const [genres, setGenres] = useState<Genre[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Genre | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    updatePageSeo({
      title: 'Manage Genres – MovieFlix Admin',
      description: 'Create and edit MovieFlix genres.',
      noIndex: true,
    });
  }, []);

  const loadGenres = async () => {
    const res = await adminFetch('/api/admin/genres');
    const data = await res.json();
    setGenres(data.genres || []);
  };

  useEffect(() => {
    loadGenres();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const url = editingId ? `/api/admin/genres/${editingId}` : '/api/admin/genres';
    const method = editingId ? 'PATCH' : 'POST';
    const res = await adminFetch(url, {
      method,
      body: JSON.stringify({
        name,
        slug: slug || slugify(name),
        description,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Failed to save genre.');
      return;
    }
    setName('');
    setSlug('');
    setDescription('');
    setEditingId(null);
    await loadGenres();
    refreshBootstrap();
  };

  const startEdit = (g: Genre) => {
    setEditingId(g.id);
    setName(g.name);
    setSlug(g.slug);
    setDescription(g.description);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await adminFetch(`/api/admin/genres/${deleteTarget.id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      setDeleteTarget(null);
      await loadGenres();
      refreshBootstrap();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Manage Genres</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Create custom genres or edit descriptions for your public browsing directory.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] items-start">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-white">
            {editingId ? 'Edit Genre' : 'Create Genre'}
          </h2>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Genre Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!editingId) setSlug(slugify(e.target.value));
              }}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Slug *</label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 font-mono text-sm text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex flex-1 min-h-[40px] items-center justify-center gap-1.5 rounded-lg bg-[#E5B443] px-4 py-2 text-xs font-semibold text-[#080B14]"
            >
              <Plus className="h-4 w-4" />
              {editingId ? 'Update Genre' : 'Add Genre'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
                  setSlug('');
                  setDescription('');
                }}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#171E2D] px-3 py-2 text-xs text-white"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#111827]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/8 text-xs text-[#9CA3AF]">
                <th className="px-4 py-3 font-medium">Genre</th>
                <th className="px-4 py-3 font-medium">Slug</th>
                <th className="px-4 py-3 font-medium">Titles</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {genres.map((g) => (
                <tr key={g.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-medium text-white">{g.name}</div>
                    <div className="text-xs text-[#9CA3AF] line-clamp-1">{g.description}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#9CA3AF]">/genre/{g.slug}</td>
                  <td className="px-4 py-3 text-xs text-[#9CA3AF] tabular-nums">
                    {(g.movie_count || 0) + (g.series_count || 0)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEdit(g)}
                        className="rounded p-2 text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(g)}
                        className="rounded p-2 text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Genre"
        description={`Delete "${deleteTarget?.name}"? Movies and series will remain intact, only the genre tag assignment is removed.`}
        confirmLabel="Delete Genre"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
