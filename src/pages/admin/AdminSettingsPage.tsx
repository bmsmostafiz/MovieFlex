import { useEffect, useState } from 'react';
import { Check, UploadCloud } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';
import { uploadMediaFile } from '../../lib/uploader.ts';
import type { IntegrationStatus, SiteSettings } from '../../types/index.ts';

export function AdminSettingsPage() {
  const { adminToken, adminFetch, refreshBootstrap } = useApp();
  const [form, setForm] = useState<SiteSettings>({
    site_title: '',
    site_description: '',
    contact_email: '',
    footer_text: '',
    logo_url: '',
    favicon_url: '',
    social_twitter: '',
    social_youtube: '',
    social_instagram: '',
    seo_keywords: '',
  });
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    updatePageSeo({
      title: 'Website Settings – MovieFlix Admin',
      description: 'Configure MovieFlix branding, SEO, and footer details.',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    adminFetch('/api/admin/settings')
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) setForm(data.settings);
        if (data.integrations) setIntegrations(data.integrations);
      });
  }, [adminFetch]);

  const handleBrandUpload = async (file: File | undefined, field: 'logo_url' | 'favicon_url') => {
    if (!file) return;
    setError('');
    try {
      const { key } = await uploadMediaFile({
        file,
        kind: 'brand',
        adminToken,
        onProgress: () => {},
      });
      const encoded = key
        .split('/')
        .map((s) => encodeURIComponent(s))
        .join('/');
      setForm((prev) => ({ ...prev, [field]: `/api/media/${encoded}` }));
    } catch (err: any) {
      setError(err.message || 'Brand image upload failed.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        setError('Failed to save settings.');
        return;
      }
      setSaved(true);
      await refreshBootstrap();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Website Settings</h1>
        <p className="mt-1 text-sm text-[#9CA3AF]">
          Configure public site title, branding assets, contact details, SEO metadata, and
          social links.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {/* Integration Environment Status */}
      {integrations && (
        <section className="rounded-xl border border-white/10 bg-[#111827] p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">
            Infrastructure &amp; Credentials Status
          </h2>
          <div className="grid gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-white/8 bg-[#080B14] p-3.5">
              <div className="text-[#9CA3AF]">Database Engine</div>
              <div className="mt-1 font-semibold text-white">
                {integrations.supabaseConfigured ? 'Supabase PostgreSQL' : 'Local SQLite (Preview)'}
              </div>
            </div>
            <div className="rounded-lg border border-white/8 bg-[#080B14] p-3.5">
              <div className="text-[#9CA3AF]">Media &amp; Video Storage</div>
              <div className="mt-1 font-semibold text-white">
                {integrations.r2Configured ? 'Cloudflare R2 Bucket' : 'Local Disk Fallback'}
              </div>
            </div>
            <div className="rounded-lg border border-white/8 bg-[#080B14] p-3.5">
              <div className="text-[#9CA3AF]">R2 Public CDN Domain</div>
              <div className="mt-1 font-semibold text-white">
                {integrations.r2PublicDomainConfigured ? 'Configured' : 'Using Signed / Proxy URLs'}
              </div>
            </div>
          </div>
          {(!integrations.supabaseConfigured || !integrations.r2Configured) && (
            <p className="text-xs text-[#9CA3AF]">
              To enable Supabase and Cloudflare R2 in production, add{' '}
              <code className="font-mono text-[#E5B443]">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
              <code className="font-mono text-[#E5B443]">SUPABASE_SERVICE_ROLE_KEY</code>,{' '}
              <code className="font-mono text-[#E5B443]">CLOUDFLARE_ACCOUNT_ID</code>,{' '}
              <code className="font-mono text-[#E5B443]">R2_ACCESS_KEY_ID</code>,{' '}
              <code className="font-mono text-[#E5B443]">R2_SECRET_ACCESS_KEY</code>, and{' '}
              <code className="font-mono text-[#E5B443]">R2_BUCKET_NAME</code> to your environment
              variables.
            </p>
          )}
        </section>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Website Title</label>
            <input
              type="text"
              required
              value={form.site_title}
              onChange={(e) => setForm({ ...form, site_title: e.target.value })}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">
              Contact &amp; DMCA Email
            </label>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#D1D5DB]">
            Website Description (Default SEO)
          </label>
          <textarea
            rows={3}
            value={form.site_description}
            onChange={(e) => setForm({ ...form, site_description: e.target.value })}
            className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#D1D5DB]">Website Logo</label>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={form.logo_url}
                onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
                placeholder="/api/media/... or https://..."
                className="flex-1 rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-xs text-white"
              />
              <label className="cursor-pointer rounded-lg border border-white/12 bg-[#171E2D] px-3 py-2 text-xs text-white hover:border-[#E5B443]">
                <UploadCloud className="inline h-3.5 w-3.5 mr-1" />
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => handleBrandUpload(e.target.files?.[0], 'logo_url')}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#D1D5DB]">Favicon</label>
            <div className="flex items-center gap-3">
              <input
                type="text"
                value={form.favicon_url}
                onChange={(e) => setForm({ ...form, favicon_url: e.target.value })}
                placeholder="/api/media/... or https://..."
                className="flex-1 rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-xs text-white"
              />
              <label className="cursor-pointer rounded-lg border border-white/12 bg-[#171E2D] px-3 py-2 text-xs text-white hover:border-[#E5B443]">
                <UploadCloud className="inline h-3.5 w-3.5 mr-1" />
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => handleBrandUpload(e.target.files?.[0], 'favicon_url')}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">X / Twitter URL</label>
            <input
              type="url"
              value={form.social_twitter}
              onChange={(e) => setForm({ ...form, social_twitter: e.target.value })}
              placeholder="https://x.com/..."
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">YouTube URL</label>
            <input
              type="url"
              value={form.social_youtube}
              onChange={(e) => setForm({ ...form, social_youtube: e.target.value })}
              placeholder="https://youtube.com/..."
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#D1D5DB]">Instagram URL</label>
            <input
              type="url"
              value={form.social_instagram}
              onChange={(e) => setForm({ ...form, social_instagram: e.target.value })}
              placeholder="https://instagram.com/..."
              className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3 py-2 text-sm text-white"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#D1D5DB]">Footer Notice</label>
          <input
            type="text"
            value={form.footer_text}
            onChange={(e) => setForm({ ...form, footer_text: e.target.value })}
            className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2 text-sm text-white"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5B443] px-6 py-2 text-sm font-semibold text-[#080B14] hover:bg-[#f0c35a] disabled:opacity-50"
          >
            {saved && <Check className="h-4 w-4" />}
            {saving ? 'Saving…' : saved ? 'Settings Saved' : 'Save Website Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
