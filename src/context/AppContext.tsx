import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AdSetting, Genre, SiteSettings } from '../types/index.ts';

interface AdminUser {
  id: string;
  email: string;
  role: 'admin';
}

interface AppContextValue {
  settings: SiteSettings;
  ads: AdSetting[];
  genres: Genre[];
  loadingBootstrap: boolean;
  refreshBootstrap: () => Promise<void>;
  adminToken: string | null;
  adminUser: AdminUser | null;
  setAdminSession: (token: string | null, user: AdminUser | null) => void;
  logoutAdmin: () => void;
  adminFetch: (input: string, init?: RequestInit) => Promise<Response>;
  viewerSessionId: string;
}

const DEFAULT_SETTINGS: SiteSettings = {
  site_title: 'MovieFlix',
  site_description:
    'Browse movies and web series, watch official trailers from YouTube, and download verified torrent releases.',
  contact_email: 'legal@movieflix.example',
  footer_text:
    'MovieFlix provides YouTube trailers and authorized .torrent / magnet downloads. Full movies are not streamed on this website.',
  logo_url: '',
  favicon_url: '',
  social_twitter: '',
  social_youtube: '',
  social_instagram: '',
  seo_keywords: 'movie torrents, youtube trailers, web series torrents, torrent downloads',
};

const AppContext = createContext<AppContextValue | null>(null);

function generateViewerSessionId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `mf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [ads, setAds] = useState<AdSetting[]>([]);
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);

  // Kept strictly in React state memory (never localStorage/sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [viewerSessionId] = useState<string>(() => generateViewerSessionId());

  const refreshBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap');
      if (res.ok) {
        const data = await res.json();
        if (data.settings) setSettings({ ...DEFAULT_SETTINGS, ...data.settings });
        if (Array.isArray(data.ads)) setAds(data.ads);
        if (Array.isArray(data.genres)) setGenres(data.genres);
      }
    } catch (err) {
      console.error('Bootstrap fetch error:', err);
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
  }, [refreshBootstrap]);

  useEffect(() => {
    if (settings.favicon_url) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.favicon_url;
    }
  }, [settings.favicon_url]);

  const setAdminSession = useCallback((token: string | null, user: AdminUser | null) => {
    setAdminToken(token);
    setAdminUser(user);
  }, []);

  const logoutAdmin = useCallback(() => {
    setAdminToken(null);
    setAdminUser(null);
  }, []);

  const adminFetch = useCallback(
    async (input: string, init?: RequestInit) => {
      const headers = new Headers(init?.headers || {});
      if (adminToken) {
        headers.set('Authorization', `Bearer ${adminToken}`);
      }
      if (!headers.has('Content-Type') && init?.body && typeof init.body === 'string') {
        headers.set('Content-Type', 'application/json');
      }
      const res = await fetch(input, { ...init, headers });
      if (res.status === 401 || res.status === 403) {
        setAdminToken(null);
        setAdminUser(null);
      }
      return res;
    },
    [adminToken]
  );

  const value = useMemo<AppContextValue>(
    () => ({
      settings,
      ads,
      genres,
      loadingBootstrap,
      refreshBootstrap,
      adminToken,
      adminUser,
      setAdminSession,
      logoutAdmin,
      adminFetch,
      viewerSessionId,
    }),
    [
      settings,
      ads,
      genres,
      loadingBootstrap,
      refreshBootstrap,
      adminToken,
      adminUser,
      setAdminSession,
      logoutAdmin,
      adminFetch,
      viewerSessionId,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
