export interface VirtualAvatarConfig {
  skinTone: string;
  hairStyle: 'short_fade' | 'wavy' | 'spiky' | 'bob' | 'crown_cap';
  hairColor: string;
  outfitStyle: 'hoodie' | 'jacket' | 'jersey' | 'blazer';
  outfitColor: string;
  accessory: 'none' | 'headset' | 'glasses' | 'crown' | 'earring';
  expression: 'smile' | 'confident' | 'cool' | 'wink';
  bgTheme: 'emerald' | 'midnight' | 'sunset' | 'crimson';
}

export const DEFAULT_AVATAR_CONFIG: VirtualAvatarConfig = {
  skinTone: '#F1C27D',
  hairStyle: 'short_fade',
  hairColor: '#1E293B',
  outfitStyle: 'hoodie',
  outfitColor: '#059669',
  accessory: 'headset',
  expression: 'confident',
  bgTheme: 'emerald',
};

export interface AvatarFrameMeta {
  id: string;
  name: string;
  ringClass: string;
  badgeBg: string;
  label: string;
  costCoins: number;
}

export const AVATAR_FRAMES: AvatarFrameMeta[] = [
  {
    id: 'frame_none',
    name: 'Standard Frame',
    ringClass: 'ring-2 ring-emerald-500/80',
    badgeBg: 'bg-slate-800 text-slate-200',
    label: 'Default',
    costCoins: 0,
  },
  {
    id: 'frame_emerald',
    name: 'Cyber Emerald Frame',
    ringClass: 'ring-[3px] ring-emerald-400 shadow-[0_0_16px_rgba(16,185,129,0.55)]',
    badgeBg: 'bg-emerald-600 text-white',
    label: 'Cyber Emerald',
    costCoins: 0,
  },
  {
    id: 'frame_royal_gold',
    name: 'Royal Gold Frame',
    ringClass: 'ring-[3px] ring-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.6)]',
    badgeBg: 'bg-amber-500 text-slate-950',
    label: 'Royal Gold',
    costCoins: 450,
  },
  {
    id: 'frame_crimson_flame',
    name: 'Crimson Legend Frame',
    ringClass: 'ring-[3px] ring-rose-500 shadow-[0_0_18px_rgba(244,63,94,0.6)]',
    badgeBg: 'bg-rose-600 text-white',
    label: 'Crimson Legend',
    costCoins: 650,
  },
  {
    id: 'frame_diamond_mythic',
    name: 'Diamond Halo Frame',
    ringClass: 'ring-[3px] ring-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.65)]',
    badgeBg: 'bg-sky-500 text-slate-950',
    label: 'Diamond Halo',
    costCoins: 1100,
  },
];

export function getAvatarFrameClass(frameId?: string | null): string {
  return (
    AVATAR_FRAMES.find((f) => f.id === frameId)?.ringClass ||
    AVATAR_FRAMES[0].ringClass
  );
}

const BG_MAP: Record<VirtualAvatarConfig['bgTheme'], [string, string]> = {
  emerald: ['#064E3B', '#022C22'],
  midnight: ['#0F172A', '#1E3A8A'],
  sunset: ['#7C2D12', '#B45309'],
  crimson: ['#4C0519', '#9F1239'],
};

function darkenHex(hex: string): string {
  if (hex === '#FAD6BF') return '#E5B498';
  if (hex === '#F1C27D') return '#D49E57';
  if (hex === '#C68642') return '#A4682A';
  if (hex === '#8D5524') return '#6C3D14';
  if (hex === '#5C3820') return '#422614';
  return '#C9975B';
}

