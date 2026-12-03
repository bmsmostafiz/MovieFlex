import { useEffect, useState } from 'react';
import { Check, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import type { AdSetting } from '../../types/index.ts';

const PLACEMENT_LABELS: Record<string, string> = {
  homepage_top: 'Homepage Top Banner',
  homepage_between: 'Homepage Between Sections',
  homepage_bottom: 'Homepage Bottom Banner',
  movie_details: 'Movie Details Page',
  above_player: 'Above Video Player',
  below_player: 'Below Video Player',
  desktop_sidebar: 'Desktop Watch Sidebar',
  series_details: 'Web Series Details Page',
  episode_watch: 'Episode Watching Page',
  footer: 'Sitewide Footer',
};

export function AdminAdsPage() {
  const { adminFetch, refreshBootstrap } = useApp();
  const [placements, setPlacements] = useState<AdSetting[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    updatePageSeo({
      title: 'Adsterra Advertising – MovieFlix Admin',
      description: 'Configure Adsterra placements and visibility rules.',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    adminFetch('/api/admin/advertisements')
      .then((res) => res.json())
      .then((data) => setPlacements(data.placements || []));
  }, [adminFetch]);

  const updateLocal = (placement: string, patch: Partial<AdSetting>) => {
    setPlacements((prev) =>
      prev.map((p) => (p.placement === placement ? { ...p, ...patch } : p))
    );
  };

  const handleSave = async (item: AdSetting) => {
    setSavingKey(item.placement);
    setSavedKey(null);
    try {
      const res = await adminFetch(`/api/admin/advertisements/${item.placement}`, {
        method: 'PUT',
        body: JSON.stringify({
          ad_code: item.ad_code,
          is_active: item.is_active,
          desktop_enabled: item.desktop_enabled,
          mobile_enabled: item.mobile_enabled,
          preview_mode: item.preview_mode,
        }),
      });
      if (res.ok) {
        setSavedKey(item.placement);
        refreshBootstrap();
      }
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">
          Adsterra Advertising Management
        </h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Paste your official Adsterra script tags into each isolated placement. Scripts load only
          in their designated container with zero fake buttons or deceptive overlays.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/10 p-4 text-xs leading-relaxed text-[#D1D5DB]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#3B82F6]" />
        <div>
          Adsterra scripts are rendered inside sandboxed ad containers and restricted exclusively to
          authorized administrators. Leave a slot disabled until your live Adsterra zone script is
          pasted, or enable Preview Mode to inspect slot geometry.
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {placements.map((item) => (
          <div
            key={item.placement}
            className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-3">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  {PLACEMENT_LABELS[item.placement] || item.placement}
                </h2>
                <span className="font-mono text-[11px] text-[#9CA3AF]">
                  Slot: {item.placement} &middot; {item.position}
                </span>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-white cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.is_active}
                  onChange={(e) => updateLocal(item.placement, { is_active: e.target.checked })}
                  className="h-4 w-4 accent-[#E5B443]"
                />
                Active
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#D1D5DB]">
                Official Adsterra Script / Tag
              </label>
              <textarea
                rows={4}
                value={item.ad_code}
                onChange={(e) => updateLocal(item.placement, { ad_code: e.target.value })}
                placeholder="<!-- Paste your Adsterra invoke.js / banner script here -->"
                className="w-full rounded-lg border border-white/12 bg-[#080B14] p-3 font-mono text-xs text-white placeholder-[#9CA3AF]/50 focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#D1D5DB]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.desktop_enabled}
                    onChange={(e) =>
                      updateLocal(item.placement, { desktop_enabled: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#E5B443]"
                  />
                  Desktop
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.mobile_enabled}
                    onChange={(e) =>
                      updateLocal(item.placement, { mobile_enabled: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#E5B443]"
                  />
                  Mobile
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.preview_mode}
                    onChange={(e) =>
                      updateLocal(item.placement, { preview_mode: e.target.checked })
                    }
                    className="h-3.5 w-3.5 accent-[#E5B443]"
                  />
                  Preview Placeholder
                </label>
              </div>

              <button
                type="button"
                disabled={savingKey === item.placement}
                onClick={() => handleSave(item)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#E5B443] px-4 py-1.5 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a] disabled:opacity-50"
              >
                {savedKey === item.placement && <Check className="h-3.5 w-3.5" />}
                {savingKey === item.placement
                  ? 'Saving…'
                  : savedKey === item.placement
                  ? 'Saved'
                  : 'Save Placement'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
