import { useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import type { AdPlacementKey } from '../../types/index.ts';

interface AdSlotProps {
  placement: AdPlacementKey;
  className?: string;
}

export function AdSlot({ placement, className = '' }: AdSlotProps) {
  const { ads } = useApp();
  const containerRef = useRef<HTMLDivElement>(null);
  const mountedCodeRef = useRef<string>('');

  const slot = ads.find((a) => a.placement === placement);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !slot || !slot.is_active || !slot.ad_code.trim()) {
      return;
    }
    if (mountedCodeRef.current === slot.ad_code) return;
    mountedCodeRef.current = slot.ad_code;

    // Isolated execution inside a clean sandboxed iframe to prevent DOM pollution or duplicate global scripts
    el.innerHTML = '';
    const iframe = document.createElement('iframe');
    iframe.title = `Advertisement (${placement})`;
    iframe.setAttribute('scrolling', 'no');
    iframe.setAttribute('frameborder', '0');
    iframe.style.width = '100%';
    iframe.style.minHeight = placement === 'desktop_sidebar' ? '250px' : '90px';
    iframe.style.border = '0';
    iframe.style.backgroundColor = 'transparent';
    iframe.sandbox.add('allow-scripts', 'allow-popups', 'allow-same-origin');

    el.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { margin: 0; padding: 0; display: flex; align-items: center; justify-content: center; background: transparent; color: #9CA3AF; font-family: sans-serif; }
    </style>
  </head>
  <body>${slot.ad_code}</body>
</html>`);
      doc.close();
    }
  }, [slot, placement]);

  if (!slot || !slot.is_active) return null;

  const hasCode = Boolean(slot.ad_code.trim());
  if (!hasCode && !slot.preview_mode) return null;

  const responsiveVisibility = [
    slot.desktop_enabled ? 'md:block' : 'md:hidden',
    slot.mobile_enabled ? 'block' : 'hidden',
  ].join(' ');

  return (
    <aside
      aria-label="Sponsored advertisement"
      className={`${responsiveVisibility} ${className}`}
    >
      <div className="mx-auto w-full rounded-xl border border-white/8 bg-[#111827]/70 p-3 text-center">
        <div className="mb-1.5 text-[11px] font-medium text-[#9CA3AF]">
          Advertisement
        </div>
        {hasCode ? (
          <div ref={containerRef} className="min-h-[90px] w-full overflow-hidden" />
        ) : (
          <div className="flex min-h-[90px] items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#080B14]/60 px-4 py-6 text-xs text-[#9CA3AF]">
            Adsterra slot configured for &ldquo;{placement.replace(/_/g, ' ')}&rdquo; (add script in Admin &rarr; Advertisements)
          </div>
        )}
      </div>
    </aside>
  );
}
