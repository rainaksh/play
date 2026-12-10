import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Coins,
  Copy,
  Crown,
  Dice5,
  DoorOpen,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Grid,
  Image as ImageIcon,
  Lock,
  LogIn,
  LogOut,
  Palette,
  Plus,
  RotateCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import mascotRooms from '../assets/images/game_mascot_rooms_1796873413462.jpg';
import mascotConnect4 from '../assets/images/game_mascot_connect4_1796873413387.jpg';
import mascotTictactoe from '../assets/images/game_mascot_tictactoe_1796873413906.jpg';
import mascotLudo from '../assets/images/game_mascot_ludo_1796873414819.jpg';
import mascotTrivia from '../assets/images/game_mascot_trivia_1796873413679.jpg';
import mascotReflex from '../assets/images/game_mascot_reflex_1796873415191.jpg';
import {
  ClientPreferencesState,
  FriendRecord,
  LiveWallpaperConfig,
  PrivacyPrefs,
  ServerUserRecord,
  SiteConfig,
  SponsorResolvedCard,
  SupportedLanguage,
  UserProfile,
} from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { xpForNextLevel } from '../services/storage';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { soundEngine } from '../utils/sound';
import { BrandLogo } from './BrandLogo';
import type { ArenaGameTab } from './GamingArena';
import type { AuthModalTab } from './AuthModal';

interface HomeDashboardProps {
  user: UserProfile;
  coinsBalance: number;
  profileMeta: {
    bio: string;
    city: string;
    coverGradient: string;
  };
  isPlayerLoggedIn: boolean;
  isAdminAuthorized: boolean;
  equippedRingName: string | null;
  siteConfig: SiteConfig;
  language: SupportedLanguage;
  playerToken: string | null;
  friends: FriendRecord[];
  sponsorCard: SponsorResolvedCard | null;
  onSelectSponsor: (card: SponsorResolvedCard | null) => void;
  onClearSponsor: () => void;
  onApplyServerUser: (serverUser: ServerUserRecord, token?: string) => void;
  onUpdateLocalProfileMeta: (meta: { bio: string; city: string; coverGradient: string }) => void;
  onNotify: (
    title: string,
    message: string,
    type: 'game' | 'reward' | 'social' | 'security' | 'campaign',
    opts?: { silent?: boolean }
  ) => void;
  wallpapers: LiveWallpaperConfig[];
  activeWallpaper: LiveWallpaperConfig;
  onQuickSelectWallpaper: (wallpaperId: string) => void;
  onNavigateTab: (tab: string, arenaSubTab?: ArenaGameTab) => void;
  onOpenAuth: (initialTab?: AuthModalTab) => void;
  onLogoutPlayer: () => Promise<void>;
  onOpenProfileEditor: () => void;
  onPlayerAuthenticated: (
    user: ServerUserRecord,
    token: string,
    clientPrefs?: ClientPreferencesState,
    adminToken?: string | null
  ) => void;
  onOpenWallpaperStudio?: () => void;
  onOpenSliderPopup?: () => void;
  onOpenMenu?: () => void;
  unreadNotifsCount?: number;
  onOpenNotifications?: () => void;
  onReplayIntro?: () => void;
}

type LoggedInHubTab = 'overview' | 'profile' | 'privacy' | 'themes';
type VisitorTab = 'login' | 'register';

interface GameLobbyTile {
  id: string;
  title: string;
  subtitle: string;
  arenaTab: ArenaGameTab;
  frameRim: string;
  surfaceGradient: string;
  fadeFrom: string;
  mascotSrc?: string;
  fallbackIcon: React.ComponentType<{ className?: string }>;
}

const COVER_GRADIENTS = [
  { id: 'from-emerald-700 via-teal-700 to-slate-900', label: 'Emerald Peaks' },
  { id: 'from-sky-700 via-indigo-700 to-slate-950', label: 'Ocean Twilight' },
  { id: 'from-amber-600 via-rose-700 to-slate-900', label: 'Sunset Dunes' },
  { id: 'from-violet-700 via-fuchsia-700 to-slate-950', label: 'Aurora Crown' },
];

const FEATURED_GAME_TILE: GameLobbyTile = {
  id: 'custom_rooms',
  title: 'Custom Rooms & Scrims',
  subtitle: 'Join live lobbies, Free Fire, BGMI & party matches',
  arenaTab: 'tournaments',
  frameRim: 'bg-gradient-to-b from-amber-200 via-sky-200 to-amber-400',
  surfaceGradient: 'from-sky-400 via-sky-500 to-blue-600',
  fadeFrom: 'from-sky-500',
  mascotSrc: mascotRooms,
  fallbackIcon: Swords,
};

