import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

interface CatalogRowProps {
  title: string;
  viewAllHref?: string;
  children: React.ReactNode;
}

export function CatalogRow({ title, viewAllHref, children }: CatalogRowProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
        {viewAllHref && (
          <Link
            to={viewAllHref}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#E5B443] hover:text-[#f0c35a] transition-colors whitespace-nowrap shrink-0"
          >
            View all
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {children}
      </div>
    </section>
  );
}
