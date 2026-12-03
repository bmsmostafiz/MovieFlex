import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, Search, X } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';

export function Navbar() {
  const { settings } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchOpen(false);
    setMobileOpen(false);
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
      isActive
        ? 'text-[#E5B443] border-[#E5B443]'
        : 'text-[#9CA3AF] border-transparent hover:text-white hover:border-white/25'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-white/8 bg-[#080B14]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#E5B443]"
        >
          {settings.logo_url ? (
            <img
              src={settings.logo_url}
              alt={settings.site_title}
              referrerPolicy="no-referrer"
              className="h-7 w-auto object-contain"
            />
          ) : (
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#E5B443] font-display text-sm font-bold text-[#080B14]">
              M
            </span>
          )}
          <span>{settings.site_title || 'MovieFlix'}</span>
        </Link>

        {/* Zone 2: Concise Single-Line Navigation Links */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/movies" className={navLinkClass}>
            Movies
          </NavLink>
          <NavLink to="/series" className={navLinkClass}>
            Web Series
          </NavLink>
          <NavLink to="/genres" className={navLinkClass}>
            Genres
          </NavLink>
          <NavLink to="/latest" className={navLinkClass}>
            Latest
          </NavLink>
        </nav>

        {/* Zone 3: Search Action + Mobile Toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="Search catalog"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/10 bg-[#111827] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:border-[#E5B443]/60 hover:text-[#E5B443] whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4" />
            <span className="hidden sm:inline">Search</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/10 bg-[#111827] text-white md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-white/8 bg-[#111827] px-4 py-3 sm:px-6 lg:px-8">
          <form onSubmit={handleSearchSubmit} className="mx-auto flex max-w-3xl items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search movies, web series, directors, cast, or genres..."
                className="w-full rounded-lg border border-white/12 bg-[#080B14] py-2.5 pl-10 pr-4 text-sm text-white placeholder-[#9CA3AF] focus:border-[#E5B443] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[#E5B443] px-5 py-2 text-sm font-semibold text-[#080B14] transition-colors hover:bg-[#f0c35a] whitespace-nowrap shrink-0"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/8 bg-[#080B14] px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {[
              { to: '/', label: 'Home' },
              { to: '/movies', label: 'Movies' },
              { to: '/series', label: 'Web Series' },
              { to: '/genres', label: 'Genres' },
              { to: '/latest', label: 'Latest' },
              { to: '/search', label: 'Search' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `min-h-[44px] flex items-center rounded-lg px-3 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#171E2D] text-[#E5B443]'
                      : 'text-[#9CA3AF] hover:bg-[#111827] hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
