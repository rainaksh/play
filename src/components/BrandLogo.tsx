import React, { useState } from 'react';
import rgnLogoImg from '../assets/images/rgn_emblem_badge_1797654196273.webp';

interface BrandLogoProps {
  brandName?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'light' | 'dark';
  showTagline?: boolean;
  tagline?: string;
  compactOnMobile?: boolean;
  spinMode?: '3d' | 'turntable' | 'subtle';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  brandName = 'RAINAKSH GAMING NETWORK',
  size = 'md',
  variant = 'dark',
  showTagline = false,
  tagline = 'Official RGN Platform',
  compactOnMobile = true,
  spinMode = 'subtle',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const iconSizes = {
    sm: 'w-8 h-8 sm:w-9 sm:h-9',
    md: 'w-10 h-10 sm:w-11 sm:h-11',
    lg: 'w-12 h-12 sm:w-14 sm:h-14',
  }[size];

  const titleSizes = {
    sm: 'text-[14.5px] min-[380px]:text-[16px] sm:text-[18px]',
    md: 'text-[17px] min-[380px]:text-[19px] sm:text-2xl',
    lg: 'text-xl sm:text-3xl',
  }[size];

  const isDark = variant === 'dark';

  const raw = brandName.trim().toLowerCase();
  const isDefaultRgn =
    !raw ||
    raw === 'ioisplay' ||
    raw === 'iois play' ||
    raw === 'iois system' ||
    raw === 'ioissystem' ||
    raw === 'rgn' ||
    raw.includes('rainaksh');

  const spinClass =
    spinMode === 'turntable'
      ? 'coin-medallion-spin'
      : spinMode === '3d'
      ? 'logo-spin-3d'
      : '';

  return (
    <span className="logo-glow-shell inline-flex items-center gap-1.5 sm:gap-2.5 select-none min-w-0 max-w-full overflow-hidden">
      {/* Premium RGN Shield Emblem */}
      <span
        className={`logo-crest relative inline-flex items-center justify-center shrink-0 ${iconSizes} ${spinClass}`}
      >
        <span className="relative w-full h-full rounded-full overflow-hidden bg-slate-950 border-2 border-amber-400/90 shadow-[0_0_10px_rgba(250,204,21,0.3)] flex items-center justify-center">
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
            <span className="font-display font-black text-amber-300 text-xs tracking-wider">
              RGN
            </span>
          )}
        </span>
      </span>

      {/* Exact RainAksh [GAMING NETWORK] Wordmark Lockup — stacked cleanly on narrow mobile to guarantee zero overlap */}
      <span className="flex flex-col leading-none min-w-0 overflow-hidden">
        <span className="flex flex-col items-start gap-0.5 sm:flex-row sm:items-center sm:gap-2 min-w-0">
          <span
            className={`font-display font-black tracking-[-0.015em] leading-[1.05] truncate max-w-full ${titleSizes}`}
          >
            {isDefaultRgn ? (
              <span
                className={
                  isDark
                    ? 'bg-gradient-to-r from-white via-[#fef9c3] to-[#facc15] bg-clip-text text-transparent'
                    : 'bg-gradient-to-r from-slate-950 via-amber-700 to-amber-500 dark:from-white dark:via-[#fef9c3] dark:to-[#facc15] bg-clip-text text-transparent'
                }
              >
                RainAksh
              </span>
            ) : (
              <span className={isDark ? 'text-white' : 'text-slate-950 dark:text-white'}>
                {brandName}
              </span>
            )}
          </span>

          {/* Always-visible Cyan-bordered [GAMING NETWORK] Pill (Gaming right before Network on all screens) */}
          <span
            className={`inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-[2px] sm:py-[3px] rounded-full border text-[8px] sm:text-[10px] font-black leading-none tracking-[0.06em] sm:tracking-[0.11em] uppercase whitespace-nowrap shrink-0 max-w-full ${
              isDark
                ? 'bg-[#082536] border-cyan-400/75 shadow-[0_0_8px_rgba(34,211,238,0.16)]'
                : 'bg-cyan-50 dark:bg-[#082536] border-cyan-500/70 dark:border-cyan-400/75'
            }`}
          >
            <span className={isDark ? 'text-emerald-300' : 'text-emerald-700 dark:text-emerald-300'}>
              Gaming
            </span>
            <span className={isDark ? 'text-cyan-300' : 'text-cyan-700 dark:text-cyan-300'}>
              Network
            </span>
          </span>
        </span>

        {showTagline && (
          <span
            className={`text-[10px] sm:text-[11px] font-semibold tracking-wide mt-0.5 truncate ${
              isDark ? 'text-amber-200/80' : 'text-slate-500 dark:text-amber-200/80'
            }`}
          >
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
};
