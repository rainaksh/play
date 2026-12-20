import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import type { HomeSliderPhoto } from '../types';
import { RGN_LOGO_URL, resolveAssetUrl } from '../services/storage';

interface HomePromoSliderModalProps {
  photos: HomeSliderPhoto[];
  isOpen: boolean;
  onClose: () => void;
}

export const HomePromoSliderModal: React.FC<HomePromoSliderModalProps> = ({
  photos,
  isOpen,
  onClose,
}) => {
  const [index, setIndex] = useState(0);
  const [failedMap, setFailedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (index >= photos.length && photos.length > 0) {
      setIndex(0);
    }
  }, [photos.length, index]);

  useEffect(() => {
    if (!isOpen || photos.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % photos.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [isOpen, photos.length]);

  if (!isOpen || photos.length === 0) return null;

  const current = photos[index] || photos[0];
  if (!current) return null;

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-5 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="RGN Home Highlight Slider"
      onClick={onClose}
    >
      <div
        key={current.id}
        className="coin-zoom-out-in relative inline-flex flex-col items-center max-w-[94vw] max-h-[88dvh] rounded-2xl bg-slate-950/95 border border-amber-400/40 shadow-[0_24px_60px_rgba(0,0,0,0.65)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Home Slider Popup"
          className="absolute top-2.5 right-2.5 z-20 w-9 h-9 rounded-full bg-slate-950/85 hover:bg-rose-600 text-white border border-white/25 flex items-center justify-center shadow-lg transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative flex items-center justify-center bg-slate-900/70">
          <img
            src={failedMap[current.id] ? RGN_LOGO_URL : resolveAssetUrl(current.imageUrl)}
            alt={current.title || 'RGN Featured Notice'}
            referrerPolicy="no-referrer"
            loading="eager"
            decoding="sync"
            onError={() => setFailedMap((prev) => ({ ...prev, [current.id]: true }))}
            style={
              current.naturalWidth && current.naturalHeight
                ? {
                    maxWidth: `min(92vw, ${current.naturalWidth}px)`,
                    maxHeight: `min(74dvh, ${current.naturalHeight}px)`,
                  }
                : undefined
            }
            className="block w-auto h-auto max-w-[92vw] max-h-[74dvh] object-contain select-none"
          />

          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev - 1 + photos.length) % photos.length)}
                aria-label="Previous slide"
                className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/75 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((prev) => (prev + 1) % photos.length)}
                aria-label="Next slide"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/75 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {(current.title || current.linkUrl || photos.length > 1) && (
          <div className="w-full px-3.5 py-2.5 bg-slate-950/95 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-white">
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-bold text-amber-300 mobile-safe-text">
                {current.title || `Slide ${index + 1}`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {photos.length > 1 && (
                <div className="flex items-center gap-1">
                  {photos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setIndex(idx)}
                      aria-label={`Slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all ${
                        idx === index ? 'w-5 bg-emerald-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                      }`}
                    />
                  ))}
                </div>
              )}
              {current.linkUrl && (
                <a
                  href={current.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <span>खोलें</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
