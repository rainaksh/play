import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronRight,
  Coins,
  Copy,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  Gamepad2,
  Gift,
  Globe,
  Heart,
  Hexagon,
  Image as ImageIcon,
  Layers,
  Lock,
  LogOut,
  MessageCircle,
  Palette,
  Plus,
  Puzzle,
  Ribbon,
  Send,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  FriendRecord,
  LiveWallpaperConfig,
  PrivacyPrefs,
  ServerUserRecord,
  UserProfile,
} from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { xpForNextLevel } from '../services/storage';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { soundEngine } from '../utils/sound';
import { VIRTUAL_GIFTS } from './GiftAndProfileModal';
import type { ArenaGameTab } from './GamingArena';
import type { AuthModalTab } from './AuthModal';

interface PlayerProfileDashboardProps {
  user: UserProfile;
  coinsBalance: number;
  profileMeta: {
    bio: string;
    city: string;
    coverGradient: string;
  };
  playerToken: string | null;
  isAdminAuthorized: boolean;
  friends: FriendRecord[];
  wallpapers: LiveWallpaperConfig[];
  activeWallpaper: LiveWallpaperConfig;
  onQuickSelectWallpaper: (wallpaperId: string) => void;
  onApplyServerUser: (serverUser: ServerUserRecord, token?: string) => void;
  onUpdateLocalProfileMeta: (meta: { bio: string; city: string; coverGradient: string }) => void;
  onNotify: (
    title: string,
    message: string,
    type: 'game' | 'reward' | 'social' | 'security' | 'campaign',
    opts?: { silent?: boolean }
  ) => void;
  onOpenProfileEditor: () => void;
  onOpenAuth: (initialTab?: AuthModalTab) => void;
  onOpenWallpaperStudio?: () => void;
  onNavigateTab: (tab: string, arenaSubTab?: ArenaGameTab) => void;
  onLogoutPlayer: () => Promise<void>;
  onOpenEditProfile?: () => void;
  onOpenGoldShop?: () => void;
  onClose?: () => void;
  isFullView?: boolean;
}

type DashboardSubModal =
  | 'moments'
  | 'gift_wall'
  | 'signature'
  | 'bff'
  | 'guard'
  | 'stats'
  | 'chat'
  | 'settings'
  | null;

type SettingsTab = 'profile' | 'privacy' | 'themes';

interface BffSlotConfig {
  id: 'bro_sis' | 'besties' | 'bro' | 'confidant';
  label: string;
  emblem: 'clover' | 'bow' | 'fist' | 'puzzle';
}

const BFF_SLOTS: BffSlotConfig[] = [
  { id: 'bro_sis', label: 'Bro and sis', emblem: 'clover' },
  { id: 'besties', label: 'Besties', emblem: 'bow' },
  { id: 'bro', label: 'Bro', emblem: 'fist' },
  { id: 'confidant', label: 'Confidant', emblem: 'puzzle' },
];

const FICTIONAL_SQUAD_CANDIDATES = [
  { id: 'sq_novapulse', name: 'NovaPulse', shortId: 'IOIS-4019' },
  { id: 'sq_voltstriker', name: 'VoltStriker', shortId: 'IOIS-7182' },
  { id: 'sq_pixelace', name: 'PixelAce', shortId: 'IOIS-5520' },
  { id: 'sq_echoknight', name: 'EchoKnight', shortId: 'IOIS-6308' },
  { id: 'sq_skydrift', name: 'SkyDrift', shortId: 'IOIS-8841' },
];

