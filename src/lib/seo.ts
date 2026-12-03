export function updatePageSeo(params: {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'video.movie' | 'video.tv_show' | 'video.episode';
  noIndex?: boolean;
}) {
  document.title = params.title;

  const setMeta = (selector: string, attr: string, value: string) => {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!el) {
      el = document.createElement('meta');
      if (selector.includes('property=')) {
        const propMatch = selector.match(/property="([^"]+)"/);
        if (propMatch) el.setAttribute('property', propMatch[1]);
      } else {
        const nameMatch = selector.match(/name="([^"]+)"/);
        if (nameMatch) el.setAttribute('name', nameMatch[1]);
      }
      document.head.appendChild(el);
    }
    el.setAttribute(attr, value);
  };

  setMeta('meta[name="description"]', 'content', params.description);
  setMeta('meta[property="og:title"]', 'content', params.title);
  setMeta('meta[property="og:description"]', 'content', params.description);
  setMeta('meta[property="og:type"]', 'content', params.type || 'website');
  setMeta('meta[name="twitter:title"]', 'content', params.title);
  setMeta('meta[name="twitter:description"]', 'content', params.description);

  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  setMeta('meta[property="og:url"]', 'content', canonicalUrl);

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }
  canonical.href = canonicalUrl;

  if (params.image) {
    setMeta('meta[property="og:image"]', 'content', params.image);
    setMeta('meta[name="twitter:image"]', 'content', params.image);
  }

  let robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (params.noIndex) {
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = 'noindex, nofollow';
  } else if (robots) {
    robots.content = 'index, follow';
  }
}
