import React from 'react';
import { findGiftById, normalizeGiftId } from '../utils/rgnGiftRegistry';
import { renderExtendedGiftSvg } from './giftArtworkExtended';

interface GiftArtworkProps {
  giftId: string;
  size?: number;
  className?: string;
  greyscale?: boolean;
}

/**
 * Glossy, jewel-toned 3D-layered SVG Real Gift Icons for RGN gifts.
 * Includes a greyscale mode for unlit Gift Wall items matching the screenshot.
 * New catalog gifts render inside a rich, glossy 3D orb medallion tailored to their color theme.
 */
export const GiftArtwork: React.FC<GiftArtworkProps> = ({
  giftId,
  size = 44,
  className = '',
  greyscale = false,
}) => {
  const id = normalizeGiftId(giftId);
  const uid = `ga_${id}_${size}`;
  const filterClass = greyscale ? 'grayscale opacity-55 contrast-90' : '';

  const renderSvg = () => {
    switch (id) {
      case 'rose':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <radialGradient id={`${uid}_glow`} cx="50%" cy="40%" r="55%">
                <stop offset="0%" stopColor="#fda4af" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#be123c" stopOpacity="0" />
              </radialGradient>
              <linearGradient id={`${uid}_petal`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ff6b9a" />
                <stop offset="55%" stopColor="#e11d48" />
                <stop offset="100%" stopColor="#881337" />
              </linearGradient>
              <linearGradient id={`${uid}_stem`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4ade80" />
                <stop offset="100%" stopColor="#047857" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="28" r="26" fill={`url(#${uid}_glow)`} />
            <path d="M32 34 C32 45 31 53 29 58" stroke={`url(#${uid}_stem)`} strokeWidth="3.6" strokeLinecap="round" fill="none" />
            <path d="M31 44 C22 41 18 46 16 50 C22 52 28 49 31 44 Z" fill={`url(#${uid}_stem)`} />
            <path d="M32 41 C41 37 46 41 48 45 C42 48 36 46 32 41 Z" fill={`url(#${uid}_stem)`} />
            <path d="M22 20 C17 14 23 8 32 10 C41 8 47 14 42 20 C48 27 42 36 32 36 C22 36 16 27 22 20 Z" fill={`url(#${uid}_petal)`} />
            <path d="M25 18 C27 12 37 12 39 18 C41 25 36 30 32 30 C28 30 23 25 25 18 Z" fill="#fb7185" opacity="0.88" />
            <path d="M27 20 C27 16 37 16 37 20 C37 24 34 26 32 26 C30 26 27 24 27 20 Z" fill="#9f1239" />
            <circle cx="24" cy="14" r="2.2" fill="#fff" opacity="0.7" />
            <circle cx="44" cy="16" r="1.5" fill="#fef08a" />
          </svg>
        );

      case 'pills':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_p1`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f472b6" />
                <stop offset="100%" stopColor="#be185d" />
              </linearGradient>
              <linearGradient id={`${uid}_p2`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
            <g transform="rotate(-24 32 32)">
              <rect x="20" y="9" width="24" height="24" rx="12" fill={`url(#${uid}_p2)`} />
              <rect x="20" y="29" width="24" height="26" rx="12" fill={`url(#${uid}_p1)`} />
              <rect x="20" y="27" width="24" height="8" fill={`url(#${uid}_p1)`} />
              <path d="M26 17 L29 20 M38 17 L35 20" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
              <ellipse cx="27" cy="40" rx="2.5" ry="6" fill="#fff" opacity="0.45" />
            </g>
            <path d="M51 12 L52.5 16 L56.5 17.5 L52.5 19 L51 23 L49.5 19 L45.5 17.5 L49.5 16 Z" fill="#fef08a" />
          </svg>
        );

      case 'wink_kiss':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_lip`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ff66a3" />
                <stop offset="100%" stopColor="#be123c" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="32" r="24" fill="#fb7185" opacity="0.2" />
            <path d="M12 31 C16 21 26 21 32 27 C38 21 48 21 52 31 C44 29 38 32 32 32 C26 32 20 29 12 31 Z" fill={`url(#${uid}_lip)`} />
            <path d="M12 31 C20 45 44 45 52 31 C44 33 38 35 32 35 C26 35 20 33 12 31 Z" fill="#e11d48" />
            <ellipse cx="26" cy="36" rx="6" ry="2.2" fill="#fff" opacity="0.4" />
            <path d="M47 18 C43 13 48 8 52 13 C56 8 61 13 57 18 L52 23 Z" fill="#f43f5e" />
          </svg>
        );

      case 'mic_glow':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_gold`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id={`${uid}_body`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#1e3a8a" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="24" r="22" fill="#fde047" opacity="0.22" />
            <rect x="21" y="10" width="22" height="28" rx="11" fill={`url(#${uid}_gold)`} />
            <path d="M23 18 H41 M22 24 H42 M23 30 H41" stroke="#78350f" strokeWidth="1.6" opacity="0.55" />
            <path d="M16 25 C16 36 23 43 32 43 C41 43 48 36 48 25" stroke={`url(#${uid}_gold)`} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <rect x="29" y="42" width="6" height="12" rx="2" fill={`url(#${uid}_body)`} />
            <rect x="20" y="52" width="24" height="5" rx="2.5" fill={`url(#${uid}_gold)`} />
            <circle cx="27" cy="15" r="2.2" fill="#fff" opacity="0.85" />
          </svg>
        );

      case 'love_letter':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_env`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff1f2" />
                <stop offset="100%" stopColor="#fbcfe8" />
              </linearGradient>
            </defs>
            <rect x="8" y="18" width="48" height="34" rx="6" fill={`url(#${uid}_env)`} stroke="#f472b6" strokeWidth="2" />
            <path d="M10 20 L32 37 L54 20" stroke="#ec4899" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
            <path d="M32 42 C26 37 21 32 24 27 C26 23 30 24 32 28 C34 24 38 23 40 27 C43 32 38 37 32 42 Z" fill="#f43f5e" />
            <circle cx="29" cy="29" r="1.4" fill="#fff" opacity="0.8" />
            <path d="M51 9 L52.5 13 L56.5 14.5 L52.5 16 L51 20 L49.5 16 L45.5 14.5 L49.5 13 Z" fill="#fbbf24" />
          </svg>
        );

      case 'heart_burst':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <radialGradient id={`${uid}_h`} cx="35%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#ffb3d1" />
                <stop offset="40%" stopColor="#f43f5e" />
                <stop offset="100%" stopColor="#881337" />
              </radialGradient>
            </defs>
            <circle cx="32" cy="32" r="26" fill="#f43f5e" opacity="0.24" />
            <path d="M32 54 C14 42 7 31 11 20 C14 11 25 10 32 19 C39 10 50 11 53 20 C57 31 50 42 32 54 Z" fill={`url(#${uid}_h)`} />
            <path d="M18 22 C19 16 25 15 28 19" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.7" fill="none" />
            <path d="M46 10 L48 15 L53 17 L48 19 L46 24 L44 19 L39 17 L44 15 Z" fill="#fef08a" />
          </svg>
        );

      case 'perfume':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_gem`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e0f2fe" />
                <stop offset="45%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0369a1" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="34" r="25" fill="#38bdf8" opacity="0.22" />
            <path d="M18 14 L46 14 L56 28 L32 56 L8 28 Z" fill={`url(#${uid}_gem)`} />
            <path d="M18 14 L32 28 L46 14 M8 28 H56 M32 28 V56" stroke="#e0f2fe" strokeWidth="1.8" fill="none" opacity="0.85" />
            <polygon points="18,14 32,28 8,28" fill="#ffffff" opacity="0.35" />
          </svg>
        );

      case 'crown':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_cr`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef9c3" />
                <stop offset="45%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="34" r="26" fill="#facc15" opacity="0.22" />
            <path d="M9 44 L6 19 L21 31 L32 13 L43 31 L58 19 L55 44 Z" fill={`url(#${uid}_cr)`} stroke="#92400e" strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="10" y="44" width="44" height="8" rx="3.5" fill={`url(#${uid}_cr)`} stroke="#92400e" strokeWidth="1.4" />
            <circle cx="32" cy="35" r="4" fill="#e11d48" />
            <circle cx="20" cy="40" r="2.6" fill="#0ea5e9" />
            <circle cx="44" cy="40" r="2.6" fill="#10b981" />
          </svg>
        );

      case 'ring_box':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_band`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#eab308" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
              <linearGradient id={`${uid}_diam`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="55%" stopColor="#67e8f9" />
                <stop offset="100%" stopColor="#0284c7" />
              </linearGradient>
            </defs>
            <circle cx="32" cy="37" r="17" fill="none" stroke={`url(#${uid}_band)`} strokeWidth="6.5" />
            <path d="M23 11 H41 L46 18 L32 28 L18 18 Z" fill={`url(#${uid}_diam)`} />
            <path d="M23 11 L32 18 L41 11 M18 18 H46" stroke="#fff" strokeWidth="1.4" fill="none" opacity="0.85" />
          </svg>
        );

      case 'supercar':
      case 'rainbow_ferrari':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_car`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={id === 'rainbow_ferrari' ? '#f472b6' : '#34d399'} />
                <stop offset="50%" stopColor={id === 'rainbow_ferrari' ? '#fde047' : '#059669'} />
                <stop offset="100%" stopColor={id === 'rainbow_ferrari' ? '#38bdf8' : '#064e3b'} />
              </linearGradient>
            </defs>
            <ellipse cx="32" cy="48" rx="26" ry="5" fill={id === 'rainbow_ferrari' ? '#a855f7' : '#10b981'} opacity="0.35" />
            <path d="M7 39 L13 28 L23 21 L41 21 L52 30 L58 34 L58 43 L6 43 Z" fill={`url(#${uid}_car)`} />
            <path d="M24 23 L39 23 L46 30 H18 Z" fill="#0f172a" />
            <circle cx="18" cy="43" r="7" fill="#0f172a" />
            <circle cx="18" cy="43" r="3.4" fill="#e2e8f0" />
            <circle cx="46" cy="43" r="7" fill="#0f172a" />
            <circle cx="46" cy="43" r="3.4" fill="#e2e8f0" />
            <rect x="52" y="34" width="6" height="3" rx="1.5" fill="#fef08a" />
          </svg>
        );

      case 'yacht':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_hull`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#e0e7ff" />
                <stop offset="100%" stopColor="#6366f1" />
              </linearGradient>
            </defs>
            <path d="M6 46 Q16 42 26 46 T46 46 T58 46 V54 H6 Z" fill="#0ea5e9" opacity="0.75" />
            <path d="M10 38 H56 L48 48 H16 Z" fill={`url(#${uid}_hull)`} />
            <path d="M18 30 H44 L48 38 H16 Z" fill="#fff" />
            <rect x="24" y="21" width="16" height="9" rx="2.5" fill="#818cf8" />
            <path d="M32 10 V21" stroke="#facc15" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M32 11 L42 15 L32 19 Z" fill="#fbbf24" />
          </svg>
        );

      case 'vip_vr':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_vr`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#67e8f9" />
                <stop offset="50%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#ec4899" />
              </linearGradient>
            </defs>
            <rect x="7" y="22" width="50" height="24" rx="9" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="2" />
            <path d="M12 27 H52 V38 Q32 43 12 38 Z" fill={`url(#${uid}_vr)`} />
            <path d="M14 27 L24 39" stroke="#fff" strokeWidth="2.5" opacity="0.55" />
            <path d="M23 46 Q32 39 41 46" fill="#0f172a" opacity="0.2" />
          </svg>
        );

      case 'vip_card':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_vc`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#92400e" />
              </linearGradient>
            </defs>
            <g transform="rotate(-12 32 32)">
              <rect x="7" y="16" width="50" height="32" rx="6" fill={`url(#${uid}_vc)`} stroke="#fef9c3" strokeWidth="1.5" />
              <rect x="13" y="24" width="12" height="9" rx="2" fill="#fde68a" opacity="0.85" />
              <path d="M13 39 H34" stroke="#78350f" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
              <text x="41" y="40" textAnchor="middle" fill="#451a03" fontSize="11" fontWeight="900" fontFamily="sans-serif">VIP</text>
            </g>
          </svg>
        );

      case 'flying_watch':
        return (
          <svg viewBox="0 0 64 64" width={size} height={size} className={`${className} ${filterClass}`} aria-hidden="true">
            <defs>
              <linearGradient id={`${uid}_fw`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
            </defs>
            <path d="M8 24 C14 20 19 25 22 30 C16 32 10 31 8 24 Z" fill="#fef08a" />
            <path d="M56 24 C50 20 45 25 42 30 C48 32 54 31 56 24 Z" fill="#fef08a" />
            <circle cx="32" cy="34" r="16" fill={`url(#${uid}_fw)`} />
            <circle cx="32" cy="34" r="12" fill="#1e3a8a" />
            <path d="M32 25 V34 L38 37" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <rect x="27" y="13" width="10" height="5" rx="2" fill={`url(#${uid}_fw)`} />
          </svg>
        );

      default: {
        const customSvg = renderExtendedGiftSvg({
          id,
          uid,
          size,
          className: `${className} ${filterClass}`,
        });
        if (customSvg) return customSvg;
        // Safety fallback only for future unmapped IDs
        const item = findGiftById(id);
        return (
          <div
            style={{ width: size, height: size }}
            className={`relative rounded-2xl bg-gradient-to-br ${item.badgeColor} flex items-center justify-center shadow-[0_6px_16px_-4px_rgba(0,0,0,0.45),inset_0_2px_4px_rgba(255,255,255,0.45)] border border-white/25 overflow-hidden select-none ${filterClass} ${className}`}
            aria-hidden="true"
          >
            <div className="pointer-events-none absolute -top-2 -left-2 w-3/4 h-1/2 rounded-full bg-white/30 blur-[2px] rotate-[-18deg]" />
            <span
              style={{ fontSize: Math.round(size * 0.54), lineHeight: 1 }}
              className="relative z-10 drop-shadow-[0_3px_4px_rgba(0,0,0,0.35)]"
            >
              {item.icon}
            </span>
          </div>
        );
      }
    }
  };

  return renderSvg();
};
