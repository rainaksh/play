import React, { useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crown,
  Flame,
  Flower2,
  Gamepad2,
  Globe,
  Palette,
  QrCode,
  ShieldCheck,
  Sparkles,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { ServerUserRecord, UserProfile } from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { RGN_LOGO_URL, resolvePlayerAvatar, xpForNextLevel } from '../services/storage';
import { soundEngine } from '../utils/sound';
import classicAvatarImg from '../assets/images/avatar_user_profile_1793639705543.webp';
import type { ArenaGameTab } from './GamingArena';

interface EditProfileViewProps {
  user: UserProfile;
  coinsBalance: number;
  profileMeta: {
    bio: string;
    city: string;
    coverGradient: string;
  };
  playerToken: string | null;
  onApplyServerUser: (serverUser: ServerUserRecord, token?: string) => void;
  onUpdateLocalProfileMeta: (meta: { bio: string; city: string; coverGradient: string }) => void;
  onNotify: (
    title: string,
    message: string,
    type: 'game' | 'reward' | 'social' | 'security' | 'campaign',
    opts?: { silent?: boolean }
  ) => void;
  onOpenProfileEditor: () => void;
  onNavigateTab: (tab: string, arenaSubTab?: ArenaGameTab) => void;
  onBack: () => void;
}

type ActiveRowModal =
  | 'avatar'
  | 'nickname'
  | 'userid'
  | 'qr'
  | 'gender'
  | 'birthday'
  | 'region'
  | 'signature'
  | 'pricetag'
  | 'title'
  | 'badge'
  | 'level'
  | null;

interface RegionOption {
  id: string;
  label: string;
  flagColors: [string, string, string];
}

const REGION_OPTIONS: RegionOption[] = [
  { id: 'India', label: 'India', flagColors: ['#FF9933', '#FFFFFF', '#138808'] },
  { id: 'United Kingdom', label: 'United Kingdom', flagColors: ['#012169', '#FFFFFF', '#C8102E'] },
  { id: 'Canada', label: 'Canada', flagColors: ['#FF0000', '#FFFFFF', '#FF0000'] },
  { id: 'UAE', label: 'UAE', flagColors: ['#00732F', '#FFFFFF', '#FF0000'] },
  { id: 'Singapore', label: 'Singapore', flagColors: ['#EF3340', '#FFFFFF', '#EF3340'] },
  { id: 'Japan', label: 'Japan', flagColors: ['#FFFFFF', '#BC002D', '#FFFFFF'] },
  { id: 'Australia', label: 'Australia', flagColors: ['#00008B', '#FFFFFF', '#FF0000'] },
  { id: 'Germany', label: 'Germany', flagColors: ['#111827', '#DD0000', '#FFCE00'] },
];

const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];

const TITLE_OPTIONS = [
  'None',
  'IOIS Strategist',
  'KBC Hotseat Star',
  'Trivia Champion',
  'Arena Commander',
  'Quiz Prodigy',
];

