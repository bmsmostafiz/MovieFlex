import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Film, FolderOpen, Layers, Tv } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import type { AnalyticsOverview, IntegrationStatus } from '../../types/index.ts';

export function AdminDashboardPage() {
  const { adminFetch } = useApp();
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    updatePageSeo({
      title: 'Overview – MovieFlix Admin',
      description: 'MovieFlix administrator analytics and content overview.',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    adminFetch('/api/admin/overview')
      .then((res) => res.json())
      .then((data) => {
        setAnalytics(data.analytics || null);
        setIntegrations(data.integrations || null);
      })
      .finally(() => setLoading(false));
  }, [adminFetch]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[#111827]" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-[#9CA3AF]">
            Real-time catalog metrics, viewership totals, and recent administrative actions.
          </p>
        </div>

        {integrations && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#9CA3AF]">
            <span>
              DB:{' '}
              <strong className="text-white">
                {integrations.supabaseConfigured ? 'Supabase PostgreSQL' : 'Local SQLite'}
              </strong>
            </span>
            <span aria-hidden="true">&middot;</span>
            <span>
              Storage:{' '}
              <strong className="text-white">
                {integrations.r2Configured ? 'Cloudflare R2' : 'Local Disk Fallback'}
              </strong>
            </span>
          </div>
        )}
      </div>

      {/* Primary KPI Grid */}
      {analytics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-white/8 bg-[#111827] p-5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Movies</span>
                <Film className="h-4 w-4 text-[#E5B443]" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.totalMovies}
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF] tabular-nums">
                {analytics.publishedCount} published &middot; {analytics.draftCount} drafts
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#111827] p-5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Web Series</span>
                <Tv className="h-4 w-4 text-[#3B82F6]" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.totalSeries}
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF] tabular-nums">
                {analytics.totalSeasons} seasons &middot; {analytics.totalEpisodes} episodes
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#111827] p-5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Total Downloads</span>
                <Eye className="h-4 w-4 text-[#E5B443]" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.totalViews.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF] tabular-nums">
                {analytics.dailyViews} today &middot; {analytics.weeklyViews} (7d) &middot;{' '}
                {analytics.monthlyViews} (30d)
              </div>
            </div>

            <div className="rounded-xl border border-white/8 bg-[#111827] p-5">
              <div className="flex items-center justify-between text-xs text-[#9CA3AF]">
                <span>Published vs Drafts</span>
                <Layers className="h-4 w-4 text-[#9CA3AF]" />
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-white tabular-nums">
                {analytics.publishedCount} / {analytics.draftCount}
              </div>
              <div className="mt-1 text-xs text-[#9CA3AF]">
                Total movies &amp; series status
              </div>
            </div>
          </div>

          {/* Top Content & Recent Uploads */}
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-white/8 bg-[#111827] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-white">
                  Most Downloaded Content
                </h2>
                <Link to="/admin/movies" className="text-xs text-[#E5B443] hover:underline">
                  Manage Movies
                </Link>
              </div>
              {analytics.topMovies.length === 0 && analytics.topEpisodes.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#9CA3AF]">
                  No download analytics recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-white/8 text-sm">
                  {analytics.topMovies.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-2.5">
                      <div className="min-w-0 pr-4">
                        <div className="truncate font-medium text-white">{m.title}</div>
                        <div className="text-xs text-[#9CA3AF]">Movie</div>
                      </div>
                      <span className="font-mono text-xs text-[#E5B443] tabular-nums">
                        {m.views.toLocaleString()} views
                      </span>
                    </div>
                  ))}
                  {analytics.topEpisodes.map((ep) => (
                    <div key={ep.id} className="flex items-center justify-between py-2.5">
                      <div className="min-w-0 pr-4">
                        <div className="truncate font-medium text-white">
                          {ep.series_title} &middot; S{ep.season_number}E{ep.episode_number}:{' '}
                          {ep.title}
                        </div>
                        <div className="text-xs text-[#9CA3AF]">Episode</div>
                      </div>
                      <span className="font-mono text-xs text-[#3B82F6] tabular-nums">
                        {ep.views.toLocaleString()} views
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-xl border border-white/8 bg-[#111827] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-white">
                  Recently Uploaded
                </h2>
                <Link to="/admin/movies/new" className="text-xs text-[#E5B443] hover:underline">
                  + Add Movie Torrent
                </Link>
              </div>
              {analytics.recentUploads.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <FolderOpen className="mx-auto h-8 w-8 text-[#9CA3AF]" />
                  <p className="text-sm text-[#9CA3AF]">No movies or episodes uploaded yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-white/8 text-sm">
                  {analytics.recentUploads.map((item) => (
                    <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{item.title}</div>
                        <div className="text-xs text-[#9CA3AF]">
                          {item.type === 'movie' ? 'Movie' : 'Episode'} &middot; Upload:{' '}
                          {item.upload_status}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-medium ${
                          item.status === 'published' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {item.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Admin Activity Log */}
          <section className="rounded-xl border border-white/8 bg-[#111827] p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Recent Administrative Activity
            </h2>
            {analytics.recentActivity.length === 0 ? (
              <p className="text-sm text-[#9CA3AF]">No activity recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/8 text-[#9CA3AF]">
                      <th className="py-2 pr-4 font-medium">Action</th>
                      <th className="py-2 pr-4 font-medium">Resource</th>
                      <th className="py-2 pr-4 font-medium">Details</th>
                      <th className="py-2 font-medium text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6">
                    {analytics.recentActivity.map((act) => (
                      <tr key={act.id} className="hover:bg-white/[0.02]">
                        <td className="py-2.5 pr-4 font-mono text-[#E5B443]">{act.action}</td>
                        <td className="py-2.5 pr-4 text-[#9CA3AF]">{act.resource_type}</td>
                        <td className="py-2.5 pr-4 text-white">{act.details}</td>
                        <td className="py-2.5 text-right font-mono text-[#9CA3AF] tabular-nums">
                          {new Date(act.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
