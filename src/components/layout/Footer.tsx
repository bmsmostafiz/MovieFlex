import { Link } from 'react-router-dom';
import { useApp } from '../../context/AppContext.tsx';
import { AdSlot } from '../ads/AdSlot.tsx';

export function Footer() {
  const { settings } = useApp();

  return (
    <footer className="mt-16 border-t border-white/8 bg-[#080B14]">
      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <AdSlot placement="footer" className="mb-10" />

        <div className="grid gap-10 pb-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link to="/" className="font-display text-xl font-bold tracking-tight text-white">
              {settings.site_title || 'MovieFlix'}
            </Link>
            <p className="text-sm leading-relaxed text-[#9CA3AF]">
              {settings.site_description}
            </p>
            <p className="text-xs leading-relaxed text-[#9CA3AF]/80">
              {settings.footer_text}
            </p>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-semibold text-white">Browse</h3>
            <ul className="space-y-2 text-sm text-[#9CA3AF]">
              <li>
                <Link to="/movies" className="hover:text-white transition-colors">
                  All Movies
                </Link>
              </li>
              <li>
                <Link to="/series" className="hover:text-white transition-colors">
                  Web Series
                </Link>
              </li>
              <li>
                <Link to="/genres" className="hover:text-white transition-colors">
                  Genres
                </Link>
              </li>
              <li>
                <Link to="/latest" className="hover:text-white transition-colors">
                  Latest Releases
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-white transition-colors">
                  Search Catalog
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-semibold text-white">Information</h3>
            <ul className="space-y-2 text-sm text-[#9CA3AF]">
              <li>
                <Link to="/about" className="hover:text-white transition-colors">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-white transition-colors">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link to="/dmca" className="hover:text-white transition-colors">
                  Copyright / DMCA Policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 font-display text-sm font-semibold text-white">Operator &amp; Support</h3>
            <ul className="space-y-2 text-sm text-[#9CA3AF]">
              {settings.contact_email && (
                <li>
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="hover:text-[#E5B443] transition-colors"
                  >
                    {settings.contact_email}
                  </a>
                </li>
              )}
              {settings.social_twitter && (
                <li>
                  <a
                    href={settings.social_twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    X / Twitter
                  </a>
                </li>
              )}
              {settings.social_youtube && (
                <li>
                  <a
                    href={settings.social_youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    YouTube
                  </a>
                </li>
              )}
              {settings.social_instagram && (
                <li>
                  <a
                    href={settings.social_instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white transition-colors"
                  >
                    Instagram
                  </a>
                </li>
              )}
              <li className="pt-2">
                <Link
                  to="/admin"
                  className="text-xs font-medium text-[#9CA3AF]/70 hover:text-[#E5B443] transition-colors"
                >
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/8 py-6 text-xs text-[#9CA3AF] sm:flex-row">
          <span>
            &copy; {new Date().getFullYear()} {settings.site_title || 'MovieFlix'}. All rights reserved.
          </span>
          <span>No account required for torrent downloads or trailers</span>
        </div>
      </div>
    </footer>
  );
}