const GAME_GRID_TILES: GameLobbyTile[] = [
  {
    id: 'connect4',
    title: 'Connect-4 Royale',
    subtitle: '4-in-a-row duel',
    arenaTab: 'connect4',
    frameRim: 'bg-gradient-to-b from-amber-300 via-amber-500 to-amber-700',
    surfaceGradient: 'from-amber-800 via-orange-900 to-stone-900',
    fadeFrom: 'from-amber-900',
    mascotSrc: mascotConnect4,
    fallbackIcon: Grid,
  },
  {
    id: 'tictactoe',
    title: 'Space Tic-Tac-Toe',
    subtitle: 'Fast 3x3 arena',
    arenaTab: 'tictactoe',
    frameRim: 'bg-gradient-to-b from-violet-200 via-amber-200 to-indigo-400',
    surfaceGradient: 'from-indigo-600 via-violet-600 to-purple-700',
    fadeFrom: 'from-violet-600',
    mascotSrc: mascotTictactoe,
    fallbackIcon: Sparkles,
  },
  {
    id: 'ludo',
    title: 'Ludo Party',
    subtitle: 'Classic dice race',
    arenaTab: 'ludo',
    frameRim: 'bg-gradient-to-b from-fuchsia-200 via-amber-200 to-purple-400',
    surfaceGradient: 'from-purple-600 via-fuchsia-600 to-indigo-700',
    fadeFrom: 'from-fuchsia-600',
    mascotSrc: mascotLudo,
    fallbackIcon: Dice5,
  },
  {
    id: 'trivia',
    title: 'Brain Trivia',
    subtitle: 'Rapid-fire quiz',
    arenaTab: 'trivia',
    frameRim: 'bg-gradient-to-b from-teal-200 via-amber-200 to-emerald-400',
    surfaceGradient: 'from-teal-500 via-emerald-500 to-cyan-600',
    fadeFrom: 'from-emerald-500',
    mascotSrc: mascotTrivia,
    fallbackIcon: Brain,
  },
  {
    id: 'reflex',
    title: 'Reflex Duel',
    subtitle: 'Speed tap challenge',
    arenaTab: 'reflex',
    frameRim: 'bg-gradient-to-b from-amber-200 via-rose-200 to-orange-400',
    surfaceGradient: 'from-rose-500 via-red-500 to-orange-500',
    fadeFrom: 'from-red-500',
    mascotSrc: mascotReflex,
    fallbackIcon: Zap,
  },
  {
    id: 'missions',
    title: 'Mission Rewards',
    subtitle: 'Tasks, XP & badges',
    arenaTab: 'missions',
    frameRim: 'bg-gradient-to-b from-lime-200 via-amber-300 to-emerald-500',
    surfaceGradient: 'from-emerald-500 via-green-600 to-teal-700',
    fadeFrom: 'from-green-600',
    fallbackIcon: Trophy,
  },
];

