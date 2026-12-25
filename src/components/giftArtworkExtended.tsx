import React from 'react';

interface ExtendedGiftArtProps {
  id: string;
  uid: string;
  size: number;
  className: string;
}

/**
 * Custom multi-gradient, 3D-layered SVG icons for every remaining RGN catalog gift,
 * VIP perk, and Gift Wall badge — guaranteeing zero generic emoji fallbacks.
 */
export const renderExtendedGiftSvg = ({
  id,
  uid,
  size,
  className,
}: ExtendedGiftArtProps): React.ReactElement | null => {
  const wrap = (children: React.ReactNode) => (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden="true">
      {children}
    </svg>
  );

  switch (id) {
    case 'chocolate':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_ch`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="50%" stopColor="#5c2808" />
              <stop offset="100%" stopColor="#2e1204" />
            </linearGradient>
          </defs>
          <rect x="8" y="18" width="48" height="32" rx="7" fill="#be123c" stroke="#fda4af" strokeWidth="1.5" />
          <rect x="13" y="23" width="38" height="22" rx="4" fill="#451a03" />
          <rect x="15" y="25" width="16" height="8" rx="2.5" fill={`url(#${uid}_ch)`} />
          <rect x="33" y="25" width="16" height="8" rx="2.5" fill={`url(#${uid}_ch)`} />
          <rect x="15" y="35" width="16" height="8" rx="2.5" fill={`url(#${uid}_ch)`} />
          <rect x="33" y="35" width="16" height="8" rx="2.5" fill={`url(#${uid}_ch)`} />
          <path d="M18 28 H28 M36 28 H46 M18 38 H28 M36 38 H46" stroke="#d97706" strokeWidth="1.2" opacity="0.5" strokeLinecap="round" />
          <path d="M22 18 L32 10 L42 18" fill="#fb7185" />
          <circle cx="32" cy="14" r="3.5" fill="#fef08a" />
        </>
      );

    case 'cheer':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_pm`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="30" r="24" fill="#f97316" opacity="0.22" />
          <path d="M14 48 L26 20 L38 48 Z" fill={`url(#${uid}_pm)`} stroke="#fff7ed" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M18 48 L28 24 M34 48 L26 24" stroke="#fef08a" strokeWidth="1.6" opacity="0.7" />
          <path d="M36 16 L40 24 L48 22 L42 29 L46 37 L38 33 L32 39 L33 30 L26 26 L34 24 Z" fill="#facc15" />
          <circle cx="50" cy="14" r="3" fill="#38bdf8" />
          <circle cx="14" cy="20" r="2.5" fill="#f472b6" />
          <rect x="44" y="42" width="10" height="3.5" rx="1.5" transform="rotate(30 49 44)" fill="#a855f7" />
        </>
      );

    case 'mojito':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_mj`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#a7f3d0" />
              <stop offset="50%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
          </defs>
          <path d="M19 16 H45 L41 52 Q32 56 23 52 Z" fill={`url(#${uid}_mj)`} stroke="#e2e8f0" strokeWidth="2.2" />
          <rect x="22" y="20" width="9" height="9" rx="2" transform="rotate(-12 26 24)" fill="#ffffff" opacity="0.65" />
          <rect x="33" y="27" width="8" height="8" rx="2" transform="rotate(14 37 31)" fill="#ffffff" opacity="0.55" />
          <circle cx="44" cy="16" r="7" fill="#84cc16" stroke="#ecfccb" strokeWidth="1.5" />
          <path d="M35 20 L48 7" stroke="#f43f5e" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M22 14 C18 9 25 6 29 12 C25 14 23 15 22 14 Z" fill="#16a34a" />
          <circle cx="29" cy="40" r="2" fill="#fff" opacity="0.6" />
        </>
      );

    case 'lucky_box':
    case 'star_box':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_bx`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={id === 'star_box' ? '#818cf8' : '#fb7185'} />
              <stop offset="100%" stopColor={id === 'star_box' ? '#312e81' : '#be123c'} />
            </linearGradient>
          </defs>
          <rect x="12" y="26" width="40" height="28" rx="6" fill={`url(#${uid}_bx)`} stroke="#fde047" strokeWidth="1.6" />
          <rect x="8" y="18" width="48" height="10" rx="4" fill="#fbbf24" />
          <rect x="28" y="18" width="8" height="36" fill="#fef08a" opacity="0.9" />
          <path d="M32 18 C22 8 15 14 23 19 Z" fill="#facc15" />
          <path d="M32 18 C42 8 49 14 41 19 Z" fill="#facc15" />
          <path d="M32 33 L34.2 38.5 L40 39 L35.5 42.8 L36.8 48.5 L32 45.4 L27.2 48.5 L28.5 42.8 L24 39 L29.8 38.5 Z" fill="#fef9c3" />
        </>
      );

    case 'lion_soul':
      return wrap(
        <>
          <defs>
            <radialGradient id={`${uid}_ls`} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#93c5fd" />
              <stop offset="50%" stopColor="#2563eb" />
              <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="28" fill={`url(#${uid}_ls)`} />
          <path d="M32 8 L40 15 L52 14 L50 26 L58 34 L48 41 L46 53 L32 49 L18 53 L16 41 L6 34 L14 26 L12 14 L24 15 Z" fill="#1d4ed8" stroke="#7dd3fc" strokeWidth="1.6" />
          <path d="M21 26 L29 29 L24 36 L32 42 L40 36 L35 29 L43 26" fill="#0f172a" opacity="0.7" />
          <circle cx="24" cy="29" r="3.2" fill="#e0f2fe" />
          <circle cx="40" cy="29" r="3.2" fill="#e0f2fe" />
          <path d="M29 36 H35 L32 41 Z" fill="#38bdf8" />
          <path d="M24 45 Q32 49 40 45" stroke="#bae6fd" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      );

    case 'magic_lamp':
    case 'vip_lamp':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_lm`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#78350f" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="51" rx="18" ry="4" fill="#a855f7" opacity="0.35" />
          <path d="M12 36 C16 26 42 26 48 34 L57 25 L54 37 C46 46 22 47 14 40 Z" fill={`url(#${uid}_lm)`} stroke="#fef9c3" strokeWidth="1.2" />
          <path d="M12 36 C5 34 5 26 13 26" stroke="#f59e0b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <rect x="24" y="44" width="16" height="5" rx="2.5" fill={`url(#${uid}_lm)`} />
          <circle cx="32" cy="24" r="3.5" fill={id === 'vip_lamp' ? '#c084fc' : '#38bdf8'} />
          <path d="M51 11 C53 16 58 17 53 20 C49 18 48 14 51 11 Z" fill="#c084fc" />
          <path d="M41 12 Q45 8 43 4" stroke="#67e8f9" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      );

    case 'rose_gun':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_rg`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#be123c" />
            </linearGradient>
          </defs>
          <path d="M10 42 L26 26 L44 26 L48 32 L26 32 L18 50 Z" fill="#334155" stroke="#cbd5e1" strokeWidth="1.4" strokeLinejoin="round" />
          <rect x="18" y="21" width="24" height="7" rx="3" fill="#facc15" />
          <circle cx="50" cy="23" r="8" fill={`url(#${uid}_rg)`} />
          <circle cx="50" cy="23" r="4" fill="#ffe4e6" opacity="0.7" />
          <path d="M46 14 L48 18 M56 14 L54 18 M58 26 L54 25" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="14" r="2.2" fill="#fda4af" />
        </>
      );

    case 'wounding_rose':
      return wrap(
        <>
          <defs>
            <radialGradient id={`${uid}_wr`} cx="45%" cy="35%" r="60%">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="55%" stopColor="#881337" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="23" fill={`url(#${uid}_wr)`} stroke="#f43f5e" strokeWidth="2" />
          <path d="M19 23 Q32 13 45 23 Q44 39 32 45 Q20 39 19 23 Z" fill="#be123c" opacity="0.88" />
          <path d="M14 48 L50 14" stroke="#e2e8f0" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M25 27 C28 22 36 22 39 27 C39 33 32 37 32 37 C32 37 25 33 25 27 Z" fill="#4c0519" />
          <circle cx="48" cy="16" r="3" fill="#fef08a" />
        </>
      );

    case 'love_lock':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_ll`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f9a8d4" />
              <stop offset="50%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <path d="M21 28 V19 C21 11 43 11 43 19 V28" stroke="#e2e8f0" strokeWidth="5.5" fill="none" strokeLinecap="round" />
          <path d="M32 54 C16 44 10 34 15 26 C19 20 28 22 32 28 C36 22 45 20 49 26 C54 34 48 44 32 54 Z" fill={`url(#${uid}_ll)`} stroke="#fff" strokeWidth="1.6" />
          <circle cx="32" cy="36" r="4" fill="#1e1b4b" />
          <path d="M30.5 38 L33.5 38 L34.5 45 H29.5 Z" fill="#1e1b4b" />
          <circle cx="23" cy="30" r="2" fill="#fff" opacity="0.7" />
        </>
      );

    case 'ice_cream':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_ic1`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fbcfe8" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
            <linearGradient id={`${uid}_ic2`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a5f3fc" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
          </defs>
          <path d="M22 32 L32 58 L42 32 Z" fill="#d97706" stroke="#fde68a" strokeWidth="1.2" />
          <path d="M25 40 H39 M28 47 H36" stroke="#92400e" strokeWidth="1.4" opacity="0.6" />
          <circle cx="32" cy="27" r="13" fill={`url(#${uid}_ic1)`} />
          <circle cx="32" cy="17" r="10.5" fill={`url(#${uid}_ic2)`} />
          <circle cx="36" cy="10" r="3.5" fill="#e11d48" />
          <circle cx="27" cy="15" r="2.2" fill="#fff" opacity="0.65" />
        </>
      );

    case 'beer':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_br`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          <g transform="rotate(-10 24 36)">
            <rect x="11" y="21" width="19" height="30" rx="4" fill={`url(#${uid}_br)`} stroke="#fef3c7" strokeWidth="1.8" />
            <path d="M11 26 H30" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
            <path d="M11 28 C5 28 5 42 11 42" stroke="#fef3c7" strokeWidth="3.5" fill="none" />
          </g>
          <g transform="rotate(10 40 36)">
            <rect x="34" y="21" width="19" height="30" rx="4" fill={`url(#${uid}_br)`} stroke="#fef3c7" strokeWidth="1.8" />
            <path d="M34 26 H53" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
            <path d="M53 28 C59 28 59 42 53 42" stroke="#fef3c7" strokeWidth="3.5" fill="none" />
          </g>
          <path d="M32 7 L34 13 L39 14 L34 16 L32 21 L30 16 L25 14 L30 13 Z" fill="#fef08a" />
        </>
      );

    case 'poop':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_pp`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#a16207" />
              <stop offset="100%" stopColor="#451a03" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="48" rx="22" ry="8" fill={`url(#${uid}_pp)`} />
          <ellipse cx="32" cy="38" rx="17" ry="8" fill={`url(#${uid}_pp)`} />
          <path d="M22 31 C22 21 30 16 32 10 C38 16 42 22 42 31 Z" fill={`url(#${uid}_pp)`} />
          <circle cx="26" cy="38" r="4" fill="#fff" />
          <circle cx="38" cy="38" r="4" fill="#fff" />
          <circle cx="26" cy="38" r="2" fill="#0f172a" />
          <circle cx="38" cy="38" r="2" fill="#0f172a" />
          <path d="M27 46 Q32 50 37 46" stroke="#fde68a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      );

    case 'finger_heart':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_fh`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffedd5" />
              <stop offset="100%" stopColor="#fdba74" />
            </linearGradient>
          </defs>
          <path d="M32 23 C27 17 21 12 24 8 C27 4 31 7 32 11 C33 7 37 4 40 8 C43 12 37 17 32 23 Z" fill="#f43f5e" />
          <rect x="20" y="29" width="24" height="25" rx="9" fill={`url(#${uid}_fh)`} stroke="#fb923c" strokeWidth="1.4" />
          <path d="M26 29 L33 19 L39 24 L31 35 Z" fill={`url(#${uid}_fh)`} stroke="#fb923c" strokeWidth="1.2" />
          <path d="M18 35 H29" stroke="#ea580c" strokeWidth="2" opacity="0.45" strokeLinecap="round" />
          <circle cx="48" cy="14" r="2.2" fill="#fef08a" />
        </>
      );

    case 'sailing_ship':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_sl`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fff7ed" />
              <stop offset="100%" stopColor="#bfdbfe" />
            </linearGradient>
          </defs>
          <path d="M6 48 Q16 44 26 48 T46 48 T58 48 V55 H6 Z" fill="#0284c7" />
          <path d="M12 39 H52 L45 48 H19 Z" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" />
          <rect x="30" y="11" width="3.5" height="28" fill="#78350f" />
          <path d="M33.5 13 L51 35 H33.5 Z" fill={`url(#${uid}_sl)`} />
          <path d="M30 17 L14 35 H30 Z" fill="#dbeafe" />
          <path d="M30 9 L39 12 L30 15 Z" fill="#f43f5e" />
        </>
      );

    case 'sakura_kiss':
      return wrap(
        <>
          <defs>
            <radialGradient id={`${uid}_sk`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#fff1f2" />
              <stop offset="60%" stopColor="#f9a8d4" />
              <stop offset="100%" stopColor="#db2777" />
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="24" fill="#fbcfe8" opacity="0.28" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="19"
              rx="8.5"
              ry="13"
              fill={`url(#${uid}_sk)`}
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="6" fill="#fef08a" />
          <circle cx="32" cy="32" r="3" fill="#ec4899" />
        </>
      );

    case 'rose_aura':
      return wrap(
        <>
          <circle cx="32" cy="32" r="25" fill="#fb7185" opacity="0.25" />
          <circle cx="32" cy="32" r="21" fill="none" stroke="#fda4af" strokeWidth="2" strokeDasharray="5 3" />
          {[
            [23, 24],
            [41, 24],
            [32, 34],
            [21, 39],
            [43, 39],
            [32, 19],
          ].map(([cx, cy], i) => (
            <g key={i}>
              <circle cx={cx} cy={cy} r="7" fill={i % 2 === 0 ? '#e11d48' : '#f43f5e'} />
              <circle cx={cx - 1.5} cy={cy - 1.5} r="2.2" fill="#ffe4e6" opacity="0.7" />
            </g>
          ))}
        </>
      );

    case 'samosa':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_sm`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="49" rx="26" ry="7" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <path d="M12 45 L30 14 L46 45 Z" fill={`url(#${uid}_sm)`} stroke="#92400e" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M26 45 L42 20 L54 45 Z" fill="#d97706" stroke="#78350f" strokeWidth="1.4" strokeLinejoin="round" />
          <circle cx="49" cy="45" r="5" fill="#dc2626" />
          <circle cx="24" cy="36" r="1.5" fill="#fef9c3" />
          <circle cx="33" cy="32" r="1.8" fill="#fef9c3" />
        </>
      );

    case 'ice_cola':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_cl`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#7f1d1d" />
              <stop offset="100%" stopColor="#1e1b4b" />
            </linearGradient>
          </defs>
          <path d="M28 19 L36 6" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M18 19 H46 L41 55 Q32 58 23 55 Z" fill={`url(#${uid}_cl)`} stroke="#e2e8f0" strokeWidth="2.2" />
          <rect x="23" y="23" width="9" height="9" rx="2" fill="#e0f2fe" opacity="0.72" />
          <rect x="33" y="29" width="8" height="8" rx="2" fill="#bae6fd" opacity="0.6" />
          <circle cx="27" cy="43" r="2" fill="#fff" opacity="0.65" />
          <circle cx="35" cy="48" r="1.6" fill="#fff" opacity="0.55" />
          <path d="M16 19 H48" stroke="#f8fafc" strokeWidth="4" strokeLinecap="round" />
        </>
      );

    case 'flame_wolf':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_fwl`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#b91c1c" />
            </linearGradient>
          </defs>
          <path d="M14 48 L12 16 L24 24 L32 10 L40 24 L52 16 L50 48 L32 56 Z" fill={`url(#${uid}_fwl)`} stroke="#fde047" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M20 34 L27 32 L24 39 Z M44 34 L37 32 L40 39 Z" fill="#fffbeb" />
          <path d="M28 43 H36 L32 48 Z" fill="#450a0a" />
          <circle cx="32" cy="30" r="3" fill="#fef08a" opacity="0.6" />
        </>
      );

    case 'birthday_cake':
      return wrap(
        <>
          <rect x="12" y="34" width="40" height="20" rx="5" fill="#f472b6" stroke="#fff" strokeWidth="1.5" />
          <rect x="18" y="22" width="28" height="14" rx="4" fill="#fde68a" stroke="#fff" strokeWidth="1.2" />
          <path d="M12 39 Q17 44 22 39 T32 39 T42 39 T52 39" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" />
          <rect x="24" y="13" width="3.5" height="10" rx="1.5" fill="#38bdf8" />
          <rect x="30.25" y="10" width="3.5" height="13" rx="1.5" fill="#fb7185" />
          <rect x="36.5" y="13" width="3.5" height="10" rx="1.5" fill="#4ade80" />
          <circle cx="25.75" cy="10" r="2.5" fill="#facc15" />
          <circle cx="32" cy="7" r="2.8" fill="#facc15" />
          <circle cx="38.25" cy="10" r="2.5" fill="#facc15" />
        </>
      );

    case 'big_white':
      return wrap(
        <>
          <ellipse cx="32" cy="40" rx="18" ry="16" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.8" />
          <ellipse cx="32" cy="21" rx="13" ry="10" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.8" />
          <circle cx="26.5" cy="21" r="2.6" fill="#0f172a" />
          <circle cx="37.5" cy="21" r="2.6" fill="#0f172a" />
          <path d="M26.5 21 H37.5" stroke="#0f172a" strokeWidth="2.2" />
          <path d="M47 26 C44 22 48 18 51 22 C54 18 58 22 55 26 L51 30 Z" fill="#f43f5e" />
        </>
      );

    case 'moon_pillow':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_mp`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#c7d2fe" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
          </defs>
          <rect x="9" y="18" width="46" height="30" rx="10" fill={`url(#${uid}_mp)`} stroke="#e0e7ff" strokeWidth="2" />
          <path d="M35 24 A9 9 0 1 0 38 40 A7 7 0 1 1 35 24 Z" fill="#fef08a" />
          <circle cx="20" cy="27" r="1.8" fill="#fef9c3" />
          <circle cx="46" cy="27" r="1.6" fill="#fef9c3" />
          <circle cx="43" cy="39" r="1.4" fill="#fef9c3" />
        </>
      );

    case 'gang_badge':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_gb`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#94a3b8" />
              <stop offset="50%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
          </defs>
          <path d="M32 7 L54 16 V33 C54 46 43 54 32 58 C21 54 10 46 10 33 V16 Z" fill={`url(#${uid}_gb)`} stroke="#e2e8f0" strokeWidth="2" />
          <path d="M18 28 L32 19 L46 28 L38 44 H26 Z" fill="#ef4444" opacity="0.88" />
          <path d="M32 24 L35 30 L41 31 L36.5 35 L38 41 L32 37.8 L26 41 L27.5 35 L23 31 L29 30 Z" fill="#fef08a" />
        </>
      );

    case 'love_bouquet':
      return wrap(
        <>
          <path d="M22 36 L32 57 L42 36 Z" fill="#f9a8d4" stroke="#fdf2f8" strokeWidth="1.4" />
          <circle cx="24" cy="26" r="8" fill="#fb7185" />
          <circle cx="40" cy="26" r="8" fill="#e11d48" />
          <circle cx="32" cy="20" r="9" fill="#f43f5e" />
          <circle cx="32" cy="30" r="7.5" fill="#fda4af" />
          <circle cx="32" cy="19" r="3" fill="#ffe4e6" opacity="0.7" />
          <path d="M25 41 H39" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" />
        </>
      );

    case 'time_capsule':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_tc`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>
          <rect x="16" y="8" width="32" height="6" rx="3" fill={`url(#${uid}_tc)`} />
          <rect x="16" y="50" width="32" height="6" rx="3" fill={`url(#${uid}_tc)`} />
          <path d="M20 14 H44 L36 32 L44 50 H20 L28 32 Z" fill="#e0f2fe" opacity="0.45" stroke="#fde047" strokeWidth="2" />
          <path d="M24 18 H40 L32 30 Z" fill="#f59e0b" />
          <path d="M24 49 H40 L32 39 Z" fill="#fbbf24" />
          <line x1="32" y1="30" x2="32" y2="41" stroke="#fde047" strokeWidth="2" strokeDasharray="2 2" />
        </>
      );

    case 'cards_of_fate':
      return wrap(
        <>
          <g transform="rotate(-14 26 34)">
            <rect x="13" y="13" width="24" height="36" rx="4" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
            <circle cx="25" cy="31" r="6" fill="#f59e0b" />
          </g>
          <g transform="rotate(14 38 34)">
            <rect x="27" y="13" width="24" height="36" rx="4" fill="#1e1b4b" stroke="#c084fc" strokeWidth="2" />
            <path d="M39 23 L43 31 L39 39 L35 31 Z" fill="#e879f9" />
          </g>
        </>
      );

    case 'lucky_lotus':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_lt`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef9c3" />
              <stop offset="50%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#a21caf" />
            </linearGradient>
          </defs>
          <ellipse cx="32" cy="49" rx="24" ry="6" fill="#10b981" opacity="0.7" />
          <path d="M32 14 C23 26 23 38 32 45 C41 38 41 26 32 14 Z" fill={`url(#${uid}_lt)`} />
          <path d="M18 23 C14 34 20 42 32 45 C28 34 25 27 18 23 Z" fill="#f472b6" opacity="0.9" />
          <path d="M46 23 C50 34 44 42 32 45 C36 34 39 27 46 23 Z" fill="#e879f9" opacity="0.9" />
          <circle cx="32" cy="32" r="4" fill="#fef08a" />
        </>
      );

    case 'dream_palace':
    case 'golden_castle':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_cs`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={id === 'golden_castle' ? '#fef08a' : '#e0e7ff'} />
              <stop offset="100%" stopColor={id === 'golden_castle' ? '#b45309' : '#6366f1'} />
            </linearGradient>
          </defs>
          <rect x="14" y="30" width="36" height="25" rx="2" fill={`url(#${uid}_cs)`} stroke="#fff" strokeWidth="1.2" />
          <rect x="10" y="20" width="12" height="35" fill={`url(#${uid}_cs)`} />
          <rect x="42" y="20" width="12" height="35" fill={`url(#${uid}_cs)`} />
          <rect x="26" y="14" width="12" height="18" fill={`url(#${uid}_cs)`} />
          <path d="M8 20 L16 8 L24 20 Z M40 20 L48 8 L56 20 Z M24 14 L32 4 L40 14 Z" fill={id === 'golden_castle' ? '#f59e0b' : '#ec4899'} />
          <path d="M27 55 V44 Q32 39 37 44 V55 Z" fill="#1e293b" />
        </>
      );

    case 'private_plane':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_pl`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#38bdf8" />
            </linearGradient>
          </defs>
          <path d="M8 38 L52 20 C58 18 60 22 55 26 L18 46 Z" fill={`url(#${uid}_pl)`} stroke="#0284c7" strokeWidth="1.4" />
          <path d="M24 34 L16 18 L25 18 L35 29 Z" fill="#e0f2fe" />
          <path d="M28 38 L38 52 L44 50 L36 34 Z" fill="#7dd3fc" />
          <circle cx="44" cy="26" r="1.8" fill="#0f172a" />
          <circle cx="38" cy="29" r="1.8" fill="#0f172a" />
          <circle cx="32" cy="32" r="1.8" fill="#0f172a" />
        </>
      );

    case 'filthy_rich':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_fr`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="50%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#065f46" />
            </linearGradient>
          </defs>
          <rect x="8" y="20" width="48" height="26" rx="5" fill={`url(#${uid}_fr)`} stroke="#fef08a" strokeWidth="2" />
          <circle cx="32" cy="33" r="9" fill="#fef08a" opacity="0.92" />
          <text x="32" y="38" textAnchor="middle" fill="#065f46" fontSize="14" fontWeight="900" fontFamily="sans-serif">$</text>
          <path d="M18 14 L23 9 L28 14 Z M36 14 L41 9 L46 14 Z" fill="#facc15" />
          <circle cx="14" cy="52" r="3" fill="#facc15" />
          <circle cx="50" cy="52" r="3" fill="#facc15" />
        </>
      );

    case 'vip_monster_ball':
      return wrap(
        <>
          <circle cx="32" cy="32" r="23" fill="#fff" stroke="#0f172a" strokeWidth="3" />
          <path d="M9 32 A23 23 0 0 1 55 32 Z" fill="#7c3aed" stroke="#0f172a" strokeWidth="2.5" />
          <rect x="9" y="29.5" width="46" height="5" fill="#0f172a" />
          <circle cx="32" cy="32" r="8" fill="#fef08a" stroke="#0f172a" strokeWidth="3" />
          <circle cx="32" cy="32" r="4" fill="#fff" />
        </>
      );

    case 'vip_music_box':
      return wrap(
        <>
          <rect x="12" y="26" width="40" height="26" rx="6" fill="#be185d" stroke="#fde047" strokeWidth="2" />
          <path d="M12 26 L20 12 H52 L44 26 Z" fill="#f472b6" opacity="0.88" stroke="#fde047" strokeWidth="1.5" />
          <path d="M31 44 V32 L41 30 V42" stroke="#fef08a" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="28" cy="44" r="3.5" fill="#fef08a" />
          <circle cx="38" cy="42" r="3.5" fill="#fef08a" />
        </>
      );

    case 'vip_motorcycle':
      return wrap(
        <>
          <circle cx="16" cy="43" r="9" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
          <circle cx="48" cy="43" r="9" fill="#0f172a" stroke="#94a3b8" strokeWidth="3" />
          <path d="M16 43 L28 28 H40 L48 43 M28 28 L20 22 H14" stroke="#f97316" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="25" y="25" width="16" height="6" rx="3" fill="#facc15" />
          <circle cx="47" cy="24" r="3.5" fill="#fef08a" />
        </>
      );

    case 'badge_romantic_soul':
    case 'badge_party_star':
    case 'badge_royal_vip':
    case 'vip_badge':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_bdg`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={id === 'badge_romantic_soul' ? '#fb7185' : id === 'badge_party_star' ? '#38bdf8' : '#fef08a'} />
              <stop offset="100%" stopColor={id === 'badge_romantic_soul' ? '#be123c' : id === 'badge_party_star' ? '#1d4ed8' : '#b45309'} />
            </linearGradient>
          </defs>
          <path d="M32 6 L53 16 V34 C53 46 43 54 32 58 C21 54 11 46 11 34 V16 Z" fill={`url(#${uid}_bdg)`} stroke="#fff" strokeWidth="2" />
          <path d="M32 18 L36 27 L46 28 L38.5 34.5 L41 44 L32 39 L23 44 L25.5 34.5 L18 28 L28 27 Z" fill="#ffffff" opacity="0.92" />
        </>
      );

    case 'vip_frame':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_vf`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#a855f7" />
            </linearGradient>
          </defs>
          <circle cx="32" cy="32" r="22" fill="#1e1b4b" stroke={`url(#${uid}_vf)`} strokeWidth="7" />
          <path d="M20 12 L25 5 L32 11 L39 5 L44 12 Z" fill="#facc15" />
          <circle cx="32" cy="28" r="6" fill="#94a3b8" />
          <path d="M21 44 Q32 35 43 44" fill="#94a3b8" />
        </>
      );

    case 'vip_gifts':
      return wrap(
        <>
          <rect x="10" y="26" width="26" height="24" rx="4" fill="#ec4899" stroke="#fef08a" strokeWidth="1.6" />
          <rect x="28" y="20" width="26" height="30" rx="4" fill="#8b5cf6" stroke="#fef08a" strokeWidth="1.6" />
          <rect x="38" y="20" width="6" height="30" fill="#fde047" />
          <circle cx="41" cy="14" r="5" fill="#facc15" />
          <circle cx="22" cy="22" r="4" fill="#fef08a" />
        </>
      );

    case 'entrance':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_en`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <path d="M8 46 L56 18 L48 48 Z" fill={`url(#${uid}_en)`} opacity="0.88" />
          <path d="M12 40 L48 16" stroke="#fef08a" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M48 11 L51 17 L57 18 L51 21 L49 27 L46 21 L40 19 L46 17 Z" fill="#fef08a" />
        </>
      );

    case 'custom_gift':
      return wrap(
        <>
          <path d="M32 10 L38 24 L54 26 L42 36 L46 52 L32 43 L18 52 L22 36 L10 26 L26 24 Z" fill="#facc15" stroke="#b45309" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="32" cy="31" r="7" fill="#ec4899" />
          <circle cx="32" cy="31" r="3" fill="#fff" />
        </>
      );

    case 'anti_kick':
      return wrap(
        <>
          <defs>
            <linearGradient id={`${uid}_ak`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34d399" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>
          <path d="M32 7 L54 16 V32 C54 46 43 54 32 58 C21 54 10 46 10 32 V16 Z" fill={`url(#${uid}_ak)`} stroke="#fef08a" strokeWidth="2.2" />
          <path d="M22 32 L29 39 L43 24" stroke="#ffffff" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    default:
      return null;
  }
};