export function renderVirtualAvatarDataUrl(cfg: VirtualAvatarConfig): string {
  const [bg1, bg2] = BG_MAP[cfg.bgTheme] || BG_MAP.emerald;
  const neckShade = darkenHex(cfg.skinTone);

  let hairBack = '';
  let hairFront = '';

  if (cfg.hairStyle === 'short_fade') {
    hairFront = `<path d="M56 76 C56 44, 144 44, 144 76 C140 60, 124 54, 100 56 C76 54, 60 60, 56 76 Z" fill="${cfg.hairColor}"/><path d="M56 74 Q54 90 60 98 L64 78 Z M144 74 Q146 90 140 98 L136 78 Z" fill="${cfg.hairColor}"/>`;
  } else if (cfg.hairStyle === 'wavy') {
    hairBack = `<path d="M46 95 C44 48, 156 48, 154 95 C158 135, 145 152, 134 150 L66 150 C55 152, 42 135, 46 95 Z" fill="${cfg.hairColor}"/>`;
    hairFront = `<path d="M56 74 C64 46, 136 46, 144 74 C128 60, 114 66, 100 58 C86 66, 70 60, 56 74 Z" fill="${cfg.hairColor}"/>`;
  } else if (cfg.hairStyle === 'spiky') {
    hairFront = `<path d="M56 80 L50 56 L72 62 L84 36 L100 54 L118 34 L128 62 L150 54 L144 82 C132 62, 68 62, 56 80 Z" fill="${cfg.hairColor}"/>`;
  } else if (cfg.hairStyle === 'bob') {
    hairBack = `<path d="M50 84 C50 42, 150 42, 150 84 L152 134 C140 138, 132 134, 128 122 L72 122 C68 134, 60 138, 48 134 Z" fill="${cfg.hairColor}"/>`;
    hairFront = `<path d="M54 78 C60 48, 140 48, 146 78 C124 68, 76 68, 54 78 Z" fill="${cfg.hairColor}"/>`;
  } else {
    hairFront = `<path d="M54 72 C62 42, 138 42, 146 72 Z" fill="#0F172A"/><path d="M54 70 H156 C158 76, 148 80, 136 78 H54 Z" fill="#10B981"/>`;
  }

  let eyesAndBrows = '';
  if (cfg.expression === 'wink') {
    eyesAndBrows = `
      <ellipse cx="83" cy="96" rx="5.5" ry="6" fill="#0F172A"/>
      <circle cx="84.5" cy="94" r="1.8" fill="#FFFFFF"/>
      <path d="M109 96 Q117 91 125 96" stroke="#0F172A" stroke-width="3.2" stroke-linecap="round" fill="none"/>
      <path d="M74 84 Q83 80 91 84" stroke="${cfg.hairColor}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <path d="M109 84 Q117 80 126 84" stroke="${cfg.hairColor}" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  } else {
    eyesAndBrows = `
      <ellipse cx="83" cy="96" rx="5.5" ry="6" fill="#0F172A"/>
      <ellipse cx="117" cy="96" rx="5.5" ry="6" fill="#0F172A"/>
      <circle cx="84.5" cy="94" r="1.8" fill="#FFFFFF"/>
      <circle cx="118.5" cy="94" r="1.8" fill="#FFFFFF"/>
      <path d="M74 84 Q83 80 92 84" stroke="${cfg.hairColor}" stroke-width="2.8" stroke-linecap="round" fill="none"/>
      <path d="M108 84 Q117 80 126 84" stroke="${cfg.hairColor}" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  }

  let mouth = '';
  if (cfg.expression === 'smile') {
    mouth = `<path d="M87 118 Q100 129 113 118 Z" fill="#FFFFFF" stroke="#7C2D12" stroke-width="1.6"/>`;
  } else if (cfg.expression === 'cool') {
    mouth = `<path d="M90 120 Q103 123 114 116" stroke="#7C2D12" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
  } else {
    mouth = `<path d="M88 118 Q100 127 112 118" stroke="#7C2D12" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  }

  let accessorySvg = '';
  if (cfg.accessory === 'headset') {
    accessorySvg = `
      <path d="M48 96 C48 42, 152 42, 152 96" stroke="#34D399" stroke-width="6" fill="none" stroke-linecap="round"/>
      <rect x="42" y="84" width="14" height="30" rx="7" fill="#0F172A" stroke="#34D399" stroke-width="2"/>
      <rect x="144" y="84" width="14" height="30" rx="7" fill="#0F172A" stroke="#34D399" stroke-width="2"/>
      <path d="M48 112 Q64 126 84 124" stroke="#94A3B8" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <circle cx="85" cy="124" r="3" fill="#34D399"/>`;
  } else if (cfg.accessory === 'glasses') {
    accessorySvg = `
      <rect x="69" y="87" width="26" height="17" rx="5" fill="rgba(56,189,248,0.22)" stroke="#0F172A" stroke-width="2.8"/>
      <rect x="105" y="87" width="26" height="17" rx="5" fill="rgba(56,189,248,0.22)" stroke="#0F172A" stroke-width="2.8"/>
      <line x1="95" y1="94" x2="105" y2="94" stroke="#0F172A" stroke-width="2.8"/>`;
  } else if (cfg.accessory === 'crown') {
    accessorySvg = `<path d="M72 52 L80 30 L100 44 L120 30 L128 52 Z" fill="#FBBF24" stroke="#B45309" stroke-width="2.2" stroke-linejoin="round"/>`;
  } else if (cfg.accessory === 'earring') {
    accessorySvg = `<circle cx="56" cy="111" r="4" fill="#FBBF24" stroke="#B45309" stroke-width="1.5"/>`;
  }

  let outfitAccent = '';
  if (cfg.outfitStyle === 'hoodie') {
    outfitAccent = `<path d="M74 146 Q100 162 126 146" stroke="rgba(255,255,255,0.45)" stroke-width="3" fill="none"/><line x1="88" y1="154" x2="88" y2="178" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/><line x1="112" y1="154" x2="112" y2="178" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round"/>`;
  } else if (cfg.outfitStyle === 'blazer') {
    outfitAccent = `<path d="M80 144 L100 176 L120 144 Z" fill="#F8FAFC"/><path d="M97 148 L103 148 L101 172 L99 172 Z" fill="#F59E0B"/>`;
  } else if (cfg.outfitStyle === 'jersey') {
    outfitAccent = `<path d="M76 144 Q100 164 124 144" stroke="#FDE68A" stroke-width="4" fill="none"/><text x="100" y="182" text-anchor="middle" font-family="monospace" font-size="18" font-weight="800" fill="rgba(255,255,255,0.85)">01</text>`;
  } else {
    outfitAccent = `<path d="M78 144 L96 196 M122 144 L104 196" stroke="rgba(255,255,255,0.35)" stroke-width="2.5"/>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="200" height="200" rx="36" fill="url(#bgGrad)"/>
    <circle cx="100" cy="86" r="64" fill="rgba(255,255,255,0.06)"/>
    ${hairBack}
    <path d="M40 200 C42 154, 68 142, 100 142 C132 142, 158 154, 160 200 Z" fill="${cfg.outfitColor}"/>
    ${outfitAccent}
    <rect x="87" y="122" width="26" height="28" rx="10" fill="${neckShade}"/>
    <circle cx="57" cy="100" r="8.5" fill="${neckShade}"/>
    <circle cx="143" cy="100" r="8.5" fill="${neckShade}"/>
    <rect x="59" y="54" width="82" height="86" rx="40" fill="${cfg.skinTone}"/>
    <ellipse cx="75" cy="109" rx="7" ry="4" fill="rgba(244,63,94,0.18)"/>
    <ellipse cx="125" cy="109" rx="7" ry="4" fill="rgba(244,63,94,0.18)"/>
    <path d="M100 96 L97 108 Q100 111 104 108" stroke="${neckShade}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    ${eyesAndBrows}
    ${mouth}
    ${hairFront}
    ${accessorySvg}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
