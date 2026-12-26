import React, { useEffect, useRef, useState } from 'react';
import rgnLogoImg from '../assets/images/rgn_emblem_badge_1797654196273.webp';

const COIN_FLIP_EVENT = 'iois:coin-flip-burst';

export function triggerCoinFlipBurst(label?: string) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.dispatchEvent(new CustomEvent(COIN_FLIP_EVENT, { detail: { label } }));
}

export const CoinCrestEmblem: React.FC<{ className?: string }> = ({
  className = 'w-14 h-14',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      className={`rounded-full overflow-hidden bg-slate-950 border-[3px] border-amber-400 shadow-[0_0_24px_rgba(16,185,129,0.45)] flex items-center justify-center ${className}`}
      aria-hidden="true"
    >
      {!imgFailed ? (
        <img
          src={rgnLogoImg}
          alt="RGN - RAINAKSH GAMING NETWORK Logo"
          referrerPolicy="no-referrer"
          loading="eager"
          decoding="sync"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center select-none"
        />
      ) : (
        <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-4/5 h-4/5">
          <path d="M22 20L26 12L32 16L38 12L42 20H22Z" fill="#FDE047" />
          <path
            d="M18 25H46L52 44C52.6 47.2 49.5 50 46.5 48.5L39 43H25L17.5 48.5C14.5 50 11.4 47.2 12 44L18 25Z"
            fill="#0F172A"
            stroke="#34D399"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M21 31V39M17 35H25" stroke="#34D399" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="41" cy="32" r="2" fill="#38BDF8" />
          <circle cx="45" cy="36" r="2" fill="#FDE047" />
        </svg>
      )}
    </div>
  );
};

/**
 * Displays a smooth, dignified single-turn Coin Emblem seal exclusively when pop-up modals/drawers open
 * (never flashing distracting coins on ordinary button taps).
 */
export const CoinFlipLogoBurstOverlay: React.FC = () => {
  const [burstId, setBurstId] = useState<number>(0);
  const [visible, setVisible] = useState(false);
  const lastTriggerRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const firePopupSeal = () => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      const now = Date.now();
      if (now - lastTriggerRef.current < 550) return;
      lastTriggerRef.current = now;
      setBurstId((prev) => prev + 1);
      setVisible(true);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      hideTimerRef.current = setTimeout(() => {
        setVisible(false);
      }, 820);
    };

    window.addEventListener(COIN_FLIP_EVENT, firePopupSeal);

    const observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        for (const node of Array.from(m.addedNodes)) {
          if (!(node instanceof HTMLElement)) continue;
          if (node.dataset.skipCoinSeal === 'true') continue;
          const isModalBackdrop =
            node.classList.contains('z-50') && node.classList.contains('fixed');
          const nestedBackdrop =
            !isModalBackdrop &&
            node.querySelector?.('.fixed.inset-0.z-50:not([data-skip-coin-seal="true"])');
          if (isModalBackdrop || nestedBackdrop) {
            firePopupSeal();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      window.removeEventListener(COIN_FLIP_EVENT, firePopupSeal);
      observer.disconnect();
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!visible || burstId === 0) return null;

  return (
    <div
      key={burstId}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center"
    >
      <div className="coin-flip-logo-burst flex items-center justify-center">
        <div className="relative rounded-full p-2 bg-slate-950/75 backdrop-blur-md ring-2 ring-amber-400/55 shadow-[0_14px_40px_rgba(16,185,129,0.45)]">
          <CoinCrestEmblem className="w-16 h-16 sm:w-[72px] sm:h-[72px]" />
        </div>
      </div>
    </div>
  );
};