export const PlayerProfileDashboard: React.FC<PlayerProfileDashboardProps> = ({
  user,
  coinsBalance,
  profileMeta,
  playerToken,
  isAdminAuthorized,
  friends,
  wallpapers,
  activeWallpaper,
  onQuickSelectWallpaper,
  onApplyServerUser,
  onUpdateLocalProfileMeta,
  onNotify,
  onOpenProfileEditor,
  onOpenAuth,
  onOpenWallpaperStudio,
  onNavigateTab,
  onLogoutPlayer,
  onOpenEditProfile,
  onOpenGoldShop,
  onClose,
  isFullView = false,
}) => {
  const [subModal, setSubModal] = useState<DashboardSubModal>(null);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile');
  const [copiedId, setCopiedId] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Moments state
  const [moments, setMoments] = useState<Array<{ id: string; text: string; createdAt: string }>>([]);
  const [momentDraft, setMomentDraft] = useState('');

  // Gift Wall counts
  const [giftCounts, setGiftCounts] = useState<Record<string, number>>({
    gift_rose: 1,
    gift_crown: 0,
    gift_heart: 0,
    gift_rocket: 0,
    gift_ring_box: 0,
    gift_mic: 0,
  });

  // BFF Slot assignments
  const [bffAssignments, setBffAssignments] = useState<Record<string, string>>({});
  const [activeBffSlot, setActiveBffSlot] = useState<BffSlotConfig | null>(null);
  const [customBffName, setCustomBffName] = useState('');

  // Quick Chat state
  const [chatMessages, setChatMessages] = useState<
    Array<{ id: string; sender: string; text: string; time: string; self?: boolean }>
  >([
    {
      id: 'chat_welcome',
      sender: 'NovaPulse',
      text: 'Ready for कौन बनेगा IOIS CHAMPION 🏆 or Connect-4 match?',
      time: 'Now',
    },
  ]);
  const [chatInput, setChatInput] = useState('');

  // Signature & Edit Profile draft state
  const [signatureDraft, setSignatureDraft] = useState(profileMeta.bio || '');
  const [editName, setEditName] = useState(user.name);
  const [editCity, setEditCity] = useState(profileMeta.city || '');
  const [editBio, setEditBio] = useState(profileMeta.bio || '');
  const [editAvatarUrl, setEditAvatarUrl] = useState(user.avatarUrl || '');
  const [editFreeFire, setEditFreeFire] = useState(user.freeFireUid || '');
  const [editBgmi, setEditBgmi] = useState(user.pubgBgmiId || '');
  const [editWePlay, setEditWePlay] = useState(user.wePlayId || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Privacy toggles
  const [privacyDraft, setPrivacyDraft] = useState<PrivacyPrefs>(
    user.privacyPrefs || {
      showCity: true,
      showBio: true,
      showRoomId: false,
      showGamingStats: true,
    }
  );
  const [privacySaving, setPrivacySaving] = useState(false);

  useEffect(() => {
    setAvatarError(false);
    setEditName(user.name);
    setEditAvatarUrl(user.avatarUrl || '');
    setEditFreeFire(user.freeFireUid || '');
    setEditBgmi(user.pubgBgmiId || '');
    setEditWePlay(user.wePlayId || '');
    setPrivacyDraft(
      user.privacyPrefs || {
        showCity: true,
        showBio: true,
        showRoomId: false,
        showGamingStats: true,
      }
    );
  }, [
    user.id,
    user.name,
    user.avatarUrl,
    user.freeFireUid,
    user.pubgBgmiId,
    user.wePlayId,
    user.privacyPrefs,
  ]);

  useEffect(() => {
    setEditCity(profileMeta.city || '');
    setEditBio(profileMeta.bio || '');
    setSignatureDraft(profileMeta.bio || '');
  }, [profileMeta.city, profileMeta.bio]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  const handleCopyPlayerId = () => {
    void navigator.clipboard.writeText(user.shortUserId);
    setCopiedId(true);
    soundEngine.playClick();
    showToast(`Copied ID: ${user.shortUserId}`);
    window.setTimeout(() => setCopiedId(false), 1600);
  };

  const persistProfilePatch = async (patch: {
    name?: string;
    city?: string;
    bio?: string;
    avatarUrl?: string;
    freeFireUid?: string;
    pubgBgmiId?: string;
    wePlayId?: string;
  }) => {
    setSavingProfile(true);
    try {
      if (playerToken) {
        const res = await LiveApi.updateMyProfile(playerToken, patch);
        onApplyServerUser(res.user);
      } else {
        const res = await LiveApi.updateUserProfile(user.id, patch);
        onApplyServerUser(res.user);
      }
      onUpdateLocalProfileMeta({
        bio: patch.bio ?? profileMeta.bio,
        city: patch.city ?? profileMeta.city,
        coverGradient: profileMeta.coverGradient,
      });
      if (auth.currentUser && auth.currentUser.uid === user.id && auth.currentUser.emailVerified) {
        void FirestoreService.updateUserProfileFields(auth.currentUser.uid, {
          ...(patch.name ? { displayName: patch.name } : {}),
          ...(patch.avatarUrl ? { avatarUrl: patch.avatarUrl } : {}),
          ...(patch.bio !== undefined ? { bio: patch.bio } : {}),
          ...(patch.city !== undefined ? { city: patch.city } : {}),
        }).catch(() => {});
      }
      soundEngine.playChime();
      showToast('Profile synced cleanly!');
      onNotify('Profile Updated', 'Your dashboard changes were saved.', 'security', {
        silent: true,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile right now.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveSignature = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistProfilePatch({ bio: signatureDraft.trim() });
    setSubModal(null);
  };

  const handleSaveFullProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    await persistProfilePatch({
      name: editName.trim(),
      city: editCity.trim(),
      bio: editBio.trim(),
      avatarUrl: editAvatarUrl.trim() || undefined,
      freeFireUid: editFreeFire.trim(),
      pubgBgmiId: editBgmi.trim(),
      wePlayId: editWePlay.trim(),
    });
    setSubModal(null);
  };

  const handleTogglePrivacy = async (key: keyof PrivacyPrefs) => {
    const nextPrefs: PrivacyPrefs = {
      ...privacyDraft,
      [key]: !privacyDraft[key],
    };
    setPrivacyDraft(nextPrefs);
    setPrivacySaving(true);
    try {
      const res = await LiveApi.updateMyPrivacy(playerToken, nextPrefs);
      onApplyServerUser(res.user);
      soundEngine.playClick();
      showToast('Guard & privacy updated!');
    } catch (err) {
      setPrivacyDraft(privacyDraft);
      showToast(err instanceof Error ? err.message : 'Unable to update privacy.');
    } finally {
      setPrivacySaving(false);
    }
  };

  const handleAddMoment = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = momentDraft.trim();
    if (!clean) return;
    soundEngine.playChime();
    setMoments((prev) => [
      { id: `mom_${Date.now()}`, text: clean, createdAt: 'Just now' },
      ...prev,
    ]);
    setMomentDraft('');
    showToast('Moment posted to your profile!');
  };

  const handleSendQuickChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    soundEngine.playClick();
    setChatMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}`,
        sender: user.name,
        text: clean,
        time: 'Just now',
        self: true,
      },
    ]);
    setChatInput('');
  };

  const handleSendGiftWallItem = (giftId: string, giftName: string) => {
    soundEngine.playCashSound();
    setGiftCounts((prev) => ({ ...prev, [giftId]: (prev[giftId] || 0) + 1 }));
    showToast(`Added ${giftName} to your Gift Wall!`);
  };

  const handleAssignBff = (slotId: string, partnerName: string) => {
    const clean = partnerName.trim();
    if (!clean) return;
    soundEngine.playChime();
    setBffAssignments((prev) => ({ ...prev, [slotId]: clean }));
    setCustomBffName('');
    setActiveBffSlot(null);
    showToast(`Linked ${clean} to your BFF badge!`);
  };

  const totalGifts = Object.values(giftCounts).reduce((acc, v) => acc + v, 0);
  const xpProgress = xpForNextLevel(user.xp).progressPct;
  const showAdminEntry = Boolean(isAdminAuthorized && user.role === 'admin');
  const displayCity = profileMeta.city?.trim() || 'India';
  const isVerifiedAccount =
    user.approvalStatus === 'approved' || user.kycStatus === 'verified' || user.role === 'admin';

  const renderBffEmblem = (emblem: BffSlotConfig['emblem']) => {
    switch (emblem) {
      case 'clover':
        return <Sparkles className="w-3 h-3 text-white drop-shadow-xs" />;
      case 'bow':
        return <Ribbon className="w-3 h-3 text-white drop-shadow-xs" />;
      case 'fist':
        return <Users className="w-3 h-3 text-white drop-shadow-xs" />;
      case 'puzzle':
        return <Puzzle className="w-3 h-3 text-white drop-shadow-xs" />;
    }
  };

  return (
    <div
      id="me-profile-section"
      className={`relative w-full max-w-2xl mx-auto rounded-[28px] overflow-hidden bg-white dark:bg-slate-900 shadow-2xl border border-slate-200/80 dark:border-slate-800 ${
        isFullView ? 'my-1' : ''
      }`}
    >
      {/* Inline Status Toast */}
      {toastMsg && (
        <div
          role="status"
          className="absolute top-14 left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 rounded-full bg-slate-900/90 text-white text-xs font-bold shadow-lg border border-white/15 whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}

      {/* 1. Top Sky-Blue Studio Portrait Backdrop (Screenshot-Matched) */}
      <div className="relative h-64 sm:h-72 bg-gradient-to-b from-[#66CFF9] via-[#83DCFD] to-[#A6EAFF] overflow-hidden flex flex-col items-center justify-end">
        {/* Soft atmospheric studio sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,255,255,0.45),transparent_65%)]"
        />

        {/* Top Bar Controls: Back Arrow Left · Switch Studio + Settings Hexagon Right */}
        <div className="absolute top-3.5 inset-x-3.5 z-20 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              if (onClose) {
                onClose();
              } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            aria-label={onClose ? 'Back to Home Games' : 'Scroll to Top'}
            className="w-9 h-9 rounded-full bg-slate-900/18 hover:bg-slate-900/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors shadow-xs"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenProfileEditor();
              }}
              aria-label="Customize Avatar & Profile Card"
              title="Customize Avatar Studio"
              className="w-9 h-9 rounded-full bg-slate-900/18 hover:bg-slate-900/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors shadow-xs"
            >
              <Layers className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSettingsTab('profile');
                setSubModal('settings');
              }}
              aria-label="Dashboard Settings"
              title="Edit Profile, Privacy & Themes"
              className="w-9 h-9 rounded-full bg-slate-900/18 hover:bg-slate-900/30 text-white backdrop-blur-sm flex items-center justify-center transition-colors shadow-xs"
            >
              <Hexagon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Centered Player Portrait Stage */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenProfileEditor();
          }}
          aria-label="Edit Player Avatar"
          className="group relative z-10 flex flex-col items-center justify-end h-56 sm:h-64 w-56 sm:w-64 focus-visible:outline-none"
        >
          {!avatarError && user.avatarUrl ? (
            <div className="relative mb-5 flex items-center justify-center">
              <div
                className={`w-40 h-40 sm:w-44 sm:h-44 rounded-full overflow-hidden border-4 border-white/85 shadow-xl bg-white ${getAvatarFrameClass(
                  user.avatarFrame
                )}`}
              >
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 select-none"
                />
              </div>
            </div>
          ) : (
            <svg
              viewBox="0 0 220 230"
              className="w-48 h-52 sm:w-52 sm:h-56 drop-shadow-md select-none"
              aria-hidden="true"
            >
              {/* Crisp Studio Bust Illustration */}
              <path d="M40 230 C45 178, 75 162, 110 162 C145 162, 175 178, 180 230 Z" fill="#4B5563" />
              <path d="M84 164 L110 198 L136 164 Z" fill="#1F2937" />
              <rect x="93" y="132" width="34" height="38" rx="14" fill="#F2B892" />
              <ellipse cx="64" cy="96" rx="10" ry="16" fill="#E8A981" />
              <ellipse cx="156" cy="96" rx="10" ry="16" fill="#E8A981" />
              <path
                d="M66 86 C66 44, 154 44, 154 86 C154 128, 136 148, 110 148 C84 148, 66 128, 66 86 Z"
                fill="#FAD2B4"
              />
              <path
                d="M60 80 C58 32, 92 14, 122 18 C154 22, 162 50, 156 82 C150 56, 134 46, 108 46 C84 46, 68 58, 60 80 Z"
                fill="#4A3222"
              />
              <path d="M76 74 Q88 68 98 74" stroke="#2D1E14" strokeWidth="4" fill="none" strokeLinecap="round" />
              <path d="M122 74 Q132 68 144 74" stroke="#2D1E14" strokeWidth="4" fill="none" strokeLinecap="round" />
              <circle cx="88" cy="88" r="7" fill="#FFFFFF" />
              <circle cx="132" cy="88" r="7" fill="#FFFFFF" />
              <circle cx="88" cy="88" r="4" fill="#4A2D18" />
              <circle cx="132" cy="88" r="4" fill="#4A2D18" />
              <path d="M104 114 Q110 118 116 114" stroke="#D18E68" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <path d="M98 128 Q110 133 122 128" stroke="#C57D59" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </svg>
          )}
          <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-7 px-3 py-1 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">
            Change Avatar
          </span>
        </button>
      </div>

      {/* 2. Curved White/Dark Content Sheet */}
      <div className="relative -mt-6 rounded-t-[28px] bg-white dark:bg-slate-900 px-5 pt-5 pb-6 space-y-4">
        {/* Player Name + Level + Charm + Region Header */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                {user.name}
              </h2>
              {isVerifiedAccount && (
                <ShieldCheck
                  className="w-4 h-4 text-emerald-500 shrink-0"
                  aria-label="Verified IOIS Player"
                />
              )}
            </div>

            {showAdminEntry && (
              <button
                type="button"
                onClick={() => onNavigateTab('admin')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold shrink-0"
              >
                <Shield className="w-3 h-3" />
                <span>Admin</span>
              </button>
            )}
          </div>

          {/* Badges Row + Region Flag Right */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span
                title={`Gender: ${user.gender || 'Male'}`}
                className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-black ${
                  user.gender === 'Female'
                    ? 'bg-pink-50 dark:bg-pink-950 text-pink-500'
                    : user.gender === 'Non-binary'
                    ? 'bg-purple-50 dark:bg-purple-950 text-purple-500'
                    : 'bg-sky-50 dark:bg-sky-950 text-sky-500'
                }`}
              >
                {user.gender === 'Female' ? '♀' : user.gender === 'Non-binary' ? '⚧' : '♂'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FF7A45] to-[#FF5A36] text-white text-[11px] font-extrabold leading-none shadow-xs">
                Lv.{user.level}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-300 text-[11px] font-extrabold leading-none tabular-nums">
                {user.charmPoints}
              </span>
              <button
                type="button"
                onClick={() => onOpenGoldShop?.()}
                title="Open Gold Shop"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 border border-amber-200/80 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-[11px] font-mono font-bold tabular-nums"
              >
                <Coins className="w-3 h-3 text-amber-500" />
                <span>{coinsBalance.toLocaleString()}</span>
                {onOpenGoldShop && <Plus className="w-2.5 h-2.5 text-amber-600" />}
              </button>
              {user.equippedTitle && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 text-[10px] font-extrabold leading-none">
                  {user.equippedTitle}
                </span>
              )}
              {user.equippedBadge && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold leading-none">
                  {user.equippedBadge}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (onOpenEditProfile) {
                  onOpenEditProfile();
                } else {
                  setSettingsTab('profile');
                  setSubModal('settings');
                }
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span className="truncate max-w-[130px]">{displayCity}</span>
            </button>
          </div>

          {/* Copyable ID Row */}
          <div className="flex items-center gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={handleCopyPlayerId}
              className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-400 dark:text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
            >
              <span>ID:{user.shortUserId}</span>
              {copiedId ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <span className="text-[11px] font-mono text-slate-300 dark:text-slate-600">·</span>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-400">
              {user.fixedGamingId}
            </span>
          </div>
        </div>

        {/* Moments & Gift Wall Navigation Rows */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('moments');
            }}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-1 transition-colors"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Moments
              </span>
              <span className="text-xs font-mono font-bold text-slate-400 tabular-nums">
                {moments.length}
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('gift_wall');
            }}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-1 transition-colors"
          >
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Gift Wall
              </span>
              {totalGifts > 0 && (
                <span className="text-xs font-mono font-bold text-rose-500 tabular-nums">
                  {totalGifts}
                </span>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
          </button>
        </div>

        {/* Signature Block (Tap to edit) */}
        <div className="pt-1 space-y-1.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Signature
            </h3>
            <button
              type="button"
              onClick={() => {
                setSignatureDraft(profileMeta.bio || '');
                setSubModal('signature');
              }}
              aria-label="Edit Signature"
              className="text-xs font-semibold text-slate-400 hover:text-emerald-600 inline-flex items-center gap-1"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setSignatureDraft(profileMeta.bio || '');
              setSubModal('signature');
            }}
            className="w-full text-left text-xs sm:text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            {profileMeta.bio?.trim() || 'This player says nothing yet! Tap to add signature.'}
          </button>
        </div>

        {/* BFF 4-Card Golden Row (Screenshot-Matched: Bro and sis · Besties · Bro · Confidant) */}
        <div className="pt-1 space-y-2.5">
          <button
            type="button"
            onClick={() => {
              setActiveBffSlot(null);
              setSubModal('bff');
            }}
            className="w-full flex items-center justify-between text-left"
          >
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              BFF
            </h3>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
          </button>

          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {BFF_SLOTS.map((slot) => {
              const boundPartner = bffAssignments[slot.id];
              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveBffSlot(slot);
                    setSubModal('bff');
                  }}
                  className="group relative rounded-xl border border-[#F2CE6D] bg-gradient-to-b from-[#FFF6D6] via-[#FFEBB2] to-[#FCE094] pt-0 pb-2.5 px-1 flex flex-col items-center justify-between min-h-[104px] sm:min-h-[114px] shadow-xs hover:-translate-y-0.5 transition-transform overflow-hidden"
                >
                  {/* Top center golden notched tab with white icon */}
                  <div className="w-9 h-4 rounded-b-md bg-gradient-to-b from-[#F9CA5A] to-[#EFB63B] flex items-center justify-center shadow-2xs">
                    {renderBffEmblem(slot.emblem)}
                  </div>

                  <span className="text-[11px] sm:text-xs font-extrabold text-[#B5811C] text-center leading-tight mt-1 px-0.5 line-clamp-2">
                    {slot.label}
                  </span>

                  {boundPartner ? (
                    <span className="mt-1 px-1.5 py-0.5 rounded-full bg-amber-600 text-white text-[10px] font-extrabold truncate max-w-full">
                      {boundPartner}
                    </span>
                  ) : (
                    <span className="mt-1 w-7 h-7 rounded-full bg-[#DFBE73]/85 group-hover:bg-[#CFA74D] text-white flex items-center justify-center shadow-inner transition-colors">
                      <Plus className="w-4 h-4 stroke-[2.6]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Guard & Stats Rows */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('guard');
            }}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-1 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Guard
              </span>
              {isVerifiedAccount && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                  Verified Shield
                </span>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('stats');
            }}
            className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-1 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Stats
              </span>
              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {user.gamesWon}W / {user.gamesPlayed}M
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600" />
          </button>
        </div>

        {/* Bottom Dual Pill CTA Buttons (Send Gift · Chat — Exact Screenshot Colors) */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('gift_wall');
            }}
            className="min-h-[48px] rounded-full bg-gradient-to-r from-[#FF7A9C] to-[#FF5683] hover:brightness-105 active:translate-y-0.5 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-rose-500/25 transition-all"
          >
            <Gift className="w-4 h-4" />
            <span>Send Gift</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSubModal('chat');
            }}
            className="min-h-[48px] rounded-full bg-gradient-to-r from-[#4DC7FF] to-[#1DA3FF] hover:brightness-105 active:translate-y-0.5 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-sky-500/25 transition-all"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Chat</span>
          </button>
        </div>

        {/* Quick Play Shortcut when viewed right after login */}
        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => onNavigateTab('arena', 'kbc')}
            className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-extrabold hover:underline"
          >
            <Gamepad2 className="w-4 h-4" />
            <span>Launch कौन बनेगा IOIS CHAMPION 🏆</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (onOpenEditProfile) {
                onOpenEditProfile();
              } else {
                setSettingsTab('profile');
                setSubModal('settings');
              }
            }}
            className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 font-bold hover:text-emerald-600 dark:hover:text-emerald-400"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* ====================================================================
          INTERACTIVE SUB-MODALS FOR EVERY DASHBOARD ROW & BUTTON
          ==================================================================== */}
      {subModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[86dvh] overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col">
            {/* Sub-modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/70 shrink-0">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                {subModal === 'moments' && 'Player Moments'}
                {subModal === 'gift_wall' && 'Gift Wall & Send Gift'}
                {subModal === 'signature' && 'Edit Signature'}
                {subModal === 'bff' &&
                  (activeBffSlot ? `Assign ${activeBffSlot.label}` : 'BFF Relationship Slots')}
                {subModal === 'guard' && 'Profile Guard & Privacy'}
                {subModal === 'stats' && 'Gaming Arena Stats'}
                {subModal === 'chat' && 'Squad & Player Chat'}
                {subModal === 'settings' && 'Account & Dashboard Settings'}
              </h3>
              <button
                type="button"
                onClick={() => setSubModal(null)}
                aria-label="Close"
                className="p-1.5 rounded-full bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-200 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Sub-modal Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-sm">
              {subModal === 'moments' && (
                <>
                  <form onSubmit={handleAddMoment} className="space-y-2.5">
                    <textarea
                      rows={3}
                      value={momentDraft}
                      onChange={(e) => setMomentDraft(e.target.value)}
                      placeholder="Share a gaming victory, KBC streak, or thought..."
                      className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs sm:text-sm"
                    />
                    <button
                      type="submit"
                      className="w-full min-h-[42px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs"
                    >
                      Post Moment
                    </button>
                  </form>

                  {moments.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No moments posted yet. Share your first moment above!
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {moments.map((m) => (
                        <div
                          key={m.id}
                          className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                            <span>{user.name}</span>
                            <span>{m.createdAt}</span>
                          </div>
                          <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                            {m.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {subModal === 'gift_wall' && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {VIRTUAL_GIFTS.map((gift) => (
                    <div
                      key={gift.id}
                      className="p-3 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-slate-800/70 flex flex-col items-center text-center gap-1.5"
                    >
                      <span className="text-2xl">{gift.icon}</span>
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                        {gift.name}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        Wall Count: {giftCounts[gift.id] || 0}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSendGiftWallItem(gift.id, gift.name)}
                        className="mt-1 w-full py-1.5 rounded-xl bg-gradient-to-r from-[#FF7A9C] to-[#FF5683] text-white text-[11px] font-extrabold"
                      >
                        Send ({gift.costCoins}c)
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {subModal === 'signature' && (
                <form onSubmit={handleSaveSignature} className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Your Profile Signature
                  </label>
                  <textarea
                    rows={3}
                    maxLength={140}
                    value={signatureDraft}
                    onChange={(e) => setSignatureDraft(e.target.value)}
                    placeholder="Write your gaming motto..."
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs"
                  >
                    {savingProfile ? 'Saving...' : 'Save Signature'}
                  </button>
                </form>
              )}

              {subModal === 'bff' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-4 gap-2">
                    {BFF_SLOTS.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveBffSlot(s)}
                        className={`p-2 rounded-xl border text-center text-[11px] font-extrabold ${
                          activeBffSlot?.id === s.id
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div>{s.label}</div>
                        <div className="text-[10px] font-normal text-amber-600 truncate">
                          {bffAssignments[s.id] || 'Empty'}
                        </div>
                      </button>
                    ))}
                  </div>

                  {activeBffSlot && (
                    <div className="space-y-3">
                      <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        Pick an IOIS friend or enter a handle for{' '}
                        <strong>{activeBffSlot.label}</strong>:
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={customBffName}
                          onChange={(e) => setCustomBffName(e.target.value)}
                          placeholder="Enter partner handle or ID..."
                          className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAssignBff(activeBffSlot.id, customBffName)}
                          className="px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold"
                        >
                          Link
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {[
                          ...friends.map((f) => ({
                            id: f.id,
                            name: f.name,
                            shortId: f.shortUserId,
                          })),
                          ...FICTIONAL_SQUAD_CANDIDATES,
                        ].map((cand) => (
                          <button
                            key={cand.id}
                            type="button"
                            onClick={() => handleAssignBff(activeBffSlot.id, cand.name)}
                            className="w-full p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-left"
                          >
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {cand.name}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {cand.shortId}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {subModal === 'guard' && (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl bg-slate-900 text-white space-y-1">
                    <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      <span>Verified Player Protection</span>
                    </div>
                    <p className="text-[11px] text-slate-300">
                      ID <strong>{user.shortUserId}</strong> and Gaming Tag{' '}
                      <strong>{user.fixedGamingId}</strong> are locked to your account.
                    </p>
                  </div>

                  {[
                    { key: 'showCity' as const, label: 'Show Region / City Publicly' },
                    { key: 'showBio' as const, label: 'Show Signature Publicly' },
                    { key: 'showGamingStats' as const, label: 'Show Level & Match Wins' },
                  ].map((item) => {
                    const enabled = privacyDraft[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={privacySaving}
                        onClick={() => void handleTogglePrivacy(item.key)}
                        className="w-full p-3 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-left"
                      >
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {item.label}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1 ${
                            enabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {enabled ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {enabled ? 'Visible' : 'Hidden'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {subModal === 'stats' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                    {[
                      { label: 'Coins', val: coinsBalance.toLocaleString(), icon: Coins },
                      { label: 'Level', val: `Lv.${user.level}`, icon: Crown },
                      { label: 'Matches', val: String(user.gamesPlayed), icon: Gamepad2 },
                      { label: 'Wins', val: String(user.gamesWon), icon: Trophy },
                    ].map((stat) => {
                      const SIcon = stat.icon;
                      return (
                        <div
                          key={stat.label}
                          className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1"
                        >
                          <SIcon className="w-4 h-4 text-emerald-500 mx-auto" />
                          <div className="text-sm font-black font-mono text-slate-900 dark:text-white tabular-nums">
                            {stat.val}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase">
                            {stat.label}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>XP Progress to Lv.{user.level + 1}</span>
                      <span className="font-mono text-emerald-600">{xpProgress}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-sky-500 rounded-full"
                        style={{ width: `${xpProgress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Win Streak: {user.winStreak}</span>
                      <span>Best Streak: {user.bestWinStreak}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSubModal(null);
                      onNavigateTab('arena', 'kbc');
                    }}
                    className="w-full min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2"
                  >
                    <Award className="w-4 h-4" />
                    <span>Play Now to Boost Stats</span>
                  </button>
                </div>
              )}

              {subModal === 'chat' && (
                <div className="flex flex-col h-[320px] gap-3">
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {chatMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`p-2.5 rounded-2xl max-w-[85%] text-xs ${
                          msg.self
                            ? 'ml-auto bg-sky-500 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <div className="font-bold text-[10px] opacity-80 mb-0.5">
                          {msg.sender} · {msg.time}
                        </div>
                        <div>{msg.text}</div>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleSendQuickChat} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Write a message to squad..."
                      className="flex-1 min-h-[42px] px-3.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      aria-label="Send message"
                      className="w-10 h-10 rounded-full bg-sky-500 hover:bg-sky-400 text-white flex items-center justify-center shrink-0"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              )}

              {subModal === 'settings' && (
                <div className="space-y-4">
                  <div className="iois-tab-strip-light">
                    {[
                      { id: 'profile', label: 'Edit Profile' },
                      { id: 'privacy', label: 'Privacy' },
                      { id: 'themes', label: 'Themes' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSettingsTab(tab.id as SettingsTab)}
                        className={`iois-tab-btn flex-1 ${
                          settingsTab === tab.id
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {settingsTab === 'profile' && (
                    <form onSubmit={handleSaveFullProfile} className="space-y-3">
                      {onOpenEditProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubModal(null);
                            onOpenEditProfile();
                          }}
                          className="w-full min-h-[42px] rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-extrabold text-xs flex items-center justify-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Open Full Edit Profile Screen (Gender, Birthday, QR, Title)</span>
                        </button>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                            Display Name
                          </label>
                          <input
                            type="text"
                            required
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                            Country / City
                          </label>
                          <input
                            type="text"
                            value={editCity}
                            onChange={(e) => setEditCity(e.target.value)}
                            placeholder="e.g. India"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Signature / Bio
                        </label>
                        <input
                          type="text"
                          value={editBio}
                          onChange={(e) => setEditBio(e.target.value)}
                          className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                          Avatar Image URL (HTTPS)
                        </label>
                        <input
                          type="url"
                          value={editAvatarUrl}
                          onChange={(e) => setEditAvatarUrl(e.target.value)}
                          placeholder="https://..."
                          className="w-full min-h-[42px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={editFreeFire}
                          onChange={(e) => setEditFreeFire(e.target.value)}
                          placeholder="FF UID"
                          className="min-h-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={editBgmi}
                          onChange={(e) => setEditBgmi(e.target.value)}
                          placeholder="BGMI ID"
                          className="min-h-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={editWePlay}
                          onChange={(e) => setEditWePlay(e.target.value)}
                          placeholder="IOIS Tag"
                          className="min-h-[40px] px-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-mono text-slate-900 dark:text-white"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="w-full min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs"
                      >
                        {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                      </button>
                    </form>
                  )}

                  {settingsTab === 'privacy' && (
                    <div className="space-y-2.5">
                      {[
                        { key: 'showCity' as const, label: 'Show City / Country' },
                        { key: 'showBio' as const, label: 'Show Signature' },
                        { key: 'showGamingStats' as const, label: 'Show Gaming Stats' },
                      ].map((item) => {
                        const enabled = privacyDraft[item.key];
                        return (
                          <button
                            key={item.key}
                            type="button"
                            disabled={privacySaving}
                            onClick={() => void handleTogglePrivacy(item.key)}
                            className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between text-left"
                          >
                            <span className="text-xs font-bold">{item.label}</span>
                            <span
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                enabled
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                              }`}
                            >
                              {enabled ? 'Visible' : 'Hidden'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {settingsTab === 'themes' && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {wallpapers.slice(0, 6).map((wp) => (
                          <button
                            key={wp.id}
                            type="button"
                            onClick={() => onQuickSelectWallpaper(wp.id)}
                            className={`p-2 rounded-xl border text-left ${
                              activeWallpaper.id === wp.id
                                ? 'border-emerald-500 ring-2 ring-emerald-400/30'
                                : 'border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <div
                              className="h-7 rounded-lg mb-1"
                              style={{
                                background: `linear-gradient(135deg, ${wp.skyTop}, ${wp.skyMiddle}, ${wp.skyBottom})`,
                              }}
                            />
                            <div className="text-[11px] font-bold truncate">{wp.name}</div>
                          </button>
                        ))}
                      </div>
                      {onOpenWallpaperStudio && (
                        <button
                          type="button"
                          onClick={() => {
                            setSubModal(null);
                            onOpenWallpaperStudio();
                          }}
                          className="w-full min-h-[42px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5"
                        >
                          <ImageIcon className="w-4 h-4" />
                          <span>Open Live Wallpaper Studio</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Password, Admin (RAINAKSH only) & Sign Out Footer */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubModal(null);
                        onOpenAuth('profile');
                      }}
                      className="iois-btn bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>ID &amp; Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubModal(null);
                        onOpenProfileEditor();
                      }}
                      className="iois-btn bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      <span>Avatar Studio</span>
                    </button>
                    {showAdminEntry && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubModal(null);
                          onNavigateTab('admin');
                        }}
                        className="iois-btn bg-amber-400 text-slate-950 font-extrabold"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Admin</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setSubModal(null);
                        void onLogoutPlayer();
                      }}
                      className="iois-btn bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 ml-auto"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