const BADGE_OPTIONS = [
  { id: 'None', label: 'None', desc: 'Hide profile badge' },
  { id: 'Verified Player', label: 'Verified Player', desc: 'Official verified IOIS ID holder' },
  { id: 'KBC Contender', label: 'KBC Contender', desc: 'Hotseat quiz challenger emblem' },
  { id: 'Streak Master', label: 'Streak Master', desc: 'Consecutive match win streak' },
  { id: 'Gold Arena', label: 'Gold Arena', desc: 'Ranked competitive arena badge' },
  { id: 'Squad Captain', label: 'Squad Captain', desc: 'Custom room & squad leader' },
];

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function buildPresetPortraitDataUrl(opts: {
  bg: string;
  hair: string;
  skin: string;
  shirt: string;
  style: 'beard_boy' | 'wavy_girl' | 'twintail_girl' | 'blond_girl';
}): string {
  const { bg, hair, skin, shirt, style } = opts;
  let hairSvg = '';
  if (style === 'beard_boy') {
    hairSvg = `
      <path d="M54 78 C54 44,146 44,146 78 C142 58,124 52,100 54 C76 52,58 58,54 78Z" fill="${hair}"/>
      <path d="M72 110 C76 134,124 134,128 110 C122 126,78 126,72 110Z" fill="${hair}" opacity="0.72"/>
    `;
  } else if (style === 'wavy_girl') {
    hairSvg = `
      <path d="M40 94 C38 40,162 40,160 94 C166 142,150 166,136 164 L64 164 C50 166,34 142,40 94Z" fill="${hair}"/>
      <path d="M58 76 C68 48,132 48,142 76 C126 60,112 66,100 58 C88 66,74 60,58 76Z" fill="${hair}"/>
    `;
  } else if (style === 'twintail_girl') {
    hairSvg = `
      <path d="M36 96 C26 118,30 146,44 156 C52 142,52 116,52 96Z" fill="${hair}"/>
      <path d="M164 96 C174 118,170 146,156 156 C148 142,148 116,148 96Z" fill="${hair}"/>
      <circle cx="48" cy="96" r="6" fill="#FF6B8B"/>
      <circle cx="152" cy="96" r="6" fill="#FF6B8B"/>
      <path d="M54 78 C56 44,144 44,146 78 C130 62,114 66,100 56 C86 66,70 62,54 78Z" fill="${hair}"/>
    `;
  } else {
    hairSvg = `
      <path d="M44 92 C42 42,158 42,156 92 C160 138,146 160,134 158 L66 158 C54 160,40 138,44 92Z" fill="${hair}"/>
      <path d="M58 74 C70 48,130 48,142 74 C122 58,78 58,58 74Z" fill="${hair}"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="100" fill="${bg}"/>
    <path d="M48 192 C52 150,74 138,100 138 C126 138,148 150,152 192Z" fill="${shirt}"/>
    <rect x="88" y="118" width="24" height="28" rx="10" fill="${skin}"/>
    <ellipse cx="100" cy="94" rx="34" ry="40" fill="${skin}"/>
    ${hairSvg}
    <circle cx="85" cy="92" r="4.2" fill="#1E293B"/>
    <circle cx="115" cy="92" r="4.2" fill="#1E293B"/>
    <circle cx="86.5" cy="90.5" r="1.4" fill="#FFFFFF"/>
    <circle cx="116.5" cy="90.5" r="1.4" fill="#FFFFFF"/>
    <path d="M90 112 Q100 119 110 112" stroke="#C96F63" stroke-width="3" stroke-linecap="round" fill="none"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const PRESET_AVATAR_CAROUSEL = [
  {
    id: 'preset_casual_male',
    label: 'Calm Explorer',
    url: buildPresetPortraitDataUrl({
      bg: '#CBEFFC',
      hair: '#6D4C3D',
      skin: '#F7C9A9',
      shirt: '#90A88C',
      style: 'beard_boy',
    }),
  },
  {
    id: 'preset_rose_female',
    label: 'Studio Rose',
    url: buildPresetPortraitDataUrl({
      bg: '#F898BC',
      hair: '#5B2C2E',
      skin: '#FDE0CE',
      shirt: '#E23B58',
      style: 'wavy_girl',
    }),
  },
  {
    id: 'preset_sky_twintail',
    label: 'Sky Spark',
    url: buildPresetPortraitDataUrl({
      bg: '#79D6F9',
      hair: '#6B4226',
      skin: '#FCE2D2',
      shirt: '#FF708D',
      style: 'twintail_girl',
    }),
  },
  {
    id: 'preset_classic_male',
    label: 'Arena Pro',
    url: classicAvatarImg,
  },
  {
    id: 'preset_sunny_female',
    label: 'Sunny Star',
    url: buildPresetPortraitDataUrl({
      bg: '#FDE0C6',
      hair: '#F7DF8D',
      skin: '#FDE6D8',
      shirt: '#F39C6B',
      style: 'blond_girl',
    }),
  },
];

function parseIsoBirthday(iso?: string): { day: number; month: number; year: number } {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) {
    const [yStr, mStr, dStr] = iso.trim().split('-');
    const year = Math.min(2016, Math.max(1955, Number(yStr) || 2002));
    const month = Math.min(12, Math.max(1, Number(mStr) || 6));
    const maxDay = new Date(year, month, 0).getDate();
    const day = Math.min(maxDay, Math.max(1, Number(dStr) || 15));
    return { day, month, year };
  }
  return { day: 15, month: 6, year: 2002 };
}

function formatBirthdayIso(day: number, month: number, year: number): string {
  const maxDay = new Date(year, month, 0).getDate();
  const safeDay = Math.min(maxDay, Math.max(1, day));
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}

function formatBirthdayDisplayDmy(iso: string): string {
  const { day, month, year } = parseIsoBirthday(iso);
  return `${String(day).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

interface BirthdayWheelPickerProps {
  valueIso: string;
  onChangeIso: (nextIso: string) => void;
}

const BirthdayWheelPicker: React.FC<BirthdayWheelPickerProps> = ({ valueIso, onChangeIso }) => {
  const { day, month, year } = useMemo(() => parseIsoBirthday(valueIso), [valueIso]);
  const maxYear = new Date().getFullYear() - 10;
  const minYear = 1955;
  const daysInMonth = new Date(year, month, 0).getDate();

  const updateParts = (nextDay: number, nextMonth: number, nextYear: number) => {
    const clampedYear = Math.min(maxYear, Math.max(minYear, nextYear));
    const clampedMonth = Math.min(12, Math.max(1, nextMonth));
    const maxD = new Date(clampedYear, clampedMonth, 0).getDate();
    const clampedDay = Math.min(maxD, Math.max(1, nextDay));
    soundEngine.playClick();
    onChangeIso(formatBirthdayIso(clampedDay, clampedMonth, clampedYear));
  };

  const dayOffsets = [-3, -2, -1, 0, 1, 2, 3];
  const monthOffsets = [-3, -2, -1, 0, 1, 2, 3];
  const yearOffsets = [-3, -2, -1, 0, 1, 2, 3];

  const getRowOpacityClass = (offset: number) => {
    const abs = Math.abs(offset);
    if (abs === 0) return 'text-[17px] font-bold text-slate-900 dark:text-white opacity-100';
    if (abs === 1) return 'text-sm font-medium text-slate-400 dark:text-slate-500 opacity-90';
    if (abs === 2) return 'text-xs font-medium text-slate-300 dark:text-slate-600 opacity-85';
    return 'text-[10px] font-medium text-slate-200 dark:text-slate-700 opacity-75';
  };

  return (
    <div className="w-full select-none">
      {/* DD/MM/YYYY Readout + Hairline Divider */}
      <div className="text-center pb-3 mb-5 border-b border-slate-100 dark:border-slate-800">
        <span className="text-[19px] font-semibold tracking-wide text-slate-800 dark:text-slate-100 tabular-nums">
          {formatBirthdayDisplayDmy(valueIso)}
        </span>
      </div>

      {/* 3-Column Wheel Area with Center Selection Rules */}
      <div className="relative py-2">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-2 right-2 top-1/2 -translate-y-1/2 h-11 border-y border-slate-200 dark:border-slate-700"
        />

        <div className="grid grid-cols-3 gap-1 items-center text-center">
          {/* Day Column */}
          <div
            onWheel={(e) => {
              e.preventDefault();
              updateParts(day + (e.deltaY > 0 ? 1 : -1), month, year);
            }}
            className="flex flex-col items-center"
          >
            {dayOffsets.map((offset) => {
              const target = day + offset;
              const inRange = target >= 1 && target <= daysInMonth;
              return (
                <button
                  key={`d-${offset}`}
                  type="button"
                  disabled={!inRange}
                  onClick={() => inRange && updateParts(target, month, year)}
                  className={`w-full h-9 flex items-center justify-center transition-all tabular-nums ${getRowOpacityClass(
                    offset
                  )} ${inRange ? 'cursor-pointer hover:text-sky-500' : 'opacity-0 pointer-events-none'}`}
                >
                  {inRange ? String(target).padStart(2, '0') : ''}
                </button>
              );
            })}
          </div>

          {/* Month Column */}
          <div
            onWheel={(e) => {
              e.preventDefault();
              updateParts(day, month + (e.deltaY > 0 ? 1 : -1), year);
            }}
            className="flex flex-col items-center"
          >
            {monthOffsets.map((offset) => {
              const target = month + offset;
              const inRange = target >= 1 && target <= 12;
              return (
                <button
                  key={`m-${offset}`}
                  type="button"
                  disabled={!inRange}
                  onClick={() => inRange && updateParts(day, target, year)}
                  className={`w-full h-9 flex items-center justify-center transition-all truncate px-1 ${getRowOpacityClass(
                    offset
                  )} ${inRange ? 'cursor-pointer hover:text-sky-500' : 'opacity-0 pointer-events-none'}`}
                >
                  {inRange ? MONTH_NAMES[target - 1] : ''}
                </button>
              );
            })}
          </div>

          {/* Year Column */}
          <div
            onWheel={(e) => {
              e.preventDefault();
              updateParts(day, month, year + (e.deltaY > 0 ? 1 : -1));
            }}
            className="flex flex-col items-center"
          >
            {yearOffsets.map((offset) => {
              const target = year + offset;
              const inRange = target >= minYear && target <= maxYear;
              return (
                <button
                  key={`y-${offset}`}
                  type="button"
                  disabled={!inRange}
                  onClick={() => inRange && updateParts(day, month, target)}
                  className={`w-full h-9 flex items-center justify-center transition-all tabular-nums ${getRowOpacityClass(
                    offset
                  )} ${inRange ? 'cursor-pointer hover:text-sky-500' : 'opacity-0 pointer-events-none'}`}
                >
                  {inRange ? target : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

function resolveRegionColors(regionLabel: string): [string, string, string] {
  const lower = regionLabel.toLowerCase();
  const match = REGION_OPTIONS.find(
    (r) => lower.includes(r.label.toLowerCase()) || lower.includes(r.id.toLowerCase())
  );
  return match ? match.flagColors : ['#FF9933', '#FFFFFF', '#138808'];
}

function buildQrMatrix(seedText: string, size = 15): boolean[][] {
  const matrix: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        if (r0 + r < size && c0 + c < size) {
          matrix[r0 + r][c0 + c] = border || center;
        }
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= size - 6;
      const inBottomLeft = r >= size - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17 + 7) & 0xff;
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (Math.abs(hash) % 10) < 5;
    }
  }
  return matrix;
}

export const EditProfileView: React.FC<EditProfileViewProps> = ({
  user,
  coinsBalance,
  profileMeta,
  playerToken,
  onApplyServerUser,
  onUpdateLocalProfileMeta,
  onNotify,
  onOpenProfileEditor,
  onNavigateTab,
  onBack,
}) => {
  const [activeRowModal, setActiveRowModal] = useState<ActiveRowModal>(null);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Modal draft states
  const [nicknameDraft, setNicknameDraft] = useState(user.name);
  const [avatarUrlDraft, setAvatarUrlDraft] = useState(user.avatarUrl || '');
  const [birthdayDraft, setBirthdayDraft] = useState(user.birthday || '2002-06-15');
  const [regionDraft, setRegionDraft] = useState(profileMeta.city?.trim() || 'India');
  const [signatureDraft, setSignatureDraft] = useState(profileMeta.bio || '');
  const [freeFireDraft, setFreeFireDraft] = useState(user.freeFireUid || '');
  const [bgmiDraft, setBgmiDraft] = useState(user.pubgBgmiId || '');

  // 2-Step "Welcome to IOIS Play" Personal Profile Setup Wizard
  const [showQuickSetupWizard, setShowQuickSetupWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2>(1);
  const [wizardBirthday, setWizardBirthday] = useState(user.birthday || '2002-06-15');
  const [wizardAvatarUrl, setWizardAvatarUrl] = useState(
    user.avatarUrl || PRESET_AVATAR_CAROUSEL[2].url
  );
  const [wizardNickname, setWizardNickname] = useState(user.name);
  const [wizardGender, setWizardGender] = useState<'Female' | 'Male'>(
    user.gender === 'Female' ? 'Female' : 'Male'
  );
  const [wizardRegion, setWizardRegion] = useState(profileMeta.city?.trim() || 'India');
  const [wizardRegionDropdownOpen, setWizardRegionDropdownOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const wizardFileInputRef = useRef<HTMLInputElement | null>(null);

  const displayRegion = profileMeta.city?.trim() || 'India';
  const displayGender = user.gender?.trim() || 'Male';
  const displayBirthday = user.birthday ? user.birthday.replace(/-/g, '/') : 'Set Birthday';
  const displayTitle = user.equippedTitle?.trim() || 'None';
  const displayBadge = user.equippedBadge?.trim() || '';
  const priceTagFlowers = Math.max(0, Number(user.charmPoints || 0));
  const xpProgress = xpForNextLevel(user.xp).progressPct;
  const regionColors = resolveRegionColors(displayRegion);
  const wizardRegionColors = resolveRegionColors(wizardRegion);

  const openQuickSetupWizard = (startStep: 1 | 2 = 1) => {
    soundEngine.playClick();
    setWizardBirthday(user.birthday || '2002-06-15');
    setWizardAvatarUrl(user.avatarUrl || PRESET_AVATAR_CAROUSEL[2].url);
    setWizardNickname(user.name);
    setWizardGender(user.gender === 'Female' ? 'Female' : 'Male');
    setWizardRegion(profileMeta.city?.trim() || 'India');
    setWizardRegionDropdownOpen(false);
    setWizardStep(startStep);
    setShowQuickSetupWizard(true);
  };

  const qrMatrix = useMemo(
    () => buildQrMatrix(`${user.shortUserId}:${user.fixedGamingId}:${user.name}`),
    [user.shortUserId, user.fixedGamingId, user.name]
  );

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  const copyText = (val: string, key: string) => {
    void navigator.clipboard.writeText(val);
    setCopiedKey(key);
    soundEngine.playClick();
    showToast(`Copied ${val}`);
    window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
  };

  const persistPatch = async (patch: {
    name?: string;
    avatarUrl?: string;
    bio?: string;
    city?: string;
    gender?: string;
    birthday?: string;
    equippedTitle?: string;
    equippedBadge?: string;
    freeFireUid?: string;
    pubgBgmiId?: string;
  }) => {
    setSaving(true);
    try {
      if (playerToken) {
        const res = await LiveApi.updateMyProfile(playerToken, patch);
        onApplyServerUser(res.user);
      } else {
        const res = await LiveApi.updateUserProfile(user.id, patch);
        onApplyServerUser(res.user);
      }

      if (patch.bio !== undefined || patch.city !== undefined) {
        onUpdateLocalProfileMeta({
          bio: patch.bio ?? profileMeta.bio,
          city: patch.city ?? profileMeta.city,
          coverGradient: profileMeta.coverGradient,
        });
      }

      if (auth.currentUser && auth.currentUser.uid === user.id && auth.currentUser.emailVerified) {
        const fsPatch: Record<string, string> = {};
        if (patch.name) fsPatch.displayName = patch.name;
        if (patch.avatarUrl && patch.avatarUrl.length <= 500) {
          fsPatch.avatarUrl = patch.avatarUrl;
        }
        if (patch.bio !== undefined) fsPatch.bio = patch.bio;
        if (patch.city !== undefined) fsPatch.city = patch.city;
        if (Object.keys(fsPatch).length > 0) {
          void FirestoreService.updateUserProfileFields(auth.currentUser.uid, fsPatch).catch(
            () => {}
          );
        }
      }

      soundEngine.playChime();
      showToast('Profile saved cleanly!');
      onNotify('Profile Updated', 'Your Edit Profile changes are synced.', 'security', {
        silent: true,
      });
      setActiveRowModal(null);
      setShowQuickSetupWizard(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save change right now.');
    } finally {
      setSaving(false);
    }
  };

  const compressAvatarFile = (file: File, onReady: (compressedDataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 128, 128);
        onReady(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressAvatarFile(file, (compressed) => {
      setAvatarError(false);
      void persistPatch({ avatarUrl: compressed });
    });
  };

  const handleWizardPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    compressAvatarFile(file, (compressed) => {
      soundEngine.playClick();
      setAvatarError(false);
      setWizardAvatarUrl(compressed);
    });
  };

  const carouselAvatars = useMemo(() => {
    const matchesPreset = PRESET_AVATAR_CAROUSEL.some((p) => p.url === wizardAvatarUrl);
    if (matchesPreset || !wizardAvatarUrl) {
      return PRESET_AVATAR_CAROUSEL;
    }
    return [
      PRESET_AVATAR_CAROUSEL[0],
      PRESET_AVATAR_CAROUSEL[1],
      { id: 'custom_upload', label: 'Your Photo', url: wizardAvatarUrl },
      PRESET_AVATAR_CAROUSEL[3],
      PRESET_AVATAR_CAROUSEL[4],
    ];
  }, [wizardAvatarUrl]);

  const orderedCarouselAvatars = useMemo(() => {
    const idx = carouselAvatars.findIndex((p) => p.url === wizardAvatarUrl);
    const activeIdx = idx >= 0 ? idx : 2;
    const len = carouselAvatars.length;
    return [-2, -1, 0, 1, 2].map((offset) => {
      const targetIdx = (activeIdx + offset + len) % len;
      return { item: carouselAvatars[targetIdx], offset };
    });
  }, [carouselAvatars, wizardAvatarUrl]);

  return (
    <div className="relative w-full max-w-2xl mx-auto rounded-[28px] overflow-hidden bg-[#F4F6FA] dark:bg-slate-950 shadow-2xl border border-slate-200/80 dark:border-slate-800 my-1">
      {/* Inline Status Toast */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-32 left-3 right-3 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 z-[60] mx-auto w-fit max-w-[calc(100vw-1.5rem)] px-4 py-2 rounded-2xl bg-slate-900/95 text-white text-xs font-bold shadow-lg border border-white/15 text-center"
        >
          {toastMsg}
        </div>
      )}

      {/* Top Navigation Bar (Screenshot-Matched: Clean Back Arrow + "Edit Profile" + Quick Setup CTA) */}
      <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 px-3 sm:px-4 h-14 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onBack();
            }}
            aria-label="Back to Profile Dashboard"
            className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
            Edit Profile
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {saving && (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Saving...
            </span>
          )}
          <button
            type="button"
            onClick={() => openQuickSetupWizard(1)}
            className="btn-3d btn-3d-sky px-3 py-1.5 rounded-full bg-gradient-to-b from-[#33E1FF] to-[#12C2F4] text-white text-xs font-extrabold inline-flex items-center gap-1"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Quick Setup</span>
          </button>
        </div>
      </header>

      {/* Main Grouped Rows matching Screenshot */}
      <div className="py-2.5 space-y-2.5">
        {/* Quick Personal Profile Setup Banner */}
        <div className="mx-3 p-3.5 rounded-2xl bg-gradient-to-r from-sky-50 via-cyan-50 to-white dark:from-sky-950/60 dark:via-slate-900 dark:to-slate-900 border border-sky-200/80 dark:border-sky-800/70 shadow-sm flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#12C2F4] shrink-0" />
              <span>Personal Profile Setup</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
              Birthday wheel, avatar carousel, nickname, gender &amp; region
            </p>
          </div>
          <button
            type="button"
            onClick={() => openQuickSetupWizard(1)}
            className="btn-3d btn-3d-sky shrink-0 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#33E1FF] to-[#12C2F4] text-white text-xs font-extrabold"
          >
            Open Setup
          </button>
        </div>

        {/* Group 1: Avatar · Nickname · User ID · QR Code Contact Card */}
        <div className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {/* Avatar Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setAvatarUrlDraft(user.avatarUrl || '');
              setActiveRowModal('avatar');
            }}
            className="w-full min-h-[60px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Avatar</span>
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 rounded-full overflow-hidden bg-slate-950 border border-amber-400/80 flex items-center justify-center">
                <img
                  src={!avatarError ? resolvePlayerAvatar(user.avatarUrl) : RGN_LOGO_URL}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="sync"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover object-center"
                />
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* Nickname Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setNicknameDraft(user.name);
              setActiveRowModal('nickname');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Nickname</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[190px]">
                {user.name}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>

          {/* User ID Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('userid');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">User ID</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {user.shortUserId}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>

          {/* QR Code Contact Card Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('qr');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">
              QR Code Contact Card
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <QrCode className="w-4 h-4 text-slate-700 dark:text-slate-300" />
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>

        {/* Group 2: Gender · Birthday · Region · Signature */}
        <div className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {/* Gender Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('gender');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Gender</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm text-slate-500 dark:text-slate-400">{displayGender}</span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* Birthday Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setBirthdayDraft(user.birthday || '');
              setActiveRowModal('birthday');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Birthday</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {displayBirthday}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* Region Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setRegionDraft(displayRegion);
              setActiveRowModal('region');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Region</span>
            <div className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className="w-5 h-3.5 rounded-[2px] overflow-hidden border border-slate-200 dark:border-slate-700 flex flex-col shrink-0"
              >
                <span className="flex-1" style={{ backgroundColor: regionColors[0] }} />
                <span className="flex-1" style={{ backgroundColor: regionColors[1] }} />
                <span className="flex-1" style={{ backgroundColor: regionColors[2] }} />
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                {displayRegion}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>

          {/* Signature Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSignatureDraft(profileMeta.bio || '');
              setActiveRowModal('signature');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Signature</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[190px]">
                {profileMeta.bio?.trim() || ''}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>
        </div>

        {/* Group 3: Price Tag · Title · Badge · Level */}
        <div className="bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {/* Price Tag Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('pricetag');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Price Tag</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                {priceTagFlowers} Flowers
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>

          {/* Title Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('title');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Title</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[170px]">
                {displayTitle}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>

          {/* Badge Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('badge');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Badge</span>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 truncate max-w-[170px]">
                {displayBadge}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </button>

          {/* Level Row */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveRowModal('level');
            }}
            className="w-full min-h-[54px] px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
          >
            <span className="text-sm font-medium text-slate-900 dark:text-white">Level</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                Lv.{user.level}
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </div>
          </button>
        </div>
      </div>

      {/* ====================================================================
          INTERACTIVE EDIT SHEETS FOR EVERY PROFILE ROW
          ==================================================================== */}
      {activeRowModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full max-h-[86dvh] overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col">
            {/* Sheet Header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/70 shrink-0">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {activeRowModal === 'avatar' && 'Update Avatar'}
                {activeRowModal === 'nickname' && 'Edit Nickname'}
                {activeRowModal === 'userid' && 'Verified Player IDs'}
                {activeRowModal === 'qr' && 'QR Code Contact Card'}
                {activeRowModal === 'gender' && 'Select Gender'}
                {activeRowModal === 'birthday' && 'Edit Birthday'}
                {activeRowModal === 'region' && 'Select Region'}
                {activeRowModal === 'signature' && 'Edit Signature'}
                {activeRowModal === 'pricetag' && 'Player Price Tag'}
                {activeRowModal === 'title' && 'Choose Profile Title'}
                {activeRowModal === 'badge' && 'Choose Profile Badge'}
                {activeRowModal === 'level' && `Level Lv.${user.level} Progress`}
              </h2>
              <button
                type="button"
                onClick={() => setActiveRowModal(null)}
                aria-label="Close dialog"
                className="w-8 h-8 rounded-full bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sheet Content */}
            <div className="p-5 overflow-y-auto space-y-4">
              {activeRowModal === 'avatar' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={resolvePlayerAvatar(user.avatarUrl)}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border-2 border-amber-400 bg-slate-950 shrink-0"
                    />
                    <div className="space-y-2 flex-1 min-w-0">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload Photo from Device</span>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => {
                          setAvatarError(false);
                          void persistPatch({ avatarUrl: RGN_LOGO_URL });
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <img
                          src={RGN_LOGO_URL}
                          alt="RGN Logo"
                          className="w-4 h-4 rounded-full object-cover"
                        />
                        <span>Use Default RGN Logo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRowModal(null);
                          onOpenProfileEditor();
                        }}
                        className="w-full min-h-[42px] px-3 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-2"
                      >
                        <Palette className="w-4 h-4" />
                        <span>Open Avatar Studio &amp; Frames</span>
                      </button>
                    </div>
                  </div>

                  {/* Quick Avatar Carousel Presets */}
                  <div className="pt-1">
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-2">
                      Or tap a quick character avatar
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {PRESET_AVATAR_CAROUSEL.map((preset) => {
                        const isCurr = user.avatarUrl === preset.url;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={saving}
                            onClick={() => {
                              setAvatarError(false);
                              void persistPatch({ avatarUrl: preset.url });
                            }}
                            title={preset.label}
                            className={`aspect-square rounded-full overflow-hidden border-2 transition-transform hover:scale-105 ${
                              isCurr
                                ? 'border-[#22CAF8] ring-2 ring-[#22CAF8]/40 scale-105'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <img
                              src={preset.url}
                              alt={preset.label}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!avatarUrlDraft.trim()) return;
                      void persistPatch({ avatarUrl: avatarUrlDraft.trim() });
                    }}
                    className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800"
                  >
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                      Or paste HTTPS avatar image URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={avatarUrlDraft}
                        onChange={(e) => setAvatarUrlDraft(e.target.value)}
                        placeholder="https://..."
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {activeRowModal === 'nickname' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!nicknameDraft.trim()) return;
                    void persistPatch({ name: nicknameDraft.trim() });
                  }}
                  className="space-y-3"
                >
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Display Nickname
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={nicknameDraft}
                    onChange={(e) => setNicknameDraft(e.target.value)}
                    placeholder="Enter your player nickname"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
                  >
                    {saving ? 'Saving...' : 'Save Nickname'}
                  </button>
                </form>
              )}

              {activeRowModal === 'userid' && (
                <div className="space-y-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Your IOIS IDs are permanently bound to your account for rooms, rankings, and
                    cloud sync.
                  </p>
                  {[
                    { label: 'User ID', val: user.shortUserId, key: 'uid' },
                    { label: 'Room ID', val: user.fixedRoomId, key: 'room' },
                    { label: 'Gaming ID', val: user.fixedGamingId, key: 'game' },
                  ].map((row) => (
                    <div
                      key={row.key}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-[11px] font-semibold text-slate-400">{row.label}</div>
                        <div className="text-sm font-mono font-bold text-slate-900 dark:text-white">
                          {row.val}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(row.val, row.key)}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                      >
                        {copiedKey === row.key ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>Copy</span>
                      </button>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void persistPatch({
                        freeFireUid: freeFireDraft.trim(),
                        pubgBgmiId: bgmiDraft.trim(),
                      });
                    }}
                    className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Linked Arena Game Tags (Optional)
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={freeFireDraft}
                        onChange={(e) => setFreeFireDraft(e.target.value)}
                        placeholder="Free Fire UID"
                        className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                      />
                      <input
                        type="text"
                        value={bgmiDraft}
                        onChange={(e) => setBgmiDraft(e.target.value)}
                        placeholder="BGMI ID"
                        className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      Save Game Tags
                    </button>
                  </form>
                </div>
              )}

              {activeRowModal === 'qr' && (
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="w-full p-5 rounded-2xl bg-gradient-to-b from-sky-50 to-white dark:from-slate-800 dark:to-slate-900 border border-sky-100 dark:border-slate-700 flex flex-col items-center gap-3">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={resolvePlayerAvatar(user.avatarUrl)}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-sky-400"
                      />
                      <div className="text-left">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {user.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          ID:{user.shortUserId}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-white shadow-md border border-slate-200">
                      <svg
                        viewBox={`0 0 ${qrMatrix.length} ${qrMatrix.length}`}
                        className="w-40 h-40"
                        aria-label={`QR Contact Card for ${user.shortUserId}`}
                      >
                        <rect width={qrMatrix.length} height={qrMatrix.length} fill="#FFFFFF" />
                        {qrMatrix.map((row, r) =>
                          row.map((filled, c) =>
                            filled ? (
                              <rect
                                key={`${r}-${c}`}
                                x={c}
                                y={r}
                                width={1}
                                height={1}
                                fill="#0F172A"
                              />
                            ) : null
                          )
                        )}
                      </svg>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Share your IOIS QR Contact Card so friends can add ID{' '}
                      <strong>{user.shortUserId}</strong> instantly.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 w-full">
                    <button
                      type="button"
                      onClick={() => copyText(user.shortUserId, 'qr_id')}
                      className="min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy User ID</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        copyText(
                          `${window.location.origin}/?add=${encodeURIComponent(user.shortUserId)}`,
                          'qr_link'
                        )
                      }
                      className="min-h-[44px] rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Copy Invite Link</span>
                    </button>
                  </div>
                </div>
              )}

              {activeRowModal === 'gender' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    {(['Female', 'Male'] as const).map((option) => {
                      const selected = displayGender === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          disabled={saving}
                          onClick={() => void persistPatch({ gender: option })}
                          className={`min-h-[54px] px-3 rounded-full flex items-center gap-2.5 text-sm font-bold transition-all border ${
                            selected
                              ? option === 'Female'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-600 dark:text-rose-300 shadow-sm'
                                : 'bg-sky-50 dark:bg-sky-950/50 border-[#22CAF8] text-sky-600 dark:text-sky-300 shadow-sm'
                              : 'bg-[#F2F3F7] dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                          }`}
                        >
                          <span className="w-9 h-9 rounded-full bg-white dark:bg-slate-700 flex items-center justify-center shrink-0 shadow-xs">
                            <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                              <circle cx="18" cy="14" r="5.5" fill={selected ? (option === 'Female' ? '#F43F5E' : '#0EA5E9') : '#B8C0CC'} />
                              <path
                                d={
                                  option === 'Female'
                                    ? 'M10 29 C11 22,25 22,26 29Z M11 16 C11 8,25 8,25 16 C23 11,13 11,11 16Z'
                                    : 'M9 29 C10 21,26 21,27 29Z M12 13 C13 8,23 8,24 13Z'
                                }
                                fill={selected ? (option === 'Female' ? '#F43F5E' : '#0EA5E9') : '#B8C0CC'}
                              />
                            </svg>
                          </span>
                          <span>{option}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                    {GENDER_OPTIONS.filter((opt) => opt !== 'Male' && opt !== 'Female').map(
                      (option) => {
                        const selected = displayGender === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            disabled={saving}
                            onClick={() => void persistPatch({ gender: option })}
                            className={`w-full min-h-[44px] px-4 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors ${
                              selected
                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span>{option}</span>
                            {selected && <Check className="w-4 h-4 text-emerald-600" />}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              )}

              {activeRowModal === 'birthday' && (
                <div className="space-y-5">
                  <BirthdayWheelPicker
                    valueIso={birthdayDraft || '2002-06-15'}
                    onChangeIso={(nextIso) => setBirthdayDraft(nextIso)}
                  />
                  <p className="text-center text-xs text-slate-400 dark:text-slate-500">
                    *Your birthday won&apos;t be shown publicly
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void persistPatch({ birthday: birthdayDraft || '2002-06-15' })
                    }
                    className="btn-3d btn-3d-sky w-full min-h-[48px] rounded-full bg-gradient-to-b from-[#33E1FF] to-[#12C2F4] text-white font-bold text-sm"
                  >
                    {saving ? 'Saving...' : 'Save Birthday'}
                  </button>
                </div>
              )}

              {activeRowModal === 'region' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {REGION_OPTIONS.map((reg) => {
                      const active = displayRegion.toLowerCase() === reg.label.toLowerCase();
                      return (
                        <button
                          key={reg.id}
                          type="button"
                          disabled={saving}
                          onClick={() => void persistPatch({ city: reg.label })}
                          className={`min-h-[44px] px-3 rounded-xl border flex items-center gap-2 text-xs font-bold text-left transition-colors ${
                            active
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="w-5 h-3.5 rounded-[2px] overflow-hidden border border-slate-200 flex flex-col shrink-0">
                            <span className="flex-1" style={{ backgroundColor: reg.flagColors[0] }} />
                            <span className="flex-1" style={{ backgroundColor: reg.flagColors[1] }} />
                            <span className="flex-1" style={{ backgroundColor: reg.flagColors[2] }} />
                          </span>
                          <span className="truncate">{reg.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!regionDraft.trim()) return;
                      void persistPatch({ city: regionDraft.trim() });
                    }}
                    className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2"
                  >
                    <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                      <Globe className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Or enter your City / Region</span>
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={60}
                        value={regionDraft}
                        onChange={(e) => setRegionDraft(e.target.value)}
                        placeholder="e.g. Mumbai, India"
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {activeRowModal === 'signature' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void persistPatch({ bio: signatureDraft.trim() });
                  }}
                  className="space-y-3"
                >
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                    Profile Signature
                  </label>
                  <textarea
                    rows={3}
                    maxLength={140}
                    value={signatureDraft}
                    onChange={(e) => setSignatureDraft(e.target.value)}
                    placeholder="Write your gaming status or quote..."
                    className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm"
                  >
                    {saving ? 'Saving...' : 'Save Signature'}
                  </button>
                </form>
              )}

              {activeRowModal === 'pricetag' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50 dark:from-rose-950/40 dark:to-amber-950/40 border border-rose-200/80 dark:border-rose-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-rose-500 text-white flex items-center justify-center shadow-sm">
                        <Flower2 className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          Current Price Tag Value
                        </div>
                        <div className="text-lg font-black text-slate-900 dark:text-white tabular-nums">
                          {priceTagFlowers} Flowers
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] font-semibold text-slate-400">Coins</div>
                      <div className="text-sm font-mono font-bold text-amber-600 tabular-nums">
                        {coinsBalance.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Every gift received and game match charm boosts your Flower Price Tag across
                    IOIS rankings and profile cards.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRowModal(null);
                      onNavigateTab('arena', 'kbc');
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Gamepad2 className="w-4 h-4" />
                    <span>Play Arena to Earn Charms &amp; Flowers</span>
                  </button>
                </div>
              )}

              {activeRowModal === 'title' && (
                <div className="space-y-2">
                  {Array.from(
                    new Set([...TITLE_OPTIONS, ...(user.equippedTitle ? [user.equippedTitle] : [])])
                  ).map((titleOpt) => {
                    const selected = displayTitle === titleOpt;
                    return (
                      <button
                        key={titleOpt}
                        type="button"
                        disabled={saving}
                        onClick={() => void persistPatch({ equippedTitle: titleOpt })}
                        className={`w-full min-h-[48px] px-4 rounded-xl border flex items-center justify-between text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Crown className="w-4 h-4 text-amber-500" />
                          <span>{titleOpt}</span>
                        </span>
                        {selected && <Check className="w-4 h-4 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeRowModal === 'badge' && (
                <div className="space-y-2">
                  {BADGE_OPTIONS.map((b) => {
                    const selected = (displayBadge || 'None') === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        disabled={saving}
                        onClick={() => void persistPatch({ equippedBadge: b.id })}
                        className={`w-full min-h-[52px] px-4 py-2.5 rounded-xl border flex items-center justify-between text-left transition-colors ${
                          selected
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center shrink-0">
                            {b.id === 'Verified Player' ? (
                              <ShieldCheck className="w-4 h-4 text-emerald-600" />
                            ) : b.id === 'Streak Master' ? (
                              <Flame className="w-4 h-4 text-orange-500" />
                            ) : b.id === 'KBC Contender' ? (
                              <Trophy className="w-4 h-4 text-amber-600" />
                            ) : (
                              <Award className="w-4 h-4" />
                            )}
                          </span>
                          <div>
                            <div className="text-xs font-bold">{b.label}</div>
                            <div className="text-[11px] text-slate-400">{b.desc}</div>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {activeRowModal === 'level' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FF7A45] to-[#FF5A36] text-white flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold opacity-85">Current Arena Level</div>
                      <div className="text-2xl font-black">Lv.{user.level}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold opacity-85">Tier</div>
                      <div className="text-sm font-extrabold">{user.tier}</div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                      <span>Progress to Lv.{user.level + 1}</span>
                      <span className="font-mono text-emerald-600 tabular-nums">{xpProgress}%</span>
                    </div>
                    <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-sky-500 rounded-full transition-all"
                        style={{ width: `${xpProgress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Total XP: {user.xp.toLocaleString()}</span>
                      <span>
                        Wins: {user.gamesWon}/{user.gamesPlayed}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveRowModal(null);
                      onNavigateTab('arena', 'kbc');
                    }}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Earn XP in कौन बनेगा RGN CHAMPION 🏆</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          2-STEP "WELCOME TO IOIS PLAY" PERSONAL PROFILE SETUP WIZARD
          ==================================================================== */}
      {showQuickSetupWizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card relative bg-white dark:bg-slate-950 rounded-[28px] max-w-md w-full min-h-[580px] max-h-[92dvh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800 px-6 py-7 flex flex-col justify-between">
            {/* Top Navigation: Step-back or Close */}
            <div className="flex items-center justify-between mb-2">
              {wizardStep === 2 ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setWizardStep(1);
                  }}
                  aria-label="Back to birthday step"
                  className="w-9 h-9 -ml-2 rounded-full flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              ) : (
                <span className="text-[11px] font-bold text-slate-400">Step 1 of 2</span>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowQuickSetupWizard(false);
                }}
                aria-label="Close setup wizard"
                className="w-9 h-9 -mr-2 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {wizardStep === 1 ? (
              /* STEP 1: Enter Birthday (3-Column Day/Month/Year Wheel + Next) */
              <div className="flex-1 flex flex-col items-center justify-between py-3">
                <div className="text-center space-y-2">
                  <h2 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Welcome to RGN
                  </h2>
                  <p className="text-sm text-slate-400 dark:text-slate-400">
                    Enter your birthday
                  </p>
                </div>

                <div className="w-full my-5">
                  <BirthdayWheelPicker
                    valueIso={wizardBirthday}
                    onChangeIso={(nextIso) => setWizardBirthday(nextIso)}
                  />
                </div>

                <div className="w-full flex flex-col items-center gap-4 pt-2">
                  <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
                    *Your birthday won&apos;t be shown publicly
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setWizardStep(2);
                    }}
                    className="btn-3d btn-3d-sky w-full max-w-[270px] min-h-[50px] rounded-full bg-gradient-to-b from-[#33E1FF] to-[#12C2F4] text-white text-base font-extrabold tracking-wide"
                  >
                    Next
                  </button>
                </div>
              </div>
            ) : (
              /* STEP 2: 5-Avatar Carousel + Nickname + Gender Pills + Flag Region + Save */
              <div className="flex-1 flex flex-col items-center justify-between py-1 space-y-5">
                <div className="text-center space-y-1.5">
                  <h2 className="text-[22px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Welcome to RGN
                  </h2>
                  <p className="text-xs text-slate-400 dark:text-slate-400">
                    Complete Personal Profile and Get to Know More Friends
                  </p>
                </div>

                {/* Hidden File Input for Camera Upload */}
                <input
                  ref={wizardFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleWizardPhotoUpload}
                  className="hidden"
                />

                {/* 5-Avatar Horizontal Carousel with Center Camera Badge */}
                <div className="w-full flex items-center justify-center gap-2 sm:gap-3 py-1 overflow-visible">
                  {orderedCarouselAvatars.map(({ item, offset }) => {
                    const abs = Math.abs(offset);
                    const isCenter = offset === 0;
                    const sizeClass =
                      abs === 0
                        ? 'w-20 h-20 ring-[3px] ring-[#36CCF8] shadow-lg z-10'
                        : abs === 1
                          ? 'w-14 h-14 ring-2 ring-white dark:ring-slate-800 shadow-sm opacity-95'
                          : 'w-11 h-11 opacity-40 scale-95';

                    return (
                      <div key={`${item.id}-${offset}`} className="relative shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setWizardAvatarUrl(item.url);
                          }}
                          title={item.label}
                          className={`rounded-full overflow-hidden transition-all duration-200 ${sizeClass}`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                        {isCenter && (
                          <button
                            type="button"
                            onClick={() => wizardFileInputRef.current?.click()}
                            aria-label="Upload custom profile photo"
                            className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white shadow-md flex items-center justify-center hover:scale-105 transition-transform"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Centered Nickname Field with Clear 'x' Button */}
                <div className="w-full max-w-[300px] relative border-b border-slate-200 dark:border-slate-800 pb-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={wizardNickname}
                    onChange={(e) => setWizardNickname(e.target.value)}
                    placeholder="Enter nickname"
                    aria-label="Nickname"
                    className="w-full bg-transparent text-center text-base font-bold text-slate-900 dark:text-white pr-8 pl-6 focus:outline-none"
                  />
                  {wizardNickname && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setWizardNickname('');
                      }}
                      aria-label="Clear nickname"
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-slate-300 dark:bg-slate-700 text-white flex items-center justify-center hover:bg-slate-400 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Female / Male Pill Selectors */}
                <div className="w-full space-y-2.5">
                  <div className="grid grid-cols-2 gap-3">
                    {(['Female', 'Male'] as const).map((genderOpt) => {
                      const active = wizardGender === genderOpt;
                      return (
                        <button
                          key={genderOpt}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setWizardGender(genderOpt);
                          }}
                          className={`min-h-[50px] px-2.5 rounded-full flex items-center gap-2 transition-all border ${
                            active
                              ? genderOpt === 'Female'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-400 text-rose-600 dark:text-rose-300 shadow-sm'
                                : 'bg-sky-50 dark:bg-sky-950/50 border-[#22CAF8] text-sky-600 dark:text-sky-300 shadow-sm'
                              : 'bg-[#F2F3F7] dark:bg-slate-800/80 border-transparent text-slate-400 dark:text-slate-400'
                          }`}
                        >
                          <span className="w-9 h-9 rounded-full bg-white dark:bg-slate-700 flex items-center justify-center shrink-0">
                            <svg viewBox="0 0 36 36" className="w-7 h-7" aria-hidden="true">
                              <circle
                                cx="18"
                                cy="14"
                                r="5.5"
                                fill={active ? (genderOpt === 'Female' ? '#F43F5E' : '#0EA5E9') : '#C0C6D2'}
                              />
                              <path
                                d={
                                  genderOpt === 'Female'
                                    ? 'M10 29 C11 22,25 22,26 29Z M11 16 C11 8,25 8,25 16 C23 11,13 11,11 16Z'
                                    : 'M9 29 C10 21,26 21,27 29Z M12 13 C13 8,23 8,24 13Z'
                                }
                                fill={active ? (genderOpt === 'Female' ? '#F43F5E' : '#0EA5E9') : '#C0C6D2'}
                              />
                            </svg>
                          </span>
                          <span className="flex-1 text-center pr-2 text-sm font-semibold">
                            {genderOpt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-center text-xs text-slate-400 dark:text-slate-500">
                    * Select your gender preference
                  </p>
                </div>

                {/* Inline Flag + Region Picker */}
                <div className="w-full flex flex-col items-center relative">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setWizardRegionDropdownOpen((prev) => !prev);
                    }}
                    className="px-4 py-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    <span
                      aria-hidden="true"
                      className="w-5 h-3.5 rounded-[2px] overflow-hidden border border-slate-200 flex flex-col shrink-0"
                    >
                      <span className="flex-1" style={{ backgroundColor: wizardRegionColors[0] }} />
                      <span className="flex-1" style={{ backgroundColor: wizardRegionColors[1] }} />
                      <span className="flex-1" style={{ backgroundColor: wizardRegionColors[2] }} />
                    </span>
                    <span>{wizardRegion}</span>
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  </button>

                  {wizardRegionDropdownOpen && (
                    <div className="mt-2 w-full p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 grid grid-cols-2 gap-1.5 shadow-lg">
                      {REGION_OPTIONS.map((reg) => {
                        const isSel = wizardRegion.toLowerCase() === reg.label.toLowerCase();
                        return (
                          <button
                            key={reg.id}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setWizardRegion(reg.label);
                              setWizardRegionDropdownOpen(false);
                            }}
                            className={`px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 text-left transition-colors ${
                              isSel
                                ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300'
                                : 'hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            <span className="w-4 h-3 rounded-[2px] overflow-hidden border border-slate-200 flex flex-col shrink-0">
                              <span className="flex-1" style={{ backgroundColor: reg.flagColors[0] }} />
                              <span className="flex-1" style={{ backgroundColor: reg.flagColors[1] }} />
                              <span className="flex-1" style={{ backgroundColor: reg.flagColors[2] }} />
                            </span>
                            <span className="truncate">{reg.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Save 3D Cyan Pill + Fill in Later */}
                <div className="w-full flex flex-col items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={saving || !wizardNickname.trim()}
                    onClick={() => {
                      const cleanNick = wizardNickname.trim() || user.name;
                      void persistPatch({
                        birthday: wizardBirthday,
                        avatarUrl: wizardAvatarUrl,
                        name: cleanNick,
                        gender: wizardGender,
                        city: wizardRegion.trim() || 'India',
                      });
                    }}
                    className="btn-3d btn-3d-sky w-full max-w-[270px] min-h-[50px] rounded-full bg-gradient-to-b from-[#33E1FF] to-[#12C2F4] text-white text-base font-extrabold tracking-wide disabled:opacity-50"
                  >
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowQuickSetupWizard(false);
                    }}
                    className="px-4 py-1.5 text-sm font-bold text-[#1CC8F8] hover:text-sky-600 transition-colors"
                  >
                    Fill in Later
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
