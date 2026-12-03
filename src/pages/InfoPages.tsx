import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext.tsx';
import { updatePageSeo } from '../lib/seo.ts';

interface InfoPageProps {
  page: 'about' | 'contact' | 'privacy' | 'terms' | 'dmca';
}

export function InfoPage({ page }: InfoPageProps) {
  const { settings } = useApp();
  const brand = settings.site_title || 'MovieFlix';
  const email = settings.contact_email || 'legal@movieflix.example';

  const titles: Record<InfoPageProps['page'], string> = {
    about: `About ${brand}`,
    contact: `Contact ${brand}`,
    privacy: 'Privacy Policy',
    terms: 'Terms and Conditions',
    dmca: 'Copyright / DMCA Policy',
  };

  useEffect(() => {
    updatePageSeo({
      title: `${titles[page]} – ${brand}`,
      description: `${titles[page]} for ${brand}.`,
    });
  }, [page, brand]);

  return (
    <main className="mx-auto min-h-[75vh] max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-white/10 pb-6">
        <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {titles[page]}
        </h1>
        <p className="mt-2 text-xs text-[#9CA3AF]">
          Last updated: November 2026 &middot; {brand}
        </p>
      </div>

      <article className="space-y-6 text-sm leading-relaxed text-[#D1D5DB]">
        {page === 'about' && (
          <>
            <img
              src="/src/assets/images/movieflix_og_banner_1795865245806.jpg"
              alt={`${brand} cinema lens`}
              referrerPolicy="no-referrer"
              className="aspect-video w-full rounded-xl border border-white/10 object-cover"
            />
            <p>
              {brand} is an independent movie and web series torrent index built for direct,
              account-free public access. Visitors can browse films, multi-season series, watch
              official trailers on YouTube, and download authorized .torrent files or magnet links.
            </p>
            <p>
              Full movies and episodes are never streamed directly on {brand}. Every release
              published on {brand} is curated by authorized platform administrators, and we maintain
              strict rights-holder compliance and takedown procedures.
            </p>
          </>
        )}

        {page === 'contact' && (
          <>
            <p>
              For general inquiries, distribution partnerships, technical support, or legal
              notices, please reach our operations team directly via email.
            </p>
            <div className="rounded-xl border border-white/10 bg-[#111827] p-6 space-y-3">
              <div>
                <span className="block text-xs text-[#9CA3AF]">Primary Contact Email</span>
                <a
                  href={`mailto:${email}`}
                  className="font-display text-lg font-semibold text-[#E5B443] hover:underline"
                >
                  {email}
                </a>
              </div>
              <p className="text-xs text-[#9CA3AF]">
                For copyright or DMCA takedown requests, please follow the formal notice checklist
                on our{' '}
                <Link to="/dmca" className="text-white underline hover:text-[#E5B443]">
                  Copyright / DMCA Policy
                </Link>{' '}
                page.
              </p>
            </div>
          </>
        )}

        {page === 'privacy' && (
          <>
            <p>
              {brand} respects visitor privacy. Public visitors can browse releases, watch official
              YouTube trailers, and download published .torrent files without creating an account
              or submitting personal registration details.
            </p>
            <h2 className="font-display text-xl font-semibold text-white">
              Data We Collect
            </h2>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>Aggregated Download Counters:</strong> When a .torrent file is downloaded
                or magnet link is opened, an anonymous, non-identifying session token is used solely
                to prevent duplicate download inflation within a 30-minute window.
              </li>
              <li>
                <strong>Embedded YouTube Trailers:</strong> Official trailers are embedded using
                YouTube&apos;s privacy-enhanced domain (`youtube-nocookie.com`). Playing a trailer
                is subject to YouTube&apos;s own privacy policy.
              </li>
              <li>
                <strong>Advertising Partners:</strong> If Adsterra advertising placements are
                enabled by the site administrator, third-party ad networks may serve contextual or
                cookie-based advertisements subject to their own privacy policies.
              </li>
            </ul>
            <p>
              Questions about this Privacy Policy may be sent to{' '}
              <a href={`mailto:${email}`} className="text-[#E5B443] hover:underline">
                {email}
              </a>
              .
            </p>
          </>
        )}

        {page === 'terms' && (
          <>
            <p>
              By accessing or downloading torrent metadata on {brand}, you agree to these Terms and
              Conditions.
            </p>
            <h2 className="font-display text-xl font-semibold text-white">
              Authorized Downloads &amp; Intellectual Property
            </h2>
            <p>
              {brand} provides .torrent files, magnet links, and official YouTube trailers for films
              and web series published by authorized administrators. Full video files are not
              hosted or streamed on this website. All copyrights, trademarks, and distribution rights
              remain the property of their respective owners.
            </p>
            <h2 className="font-display text-xl font-semibold text-white">
              Service Availability
            </h2>
            <p>
              Catalog access is provided on an &ldquo;as-available&rdquo; basis without warranty of
              uninterrupted uptime. Administrators reserve the right to update, unpublish, or remove
              releases at any time.
            </p>
          </>
        )}

        {page === 'dmca' && (
          <>
            <p>
              {brand} respects the intellectual property rights of creators, studios, and
              distributors. Only content that the operator owns or is authorized to distribute may
              be published to this platform.
            </p>
            <h2 className="font-display text-xl font-semibold text-white">
              Submitting a Copyright Takedown Notice
            </h2>
            <p>
              If you believe that content accessible on {brand} infringes your copyright, please
              send a written notice to{' '}
              <a href={`mailto:${email}`} className="font-medium text-[#E5B443] hover:underline">
                {email}
              </a>{' '}
              containing:
            </p>
            <ol className="list-decimal space-y-2 pl-5">
              <li>Identification of the copyrighted work claimed to have been infringed.</li>
              <li>
                The exact URL(s) on {brand} where the allegedly infringing material is located.
              </li>
              <li>Your full name, organization (if applicable), and contact email address.</li>
              <li>
                A statement of good-faith belief that the disputed use is not authorized by the
                copyright owner, its agent, or the law.
              </li>
              <li>
                A statement under penalty of perjury that the information in the notice is accurate
                and that you are the copyright owner or authorized to act on the owner&apos;s
                behalf.
              </li>
            </ol>
            <p>
              Verified takedown requests are reviewed promptly and infringing releases are removed
              or disabled immediately.
            </p>
          </>
        )}
      </article>
    </main>
  );
}
