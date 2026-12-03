import { useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  ExternalLink,
  Film,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  Tags,
  Tv,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';

export function AdminLayout() {
  const { adminToken, adminUser, logoutAdmin } = useApp();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (!adminToken) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const navItems = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/movies', label: 'Movies', icon: Film, end: false },
    { to: '/admin/series', label: 'Web Series', icon: Tv, end: false },
    { to: '/admin/genres', label: 'Genres', icon: Tags, end: false },
    { to: '/admin/advertisements', label: 'Adsterra Ads', icon: Megaphone, end: false },
    { to: '/admin/settings', label: 'Site Settings', icon: Settings, end: false },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-[#E5B443] text-[#080B14] font-semibold'
        : 'text-[#9CA3AF] hover:bg-[#171E2D] hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen bg-[#080B14] text-white">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-white/8 bg-[#111827] lg:flex">
        <div className="flex items-center gap-2.5 border-b border-white/8 px-5 py-4">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#E5B443] font-display text-sm font-bold text-[#080B14]">
            M
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            MovieFlix Admin
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/8 p-4 space-y-3">
          <div className="truncate text-xs text-[#9CA3AF]">{adminUser?.email}</div>
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#171E2D] px-3 py-2 text-xs font-medium text-white hover:border-[#E5B443]/50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Public Site
            </Link>
            <button
              type="button"
              onClick={logoutAdmin}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#171E2D] px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 flex-col bg-[#111827] border-r border-white/10">
            <div className="flex items-center justify-between border-b border-white/8 px-5 py-4">
              <span className="font-display text-lg font-bold text-white">MovieFlix Admin</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1 text-[#9CA3AF] hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={linkClass}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </nav>
            <div className="border-t border-white/8 p-4 space-y-2">
              <Link
                to="/"
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#171E2D] px-3 py-2 text-xs font-medium text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Public Site
              </Link>
              <button
                type="button"
                onClick={logoutAdmin}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-red-600/20 px-3 py-2 text-xs font-medium text-red-400"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-white/8 bg-[#080B14] px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-white/10 bg-[#111827] p-2 text-white lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="text-sm font-medium text-[#9CA3AF]">
              Administration Console
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/admin/movies/new"
              className="rounded-lg bg-[#E5B443] px-3.5 py-2 text-xs font-semibold text-[#080B14] hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
            >
              Upload Movie
            </Link>
            <Link
              to="/admin/series/new"
              className="hidden sm:inline-flex rounded-lg border border-white/12 bg-[#111827] px-3.5 py-2 text-xs font-medium text-white hover:border-[#E5B443]/50 whitespace-nowrap shrink-0"
            >
              New Series
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