const RECENTLY_PLAYED_CHIPS: Array<{
  id: string;
  label: string;
  arenaTab: ArenaGameTab;
  badgeBg: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'recent_connect4',
    label: 'Connect-4',
    arenaTab: 'connect4',
    badgeBg: 'bg-amber-500 text-white',
    icon: Grid,
  },
  {
    id: 'recent_ludo',
    label: 'Ludo Party',
    arenaTab: 'ludo',
    badgeBg: 'bg-purple-600 text-white',
    icon: Dice5,
  },
  {
    id: 'recent_trivia',
    label: 'Brain Trivia',
    arenaTab: 'trivia',
    badgeBg: 'bg-teal-500 text-white',
    icon: Brain,
  },
  {
    id: 'recent_reflex',
    label: 'Reflex Duel',
    arenaTab: 'reflex',
    badgeBg: 'bg-rose-500 text-white',
    icon: Zap,
  },
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  coinsBalance,
  profileMeta,
  isPlayerLoggedIn,
  isAdminAuthorized,
  siteConfig,
  playerToken,
  onApplyServerUser,
  onUpdateLocalProfileMeta,
  onNotify,
  wallpapers,
  activeWallpaper,
  onQuickSelectWallpaper,
  onNavigateTab,
  onOpenAuth,
  onLogoutPlayer,
  onOpenProfileEditor,
  onPlayerAuthenticated,
  onOpenWallpaperStudio,
  onOpenSliderPopup,
  onOpenMenu,
  unreadNotifsCount = 0,
  onOpenNotifications,
  onReplayIntro,
}) => {
  const [copiedIdKey, setCopiedIdKey] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [failedMascots, setFailedMascots] = useState<Record<string, boolean>>({});
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const authCardRef = useRef<HTMLDivElement | null>(null);

  // Top Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Slider state
  const sliderPhotos = Array.isArray(siteConfig.homeSliderPhotos)
    ? siteConfig.homeSliderPhotos
    : [];
  const [slideIdx, setSlideIdx] = useState(0);

  // Logged-out auth state
  const [visitorTab, setVisitorTab] = useState<VisitorTab>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCity, setRegCity] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

  // Logged-in Hub state
  const [hubTab, setHubTab] = useState<LoggedInHubTab>('overview');
  const [editName, setEditName] = useState(user.name);
  const [editCity, setEditCity] = useState(profileMeta.city || '');
  const [editBio, setEditBio] = useState(profileMeta.bio || '');
  const [editCover, setEditCover] = useState(profileMeta.coverGradient || COVER_GRADIENTS[0].id);
  const [editAvatarUrl, setEditAvatarUrl] = useState(user.avatarUrl || '');
  const [editFreeFire, setEditFreeFire] = useState(user.freeFireUid || '');
  const [editBgmi, setEditBgmi] = useState(user.pubgBgmiId || '');
  const [editWePlay, setEditWePlay] = useState(user.wePlayId || '');
  const [profileSaving, setProfileSaving] = useState(false);

  // Privacy toggles
  const [privacyDraft, setPrivacyDraft] = useState<PrivacyPrefs>(
    user.privacyPrefs || {
      showCity: false,
      showBio: false,
      showRoomId: false,
      showGamingStats: false,
    }
  );
  const [privacySaving, setPrivacySaving] = useState(false);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (slideIdx >= sliderPhotos.length && sliderPhotos.length > 0) {
      setSlideIdx(0);
    }
  }, [sliderPhotos.length, slideIdx]);

  useEffect(() => {
    if (sliderPhotos.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % sliderPhotos.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [sliderPhotos.length]);

  useEffect(() => {
    setAvatarError(false);
    setEditName(user.name);
    setEditAvatarUrl(user.avatarUrl || '');
    setEditFreeFire(user.freeFireUid || '');
    setEditBgmi(user.pubgBgmiId || '');
    setEditWePlay(user.wePlayId || '');
    setPrivacyDraft(
      user.privacyPrefs || {
        showCity: false,
        showBio: false,
        showRoomId: false,
        showGamingStats: false,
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
    setEditCover(profileMeta.coverGradient || COVER_GRADIENTS[0].id);
  }, [profileMeta.city, profileMeta.bio, profileMeta.coverGradient]);

  // Debounced username uniqueness check for registration
  useEffect(() => {
    const clean = regUsername.trim().toLowerCase().replace(/^@/, '');
    if (!clean || clean.length < 3) {
      setUsernameStatus({ checking: false, available: null, reason: null });
      return;
    }
    let active = true;
    setUsernameStatus({ checking: true, available: null, reason: null });
    const timer = setTimeout(() => {
      LiveApi.checkAvailability({ username: clean })
        .then((res) => {
          if (!active) return;
          setUsernameStatus({
            checking: false,
            available: res.usernameAvailable,
            reason: res.usernameReason,
          });
        })
        .catch(() => {
          if (!active) return;
          setUsernameStatus({ checking: false, available: null, reason: null });
        });
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [regUsername]);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setStatusToast(null), 3500);
  };

  // STRICT LOGIN GATE ON EVERY GAME / ROOM / MISSION ACTION
  const launchGameMode = (arenaSubTab?: ArenaGameTab, label?: string) => {
    soundEngine.playClick();
    if (!isPlayerLoggedIn) {
      showToast(
        label
          ? `Sign in or create a free Player ID to play ${label}!`
          : 'Sign in or create a free Player ID to play any game!'
      );
      onOpenAuth('login');
      return;
    }
    onNavigateTab('arena', arenaSubTab);
  };

  const copyId = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedIdKey(key);
    soundEngine.playClick();
    setTimeout(() => setCopiedIdKey(null), 1600);
  };

  const handleDirectRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const cleanName = regName.trim();
    const cleanUser = regUsername.trim().toLowerCase().replace(/^@/, '');
    const cleanEmail = regEmail.trim().toLowerCase();

    if (!cleanName || cleanUser.length < 3 || !cleanEmail.includes('@') || regPassword.length < 6) {
      setAuthError('Enter your name, unique @username (3+ chars), valid email, and 6+ char password.');
      return;
    }
    if (usernameStatus.available === false) {
      setAuthError(usernameStatus.reason || 'That @username is already taken.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await LiveApi.registerAccount({
        name: cleanName,
        username: cleanUser,
        email: cleanEmail,
        password: regPassword,
        city: regCity.trim() || undefined,
      });
      soundEngine.playCashSound();
      onPlayerAuthenticated(res.user, res.token, res.clientPrefs, null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginIdentifier.trim() || loginPassword.length < 4) {
      setAuthError('Enter your User ID / @username / email and password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await LiveApi.loginAccount({
        identifier: loginIdentifier.trim(),
        password: loginPassword,
      });
      if (!res.ok) {
        onOpenAuth('login');
        return;
      }
      soundEngine.playChime();
      onPlayerAuthenticated(res.user, res.token, res.clientPrefs, res.adminToken);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid login credentials.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setProfileSaving(true);
    try {
      const patch = {
        name: editName.trim(),
        city: editCity.trim(),
        bio: editBio.trim(),
        coverGradient: editCover,
        avatarUrl: editAvatarUrl.trim() || undefined,
        freeFireUid: editFreeFire.trim(),
        pubgBgmiId: editBgmi.trim(),
        wePlayId: editWePlay.trim(),
      };
      if (playerToken) {
        const res = await LiveApi.updateMyProfile(playerToken, patch);
        onApplyServerUser(res.user);
      } else {
        const res = await LiveApi.updateUserProfile(user.id, patch);
        onApplyServerUser(res.user);
      }
      onUpdateLocalProfileMeta({
        bio: editBio.trim(),
        city: editCity.trim(),
        coverGradient: editCover,
      });
      if (auth.currentUser && auth.currentUser.uid === user.id && auth.currentUser.emailVerified) {
        void FirestoreService.updateUserProfileFields(auth.currentUser.uid, {
          displayName: editName.trim(),
          avatarUrl: editAvatarUrl.trim() || undefined,
          bio: editBio.trim(),
          city: editCity.trim(),
          coverGradient: editCover,
        }).catch(() => {});
      }
      soundEngine.playChime();
      showToast('Profile saved & synced across devices!');
      onNotify('Profile Synced', 'All editable fields saved to your cloud account.', 'security', {
        silent: true,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleTogglePrivacyField = async (key: keyof PrivacyPrefs) => {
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
      showToast('Privacy settings updated!');
    } catch (err) {
      setPrivacyDraft(privacyDraft);
      showToast(err instanceof Error ? err.message : 'Failed to update privacy.');
    } finally {
      setPrivacySaving(false);
    }
  };

  const xpProgressPct = xpForNextLevel(user.xp).progressPct;
  const isVerifiedAccount =
    user.approvalStatus === 'approved' || user.kycStatus === 'verified' || user.role === 'admin';
  // Admin access strictly hidden unless logged in as RAINAKSH admin
  const showAdminEntry = Boolean(isPlayerLoggedIn && isAdminAuthorized && user.role === 'admin');

  // Instant Search Index strictly across Gaming (gated), Slider, Profile & Themes (+ Admin ONLY when authorized)
  const searchableActions = useMemo(() => {
    const items: Array<{
      id: string;
      title: string;
      subtitle: string;
      icon: React.ComponentType<{ className?: string }>;
      onSelect: () => void;
    }> = [
      ...(siteConfig.arenaGamingEnabled
        ? [
            {
              id: 'game_rooms',
              title: FEATURED_GAME_TILE.title,
              subtitle: isPlayerLoggedIn ? FEATURED_GAME_TILE.subtitle : 'Sign in to play',
              icon: Swords,
              onSelect: () => launchGameMode('tournaments', FEATURED_GAME_TILE.title),
            },
            ...GAME_GRID_TILES.map((tile) => ({
              id: `game_${tile.id}`,
              title: tile.title,
              subtitle: isPlayerLoggedIn ? tile.subtitle : 'Sign in required to play',
              icon: tile.fallbackIcon,
              onSelect: () => launchGameMode(tile.arenaTab, tile.title),
            })),
          ]
        : []),
      ...(onOpenSliderPopup
        ? [
            {
              id: 'mod_slider',
              title: '7-Photo Showcase Slider',
              subtitle: `${sliderPhotos.length}/7 live slides`,
              icon: ImageIcon,
              onSelect: () => onOpenSliderPopup(),
            },
          ]
        : []),
      ...(onOpenWallpaperStudio
        ? [
            {
              id: 'mod_themes',
              title: 'Live Wallpapers & Themes',
              subtitle: 'Custom background per screen',
              icon: Palette,
              onSelect: () => onOpenWallpaperStudio(),
            },
          ]
        : []),
      ...(isPlayerLoggedIn
        ? [
            {
              id: 'mod_profile',
              title: 'Edit My Profile & Verified ID',
              subtitle: `${user.shortUserId} · Avatar & Game IDs`,
              icon: ShieldCheck,
              onSelect: () => setHubTab('profile'),
            },
          ]
        : []),
      ...(showAdminEntry
        ? [
            {
              id: 'mod_admin',
              title: 'Admin Panel',
              subtitle: '7-Photo Slider, Gaming & Players',
              icon: Shield,
              onSelect: () => onNavigateTab('admin'),
            },
          ]
        : []),
    ];
    return items;
  }, [
    isPlayerLoggedIn,
    onNavigateTab,
    onOpenSliderPopup,
    onOpenWallpaperStudio,
    showAdminEntry,
    siteConfig.arenaGamingEnabled,
    sliderPhotos.length,
    user.shortUserId,
  ]);

  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableActions
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchQuery, searchableActions]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (filteredSearchResults.length > 0) {
      filteredSearchResults[0].onSelect();
      setSearchQuery('');
      setSearchFocused(false);
    }
  };

  // Shared Clean Top Search Bar
  const renderTopSearchBar = (placeholder: string) => (
    <div className="relative z-20">
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Search games, slider, profile, or themes"
          className="w-full min-h-[44px] pl-10 pr-11 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {searchFocused && searchQuery.trim().length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl overflow-hidden">
          {filteredSearchResults.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredSearchResults.map((res) => {
                const Icon = res.icon;
                return (
                  <button
                    key={res.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      res.onSelect();
                      setSearchQuery('');
                      setSearchFocused(false);
                    }}
                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors min-h-[48px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {res.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {res.subtitle}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
              No matching games or slider features found.
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Inline 7-Photo Showcase Slider Card
  const renderHomeSliderShowcase = () => {
    const currentSlide = sliderPhotos[slideIdx] || sliderPhotos[0];
    if (!currentSlide) {
      return (
        <section className="iois-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                7-Photo Highlight Slider
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tournament highlights &amp; featured event banners appear here once uploaded.
              </p>
            </div>
          </div>
          {showAdminEntry && (
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="iois-btn bg-amber-500 hover:bg-amber-400 text-slate-950"
            >
              <Shield className="w-4 h-4" />
              <span>Upload Slider Photos</span>
            </button>
          )}
        </section>
      );
    }

    return (
      <section className="iois-card overflow-hidden">
        <div className="relative bg-slate-950 flex items-center justify-center max-h-[320px] sm:max-h-[360px] overflow-hidden">
          <img
            src={currentSlide.imageUrl}
            alt={currentSlide.title || `Slide ${slideIdx + 1}`}
            referrerPolicy="no-referrer"
            className="w-full h-[210px] sm:h-[300px] object-cover select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent pointer-events-none" />

          {sliderPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setSlideIdx((prev) => (prev - 1 + sliderPhotos.length) % sliderPhotos.length)
                }
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/75 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % sliderPhotos.length)}
                aria-label="Next slide"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/75 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="absolute inset-x-0 bottom-0 p-4 flex flex-wrap items-end justify-between gap-3 text-white">
            <div className="min-w-0">
              <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-300">
                7-Photo Slider · {slideIdx + 1} / {sliderPhotos.length}
              </div>
              <h3 className="text-sm sm:text-base font-extrabold truncate">
                {currentSlide.title || `Slide ${slideIdx + 1}`}
              </h3>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {currentSlide.linkUrl && (
                <a
                  href={currentSlide.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {onOpenSliderPopup && (
                <button
                  type="button"
                  onClick={onOpenSliderPopup}
                  className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-bold border border-white/20 whitespace-nowrap"
                >
                  Full View
                </button>
              )}
            </div>
          </div>
        </div>

        {sliderPhotos.length > 1 && (
          <div className="px-4 py-2.5 bg-slate-900/95 border-t border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              {sliderPhotos.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Select slide ${idx + 1}`}
                  className={`h-2 rounded-full transition-all ${
                    idx === slideIdx ? 'w-6 bg-emerald-400' : 'w-2 bg-slate-600 hover:bg-slate-400'
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {sliderPhotos.length}/7 Slides Live
            </span>
          </div>
        )}
      </section>
    );
  };

  // Render a single Beveled Arcade Game Banner Card
  const renderBeveledGameBanner = (tile: GameLobbyTile, isFeatured = false) => {
    const FallbackIcon = tile.fallbackIcon;
    const hasImage = Boolean(tile.mascotSrc && !failedMascots[tile.id]);

    return (
      <button
        key={tile.id}
        type="button"
        onClick={() => launchGameMode(tile.arenaTab, tile.title)}
        className={`group arcade-bevel-shell w-full text-left shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tile.frameRim}`}
      >
        <div
          className={`arcade-bevel-inner w-full bg-gradient-to-r ${tile.surfaceGradient} flex items-center justify-between ${
            isFeatured ? 'min-h-[104px] sm:min-h-[118px] px-4 sm:px-6' : 'min-h-[96px] sm:min-h-[104px] pl-4 pr-0'
          }`}
        >
          {/* Decorative soft arcade circles matching screenshot glow backdrop */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-6 left-1/3 w-20 h-20 rounded-full bg-white/15 blur-sm"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2 right-28 w-12 h-12 rounded-full border-4 border-white/15"
          />

          {/* Left Copy Column */}
          <div className="relative z-10 min-w-0 pr-2 py-3 flex flex-col justify-center">
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-black text-white tracking-tight leading-tight drop-shadow-sm truncate">
                {tile.title}
              </span>
            </div>
            <p className="text-[11px] sm:text-xs font-semibold text-white/90 mt-0.5 line-clamp-1 drop-shadow-xs">
              {tile.subtitle}
            </p>
            {!isPlayerLoggedIn && (
              <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-200">
                <Lock className="w-3 h-3 shrink-0" />
                <span>Sign in to play</span>
              </span>
            )}
          </div>

          {/* Right Mascot Artwork Slot */}
          <div
            className={`relative shrink-0 self-stretch flex items-center justify-end overflow-hidden ${
              isFeatured ? 'w-32 sm:w-44' : 'w-24 sm:w-32'
            }`}
          >
            {hasImage ? (
              <div className="relative w-full h-full flex items-center justify-end">
                <img
                  src={tile.mascotSrc}
                  alt={tile.title}
                  referrerPolicy="no-referrer"
                  onError={() => setFailedMascots((prev) => ({ ...prev, [tile.id]: true }))}
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200 select-none"
                />
                {/* Soft left feather blend so mascot integrates seamlessly into card gradient */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${tile.fadeFrom} to-transparent`}
                />
              </div>
            ) : (
              <div className="w-full h-full flex items-center justify-center pr-3">
                <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-amber-200 shadow-inner group-hover:scale-105 transition-transform">
                  <FallbackIcon className="w-8 h-8" />
                </div>
              </div>
            )}
          </div>
        </div>
      </button>
    );
  };

  // Top WePlay-style Circular Quick Shortcuts Row
  const circularShortcuts = [
    {
      id: 'ranking',
      label: 'Ranking',
      icon: Trophy,
      orbClass: 'from-violet-600 via-purple-600 to-fuchsia-600 ring-violet-300/70 text-amber-300',
      onClick: () => launchGameMode('tournaments', 'Ranking'),
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: ClipboardCheck,
      orbClass: 'from-sky-500 via-blue-500 to-indigo-600 ring-sky-300/70 text-white',
      onClick: () => launchGameMode('missions', 'Tasks'),
    },
    {
      id: 'slider',
      label: 'Slider',
      icon: ImageIcon,
      orbClass: 'from-emerald-500 via-teal-500 to-cyan-600 ring-emerald-300/70 text-white',
      onClick: () => {
        soundEngine.playClick();
        onOpenSliderPopup?.();
      },
    },
    {
      id: 'themes',
      label: 'Themes',
      icon: Palette,
      orbClass: 'from-rose-500 via-pink-500 to-amber-500 ring-rose-300/70 text-white',
      onClick: () => {
        soundEngine.playClick();
        onOpenWallpaperStudio?.();
      },
    },
    ...(showAdminEntry
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: ShieldCheck,
            orbClass: 'from-amber-400 via-amber-500 to-orange-600 ring-amber-200 text-slate-950',
            onClick: () => {
              soundEngine.playClick();
              onNavigateTab('admin');
            },
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-4 sm:gap-5 max-w-5xl w-full mx-auto overflow-x-hidden">
      {/* Interactive Lock / Status Feedback Bar */}
      {statusToast && (
        <div
          role="status"
          className="px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-bold flex flex-wrap items-center justify-between gap-2 border border-amber-400/50 shadow-lg"
        >
          <span className="flex items-center gap-2 min-w-0">
            {isPlayerLoggedIn ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span className="truncate">{statusToast}</span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {!isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  setStatusToast(null);
                  onOpenAuth('login');
                }}
                className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[11px] whitespace-nowrap"
              >
                Sign In Now
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusToast(null)}
              className="text-slate-400 hover:text-white p-0.5"
              aria-label="Dismiss toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 1. Unified Top Search Bar */}
      {renderTopSearchBar('Search Connect-4, Ludo, Trivia, Custom Rooms or Slider...')}

      {/* 2. WePlay-Style Lobby Strip: Avatar + Coins/Sign-In + Quick Right Actions */}
      <section className="iois-card px-4 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              if (isPlayerLoggedIn) {
                onOpenProfileEditor();
              } else {
                onOpenAuth('login');
              }
            }}
            aria-label={isPlayerLoggedIn ? 'Edit Avatar & Frames' : 'Sign In to Profile'}
            className={`w-11 h-11 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-700 border-2 border-amber-400 shrink-0 flex items-center justify-center shadow-sm ${
              isPlayerLoggedIn ? getAvatarFrameClass(user.avatarFrame) : ''
            }`}
          >
            {isPlayerLoggedIn && !avatarError && user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-black text-white">
                {isPlayerLoggedIn ? user.name.charAt(0).toUpperCase() : <Gamepad2 className="w-5 h-5" />}
              </span>
            )}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              {isPlayerLoggedIn ? (
                <>
                  <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate max-w-[140px] sm:max-w-xs">
                    {user.name}
                  </span>
                  {isVerifiedAccount && (
                    <ShieldCheck
                      className="w-4 h-4 text-emerald-500 shrink-0"
                      aria-label={showAdminEntry ? 'Verified Admin ID' : 'Verified Player ID'}
                    />
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-mono font-extrabold tabular-nums">
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>{coinsBalance.toLocaleString()}</span>
                  </span>
                </>
              ) : (
                <>
                  <BrandLogo size="sm" variant="light" spinMode="subtle" />
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold whitespace-nowrap"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>Sign In to Play</span>
                  </button>
                </>
              )}
            </div>
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {isPlayerLoggedIn
                ? `${user.shortUserId} · ${user.fixedGamingId} · Lv.${user.level}`
                : 'Browse games below — login required to enter matches'}
            </div>
          </div>
        </div>

        {/* Right Quick Buttons (Events, Slider, Admin only when RAINAKSH signed in) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isPlayerLoggedIn && onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="relative flex flex-col items-center text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-500 flex items-center justify-center border border-amber-200/70 dark:border-amber-800">
                <Bell className="w-4 h-4" />
              </span>
              <span className="mt-0.5 hidden sm:inline">Alerts</span>
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-0.5 right-0 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white dark:border-slate-900" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => launchGameMode('missions', 'Events')}
            className="flex flex-col items-center text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400"
          >
            <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-500 flex items-center justify-center border border-sky-200/70 dark:border-sky-800">
              <Star className="w-4 h-4 fill-current" />
            </span>
            <span className="mt-0.5">Events</span>
          </button>

          {showAdminEntry && (
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="flex flex-col items-center text-[10px] font-extrabold text-amber-700 dark:text-amber-300"
            >
              <span className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-sm">
                <Shield className="w-4 h-4" />
              </span>
              <span className="mt-0.5">Admin</span>
            </button>
          )}
        </div>
      </section>

      {/* 3. Circular Quick Orbs Row (Ranking · Tasks · Slider · Themes [+ Admin strictly for RAINAKSH]) */}
      <section aria-label="Quick Lobby Shortcuts" className="px-2 py-1">
        <div
          className={`grid ${
            showAdminEntry ? 'grid-cols-5' : 'grid-cols-4'
          } gap-2 sm:gap-4 max-w-xl mx-auto`}
        >
          {circularShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group flex flex-col items-center gap-1.5 py-1 focus-visible:outline-none"
              >
                <div
                  className={`w-13 h-13 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br ${item.orbClass} ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-950 flex items-center justify-center shadow-md group-hover:-translate-y-0.5 group-active:translate-y-0.5 transition-transform`}
                >
                  <Icon className="w-6 h-6 drop-shadow-sm" />
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. WePlay-Style "Games" Section Card (White/Slate Lobby Card + Recently Played + Wide + 2-Col Grid) */}
      <section className="iois-card p-4 sm:p-6 space-y-4">
        {/* Header Row: "Games" + Game Room Action */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Games
            </h1>
            {!isPlayerLoggedIn && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                <Lock className="w-3.5 h-3.5" />
                <span>Login to Play</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => launchGameMode('tournaments', 'Game Room')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <DoorOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Game Room</span>
            <Plus className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>

        {/* Recently Played Mini Strip */}
        <div className="flex items-center gap-2.5 overflow-x-auto scrollbar-none pb-0.5">
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-400 whitespace-nowrap shrink-0">
            Recently played:
          </span>
          {RECENTLY_PLAYED_CHIPS.map((chip) => {
            const ChipIcon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => launchGameMode(chip.arenaTab, chip.label)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/90 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 transition-colors"
              >
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${chip.badgeBg}`}
                >
                  <ChipIcon className="w-2.5 h-2.5" />
                </span>
                <span>{chip.label}</span>
              </button>
            );
          })}
        </div>

        {/* Featured Full-Width Sky-Blue Banner */}
        {renderBeveledGameBanner(FEATURED_GAME_TILE, true)}

        {/* 2-Column Beveled Arcade Banners Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {GAME_GRID_TILES.map((tile) => renderBeveledGameBanner(tile, false))}
        </div>

        {/* Bottom CTA inside Games Lobby */}
        {!isPlayerLoggedIn ? (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              Tap any game banner after signing in to launch live multiplayer &amp; solo matches.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="iois-btn bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Free ID</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <Gamepad2 className="w-4 h-4" />
              <span>Unlocked — ready to join matches as {user.name}</span>
            </span>
            <button
              type="button"
              onClick={() => launchGameMode('tournaments', 'Gaming Arena')}
              className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Open Full Gaming Arena</span>
            </button>
          </div>
        )}
      </section>

      {/* 5. Inline 7-Photo Highlight Slider */}
      {renderHomeSliderShowcase()}

      {/* 6. Visitor Auth Card OR Logged-In Verified Profile / Edit / Privacy / Themes Hub */}
      {!isPlayerLoggedIn ? (
        <div ref={authCardRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div
            key={visitorTab}
            className="coin-flip-tab-settle lg:col-span-7 iois-card p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {visitorTab === 'login' ? 'Sign In to Play' : 'Create Free Player ID'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Required before playing any game — syncs across all devices
                </p>
              </div>

              <div className="iois-tab-strip-light scrollbar-none">
                {[
                  { id: 'login', label: 'Sign In' },
                  { id: 'register', label: 'New Player ID' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setVisitorTab(tab.id as VisitorTab);
                      setAuthError(null);
                    }}
                    className={`iois-tab-btn ${
                      visitorTab === tab.id
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold">
                {authError}
              </div>
            )}

            {visitorTab === 'login' ? (
              <form onSubmit={handleSignIn} className="space-y-3.5 text-sm">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    User ID, @username, or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="User ID, @username or email"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{authBusy ? 'Signing In...' : 'Sign In & Unlock Games'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleDirectRegister} className="space-y-3.5 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Your display name"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Unique @username
                    </label>
                    <input
                      type="text"
                      required
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="Choose unique handle"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                    />
                    {regUsername.trim().length >= 3 && (
                      <div className="mt-1 text-[11px] font-semibold">
                        {usernameStatus.checking ? (
                          <span className="text-slate-500">Checking uniqueness...</span>
                        ) : usernameStatus.available === true ? (
                          <span className="text-emerald-600 dark:text-emerald-400">Available</span>
                        ) : usernameStatus.available === false ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            {usernameStatus.reason || 'Already taken'}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="6+ characters"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    City (Optional)
                  </label>
                  <input
                    type="text"
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="e.g. New Delhi"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{authBusy ? 'Creating ID...' : 'Create Free ID & Unlock Games'}</span>
                </button>
              </form>
            )}
          </div>

          {/* Right: 3 Clean Platform Actions */}
          <div className="lg:col-span-5 iois-card p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Player Hub &amp; Highlights
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Your Verified ID, coins &amp; avatar stay synced everywhere
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Unlock All 6 Live Games
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Connect-4, Ludo, Tic-Tac-Toe, Trivia, Reflex &amp; Rooms
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onOpenSliderPopup?.()}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      7-Photo Promo Slider
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Full-screen gallery view &amp; links
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {onReplayIntro && (
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <RotateCw className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Replay 3D Coin Intro
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Preview animated welcome showcase
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <section className="iois-card p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="iois-tab-strip-light scrollbar-none flex-1">
              {[
                { id: 'overview', label: 'My Verified ID' },
                { id: 'profile', label: 'Edit Profile' },
                { id: 'privacy', label: 'Privacy' },
                { id: 'themes', label: 'Themes' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setHubTab(t.id as LoggedInHubTab)}
                  className={`iois-tab-btn flex-1 ${
                    hubTab === t.id
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {onOpenMenu && (
              <button
                type="button"
                onClick={onOpenMenu}
                className="iois-btn bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-white"
              >
                <span>Settings</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {hubTab === 'overview' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Digital Verified Identity Card */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                  <div
                    className={`h-14 bg-gradient-to-r ${profileMeta.coverGradient || COVER_GRADIENTS[0].id} px-4 flex items-center justify-between`}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/95 flex items-center gap-1.5">
                      {isVerifiedAccount ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" />
                      )}
                      {showAdminEntry
                        ? 'Verified Admin ID'
                        : isVerifiedAccount
                        ? 'Verified Player ID'
                        : 'Permanent ID Locked'}
                    </span>
                    <span className="text-xs font-extrabold text-amber-200 flex items-center gap-1">
                      <Crown className="w-3.5 h-3.5" />
                      {user.membershipTier || user.tier}
                    </span>
                  </div>

                  <div className="p-4 space-y-4 bg-white dark:bg-slate-900">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                          {user.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          @{user.username || 'player'} · {profileMeta.city || 'Add City in Edit Profile'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => copyId(user.shortUserId, 'shortId')}
                          className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-mono font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5 shrink-0"
                        >
                          {copiedIdKey === 'shortId' ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{user.shortUserId}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyId(user.fixedGamingId, 'gamingId')}
                          className="min-h-[38px] px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 shrink-0"
                        >
                          {copiedIdKey === 'gamingId' ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Gamepad2 className="w-3.5 h-3.5" />
                          )}
                          <span>{user.fixedGamingId}</span>
                        </button>
                      </div>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                      <div>
                        <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {coinsBalance.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Coins</div>
                      </div>
                      <div>
                        <div className="text-sm font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                          Lv.{user.level}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {xpProgressPct}% XP
                        </div>
                      </div>
                      <div>
                        <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {user.gamesPlayed}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Matches</div>
                      </div>
                      <div>
                        <div className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                          {user.gamesWon}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">Wins</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Profile & Account Quick Controls (+ Admin strictly for RAINAKSH) */}
              <div className="lg:col-span-5 space-y-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-2">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Account &amp; Profile Controls</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Edit your display name, photo avatar, frames, Game UIDs, and login password anytime across any device.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setHubTab('profile')}
                    className="iois-btn min-h-[42px] bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Edit Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenProfileEditor}
                    className="iois-btn min-h-[42px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
                  >
                    <Palette className="w-3.5 h-3.5 text-rose-500" />
                    <span>Avatar &amp; Frames</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('profile')}
                    className="iois-btn min-h-[42px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
                  >
                    <Lock className="w-3.5 h-3.5 text-emerald-600" />
                    <span>ID &amp; Password</span>
                  </button>
                  {showAdminEntry && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('admin')}
                      className="iois-btn min-h-[42px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold"
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>Admin Panel</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void onLogoutPlayer()}
                    className="iois-btn min-h-[42px] bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 ml-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {hubTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4 text-sm max-w-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 font-semibold">
                  <Lock className="w-3.5 h-3.5 text-amber-500" />
                  Permanent IDs stay locked across all devices:
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {user.shortUserId} · Room {user.fixedRoomId}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    placeholder="e.g. Mumbai"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Bio / Status
                </label>
                <input
                  type="text"
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder="Share what you're playing today..."
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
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
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Free Fire UID
                  </label>
                  <input
                    type="text"
                    value={editFreeFire}
                    onChange={(e) => setEditFreeFire(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    BGMI ID
                  </label>
                  <input
                    type="text"
                    value={editBgmi}
                    onChange={(e) => setEditBgmi(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    ioisplay Tag
                  </label>
                  <input
                    type="text"
                    value={editWePlay}
                    onChange={(e) => setEditWePlay(e.target.value)}
                    placeholder="Optional"
                    className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                  Profile Card Theme
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {COVER_GRADIENTS.map((cg) => (
                    <button
                      key={cg.id}
                      type="button"
                      onClick={() => setEditCover(cg.id)}
                      className={`min-h-[42px] px-3 rounded-xl bg-gradient-to-r ${cg.id} text-white text-xs font-bold border-2 transition-all ${
                        editCover === cg.id ? 'border-amber-300' : 'border-transparent opacity-80'
                      }`}
                    >
                      {cg.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={profileSaving}
                className="min-h-[48px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>{profileSaving ? 'Saving...' : 'Save & Sync Profile'}</span>
              </button>
            </form>
          )}

          {hubTab === 'privacy' && (
            <div className="space-y-4 max-w-2xl">
              <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1">
                <div className="text-sm font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Profile Privacy Controls
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Your <strong>Name</strong>, <strong>@{user.username || 'username'}</strong>, and{' '}
                  <strong>{user.shortUserId}</strong> stay verified. Control which personal details appear publicly below.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4">
                {[
                  {
                    key: 'showCity' as const,
                    label: 'Show City on Profile Card',
                    valueText: editCity || 'Not set',
                  },
                  {
                    key: 'showBio' as const,
                    label: 'Show Bio on Profile Card',
                    valueText: editBio || 'Not set',
                  },
                  {
                    key: 'showGamingStats' as const,
                    label: 'Show Tier, Level & Wins on Profile Card',
                    valueText: `${user.tier} · Lv.${user.level} · ${user.gamesWon} Wins`,
                  },
                ].map((item) => {
                  const enabled = privacyDraft[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      disabled={privacySaving}
                      onClick={() => handleTogglePrivacyField(item.key)}
                      className="w-full py-3.5 flex items-center justify-between gap-3 text-left min-h-[56px]"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {enabled ? `Visible: ${item.valueText}` : 'Masked (••••• Hidden)'}
                        </div>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 ${
                          enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{enabled ? 'Visible' : 'Hidden'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {hubTab === 'themes' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Per-Screen Backgrounds &amp; Live Themes
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Synced across every device when you sign in.
                  </p>
                </div>
                {onOpenWallpaperStudio && (
                  <button
                    type="button"
                    onClick={onOpenWallpaperStudio}
                    className="iois-btn min-h-[42px] bg-emerald-600 hover:bg-emerald-500 text-white"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>Open Live Studio</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {wallpapers.map((wp) => {
                  const selected = activeWallpaper.id === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      onClick={() => onQuickSelectWallpaper(wp.id)}
                      className={`p-3 rounded-2xl border text-left transition-all min-h-[84px] ${
                        selected
                          ? 'border-emerald-500 ring-2 ring-emerald-400/40 bg-emerald-50/70 dark:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-emerald-300'
                      }`}
                    >
                      <div
                        className="h-9 rounded-xl mb-2 border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${wp.skyTop}, ${wp.skyMiddle}, ${wp.skyBottom})`,
                        }}
                      />
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {wp.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
