import React, { useState } from 'react';
import ioisGamingLogoImg from '../assets/images/iois_gaming_logo_1796918456209.jpg';

interface BrandLogoProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  tagline?: string;
  spinMode?: '3d' | 'turntable' | 'subtle';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName = 'IOIS SYSTEM',
  size = 'md',
  variant = 'light',
  showTagline = false,
  tagline = 'Live Multiplayer Gaming Arena',
  spinMode = '3d',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const iconSizes = {
    sm: 'w-10 h-10',
    md: 'w-12 h-12',
    lg: 'w-14 h-14',
  }[size];

  const titleSizes = {
    sm: 'text-[17px] sm:text-[19px]',
    md: 'text-xl sm:text-2xl',
    lg: 'text-2xl sm:text-3xl',
  }[size];

  const raw = brandName.trim().toLowerCase();
  let primaryPart = 'IOIS';
  let accentPart = 'SYSTEM';

  if (
    raw &&
    raw !== 'ioisplay' &&
    raw !== 'iois play' &&
    raw !== 'iois system' &&
    raw !== 'ioissystem'
  ) {
    const parts = brandName.trim().split(/\s+/);
    primaryPart = (parts[0] || 'IOIS').toUpperCase();
    accentPart = (parts.slice(1).join(' ') || 'SYSTEM').toUpperCase();
  }

  const spinClass =
    spinMode === 'turntable'
      ? 'coin-medallion-spin'
      : spinMode === '3d'
      ? 'logo-spin-3d'
      : '';

  return (
    <span className="logo-glow-shell inline-flex items-center gap-2.5 sm:gap-3 select-none min-w-0">
      {/* AAA 3D Crowned Controller Esports Medallion */}
      <span
        className={`logo-crest relative inline-flex items-center justify-center shrink-0 ${iconSizes} ${spinClass}`}
      >
        <span
          aria-hidden="true"
          className={`logo-ambient-aura absolute rounded-full pointer-events-none ${
            size === 'sm' ? '-inset-0.5' : '-inset-1.5'
          }`}
        />
        <span className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border-2 border-amber-400/90 shadow-[0_0_16px_rgba(16,185,129,0.42)] flex items-center justify-center logo-emblem-svg">
          {!imgFailed ? (
            <img
              src={ioisGamingLogoImg}
              alt="IOIS SYSTEM Gaming Crest"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover scale-[1.06] select-none"
            />
          ) : (
            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-4/5 h-4/5"
              aria-hidden="true"
            >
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
        </span>
      </span>

      {/* Esports Architectural Typography Lockup */}
      <span className="flex flex-col leading-none min-w-0">
        <span
          className={`font-display inline-flex items-center gap-1.5 font-black whitespace-nowrap ${titleSizes}`}
        >
          <span
            className={
              variant === 'dark'
                ? 'text-white font-black tracking-[0.07em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)] transition-colors duration-200'
                : 'text-slate-950 dark:text-white font-black tracking-[0.07em] transition-colors duration-200'
            }
          >
            {primaryPart}
          </span>
          {accentPart && (
            <span
              className={`brand-mix-glow bg-clip-text text-transparent font-black tracking-[0.09em] ${
                variant === 'dark'
                  ? 'bg-gradient-to-r from-amber-300 via-emerald-300 to-cyan-300'
                  : 'bg-gradient-to-r from-amber-600 via-emerald-600 to-cyan-600 dark:from-amber-300 dark:via-emerald-300 dark:to-cyan-300'
              }`}
            >
              {accentPart}
            </span>
          )}
        </span>

        {showTagline ? (
          <span
            className={`text-[11px] font-semibold tracking-wide mt-1 truncate ${
              variant === 'dark' ? 'text-sky-200/85' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {tagline}
          </span>
        ) : (
          <span
            className={`text-[9px] font-extrabold uppercase tracking-[0.22em] mt-0.5 truncate ${
              variant === 'dark'
                ? 'text-emerald-300/90'
                : 'text-emerald-700 dark:text-emerald-300/90'
            }`}
          >
            Gaming Arena
          </span>
        )}
      </span>
    </span>
  );
};
