import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Brain,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Coins,
  Copy,
  Crown,
  Dice5,
  DoorOpen,
  Eye,
  EyeOff,
  Gamepad2,
  Grid,
  Lock,
  LogIn,
  MapPin,
  Mic,
  Palette,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Shield,
  ShieldCheck,
  Signal,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import mascotRooms from '../assets/images/game_mascot_rooms_1796873413462.webp';
import mascotConnect4 from '../assets/images/game_mascot_connect4_1796873413387.webp';
import mascotTictactoe from '../assets/images/game_mascot_tictactoe_1796873413906.webp';
import mascotLudo from '../assets/images/game_mascot_ludo_1796873414819.webp';
import mascotTrivia from '../assets/images/game_mascot_trivia_1796873413679.webp';
import mascotReflex from '../assets/images/game_mascot_reflex_1796873415191.webp';
import mascotIoisChampion from '../assets/images/game_mascot_rgs_champion_1796922000439.webp';
import {
  ArenaLeaderboardEntry,
  ClientPreferencesState,
  FriendRecord,
  LiveWallpaperConfig,
  ServerUserRecord,
  SiteConfig,
  SponsorResolvedCard,
  SupportedLanguage,
  UserProfile,
} from '../types';
import { LiveApi } from '../lib/realtimeClient';
import { RGN_LOGO_URL, resolvePlayerAvatar, xpForNextLevel } from '../services/storage';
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
  onOpenMenu?: () => void;
  unreadNotifsCount?: number;
  onOpenNotifications?: () => void;
  onReplayIntro?: () => void;
  onOpenPlayerDashboard?: () => void;
  onOpenEditProfile?: () => void;
  onOpenGoldShop?: () => void;
  onOpenVoiceRoom?: (roomId?: string) => void;
  onOpenDailyStreak?: () => void;
}

type VisitorTab = 'login' | 'register';
type HomeModalType = 'ranking' | 'friends' | 'coins' | 'events' | 'explore' | null;

interface GameLobbyTile {
  id: string;
  title: string;
  subtitle: string;
  arenaTab: ArenaGameTab;
  frameRim: string;
  surfaceGradient: string;
  fadeFrom: string;
  cornerTag?: {
    text: string;
    className: string;
  };
  mascotSrc?: string;
  fallbackIcon: React.ComponentType<{ className?: string }>;
}

interface ExplorePlayerRow {
  id: string;
  handle: string;
  shortUserId: string;
  status: string;
  roomLabel: string;
  arenaTab: ArenaGameTab;
  avatarGradient: string;
  regionTag: string;
  level: number;
  score: number;
  online: boolean;
}

const FEATURED_WIDE_TILES: GameLobbyTile[] = [
  {
    id: 'kbc_iois_champion',
    title: 'कौन बनेगा RGN CHAMPION 🏆',
    subtitle: 'Live KBC Hotseat · GK + Math Test · Win Coins',
    arenaTab: 'kbc',
    frameRim: 'bg-gradient-to-b from-amber-200 via-orange-300 to-amber-600',
    surfaceGradient: 'from-[#C85A32] via-[#B44424] to-[#7D2818]',
    fadeFrom: 'from-[#B44424]',
    cornerTag: {
      text: 'New',
      className: 'bg-rose-500 text-white shadow-sm',
    },
    mascotSrc: mascotIoisChampion,
    fallbackIcon: Crown,
  },
  {
    id: 'custom_rooms',
    title: 'Custom Rooms & Scrims',
    subtitle: 'Join live lobbies, squad tournaments & arena rooms',
    arenaTab: 'tournaments',
    frameRim: 'bg-gradient-to-b from-amber-200 via-sky-200 to-blue-400',
    surfaceGradient: 'from-sky-400 via-sky-500 to-blue-600',
    fadeFrom: 'from-sky-500',
    mascotSrc: mascotRooms,
    fallbackIcon: Swords,
  },
];

