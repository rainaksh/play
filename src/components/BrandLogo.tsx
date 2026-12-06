import React, { useId } from 'react';

interface BrandLogoProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  tagline?: string;
  spinMode?: '3d' | 'subtle';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName = 'ioisplay',
  size = 'md',
  variant = 'light',
  showTagline = false,
  tagline = 'Live Multiplayer & 3D Party Stage',
  spinMode = '3d',
}) => {
  const uid = useId().replace(/:/g, '');
  const shieldFillId = `ioisShieldFill_${uid}`;
  const rimGradId = `ioisRimGrad_${uid}`;
  const goldGradId = `ioisGoldGrad_${uid}`;
  const emeraldGradId = `ioisEmeraldGrad_${uid}`;
  const glossId = `ioisGloss_${uid}`;

  const iconSizes = {
    sm: 'w-9 h-9',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
  }[size];

  const titleSizes = {
    sm: 'text-[17px] sm:text-[19px]',
    md: 'text-xl sm:text-2xl',
    lg: 'text-2xl sm:text-3xl',
  }[size];

  const trimmed = brandName.trim();
  const lower = trimmed.toLowerCase();
  let primaryPart = trimmed;
  let accentPart = '';

  if (lower === 'ioisplay' || lower === 'iois play') {
    primaryPart = 'IOIS';
    accentPart = 'PLAY';
  } else if (lower.endsWith('play') && trimmed.length > 4) {
    primaryPart = trimmed.slice(0, -4).toUpperCase();
    accentPart = trimmed.slice(-4).toUpperCase();
  }

  return (
    <span className="logo-glow-shell inline-flex items-center gap-2 sm:gap-2.5 select-none min-w-0">
      {/* Bespoke IOIS PLAY Championship Crest Emblem */}
      <span
        className={`logo-crest relative inline-flex items-center justify-center shrink-0 ${iconSizes} ${
          spinMode === '3d' ? 'logo-spin-3d' : ''
        }`}
      >
        <span
          aria-hidden="true"
          className={`logo-ambient-aura absolute rounded-2xl pointer-events-none ${
            size === 'sm' ? 'inset-0' : '-inset-1.5'
          }`}
        />
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative w-full h-full logo-emblem-svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={shieldFillId} x1="10" y1="4" x2="54" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#090D1A" />
              <stop offset="48%" stopColor="#0D282E" />
              <stop offset="100%" stopColor="#042F24" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="32%" stopColor="#F59E0B" />
              <stop offset="68%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
            <linearGradient id={goldGradId} x1="18" y1="12" x2="46" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF9C3" />
              <stop offset="45%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id={emeraldGradId} x1="22" y1="20" x2="48" y2="48" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#0EA5E9" />
            </linearGradient>
            <linearGradient id={glossId} x1="14" y1="5" x2="46" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0)" />
            </linearGradient>
          </defs>

          {/* Outer Championship Shield Crest */}
          <path
            d="M32 3.5L56.5 13.5V34.2C56.5 47.6 45.7 56.8 32 60.5C18.3 56.8 7.5 47.6 7.5 34.2V13.5L32 3.5Z"
            fill={`url(#${shieldFillId})`}
            stroke={`url(#${rimGradId})`}
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* Top Glass Facet Gloss */}
          <path
            d="M32 5.8L53.8 14.8L32 27.5L10.2 14.8L32 5.8Z"
            fill={`url(#${glossId})`}
          />

          {/* Inner Architectural Crest Trim */}
          <path
            d="M32 9L51.5 17V33.8C51.5 44.5 42.9 51.9 32 55C21.1 51.9 12.5 44.5 12.5 33.8V17L32 9Z"
            stroke="rgba(253, 230, 138, 0.28)"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />

          {/* Crown Crest Peaks */}
          <path
            d="M23.5 19.5L26.5 13.8L32 17.5L37.5 13.8L40.5 19.5H23.5Z"
            fill={`url(#${goldGradId})`}
          />

          {/* Left Sculpted "I" Wing */}
          <path
            d="M17.5 24.5C17.5 23.1 18.6 22 20 22H22.2C23.6 22 24.7 23.1 24.7 24.5V41.5C24.7 42.9 23.6 44 22.2 44H20C18.6 44 17.5 42.9 17.5 41.5V24.5Z"
            fill={`url(#${goldGradId})`}
          />

          {/* Central Dynamic Play Prism Wing */}
          <path
            d="M27.8 23.4C27.8 21.7 29.7 20.7 31.1 21.6L46.8 31.3C48.1 32.1 48.1 34 46.8 34.8L31.1 44.5C29.7 45.4 27.8 44.4 27.8 42.7V23.4Z"
            fill={`url(#${emeraldGradId})`}
          />

          {/* Inner Cutout Core & Star Sparkle */}
          <path
            d="M31.6 27.5L40.8 33.05L31.6 38.6V27.5Z"
            fill="#07191A"
            opacity="0.78"
          />

          {/* Bottom Apex Diamond Node */}
          <path
            d="M32 47.5L35.2 50.7L32 53.9L28.8 50.7L32 47.5Z"
            fill="#FDE68A"
          />
        </svg>
      </span>

      {/* IOIS PLAY Wordmark Lockup (Crisp, Flat, Zero Text Tilt Overlap) */}
      <span className="flex flex-col leading-none min-w-0">
        <span
          className={`font-display inline-flex items-baseline gap-1 font-black whitespace-nowrap ${titleSizes}`}
        >
          <span
            className={
              variant === 'dark'
                ? 'text-white font-black tracking-[0.03em] transition-colors duration-200'
                : 'text-slate-950 dark:text-white font-black tracking-[0.03em] transition-colors duration-200'
            }
          >
            {primaryPart}
          </span>
          {accentPart && (
            <span className="brand-mix-glow bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400 dark:from-amber-300 dark:via-emerald-300 dark:to-sky-300 bg-clip-text text-transparent font-black tracking-[0.04em]">
              {accentPart}
            </span>
          )}
        </span>

        {showTagline && (
          <span
            className={`text-[11px] font-semibold tracking-wide mt-1 truncate ${
              variant === 'dark' ? 'text-emerald-300/90' : 'text-slate-500'
            }`}
          >
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
};

