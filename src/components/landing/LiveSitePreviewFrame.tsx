import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, MousePointerClick } from 'lucide-react';

interface LiveSitePreviewFrameProps {
  url: string;
  embedUrl?: string;
  title: string;
  caption?: string;
}

const VIRTUAL_WIDTH = 1280;
const VIRTUAL_HEIGHT = 800;

export const LiveSitePreviewFrame: React.FC<LiveSitePreviewFrameProps> = ({
  url,
  embedUrl,
  title,
  caption,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(1);
  const [iframeLoaded, setIframeLoaded] = useState<boolean>(false);
  const [iframeFailed, setIframeFailed] = useState<boolean>(false);
  const [interactive, setInteractive] = useState<boolean>(false);

  const iframeSrc = embedUrl || url;

  useEffect(() => {
    setIframeLoaded(false);
    setIframeFailed(false);
  }, [iframeSrc]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const width = el.clientWidth;
      if (width > 0) {
        setScale(width / VIRTUAL_WIDTH);
      }
    };

    updateScale();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(() => updateScale());
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const displayHost = url.replace(/^https?:\/\//i, '');

  return (
    <div className="rounded-3xl border border-[#E8E4DC] bg-white shadow-[0_28px_60px_-24px_rgba(23,25,29,0.2)] overflow-hidden">
      {/* Clean Browser Chrome Header */}
      <div className="px-4 sm:px-6 py-3.5 border-b border-[#E8E4DC] bg-[#F8F7F4] flex flex-wrap items-center justify-between gap-3 text-xs text-[#52545A]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#E8E4DC]" />
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[#17191D] truncate">
            <Globe className="w-3.5 h-3.5 text-[#FF9B35] shrink-0" />
            <span className="truncate">{displayHost}</span>
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInteractive((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              interactive
                ? 'bg-[#17191D] text-white border-[#17191D]'
                : 'bg-white text-[#17191D] border-[#E8E4DC] hover:bg-[#F2EFE9]'
            }`}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span>{interactive ? 'Interactive Mode On' : 'Scroll Live Page'}</span>
          </button>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] transition-colors whitespace-nowrap"
          >
            <span>Open Live Site</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Unedited Scaled Desktop Viewport */}
      <div
        ref={containerRef}
        className="relative w-full aspect-[16/10] bg-[#0B0F19] overflow-hidden"
      >
        {!iframeLoaded && !iframeFailed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white/75 bg-[#0B0F19]">
            <Globe className="w-7 h-7 text-[#FF9B35] mb-3" />
            <p className="text-sm font-semibold text-white">Loading live example website…</p>
            <p className="text-xs font-mono text-white/60 mt-1">{displayHost}</p>
          </div>
        )}

        {!iframeFailed ? (
          <iframe
            src={iframeSrc}
            title={title}
            loading="lazy"
            scrolling={interactive ? 'yes' : 'no'}
            onLoad={() => setIframeLoaded(true)}
            onError={() => setIframeFailed(true)}
            style={{
              width: `${VIRTUAL_WIDTH}px`,
              height: `${VIRTUAL_HEIGHT}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className={`border-0 block bg-white transition-opacity duration-300 ${
              iframeLoaded ? 'opacity-100' : 'opacity-0'
            } ${interactive ? 'pointer-events-auto' : 'pointer-events-none'}`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F8F7F4] to-[#EDE8DF]">
            <Globe className="w-8 h-8 text-[#FF9B35] mb-3" />
            <p className="text-base font-bold text-[#17191D]">{title}</p>
            <p className="text-sm text-[#52545A] mt-1 max-w-md">
              Preview could not be embedded in this browser session. Open the live example directly to inspect the full page.
            </p>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold bg-[#17191D] text-white hover:bg-[#2A2D33] transition-colors"
            >
              <span>Visit {displayHost}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}
      </div>

      {caption && (
        <div className="px-5 sm:px-6 py-4 border-t border-[#E8E4DC] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
          <p className="text-sm text-[#52545A]">{caption}</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#17191D] hover:text-[#FF9B35] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Inspect full page in new tab</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}
    </div>
  );
};