// Balanced 4x2 (8 tiles) grid matching screenshot color families & beveled arcade aesthetic
const GAME_GRID_TILES: GameLobbyTile[] = [
  {
    id: 'connect4',
    title: 'Connect-4 Royale',
    subtitle: '4-in-a-row duel',
    arenaTab: 'connect4',
    frameRim: 'bg-gradient-to-b from-amber-200 via-orange-300 to-amber-500',
    surfaceGradient: 'from-amber-500 via-orange-500 to-amber-600',
    fadeFrom: 'from-orange-500',
    mascotSrc: mascotConnect4,
    fallbackIcon: Grid,
  },
  {
    id: 'trivia',
    title: 'Brain Trivia',
    subtitle: 'Rapid-fire GK quiz',
    arenaTab: 'trivia',
    frameRim: 'bg-gradient-to-b from-yellow-200 via-amber-300 to-orange-500',
    surfaceGradient: 'from-amber-400 via-amber-500 to-orange-500',
    fadeFrom: 'from-amber-500',
    cornerTag: {
      text: 'New',
      className: 'bg-rose-500 text-white shadow-sm',
    },
    mascotSrc: mascotTrivia,
    fallbackIcon: Brain,
  },
  {
    id: 'tictactoe',
    title: 'Space Tic-Tac-Toe',
    subtitle: 'Fast 3x3 arena',
    arenaTab: 'tictactoe',
    frameRim: 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700',
    surfaceGradient: 'from-amber-800 via-orange-900 to-stone-900',
    fadeFrom: 'from-orange-900',
    mascotSrc: mascotTictactoe,
    fallbackIcon: Sparkles,
  },
  {
    id: 'reflex',
    title: 'Reflex Duel',
    subtitle: 'Speed tap challenge',
    arenaTab: 'reflex',
    frameRim: 'bg-gradient-to-b from-teal-200 via-cyan-200 to-emerald-400',
    surfaceGradient: 'from-teal-400 via-emerald-500 to-cyan-600',
    fadeFrom: 'from-emerald-500',
    mascotSrc: mascotReflex,
    fallbackIcon: Zap,
  },
  {
    id: 'ludo',
    title: 'Ludo Party',
    subtitle: 'Classic dice race',
    arenaTab: 'ludo',
    frameRim: 'bg-gradient-to-b from-violet-200 via-purple-300 to-indigo-400',
    surfaceGradient: 'from-indigo-500 via-violet-600 to-purple-700',
    fadeFrom: 'from-violet-600',
    mascotSrc: mascotLudo,
    fallbackIcon: Dice5,
  },
  {
    id: 'highlow',
    title: 'Oh My Card',
    subtitle: 'High-Low Coin streak',
    arenaTab: 'highlow',
    frameRim: 'bg-gradient-to-b from-lime-200 via-emerald-200 to-green-500',
    surfaceGradient: 'from-lime-500 via-emerald-500 to-green-600',
    fadeFrom: 'from-emerald-500',
    fallbackIcon: Sparkles,
  },
  {
    id: 'luckywheel',
    title: 'Jackpot Dice',
    subtitle: 'Roll lucky Coins',
    arenaTab: 'luckywheel',
    frameRim: 'bg-gradient-to-b from-rose-200 via-pink-200 to-rose-400',
    surfaceGradient: 'from-rose-400 via-pink-500 to-rose-600',
    fadeFrom: 'from-pink-500',
    fallbackIcon: Dice5,
  },
  {
    id: 'missions',
    title: 'Mission Rewards',
    subtitle: 'Daily XP & badges',
    arenaTab: 'missions',
    frameRim: 'bg-gradient-to-b from-fuchsia-200 via-purple-300 to-indigo-400',
    surfaceGradient: 'from-purple-500 via-fuchsia-600 to-indigo-600',
    fadeFrom: 'from-fuchsia-600',
    cornerTag: {
      text: 'Free Rewards',
      className: 'bg-rose-500 text-white shadow-sm',
    },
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
    id: 'recent_kbc',
    label: 'IOIS Champion',
    arenaTab: 'kbc',
    badgeBg: 'bg-amber-500 text-slate-950',
    icon: Crown,
  },
  {
    id: 'recent_connect4',
    label: 'Connect-4',
    arenaTab: 'connect4',
    badgeBg: 'bg-orange-500 text-white',
    icon: Grid,
  },
  {
    id: 'recent_highlow',
    label: 'Oh My Card',
    arenaTab: 'highlow',
    badgeBg: 'bg-emerald-500 text-white',
    icon: Sparkles,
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

// Strictly fictional IOIS Arena player handles (never any real names)
const FICTIONAL_EXPLORE_PLAYERS: ExplorePlayerRow[] = [
  {
    id: 'exp_novapulse',
    handle: 'NovaPulse',
    shortUserId: 'IOIS-4019',
    status: 'Warming up in कौन बनेगा RGN CHAMPION 🏆 hotseat!',
    roomLabel: 'In KBC Hotseat',
    arenaTab: 'kbc',
    avatarGradient: 'from-rose-400 via-fuchsia-500 to-purple-600',
    regionTag: 'Nearby Arena',
    level: 14,
    score: 9400,
    online: true,
  },
  {
    id: 'exp_voltstriker',
    handle: 'VoltStriker',
    shortUserId: 'IOIS-7182',
    status: 'Looking for 1v1 Connect-4 Royale challenger right now',
    roomLabel: 'In Game Room',
    arenaTab: 'connect4',
    avatarGradient: 'from-sky-400 via-blue-500 to-indigo-600',
    regionTag: 'India Server',
    level: 12,
    score: 8250,
    online: true,
  },
  {
    id: 'exp_pixelace',
    handle: 'PixelAce',
    shortUserId: 'IOIS-5520',
    status: 'Playing Oh My Card streak — 5 wins in a row!',
    roomLabel: 'In Game Room',
    arenaTab: 'highlow',
    avatarGradient: 'from-emerald-400 via-teal-500 to-cyan-600',
    regionTag: 'Nearby Arena',
    level: 11,
    score: 7600,
    online: true,
  },
  {
    id: 'exp_echoknight',
    handle: 'EchoKnight',
    shortUserId: 'IOIS-6308',
    status: 'Hosting 4-player Ludo Party lobby · open seats left',
    roomLabel: 'In Ludo Match',
    arenaTab: 'ludo',
    avatarGradient: 'from-amber-400 via-orange-500 to-rose-500',
    regionTag: 'India Server',
    level: 10,
    score: 6900,
    online: true,
  },
  {
    id: 'exp_skydrift',
    handle: 'SkyDrift',
    shortUserId: 'IOIS-8841',
    status: 'Speed testing Reflex Duel — beat 190ms reaction time!',
    roomLabel: 'In Game Room',
    arenaTab: 'reflex',
    avatarGradient: 'from-violet-400 via-purple-500 to-fuchsia-600',
    regionTag: 'Nearby Arena',
    level: 9,
    score: 6150,
    online: true,
  },
  {
    id: 'exp_cobaltfox',
    handle: 'CobaltFox',
    shortUserId: 'IOIS-2944',
    status: 'Rolling Jackpot Dice for bonus IOIS Coins tonight',
    roomLabel: 'Online Lobby',
    arenaTab: 'luckywheel',
    avatarGradient: 'from-cyan-400 via-sky-500 to-blue-600',
    regionTag: 'India Server',
    level: 9,
    score: 5820,
    online: true,
  },
  {
    id: 'exp_zenithray',
    handle: 'ZenithRay',
    shortUserId: 'IOIS-3195',
    status: 'Live Math & GK rapid-fire Trivia squad open',
    roomLabel: 'In KBC Hotseat',
    arenaTab: 'kbc',
    avatarGradient: 'from-pink-400 via-rose-500 to-amber-500',
    regionTag: 'Nearby Arena',
    level: 8,
    score: 5400,
    online: true,
  },
  {
    id: 'exp_blazeaura',
    handle: 'BlazeAura',
    shortUserId: 'IOIS-9072',
    status: 'Custom Scrims captain · recruiting active players',
    roomLabel: 'In Game Room',
    arenaTab: 'tournaments',
    avatarGradient: 'from-orange-400 via-red-500 to-rose-600',
    regionTag: 'India Server',
    level: 8,
    score: 4980,
    online: true,
  },
  {
    id: 'exp_lunarspark',
    handle: 'LunarSpark',
    shortUserId: 'IOIS-4763',
    status: 'Completing Mission Rewards for exclusive profile frame',
    roomLabel: 'Online Lobby',
    arenaTab: 'missions',
    avatarGradient: 'from-indigo-400 via-violet-500 to-purple-600',
    regionTag: 'Nearby Arena',
    level: 7,
    score: 4320,
    online: true,
  },
  {
    id: 'exp_aeroblade',
    handle: 'AeroBlade',
    shortUserId: 'IOIS-6650',
    status: 'Undefeated in Space Tic-Tac-Toe 3x3 arena',
    roomLabel: 'In Game Room',
    arenaTab: 'tictactoe',
    avatarGradient: 'from-teal-400 via-emerald-500 to-lime-500',
    regionTag: 'India Server',
    level: 7,
    score: 3910,
    online: true,
  },
  {
    id: 'exp_cyberfinch',
    handle: 'CyberFinch',
    shortUserId: 'IOIS-1198',
    status: 'Grinding Brain Trivia questions for Diamond tier',
    roomLabel: 'Online Lobby',
    arenaTab: 'trivia',
    avatarGradient: 'from-amber-400 via-yellow-500 to-lime-500',
    regionTag: 'Nearby Arena',
    level: 6,
    score: 3450,
    online: true,
  },
  {
    id: 'exp_neonvortex',
    handle: 'NeonVortex',
    shortUserId: 'IOIS-7745',
    status: 'Ready to play any arcade duel · send invite!',
    roomLabel: 'In Game Room',
    arenaTab: 'connect4',
    avatarGradient: 'from-fuchsia-400 via-pink-500 to-rose-600',
    regionTag: 'India Server',
    level: 6,
    score: 3120,
    online: true,
  },
];

const AVATAR_GRADIENTS = [
  'from-emerald-400 via-teal-500 to-cyan-600',
  'from-violet-400 via-purple-500 to-fuchsia-600',
  'from-amber-400 via-orange-500 to-rose-500',
  'from-sky-400 via-blue-500 to-indigo-600',
  'from-rose-400 via-pink-500 to-purple-500',
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  user,
  coinsBalance,
  profileMeta,
  isPlayerLoggedIn,
  isAdminAuthorized,
  siteConfig,
  playerToken,
  friends,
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
  onOpenMenu,
  unreadNotifsCount = 0,
  onOpenNotifications,
  onReplayIntro,
  onOpenPlayerDashboard,
  onOpenEditProfile,
  onOpenGoldShop,
  onOpenVoiceRoom,
  onOpenDailyStreak,
}) => {
  const [copiedIdKey, setCopiedIdKey] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [failedMascots, setFailedMascots] = useState<Record<string, boolean>>({});
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Modals for screenshot interactive options (Ranking / Friends / Coins / Events / Explore player)
  const [activeModal, setActiveModal] = useState<HomeModalType>(null);
  const [selectedExplorePlayer, setSelectedExplorePlayer] = useState<ExplorePlayerRow | null>(null);
  const [exploreExpanded, setExploreExpanded] = useState(false);
  const [gpsEnabled, setGpsEnabled] = useState(false);
  const [gpsCityLabel, setGpsCityLabel] = useState<string | null>(null);
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardEntry[]>([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);

  // Top Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Logged-out inline auth card state
  const [visitorTab, setVisitorTab] = useState<VisitorTab>('login');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showInlineLoginPw, setShowInlineLoginPw] = useState(false);
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showInlineRegPw, setShowInlineRegPw] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setAvatarError(false);
  }, [user.id, user.avatarUrl]);

  // Fetch live arena leaderboard silently for Ranking & Explore sections
  const fetchLeaderboardData = async () => {
    setLeaderboardLoading(true);
    try {
      const res = await LiveApi.getArenaLeaderboard();
      if (Array.isArray(res?.leaderboard)) {
        setLeaderboard(res.leaderboard);
      }
    } catch {
      // Fall back gracefully to local/fictional players
    } finally {
      setLeaderboardLoading(false);
    }
  };

  useEffect(() => {
    void fetchLeaderboardData();
  }, [isPlayerLoggedIn]);

  // Debounced username uniqueness check for inline registration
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

  // STRICT LOGIN & REGISTRATION GATE FOR EVERY HOME OPTION
  const requireLogin = (fn: () => void, featureLabel?: string) => {
    soundEngine.playClick();
    if (!isPlayerLoggedIn) {
      showToast(
        featureLabel
          ? `Login or Register to access ${featureLabel}!`
          : 'Login or Register to open any Home option!'
      );
      onOpenAuth('login');
      return;
    }
    fn();
  };

  const launchGameMode = (arenaSubTab?: ArenaGameTab, label?: string) => {
    requireLogin(() => {
      onNavigateTab('arena', arenaSubTab);
    }, label || 'Games');
  };

  const handleToggleGpsExplore = () => {
    requireLogin(() => {
      if (gpsEnabled) {
        setGpsEnabled(false);
        setGpsCityLabel(null);
        showToast('Showing all global & arena players.');
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          () => {
            setGpsEnabled(true);
            setGpsCityLabel(profileMeta.city || 'Nearby Region');
            showToast('Nearby regional arena filter enabled!');
          },
          () => {
            setGpsEnabled(true);
            setGpsCityLabel(profileMeta.city || 'Nearby Region');
            showToast('Showing regional IOIS Arena players nearby.');
          },
          { timeout: 3500 }
        );
      } else {
        setGpsEnabled(true);
        setGpsCityLabel(profileMeta.city || 'Nearby Region');
        showToast('Showing regional IOIS Arena players.');
      }
    }, 'Nearby Explore');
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
      });
      setRegPassword('');
      setShowInlineRegPw(false);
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
    const cleanedUserId = loginIdentifier.trim().toUpperCase().replace(/^@/, '');
    if (!cleanedUserId || !loginPassword) {
      setAuthError('Enter both your User ID and password.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await LiveApi.loginAccount({
        identifier: cleanedUserId,
        password: loginPassword,
      });
      if (!res.ok) {
        setLoginPassword('');
        setAuthError(res.error || 'Invalid User ID or password.');
        return;
      }
      setLoginPassword('');
      setShowInlineLoginPw(false);
      soundEngine.playChime();
      onPlayerAuthenticated(res.user, res.token, res.clientPrefs, res.adminToken);
    } catch (err) {
      setLoginPassword('');
      setAuthError(err instanceof Error ? err.message : 'Invalid User ID or password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const xpProgressPct = xpForNextLevel(user.xp).progressPct;
  const isVerifiedAccount =
    user.approvalStatus === 'approved' || user.kycStatus === 'verified' || user.role === 'admin';
  // Control Panel entry visible only when unlocked for Master Owner or approved Control user
  const showAdminEntry = Boolean(
    isPlayerLoggedIn && isAdminAuthorized && (user.isMasterOwner || user.id === 'admin_rainaksh' || user.canAccessControl)
  );

  // Merged fictional + live sanitized leaderboard rows for Explore directory
  const explorePlayers = useMemo(() => {
    const liveRows: ExplorePlayerRow[] = leaderboard
      .filter((entry) => entry.userId !== user.id)
      .slice(0, 6)
      .map((entry, idx) => {
        const cleanHandle = entry.username
          ? `@${entry.username}`
          : entry.userName || `Player_${entry.shortUserId}`;
        const games: ArenaGameTab[] = ['kbc', 'connect4', 'ludo', 'trivia', 'highlow', 'reflex'];
        const statuses = [
          'Active in कौन बनेगा RGN CHAMPION 🏆 Arena',
          'Open for ranked Connect-4 or Ludo challenge',
          'Boosting XP & IOIS Coins in Live Arena',
          'Playing high-streak Brain Trivia & Oh My Card',
        ];
        const roomLabels = ['In Voice Room', 'In Game Room', 'In KBC Hotseat', 'In Voice Room'];
        return {
          id: `live_${entry.userId}`,
          handle: cleanHandle,
          shortUserId: entry.shortUserId || `IOIS-${3000 + idx}`,
          status: statuses[idx % statuses.length],
          roomLabel: roomLabels[idx % roomLabels.length],
          arenaTab: games[idx % games.length],
          avatarGradient: AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length],
          regionTag: idx % 2 === 0 ? 'Nearby Arena' : 'India Server',
          level: entry.level || 5,
          score: entry.score || 1200,
          online: true,
        };
      });

    const combined = [...liveRows, ...FICTIONAL_EXPLORE_PLAYERS];
    const filtered = gpsEnabled
      ? combined.filter((p) => p.regionTag === 'Nearby Arena')
      : combined;
    return exploreExpanded ? filtered : filtered.slice(0, 8);
  }, [leaderboard, user.id, gpsEnabled, exploreExpanded]);

  // Unified Ranking List combining live leaderboard + fictional IOIS competitors
  const rankingRows = useMemo(() => {
    if (leaderboard.length > 0) {
      return leaderboard.slice(0, 15).map((entry, idx) => ({
        rank: idx + 1,
        id: entry.userId,
        handle: entry.username ? `@${entry.username}` : entry.userName,
        shortUserId: entry.shortUserId,
        level: entry.level || 1,
        wins: entry.gamesWon || 0,
        score: entry.score || 0,
        isSelf: entry.userId === user.id,
      }));
    }
    return FICTIONAL_EXPLORE_PLAYERS.map((p, idx) => ({
      rank: idx + 1,
      id: p.id,
      handle: p.handle,
      shortUserId: p.shortUserId,
      level: p.level,
      wins: Math.max(4, p.level * 2),
      score: p.score,
      isSelf: false,
    }));
  }, [leaderboard, user.id]);

  // Instant Search Index across Games, Events, Ranking, Slider & Themes (all gated by requireLogin)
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
            ...FEATURED_WIDE_TILES.map((tile) => ({
              id: `featured_${tile.id}`,
              title: tile.title,
              subtitle: isPlayerLoggedIn ? tile.subtitle : 'Login required to play',
              icon: tile.fallbackIcon,
              onSelect: () => launchGameMode(tile.arenaTab, tile.title),
            })),
            ...GAME_GRID_TILES.map((tile) => ({
              id: `game_${tile.id}`,
              title: tile.title,
              subtitle: isPlayerLoggedIn ? tile.subtitle : 'Login required to play',
              icon: tile.fallbackIcon,
              onSelect: () => launchGameMode(tile.arenaTab, tile.title),
            })),
          ]
        : []),
      ...(siteConfig.voice3dEnabled
        ? [
            {
              id: 'mod_voiceroom',
              title: 'WePlay Voice Room (9 Mics · KTV · Draw)',
              subtitle: isPlayerLoggedIn ? 'Join live party mics & send gifts' : 'Login to join Voice Room',
              icon: Mic,
              onSelect: () =>
                requireLogin(() => {
                  if (onOpenVoiceRoom) {
                    onOpenVoiceRoom('GLOBAL');
                  } else {
                    onNavigateTab('voice3d');
                  }
                }, 'Voice Room'),
            },
          ]
        : []),
      {
        id: 'mod_ranking',
        title: 'Global Ranking & Leaderboard',
        subtitle: isPlayerLoggedIn ? 'Live scores & player ranks' : 'Login to inspect rankings',
        icon: Trophy,
        onSelect: () =>
          requireLogin(() => {
            void fetchLeaderboardData();
            setActiveModal('ranking');
          }, 'Ranking'),
      },
      {
        id: 'mod_friends',
        title: 'Friends & Squad Invites',
        subtitle: isPlayerLoggedIn ? 'Invite players to Game Room' : 'Login to view squad',
        icon: Users,
        onSelect: () => requireLogin(() => setActiveModal('friends'), 'Friends'),
      },
      {
        id: 'mod_events',
        title: 'Live Events & Hotseat Cups',
        subtitle: isPlayerLoggedIn ? 'Daily events & Coins cups' : 'Login to view Events',
        icon: Star,
        onSelect: () => requireLogin(() => setActiveModal('events'), 'Events'),
      },
      ...(onOpenWallpaperStudio
        ? [
            {
              id: 'mod_themes',
              title: 'Live Wallpapers & Themes',
              subtitle: 'Custom background per screen',
              icon: Palette,
              onSelect: () => requireLogin(() => onOpenWallpaperStudio(), 'Themes'),
            },
          ]
        : []),
      ...(isPlayerLoggedIn
        ? [
            {
              id: 'mod_profile',
              title: 'My Player Dashboard & Verified ID',
              subtitle: `${user.shortUserId} · Moments, BFF & Profile`,
              icon: ShieldCheck,
              onSelect: () => {
                if (onOpenPlayerDashboard) {
                  onOpenPlayerDashboard();
                } else {
                  onOpenAuth('profile');
                }
              },
            },
          ]
        : []),
      ...(showAdminEntry
        ? [
            {
              id: 'mod_admin',
              title: 'Control Panel',
              subtitle: 'Control Access, Gaming & Players',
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
    onOpenWallpaperStudio,
    showAdminEntry,
    siteConfig.arenaGamingEnabled,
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
    if (!isPlayerLoggedIn) {
      requireLogin(() => {}, 'Search');
      return;
    }
    if (!searchQuery.trim()) return;
    if (filteredSearchResults.length > 0) {
      filteredSearchResults[0].onSelect();
      setSearchQuery('');
      setSearchFocused(false);
    }
  };

  // Render Beveled Arcade Game Banner Card matching the screenshot
  const renderBeveledGameBanner = (tile: GameLobbyTile, isFeatured = false) => {
    const FallbackIcon = tile.fallbackIcon;
    const hasImage = Boolean(tile.mascotSrc && !failedMascots[tile.id]);

    return (
      <div key={tile.id} className="relative pt-1">
        {tile.cornerTag && (
          <span
            className={`absolute -top-0.5 left-2.5 z-20 px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide uppercase pointer-events-none ${tile.cornerTag.className}`}
          >
            {tile.cornerTag.text}
          </span>
        )}
        <button
          type="button"
          onClick={() => launchGameMode(tile.arenaTab, tile.title)}
          className={`group arcade-bevel-shell w-full text-left shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tile.frameRim}`}
        >
          <div
            className={`arcade-bevel-inner w-full bg-gradient-to-r ${tile.surfaceGradient} flex items-center justify-between ${
              isFeatured
                ? 'min-h-[92px] sm:min-h-[108px] pl-4 sm:pl-6 pr-0'
                : 'min-h-[84px] sm:min-h-[96px] pl-3.5 pr-0'
            }`}
          >
            {/* Subtle arcade backdrop shapes */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-6 left-1/3 w-20 h-20 rounded-full bg-white/15 blur-sm"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-2 right-24 w-10 h-10 rounded-full border-4 border-white/12"
            />

            {/* Left Copy Column */}
            <div className="relative z-10 min-w-0 pr-2 py-2.5 flex flex-col justify-center">
              <span className="text-sm sm:text-base font-black text-white tracking-tight leading-tight drop-shadow-sm line-clamp-2">
                {tile.title}
              </span>
              <p className="text-[11px] font-semibold text-white/90 mt-0.5 line-clamp-1">
                {tile.subtitle}
              </p>
            </div>

            {/* Right Mascot Artwork / Crisp SVG Slot */}
            <div
              className={`relative shrink-0 self-stretch flex items-center justify-end overflow-hidden ${
                isFeatured ? 'w-28 sm:w-40' : 'w-20 sm:w-28'
              }`}
            >
              {hasImage ? (
                <div className="relative w-full h-full flex items-center justify-end">
                  <img
                    src={tile.mascotSrc}
                    alt={tile.title}
                    referrerPolicy="no-referrer"
                    decoding="sync"
                    onError={() => setFailedMascots((prev) => ({ ...prev, [tile.id]: true }))}
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-200 select-none"
                  />
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r ${tile.fadeFrom} to-transparent`}
                  />
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center pr-2.5">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/18 border border-white/30 flex items-center justify-center text-white shadow-inner group-hover:scale-105 transition-transform">
                    <FallbackIcon className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow" />
                  </div>
                </div>
              )}
            </div>
          </div>
        </button>
      </div>
    );
  };

  // Top Screenshot-Matched Circular Orbs Row (Ranking · Tasks · Friends · Slider [+ Admin for RAINAKSH])
  const circularShortcuts = [
    {
      id: 'ranking',
      label: 'Ranking',
      icon: Trophy,
      orbClass: 'from-violet-500 via-purple-600 to-fuchsia-600 ring-violet-200 dark:ring-violet-700 text-amber-300',
      badgeDot: false,
      onClick: () =>
        requireLogin(() => {
          void fetchLeaderboardData();
          setActiveModal('ranking');
        }, 'Ranking'),
    },
    {
      id: 'tasks',
      label: 'Tasks',
      icon: ClipboardCheck,
      orbClass: 'from-sky-400 via-cyan-500 to-blue-600 ring-sky-200 dark:ring-sky-700 text-white',
      badgeDot: true,
      onClick: () => launchGameMode('missions', 'Tasks'),
    },
    {
      id: 'friends',
      label: 'Friends',
      icon: Users,
      orbClass: 'from-emerald-400 via-teal-500 to-green-600 ring-emerald-200 dark:ring-emerald-700 text-white',
      badgeDot: false,
      onClick: () => requireLogin(() => setActiveModal('friends'), 'Friends'),
    },
    {
      id: 'voice',
      label: 'Voice',
      icon: Mic,
      orbClass: 'from-fuchsia-500 via-violet-600 to-blue-600 ring-violet-200 dark:ring-violet-700 text-white',
      badgeDot: false,
      onClick: () =>
        requireLogin(() => {
          soundEngine.playClick();
          if (onOpenVoiceRoom) onOpenVoiceRoom();
          else onNavigateTab('voice3d');
        }, 'Voice Room'),
    },
    ...(showAdminEntry
      ? [
          {
            id: 'admin',
            label: 'Admin',
            icon: ShieldCheck,
            orbClass: 'from-amber-400 via-amber-500 to-orange-600 ring-amber-200 text-slate-950',
            badgeDot: false,
            onClick: () => {
              soundEngine.playClick();
              onNavigateTab('admin');
            },
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-3.5 sm:gap-4 max-w-5xl w-full mx-auto overflow-x-hidden">
      {/* Feedback Toast when logged-out visitor clicks a gated feature */}
      {statusToast && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-2xl bg-slate-900 text-white text-xs font-bold flex flex-wrap items-center justify-between gap-2 border border-amber-400/50 shadow-lg"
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
                Login / Register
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

      {/* 1. Player Top Header Strip: Avatar + Coin Pill (+) on Left · Notifications / Events / Admin on Right (logged-in only) */}
      {isPlayerLoggedIn && (
        <section className="iois-card px-3 sm:px-4 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 overflow-hidden">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {/* Player Circular Avatar */}
            <button
              type="button"
              onClick={() =>
                requireLogin(
                  () => (onOpenPlayerDashboard ? onOpenPlayerDashboard() : onOpenProfileEditor()),
                  'My Dashboard'
                )
              }
              aria-label="Open My Player Dashboard"
              className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-slate-950 border-2 border-amber-400 shrink-0 flex items-center justify-center shadow-sm ${getAvatarFrameClass(
                user.avatarFrame
              )}`}
            >
              <img
                src={!avatarError ? resolvePlayerAvatar(user.avatarUrl) : RGN_LOGO_URL}
                alt={user.name}
                referrerPolicy="no-referrer"
                loading="eager"
                decoding="sync"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover object-center"
              />
            </button>

            {/* Screenshot-Matched Coin Balance Pill with "+" button (3D) */}
            <button
              type="button"
              onClick={() =>
                requireLogin(
                  () => (onOpenGoldShop ? onOpenGoldShop() : setActiveModal('coins')),
                  'Gold Shop'
                )
              }
              className="btn-3d btn-3d-amber inline-flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 dark:from-amber-900/90 dark:to-amber-950/90 border border-amber-300 dark:border-amber-600 shrink-0"
              title="Open Gold Shop & Recharge Coins"
            >
              <span className="w-5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-inner shrink-0">
                <Coins className="w-3 h-3" />
              </span>
              <span className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 dark:text-amber-100 tabular-nums">
                {coinsBalance.toLocaleString()}
              </span>
              <span className="w-4 h-4 rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200 flex items-center justify-center shrink-0">
                <Plus className="w-3 h-3" />
              </span>
            </button>

            {/* Identity Tag */}
            <div className="hidden sm:flex items-center gap-2 min-w-0 pl-1 overflow-hidden">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-xs font-extrabold text-slate-900 dark:text-white truncate">
                  <span className="truncate">{user.name}</span>
                  {isVerifiedAccount && (
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  )}
                </div>
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {user.shortUserId} · Lv.{user.level}
                </div>
              </div>
            </div>
          </div>

          {/* Right Controls: Notifications + Events Star + Admin */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 ml-auto">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Notifications"
                className="btn-3d btn-3d-light relative flex flex-col items-center p-1 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 overflow-hidden shrink-0"
              >
                <span className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 dark:from-amber-900/70 dark:to-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Bell className="w-3.5 h-3.5" />
                </span>
                {unreadNotifsCount > 0 && (
                  <span className="pointer-events-none absolute top-1 right-1 w-2 h-2 rounded-full bg-rose-500 border border-white dark:border-slate-900" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => requireLogin(() => setActiveModal('events'), 'Events')}
              className="btn-3d btn-3d-sky flex flex-col items-center px-2.5 py-1 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100 dark:from-sky-950/90 dark:to-slate-900 border border-sky-200 dark:border-sky-700 text-[10px] font-extrabold text-sky-800 dark:text-sky-200 shrink-0"
            >
              <span className="w-6 h-6 rounded-full bg-gradient-to-b from-sky-400 to-blue-600 text-white flex items-center justify-center shadow-inner">
                <Star className="w-3.5 h-3.5 fill-current" />
              </span>
              <span className="mt-1 leading-none">Events</span>
            </button>

            {showAdminEntry && (
              <button
                type="button"
                onClick={() => onNavigateTab('admin')}
                className="btn-3d btn-3d-amber flex flex-col items-center px-2.5 py-1 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-400 border border-amber-500 text-[10px] font-extrabold text-slate-950 shrink-0"
              >
                <span className="w-6 h-6 rounded-full bg-slate-950/15 text-slate-950 flex items-center justify-center">
                  <Shield className="w-3.5 h-3.5" />
                </span>
                <span className="mt-1 leading-none">Admin</span>
              </button>
            )}
          </div>
        </section>
      )}

      {/* 2. Screenshot-Matched Circular Orbs Row (3D Option Buttons + High-Contrast Labels over Background) */}
      <section
        aria-label="Quick Lobby Shortcuts"
        className="iois-card px-2 sm:px-4 py-3 overflow-hidden"
      >
        <div
          className={`grid ${
            showAdminEntry
              ? 'grid-cols-3 min-[430px]:grid-cols-5'
              : 'grid-cols-2 min-[360px]:grid-cols-4'
          } gap-2 sm:gap-3.5 max-w-2xl mx-auto`}
        >
          {circularShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group option-tile-3d relative min-w-0 overflow-hidden rounded-2xl px-1.5 sm:px-2 py-2.5 sm:py-3 flex flex-col items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <div className="relative shrink-0">
                  <div
                    className={`orb-3d w-11 h-11 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b ${item.orbClass} border-2 border-white/60 dark:border-white/25 flex items-center justify-center`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 left-2 right-2 h-2.5 rounded-full bg-white/30 blur-[1px]"
                    />
                    <Icon className="relative z-10 w-5 h-5 sm:w-6 sm:h-6 drop-shadow-sm" />
                  </div>
                  {item.badgeDot && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 right-0 w-3 h-3 rounded-full bg-rose-500 border-2 border-white dark:border-slate-900 shadow-xs"
                    />
                  )}
                </div>
                <span className="text-[10.5px] sm:text-xs font-extrabold leading-tight text-center text-slate-900 dark:text-white tracking-tight break-words max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Screenshot-Matched "Games" Section: Header + Game Room + 2 Wide Banners + 4x2 Grid */}
      <section className="iois-card p-3.5 sm:p-5 space-y-3.5">
        {/* Header Row: "Games" + Game Room */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Games
            </h1>
            {!isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
              >
                <Lock className="w-3 h-3 shrink-0" />
                <span>Sign in required</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {siteConfig.voice3dEnabled && (
              <button
                type="button"
                onClick={() =>
                  requireLogin(() => {
                    if (onOpenVoiceRoom) {
                      onOpenVoiceRoom('GLOBAL');
                    } else {
                      onNavigateTab('voice3d');
                    }
                  }, 'Voice Room')
                }
                className="btn-3d btn-3d-sky inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-b from-sky-400 to-sky-600 text-white text-xs font-extrabold whitespace-nowrap shrink-0"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Voice Room</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => launchGameMode('tournaments', 'Game Room')}
              className="btn-3d btn-3d-light inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-900 dark:text-white whitespace-nowrap shrink-0"
            >
              <DoorOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Game Room</span>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
            </button>
          </div>
        </div>

        {/* Recently Played Mini Strip (3D Option Chips — Zero Side Scroll) */}
        <div className="flex flex-wrap items-center gap-2 pb-1.5 pt-0.5">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
            Recently played:
          </span>
          {RECENTLY_PLAYED_CHIPS.map((chip) => {
            const ChipIcon = chip.icon;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => launchGameMode(chip.arenaTab, chip.label)}
                className="btn-3d btn-3d-light inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0"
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

        {/* 2 Full-Width Beveled Featured Banners */}
        <div className="space-y-2.5">
          {FEATURED_WIDE_TILES.map((tile) => renderBeveledGameBanner(tile, true))}
        </div>

        {/* 2-Column Beveled Arcade Banners Grid (4 rows x 2 columns on all screens matching screenshot!) */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5">
          {GAME_GRID_TILES.map((tile) => renderBeveledGameBanner(tile, false))}
        </div>

        {/* Compact Quick Search Inside Lobby */}
        <div className="relative z-20 pt-1">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search KBC Hotseat, Oh My Card, Jackpot Dice, Rooms..."
              aria-label="Search games, ranking, or features"
              className="w-full min-h-[40px] pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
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
                        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors min-h-[46px]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                              {res.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
                  No matching games or options found.
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Top Champions Podium (Real Live Leaderboard Top 3) */}
      {leaderboard.length > 0 && (() => {
        const top3 = leaderboard.slice(0, 3);
        const order = [
          top3[1] ? { entry: top3[1], rank: 2, height: 'pt-6', ring: 'border-slate-300 bg-slate-300/20 text-slate-200', pedestal: 'from-slate-400/25 to-slate-600/20 border-slate-400/40', label: '2nd' } : null,
          top3[0] ? { entry: top3[0], rank: 1, height: 'pt-2', ring: 'border-amber-400 bg-amber-400/25 text-amber-200', pedestal: 'from-amber-400/30 to-amber-600/15 border-amber-400/60', label: '1st' } : null,
          top3[2] ? { entry: top3[2], rank: 3, height: 'pt-8', ring: 'border-orange-400 bg-orange-400/20 text-orange-200', pedestal: 'from-orange-500/25 to-amber-900/20 border-orange-400/40', label: '3rd' } : null,
        ].filter((x): x is NonNullable<typeof x> => Boolean(x));

        return (
          <section className="iois-card p-3.5 sm:p-4 space-y-3 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white truncate">
                    Top Champions Podium
                  </h2>
                  <p className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
                    Live top performers in the Gaming Arena
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => requireLogin(() => onNavigateTab('arena'), 'Gaming Arena')}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold shrink-0 transition-colors"
              >
                Play to Climb
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 items-end">
              {order.map(({ entry, rank, height, ring, pedestal, label }) => {
                const displayName = entry.username ? `@${entry.username}` : entry.userName;
                const initial = (entry.userName || entry.username || 'P').slice(0, 1).toUpperCase();
                return (
                  <div key={entry.userId} className={`flex flex-col items-center ${height}`}>
                    {rank === 1 && (
                      <Crown className="w-5 h-5 text-amber-400 fill-amber-400/30 mb-1 animate-pulse" />
                    )}
                    <div
                      className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 font-black text-base flex items-center justify-center shadow-md ${ring}`}
                    >
                      {initial}
                    </div>
                    <div className="text-[11px] font-extrabold text-slate-900 dark:text-white mt-1.5 truncate max-w-full text-center">
                      {displayName}
                    </div>
                    <div
                      className={`mt-1.5 w-full rounded-t-2xl border-t border-x bg-gradient-to-b px-1.5 py-2 text-center ${pedestal}`}
                    >
                      <div className="text-[11px] font-black text-slate-900 dark:text-white">
                        {label}
                      </div>
                      <div className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        {(entry.score || 0).toLocaleString()} pts
                      </div>
                      <div className="text-[9.5px] text-slate-600 dark:text-slate-300">
                        Lv {entry.level || 1} · {entry.gamesWon || 0}W
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })()}

      {/* 4. Direct System Launchers (Separate Pages / Popups — Zero Long Page Stacking) */}
      <section className="iois-card p-3.5 sm:p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm sm:text-base font-black tracking-tight text-slate-900 dark:text-white">
            More Systems (Open Directly)
          </h2>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Separate Page / Popup
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          <button
            type="button"
            onClick={() => requireLogin(() => setActiveModal('explore'), 'Explore Players')}
            className="btn-3d btn-3d-light p-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-1.5 hover:border-emerald-400"
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Search className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
              Explore Players
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
              Open popup · Live rooms
            </div>
          </button>

          {siteConfig.voice3dEnabled && (
            <button
              type="button"
              onClick={() => requireLogin(() => onNavigateTab('voice3d'), 'Voice Room')}
              className="btn-3d btn-3d-light p-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-1.5 hover:border-sky-400"
            >
              <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center">
                <Mic className="w-4 h-4" />
              </div>
              <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                Voice Rooms
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
                Open 9-Mic stage
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={() => requireLogin(() => onNavigateTab('arena'), 'Arena')}
            className="btn-3d btn-3d-light p-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-1.5 hover:border-amber-400"
          >
            <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Gamepad2 className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
              Gaming Arena
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
              All live games
            </div>
          </button>

          <button
            type="button"
            onClick={() => requireLogin(() => onNavigateTab('remotedesk'), 'Rainaksh Desk')}
            className="btn-3d btn-3d-light p-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-1.5 hover:border-rose-400"
          >
            <div className="w-8 h-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Signal className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
              Rainaksh Desk
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
              Screen share page
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isPlayerLoggedIn) {
                onOpenAuth('login');
                return;
              }
              if (onOpenPlayerDashboard) {
                onOpenPlayerDashboard();
              } else {
                onOpenAuth('profile');
              }
            }}
            className="btn-3d btn-3d-light p-3 rounded-2xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-left flex flex-col gap-1.5 hover:border-violet-400 col-span-2 sm:col-span-1"
          >
            <div className="w-8 h-8 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
              {isPlayerLoggedIn ? 'My Profile & ID' : 'Log In / Join'}
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-tight">
              {isPlayerLoggedIn ? user.shortUserId : 'Open account popup'}
            </div>
          </button>
        </div>
      </section>

      {/* ========================================================================
          INTERACTIVE POPUP MODALS FOR EVERY HOME SCREEN OPTION (LOGGED-IN ONLY)
          ======================================================================== */}

      {/* Modal 1: Global Ranking Modal */}
      {isPlayerLoggedIn && activeModal === 'ranking' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[86dvh] overflow-hidden border border-purple-200 dark:border-purple-800 shadow-2xl flex flex-col">
            <div className="px-5 py-4 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="w-5 h-5 text-amber-300" />
                <div>
                  <h3 className="text-base font-black">Global Arena Ranking</h3>
                  <p className="text-[11px] text-purple-100">
                    Top RGN players ranked by wins, XP &amp; Coins score
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close Ranking"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
              {leaderboardLoading ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-500">
                  Loading live rankings...
                </div>
              ) : (
                rankingRows.map((row) => (
                  <div
                    key={row.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                      row.isSelf
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          row.rank === 1
                            ? 'bg-amber-400 text-slate-950'
                            : row.rank === 2
                            ? 'bg-slate-300 text-slate-900'
                            : row.rank === 3
                            ? 'bg-orange-400 text-slate-950'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {row.rank}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {row.handle} {row.isSelf && '(You)'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {row.shortUserId} · Lv.{row.level} · {row.wins} Wins
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xs font-mono font-black text-purple-600 dark:text-purple-300 tabular-nums">
                        {row.score.toLocaleString()} pts
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/90">
              <button
                type="button"
                onClick={() => void fetchLeaderboardData()}
                className="iois-btn bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  onNavigateTab('arena', 'kbc');
                }}
                className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Climb Ranks in Arena</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Friends & Squad Hub Modal */}
      {isPlayerLoggedIn && activeModal === 'friends' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[86dvh] overflow-hidden border border-emerald-200 dark:border-emerald-800 shadow-2xl flex flex-col">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Users className="w-5 h-5 text-white" />
                <div>
                  <h3 className="text-base font-black">Friends &amp; Gaming Squad</h3>
                  <p className="text-[11px] text-emerald-50">
                    Share your Gaming ID or invite active RGN players
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close Friends"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-4 flex-1">
              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 uppercase">
                    Your Invite Tag
                  </div>
                  <div className="text-sm font-mono font-black text-slate-900 dark:text-white truncate">
                    {user.shortUserId} · {user.fixedGamingId}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyId(user.fixedGamingId, 'modal_invite')}
                  className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                >
                  {copiedIdKey === 'modal_invite' ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedIdKey === 'modal_invite' ? 'Copied' : 'Copy ID'}</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  Active RGN Players Online ({friends.length + FICTIONAL_EXPLORE_PLAYERS.slice(0, 5).length})
                </div>
                {friends.map((fr) => (
                  <div
                    key={fr.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {fr.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {fr.shortUserId} · {fr.relationshipTag}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        onNavigateTab('arena', 'tournaments');
                      }}
                      className="iois-btn bg-sky-600 hover:bg-sky-500 text-white"
                    >
                      Invite Room
                    </button>
                  </div>
                ))}

                {FICTIONAL_EXPLORE_PLAYERS.slice(0, 5).map((p) => (
                  <div
                    key={p.id}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full bg-gradient-to-br ${p.avatarGradient} text-white font-black text-xs flex items-center justify-center shrink-0`}
                      >
                        {p.handle.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {p.handle}
                        </div>
                        <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          {p.roomLabel} · {p.shortUserId}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModal(null);
                        onNavigateTab('arena', p.arenaTab);
                      }}
                      className="iois-btn bg-emerald-600 hover:bg-emerald-500 text-white shrink-0"
                    >
                      Join Match
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Coins Vault Modal */}
      {isPlayerLoggedIn && activeModal === 'coins' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full overflow-hidden border border-amber-300 dark:border-amber-700 shadow-2xl">
            <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-slate-950 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Coins className="w-6 h-6" />
                <div>
                  <h3 className="text-base font-black">RGN Coins Vault</h3>
                  <p className="text-[11px] font-bold opacity-85">
                    Play games &amp; KBC Hotseat to win free Coins
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-full bg-slate-950/15 hover:bg-slate-950/25"
                aria-label="Close Coins Vault"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-center space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Available Balance
                </div>
                <div className="text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  {coinsBalance.toLocaleString()} Coins
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Level {user.level} ({xpProgressPct}% XP) · {user.gamesWon} Match Wins
                </div>
              </div>

              {onOpenGoldShop && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onOpenGoldShop();
                  }}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#FF7A45] to-[#FF4A4E] text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg"
                >
                  <Coins className="w-4 h-4" />
                  <span>Open Gold Shop (Buy Coins via UPI)</span>
                </button>
              )}

              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  Top Ways to Earn More Coins:
                </div>
                {[
                  {
                    title: 'कौन बनेगा RGN CHAMPION 🏆',
                    reward: 'Win up to 10,000 Coins',
                    tab: 'kbc' as ArenaGameTab,
                  },
                  {
                    title: 'Oh My Card High-Low Duel',
                    reward: 'Double streak payouts',
                    tab: 'highlow' as ArenaGameTab,
                  },
                  {
                    title: 'Jackpot Dice Lucky Roll',
                    reward: '+350 Coins per Lucky 7 hit',
                    tab: 'luckywheel' as ArenaGameTab,
                  },
                  {
                    title: 'Daily Tasks & Missions',
                    reward: 'Free Coin & Badge chests',
                    tab: 'missions' as ArenaGameTab,
                  },
                ].map((way) => (
                  <button
                    key={way.tab}
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      onNavigateTab('arena', way.tab);
                    }}
                    className="w-full p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-left transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {way.title}
                      </div>
                      <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                        {way.reward}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Events Center Modal */}
      {isPlayerLoggedIn && activeModal === 'events' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full overflow-hidden border border-sky-300 dark:border-sky-800 shadow-2xl">
            <div className="px-5 py-4 bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Star className="w-5 h-5 fill-current text-amber-300" />
                <div>
                  <h3 className="text-base font-black">Live Arena Events</h3>
                  <p className="text-[11px] text-sky-100">
                    Special cups, daily challenges &amp; bonus rewards
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white"
                aria-label="Close Events"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  onNavigateTab('arena', 'kbc');
                }}
                className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-[#C85A32] to-[#7D2818] text-white text-left flex items-center justify-between gap-3 shadow-md"
              >
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-200">
                    Featured Show Event
                  </div>
                  <div className="text-sm font-black">कौन बनेगा RGN CHAMPION 🏆</div>
                  <div className="text-[11px] text-white/90">Live API GK + Math Hotseat Test</div>
                </div>
                <Crown className="w-7 h-7 text-amber-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  if (onOpenDailyStreak) {
                    onOpenDailyStreak();
                  } else {
                    onNavigateTab('arena', 'missions');
                  }
                }}
                className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between gap-3 hover:border-emerald-400"
              >
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    7-Day Login Streak &amp; Bonus Calendar
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Claim daily Gold Coins, XP boosts &amp; Day 7 Mega Chest
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-500 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Explore Player / Quick-Join Room Modal */}
      {isPlayerLoggedIn && selectedExplorePlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full overflow-hidden border border-emerald-300 dark:border-emerald-700 shadow-2xl">
            <div className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-full bg-gradient-to-br ${selectedExplorePlayer.avatarGradient} text-white font-black text-base flex items-center justify-center shadow-md shrink-0`}
                  >
                    {selectedExplorePlayer.handle.replace(/^@/, '').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-black text-slate-900 dark:text-white truncate">
                      {selectedExplorePlayer.handle}
                    </h3>
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {selectedExplorePlayer.shortUserId} · Lv.{selectedExplorePlayer.level}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedExplorePlayer(null)}
                  className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  aria-label="Close Player Card"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                  <Signal className="w-3 h-3" />
                  <span>{selectedExplorePlayer.roomLabel}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedExplorePlayer.status}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {siteConfig.voice3dEnabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExplorePlayer(null);
                      if (onOpenVoiceRoom) {
                        onOpenVoiceRoom('GLOBAL');
                      } else {
                        onNavigateTab('voice3d');
                      }
                    }}
                    className="flex-1 min-w-[120px] min-h-[44px] px-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md"
                  >
                    <Mic className="w-4 h-4 shrink-0" />
                    <span>Join Voice Room</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const targetTab = selectedExplorePlayer.arenaTab;
                    setSelectedExplorePlayer(null);
                    onNavigateTab('arena', targetTab);
                  }}
                  className="flex-1 min-w-[110px] min-h-[44px] px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md"
                >
                  <Gamepad2 className="w-4 h-4 shrink-0" />
                  <span>Play Game</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExplorePlayer(null);
                    setActiveModal('friends');
                  }}
                  className="flex-1 sm:flex-none min-w-[100px] min-h-[44px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs"
                >
                  Add Squad
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Explore Players & Live Rooms Popup Modal */}
      {isPlayerLoggedIn && activeModal === 'explore' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full max-h-[86dvh] overflow-hidden border border-emerald-200 dark:border-emerald-800 shadow-2xl flex flex-col">
            <div className="px-5 py-4 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5">
                <Search className="w-5 h-5 text-emerald-100" />
                <div>
                  <h3 className="text-base font-black">Explore Players &amp; Live Rooms</h3>
                  <p className="text-[11px] text-emerald-100">
                    Tap any player to jump into their room or squad
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label="Close explore modal"
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                {gpsEnabled && gpsCityLabel ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{gpsCityLabel}</span>
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Active rooms &amp; community players
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleToggleGpsExplore}
                  className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{gpsEnabled ? 'Show all' : 'Nearby GPS'}</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {explorePlayers.map((player) => (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => {
                      setActiveModal(null);
                      setSelectedExplorePlayer(player);
                    }}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl px-2 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`relative w-10 h-10 rounded-full bg-gradient-to-br ${player.avatarGradient} flex items-center justify-center text-white font-black text-xs shadow-sm shrink-0`}
                      >
                        <span>{player.handle.replace(/^@/, '').slice(0, 2).toUpperCase()}</span>
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-1.5">
                          <span className="text-xs font-extrabold text-slate-900 dark:text-white break-words">
                            {player.handle}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            Lv.{player.level}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug break-words">
                          {player.status}
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-bold whitespace-nowrap shrink-0">
                      <Signal className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>{player.roomLabel}</span>
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setExploreExpanded((prev) => !prev)}
                className="w-full min-h-[40px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{exploreExpanded ? 'Show fewer players' : 'Load more players'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
