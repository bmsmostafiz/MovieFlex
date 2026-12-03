import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { updatePageSeo } from '../../lib/seo.ts';

export function AdminLoginPage() {
  const { adminToken, setAdminSession } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/admin';

  const [requiresSetup, setRequiresSetup] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    updatePageSeo({
      title: 'Admin Sign In – MovieFlix',
      description: 'Protected administrator authentication for MovieFlix.',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (adminToken) {
      navigate(redirectTo, { replace: true });
    }
  }, [adminToken, navigate, redirectTo]);

  useEffect(() => {
    fetch('/api/admin/auth/status')
      .then((res) => res.json())
      .then((data) => {
        setRequiresSetup(Boolean(data.requiresSetup));
      })
      .catch(() => {})
      .finally(() => setCheckingStatus(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (requiresSetup && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = requiresSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      setAdminSession(data.token, data.admin);
      navigate(redirectTo, { replace: true });
    } catch {
      setError('Network error while contacting authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080B14] px-4 py-12">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-white/10 bg-[#111827] p-8 shadow-2xl">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E5B443]/15 text-[#E5B443]">
            {requiresSetup ? <ShieldCheck className="h-6 w-6" /> : <Lock className="h-6 w-6" />}
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            {requiresSetup ? 'Owner Admin Initialization' : 'Administrator Sign In'}
          </h1>
          <p className="text-xs leading-relaxed text-[#9CA3AF]">
            {requiresSetup
              ? 'Owner-only setup: enter the authorized site owner email and set your password. All other registrations are blocked.'
              : 'Restricted access for the authorized MovieFlix site owner only.'}
          </p>
        </div>

        {checkingStatus ? (
          <div className="h-44 animate-pulse rounded-xl bg-[#171E2D]" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#D1D5DB]">
                Owner Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Authorized owner email"
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2.5 text-sm text-white placeholder-[#9CA3AF]/60 focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#D1D5DB]"
              >
                Password {requiresSetup ? '(minimum 8 characters)' : ''}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={requiresSetup ? 8 : 1}
                autoComplete={requiresSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2.5 text-sm text-white placeholder-[#9CA3AF]/60 focus:border-[#E5B443] focus:outline-none"
              />
            </div>

            {requiresSetup && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-confirm"
                  className="block text-xs font-medium text-[#D1D5DB]"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full rounded-lg border border-white/12 bg-[#080B14] px-3.5 py-2.5 text-sm text-white placeholder-[#9CA3AF]/60 focus:border-[#E5B443] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] w-full rounded-lg bg-[#E5B443] px-4 py-2.5 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] disabled:opacity-50"
            >
              {submitting
                ? 'Verifying…'
                : requiresSetup
                ? 'Create Admin Account & Enter'
                : 'Sign In to Console'}
            </button>
          </form>
        )}

        <div className="border-t border-white/8 pt-4 text-center">
          <Link to="/" className="text-xs text-[#9CA3AF] hover:text-white transition-colors">
            &larr; Return to public MovieFlix site
          </Link>
        </div>
      </div>
    </main>
  );
}
