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
  Gamepad2,
  Grid,
  Image as ImageIcon,
  Lock,
  LogIn,
  MapPin,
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
import mascotRooms from '../assets/images/game_mascot_rooms_1796873413462.jpg';
import mascotConnect4 from '../assets/images/game_mascot_connect4_1796873413387.jpg';
import mascotTictactoe from '../assets/images/game_mascot_tictactoe_1796873413906.jpg';
import mascotLudo from '../assets/images/game_mascot_ludo_1796873414819.jpg';
import mascotTrivia from '../assets/images/game_mascot_trivia_1796873413679.jpg';
import mascotReflex from '../assets/images/game_mascot_reflex_1796873415191.jpg';
import mascotIoisChampion from '../assets/images/game_mascot_rgs_champion_1796922000439.jpg';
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
import { xpForNextLevel } from '../services/storage';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { soundEngine } from '../utils/sound';
import { BrandLogo } from './BrandLogo';
import { PlayerProfileDashboard } from './PlayerProfileDashboard';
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
  onOpenPlayerDashboard?: () => void;
  onOpenEditProfile?: () => void;
  onOpenGoldShop?: () => void;
}

type VisitorTab = 'login' | 'register';
type HomeModalType = 'ranking' | 'friends' | 'coins' | 'events' | null;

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
    title: 'कौन बनेगा IOIS CHAMPION 🏆',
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
    status: 'Warming up in कौन बनेगा IOIS CHAMPION 🏆 hotseat!',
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
  onOpenSliderPopup,
  onOpenMenu,
  unreadNotifsCount = 0,
  onOpenNotifications,
  onReplayIntro,
  onOpenPlayerDashboard,
  onOpenEditProfile,
  onOpenGoldShop,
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

  // Slider state
  const sliderPhotos = Array.isArray(siteConfig.homeSliderPhotos)
    ? siteConfig.homeSliderPhotos
    : [];
  const [slideIdx, setSlideIdx] = useState(0);

  // Logged-out inline auth card state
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

  const xpProgressPct = xpForNextLevel(user.xp).progressPct;
  const isVerifiedAccount =
    user.approvalStatus === 'approved' || user.kycStatus === 'verified' || user.role === 'admin';
  // Admin access strictly hidden unless logged in as RAINAKSH admin
  const showAdminEntry = Boolean(isPlayerLoggedIn && isAdminAuthorized && user.role === 'admin');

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
          'Active in कौन बनेगा IOIS CHAMPION 🏆 Arena',
          'Open for ranked Connect-4 or Ludo challenge',
          'Boosting XP & IOIS Coins in Live Arena',
          'Playing high-streak Brain Trivia & Oh My Card',
        ];
        const roomLabels = ['In Game Room', 'In KBC Hotseat', 'In Ludo Match', 'Online Lobby'];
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
      ...(onOpenSliderPopup
        ? [
            {
              id: 'mod_slider',
              title: '7-Photo Showcase Slider',
              subtitle: `${sliderPhotos.length}/7 live slides`,
              icon: ImageIcon,
              onSelect: () => requireLogin(() => onOpenSliderPopup(), 'Slider'),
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
                  document
                    .getElementById('me-profile-section')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }
              },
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
          <div className="flex items-center gap-2">
            {onOpenSliderPopup && (
              <button
                type="button"
                onClick={() => requireLogin(() => onOpenSliderPopup(), '7-Photo Slider')}
                className="iois-btn bg-sky-500 hover:bg-sky-400 text-white"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Open Slider</span>
              </button>
            )}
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
          </div>
        </section>
      );
    }

    return (
      <section className="iois-card overflow-hidden">
        <div className="relative bg-slate-950 flex items-center justify-center max-h-[300px] sm:max-h-[340px] overflow-hidden">
          <img
            src={currentSlide.imageUrl}
            alt={currentSlide.title || `Slide ${slideIdx + 1}`}
            referrerPolicy="no-referrer"
            className="w-full h-[200px] sm:h-[280px] object-cover select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/15 to-transparent pointer-events-none" />

          {sliderPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  requireLogin(
                    () =>
                      setSlideIdx(
                        (prev) => (prev - 1 + sliderPhotos.length) % sliderPhotos.length
                      ),
                    'Slider'
                  )
                }
                aria-label="Previous slide"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/75 hover:bg-emerald-600 text-white border border-white/20 flex items-center justify-center shadow"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  requireLogin(
                    () => setSlideIdx((prev) => (prev + 1) % sliderPhotos.length),
                    'Slider'
                  )
                }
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
                <button
                  type="button"
                  onClick={() =>
                    requireLogin(() => {
                      window.open(currentSlide.linkUrl, '_blank', 'noopener,noreferrer');
                    }, 'Event Link')
                  }
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>Open</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              )}
              {onOpenSliderPopup && (
                <button
                  type="button"
                  onClick={() => requireLogin(() => onOpenSliderPopup(), 'Slider')}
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
                  onClick={() => requireLogin(() => setSlideIdx(idx), 'Slider')}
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
      id: 'slider',
      label: 'Slider',
      icon: ImageIcon,
      orbClass: 'from-amber-400 via-orange-500 to-rose-500 ring-amber-200 dark:ring-amber-700 text-white',
      badgeDot: sliderPhotos.length > 0,
      onClick: () =>
        requireLogin(() => {
          onOpenSliderPopup?.();
        }, '7-Photo Slider'),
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

      {/* 1. Screenshot-Matched Top Header Strip: Avatar + Coin Pill (+) on Left · Events Star on Right */}
      <section className="iois-card px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Player Circular Avatar */}
          <button
            type="button"
            onClick={() =>
              requireLogin(
                () => (onOpenPlayerDashboard ? onOpenPlayerDashboard() : onOpenProfileEditor()),
                'My Dashboard'
              )
            }
            aria-label={isPlayerLoggedIn ? 'Open My Player Dashboard' : 'Sign In to Open Dashboard'}
            className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-gradient-to-br from-emerald-500 to-teal-700 border-2 border-amber-400 shrink-0 flex items-center justify-center shadow-sm ${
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
            <span className="w-5 h-5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center shadow-inner">
              <Coins className="w-3 h-3" />
            </span>
            <span className="text-xs sm:text-sm font-mono font-extrabold text-slate-900 dark:text-amber-100 tabular-nums">
              {coinsBalance.toLocaleString()}
            </span>
            <span className="w-4 h-4 rounded-full bg-amber-500/25 text-amber-800 dark:text-amber-200 flex items-center justify-center">
              <Plus className="w-3 h-3" />
            </span>
          </button>

          {/* Identity Tag / Brand Crest */}
          <div className="hidden sm:flex items-center gap-2 min-w-0 pl-1">
            {isPlayerLoggedIn ? (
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
            ) : (
              <BrandLogo size="sm" variant="light" spinMode="subtle" />
            )}
          </div>
        </div>

        {/* Right Controls: Sign In indicator when logged out + Events Star Button (3D) */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {!isPlayerLoggedIn && (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="btn-3d btn-3d-emerald inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white text-[11px] font-extrabold whitespace-nowrap"
            >
              <LogIn className="w-3 h-3" />
              <span>Login</span>
            </button>
          )}

          {isPlayerLoggedIn && onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label="Notifications"
              className="btn-3d btn-3d-light relative flex flex-col items-center p-1 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              <span className="w-7 h-7 rounded-full bg-gradient-to-b from-amber-100 to-amber-200 dark:from-amber-900/70 dark:to-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Bell className="w-3.5 h-3.5" />
              </span>
              {unreadNotifsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 border border-white dark:border-slate-900" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => requireLogin(() => setActiveModal('events'), 'Events')}
            className="btn-3d btn-3d-sky flex flex-col items-center px-2.5 py-1 rounded-2xl bg-gradient-to-b from-sky-50 to-sky-100 dark:from-sky-950/90 dark:to-slate-900 border border-sky-200 dark:border-sky-700 text-[10px] font-extrabold text-sky-800 dark:text-sky-200"
          >
            <span className="w-6 h-6 rounded-full bg-gradient-to-b from-sky-400 to-blue-600 text-white flex items-center justify-center shadow-inner">
              <Star className="w-3.5 h-3.5 fill-current" />
            </span>
            <span className="mt-0.5 leading-none">Events</span>
          </button>

          {showAdminEntry && (
            <button
              type="button"
              onClick={() => onNavigateTab('admin')}
              className="btn-3d btn-3d-amber flex flex-col items-center px-2.5 py-1 rounded-2xl bg-gradient-to-b from-amber-300 to-amber-400 border border-amber-500 text-[10px] font-extrabold text-slate-950"
            >
              <span className="w-6 h-6 rounded-full bg-slate-950/15 text-slate-950 flex items-center justify-center">
                <Shield className="w-3.5 h-3.5" />
              </span>
              <span className="mt-0.5 leading-none">Admin</span>
            </button>
          )}
        </div>
      </section>

      {/* 2. Screenshot-Matched Circular Orbs Row (3D Option Buttons + High-Contrast Labels over Background) */}
      <section
        aria-label="Quick Lobby Shortcuts"
        className="iois-card px-2.5 sm:px-4 py-3"
      >
        <div
          className={`grid ${
            showAdminEntry ? 'grid-cols-5' : 'grid-cols-4'
          } gap-2 sm:gap-3.5 max-w-2xl mx-auto`}
        >
          {circularShortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="group option-tile-3d relative rounded-2xl px-1.5 py-2.5 sm:py-3 flex flex-col items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <div className="relative">
                  <div
                    className={`orb-3d w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-b ${item.orbClass} border-2 border-white/60 dark:border-white/25 flex items-center justify-center`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1 left-2 right-2 h-3 rounded-full bg-white/35 blur-[1px]"
                    />
                    <Icon className="relative z-10 w-5 h-5 sm:w-6 sm:h-6 drop-shadow-sm" />
                  </div>
                  {item.badgeDot && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-white dark:border-slate-900 shadow-xs"
                    />
                  )}
                </div>
                <span className="text-[11px] sm:text-xs font-extrabold text-slate-900 dark:text-white tracking-tight whitespace-nowrap truncate max-w-full">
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
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              Games
            </h1>
            {!isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline"
              >
                <Lock className="w-3 h-3" />
                <span>Sign in required</span>
              </button>
            )}
          </div>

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

        {/* Recently Played Mini Strip (3D Option Chips) */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1.5 pt-0.5">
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

      {/* 4. Screenshot-Matched "Explore" Player & Live Room Directory (Strictly Fictional Handles) */}
      <section id="explore-section" className="iois-card p-3.5 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <h2 className="text-lg sm:text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Explore
            </h2>
            {gpsEnabled && gpsCityLabel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                <MapPin className="w-3 h-3" />
                <span>{gpsCityLabel}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleToggleGpsExplore}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-emerald-500" />
            <span>
              {gpsEnabled ? 'Showing nearby · Show all' : 'Enable GPS to explore more >'}
            </span>
          </button>
        </div>

        {/* Vertical Player Directory Rows matching screenshot */}
        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {explorePlayers.map((player) => (
            <button
              key={player.id}
              type="button"
              onClick={() =>
                requireLogin(() => {
                  setSelectedExplorePlayer(player);
                }, player.handle)
              }
              className="w-full py-2.5 sm:py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50/90 dark:hover:bg-slate-800/50 rounded-xl px-1.5 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                {/* Circular Avatar */}
                <div
                  className={`relative w-11 h-11 rounded-full bg-gradient-to-br ${player.avatarGradient} flex items-center justify-center text-white font-black text-sm shadow-sm shrink-0`}
                >
                  <span>{player.handle.replace(/^@/, '').slice(0, 2).toUpperCase()}</span>
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900"
                  />
                </div>

                {/* Handle + 1-line status */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                      {player.handle}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      Lv.{player.level}
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate max-w-[200px] sm:max-w-md">
                    {player.status}
                  </p>
                </div>
              </div>

              {/* Right Mint-Green Live Room Status Pill matching screenshot */}
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold whitespace-nowrap shrink-0">
                <Signal className="w-3 h-3 text-emerald-500" />
                <span>{player.roomLabel}</span>
              </span>
            </button>
          ))}
        </div>

        <div className="pt-1 flex items-center justify-center">
          <button
            type="button"
            onClick={() =>
              requireLogin(() => setExploreExpanded((prev) => !prev), 'More Explore Players')
            }
            className="btn-3d btn-3d-light inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{exploreExpanded ? 'Show fewer players' : 'Release to load more'}</span>
          </button>
        </div>
      </section>

      {/* 5. Inline 7-Photo Highlight Slider */}
      {renderHomeSliderShowcase()}

      {/* 6. Visitor Auth Card OR Logged-In Verified Profile / Edit / Privacy / Themes Hub */}
      {!isPlayerLoggedIn ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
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
                  Login or Register to unlock every Home game, ranking &amp; room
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
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="flex-1 min-h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authBusy ? 'Signing In...' : 'Sign In & Unlock Games'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs"
                  >
                    Open Popup
                  </button>
                </div>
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
                  className="w-full min-h-[46px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{authBusy ? 'Creating ID...' : 'Create Free ID & Unlock Games'}</span>
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-5 iois-card p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Player Hub &amp; Highlights
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Every option above opens immediately once you sign in
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[54px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Gamepad2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Unlock All 10 Live Games
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      IOIS Champion, Connect-4, Oh My Card, Jackpot Dice &amp; Ludo
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[54px]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      Register Free Verified Player ID
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      Save Coins, Rank &amp; Friends across every device
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              {onReplayIntro && (
                <button
                  type="button"
                  onClick={() => requireLogin(() => onReplayIntro(), '3D Coin Intro')}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[54px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <RotateCw className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        3D Coin Welcome Showcase
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Preview animated coin intro stage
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
        <PlayerProfileDashboard
          user={user}
          coinsBalance={coinsBalance}
          profileMeta={profileMeta}
          playerToken={playerToken}
          isAdminAuthorized={isAdminAuthorized}
          friends={friends}
          wallpapers={wallpapers}
          activeWallpaper={activeWallpaper}
          onQuickSelectWallpaper={onQuickSelectWallpaper}
          onApplyServerUser={onApplyServerUser}
          onUpdateLocalProfileMeta={onUpdateLocalProfileMeta}
          onNotify={onNotify}
          onOpenProfileEditor={onOpenProfileEditor}
          onOpenAuth={onOpenAuth}
          onOpenWallpaperStudio={onOpenWallpaperStudio}
          onNavigateTab={onNavigateTab}
          onLogoutPlayer={onLogoutPlayer}
          onOpenEditProfile={onOpenEditProfile}
        />
      )}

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
                    Top IOIS players ranked by wins, XP &amp; Coins score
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
                    Share your Gaming ID or invite active IOIS players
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
                  Active IOIS Players Online ({friends.length + FICTIONAL_EXPLORE_PLAYERS.slice(0, 5).length})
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
                  <h3 className="text-base font-black">IOIS Coins Vault</h3>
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
                    title: 'कौन बनेगा IOIS CHAMPION 🏆',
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
                    Special cups, 7-Photo Slider highlights &amp; bonus rewards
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
                  <div className="text-sm font-black">कौन बनेगा IOIS CHAMPION 🏆</div>
                  <div className="text-[11px] text-white/90">Live API GK + Math Hotseat Test</div>
                </div>
                <Crown className="w-7 h-7 text-amber-300 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  onNavigateTab('arena', 'missions');
                }}
                className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between gap-3 hover:border-emerald-400"
              >
                <div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Daily Check-In &amp; Streak Chests
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Claim Coins, XP multiplier &amp; rare profile frames
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-500 shrink-0" />
              </button>

              {onOpenSliderPopup && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onOpenSliderPopup();
                  }}
                  className="w-full p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left flex items-center justify-between gap-3 hover:border-sky-400"
                >
                  <div>
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                      7-Photo Event Gallery ({sliderPhotos.length}/7 Live)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Open full-screen showcase banners
                    </div>
                  </div>
                  <ImageIcon className="w-4 h-4 text-sky-500 shrink-0" />
                </button>
              )}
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

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetTab = selectedExplorePlayer.arenaTab;
                    setSelectedExplorePlayer(null);
                    onNavigateTab('arena', targetTab);
                  }}
                  className="flex-1 min-h-[44px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-md"
                >
                  <Gamepad2 className="w-4 h-4" />
                  <span>Join Active Game Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedExplorePlayer(null);
                    setActiveModal('friends');
                  }}
                  className="min-h-[44px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs"
                >
                  Add Squad
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
