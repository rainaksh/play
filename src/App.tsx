import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowUp,
  Compass,
  ExternalLink,
  Gamepad2,
  Home,
  LayoutGrid,
  Lock,
  Megaphone,
  Mic,
  Monitor,
  ShieldCheck,
  Sparkles,
  User,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { HomeDashboard } from './components/HomeDashboard';
import { NotificationCenter } from './components/NotificationCenter';
import { WorkFromHomeNotice } from './components/WorkFromHomeNotice';
import { LiveWallpaperLayer } from './components/LiveWallpaperLayer';
import { CoinFlipIntroStage } from './components/CoinFlipIntroStage';
import { CoinFlipLogoBurstOverlay, triggerCoinFlipBurst } from './components/CoinFlipLogoBurst';
import { ControlUnlockModal } from './components/ControlUnlockModal';
import { LiveGiftOverlay } from './components/LiveGiftOverlay';
import { ServerWakeupBanner } from './components/ServerWakeupBanner';
import { QuickRewardsDock } from './components/QuickRewardsDock';
import {
  canClaimStreakToday,
  loadStreakState,
  mergeStreakState,
  saveStreakState,
} from './utils/streakStorage';
import {
  captureReferralFromUrl,
  loadReferralState,
  mergeReferralState,
  saveReferralState,
} from './utils/referralStorage';
import {
  buildAchievementContext,
  countClaimableAchievements,
  loadClaimedAchievementIds,
  mergeClaimedAchievementIds,
  saveClaimedAchievementIds,
} from './utils/achievementsStorage';
import type { ArenaGameTab } from './components/GamingArena';
import type { AuthModalTab } from './components/AuthModal';
import type { MissionClaimPayload } from './components/MissionControl';
import { useTabRouter } from './hooks/useTabRouter';
import {
  clearPendingRegistration,
  clearPersistedPlayerSession,
  loadPendingRegistration,
  loadPersistedPlayerSession,
  PendingRegistrationDraft,
  savePendingRegistration,
  savePersistedPlayerSession,
  subscribeToSessionChanges,
} from './lib/sessionRecovery';
import {
  ClientPreferencesState,
  FriendRecord,
  LiveWallpaperConfig,
  PlatformScreenId,
  PrivacyPrefs,
  PrivateCredentialsRecord,
  PushNotification,
  ServerUserRecord,
  SiteConfig,
  SponsorResolvedCard,
  SupportedLanguage,
  UserProfile,
} from './types';
import {
  computePlayerLevel,
  computePlayerTier,
  createFreshPlayerProfile,
  DEFAULT_AVATAR_URL,
  resolvePlayerAvatar,
  StorageService,
} from './services/storage';
import { FirestoreService } from './services/firestoreService';
import { auth } from './lib/firebase';
import { LiveApi, realtimeHub } from './lib/realtimeClient';
import type { VirtualAvatarConfig } from './utils/avatarStudio';
import { soundEngine } from './utils/sound';
import {
  BUILTIN_WALLPAPERS,
  DEFAULT_PAGE_WALLPAPERS,
  getWallpaperForScreen,
  loadWallpaperState,
  mergeWallpapersWithBuiltins,
  normalizePageWallpapers,
} from './utils/wallpaperStore';

const GamingArena = lazy(() =>
  import('./components/GamingArena').then((m) => ({ default: m.GamingArena }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const AuthModal = lazy(() =>
  import('./components/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const GiftAndProfileModal = lazy(() =>
  import('./components/GiftAndProfileModal').then((m) => ({ default: m.GiftAndProfileModal }))
);
const LiveWallpaperStudioModal = lazy(() =>
  import('./components/LiveWallpaperStudioModal').then((m) => ({
    default: m.LiveWallpaperStudioModal,
  }))
);
const HomePromoSliderModal = lazy(() =>
  import('./components/HomePromoSliderModal').then((m) => ({ default: m.HomePromoSliderModal }))
);
const GoldShopModal = lazy(() =>
  import('./components/GoldShopModal').then((m) => ({ default: m.GoldShopModal }))
);
const VoiceRoomSystem = lazy(() =>
  import('./components/VoiceRoomSystem').then((m) => ({ default: m.VoiceRoomSystem }))
);
const PlayerProfileDashboard = lazy(() =>
  import('./components/PlayerProfileDashboard').then((m) => ({
    default: m.PlayerProfileDashboard,
  }))
);
const EditProfileView = lazy(() =>
  import('./components/EditProfileView').then((m) => ({ default: m.EditProfileView }))
);
const BottomGiftSheet = lazy(() =>
  import('./components/BottomGiftSheet').then((m) => ({ default: m.BottomGiftSheet }))
);
const GiftComboLauncher = lazy(() =>
  import('./components/GiftComboLauncher').then((m) => ({ default: m.GiftComboLauncher }))
);
const OnboardingTourModal = lazy(() =>
  import('./components/OnboardingTourModal').then((m) => ({ default: m.OnboardingTourModal }))
);
const DailyStreakModal = lazy(() =>
  import('./components/DailyStreakModal').then((m) => ({ default: m.DailyStreakModal }))
);
const ReferAndEarnModal = lazy(() =>
  import('./components/ReferAndEarnModal').then((m) => ({ default: m.ReferAndEarnModal }))
);
const AchievementsModal = lazy(() =>
  import('./components/AchievementsModal').then((m) => ({ default: m.AchievementsModal }))
);


function ModuleLoadingSkeleton() {
  return (
    <div className="bg-white/90 dark:bg-slate-900/90 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4 animate-pulse">
      <div className="flex items-center justify-between gap-4">
        <div className="h-5 w-48 rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-7 w-24 rounded-lg bg-emerald-500/20" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/80" />
        <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/80" />
        <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/80" />
      </div>
      <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
    </div>
  );
}

const DEFAULT_SITE_CONFIG: SiteConfig = {
  announcementBanner: '',
  maintenanceMode: false,
  xpMultiplier: 1,
  dailyWheelEnabled: false,
  voice3dEnabled: true,
  arenaGamingEnabled: true,
  squadEnabled: false,
  shopEnabled: false,
  mapsEnabled: false,
  workspaceEnabled: false,
  socialEnabled: false,
  homeSliderPhotos: [],
};

export default function App() {
  const {
    activeTab,
    setActiveTab,
    requestedArenaTab,
    setRequestedArenaTab,
  } = useTabRouter('home');
  const [requestedVoiceRoomId, setRequestedVoiceRoomId] = useState<string | null>(null);
  const [authInitialTab, setAuthInitialTab] = useState<AuthModalTab | undefined>(undefined);
  const [dailyStreakOpen, setDailyStreakOpen] = useState(false);
  const [referModalOpen, setReferModalOpen] = useState(false);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);
  const [dismissedBannerText, setDismissedBannerText] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('hinglish');

  useEffect(() => {
    captureReferralFromUrl();
  }, []);

  // Firebase Auth & Credentials state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [privateCredentials, setPrivateCredentials] =
    useState<PrivateCredentialsRecord | null>(null);

  // Server SiteConfig & Verified-Account Admin Token (strictly issued on RAINAKSH login/restore)
  const initialSavedSession = useMemo(() => loadPersistedPlayerSession(), []);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(
    () => initialSavedSession?.token || null
  );

  // Core Player & Notification States (hydrated instantly from non-sensitive session snapshot)
  const [user, setUser] = useState<UserProfile>(() => {
    const base = StorageService.getUser();
    const cached = initialSavedSession?.cachedProfile;
    if (!cached?.uid) return base;
    return {
      ...base,
      id: cached.uid,
      shortUserId: cached.shortUserId || base.shortUserId,
      fixedRoomId: cached.fixedRoomId || base.fixedRoomId,
      fixedGamingId: cached.fixedGamingId || base.fixedGamingId,
      username: cached.username ?? base.username,
      name: cached.name || base.name,
      email: cached.email || base.email,
      isEmailVerified: true,
      avatarUrl: resolvePlayerAvatar(cached.avatarUrl || base.avatarUrl || DEFAULT_AVATAR_URL),
      avatarFrame: cached.avatarFrame || base.avatarFrame,
      equippedSkin: cached.equippedSkin ?? base.equippedSkin,
      role: cached.role || base.role,
      tier: cached.tier || base.tier,
      joinedDate: cached.joinedDate || base.joinedDate,
      kycStatus: cached.kycStatus || base.kycStatus,
      xp: cached.xp ?? base.xp,
      level: cached.level ?? base.level,
      charmPoints: cached.charmPoints ?? base.charmPoints,
      activeness: cached.activeness ?? base.activeness,
      gamesPlayed: cached.gamesPlayed ?? base.gamesPlayed,
      gamesWon: cached.gamesWon ?? base.gamesWon,
      winStreak: cached.winStreak ?? base.winStreak,
      bestWinStreak: Math.max(cached.bestWinStreak || 0, cached.winStreak || 0),
      approvalStatus: cached.approvalStatus || base.approvalStatus || 'pending',
      membershipTier: cached.membershipTier ?? base.membershipTier ?? 'FREE',
      canAccessControl: Boolean(cached.canAccessControl),
      hasControlPassword: Boolean(cached.hasControlPassword),
      isMasterOwner: Boolean(cached.isMasterOwner || cached.uid === 'admin_rainaksh'),
      equippedTitle: cached.equippedTitle ?? base.equippedTitle,
      equippedBadge: cached.equippedBadge ?? base.equippedBadge,
    };
  });
  const [notifications, setNotifications] = useState<PushNotification[]>(() =>
    StorageService.getNotifications()
  );

  // Dark Mode defaults to RainAksh Network midnight-navy + gold theme (persisted in localStorage)
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      const saved = window.localStorage.getItem('rgn_theme_mode');
      if (saved === 'light') return false;
    } catch {
      // Default to dark theme when storage access is blocked
    }
    return true;
  });
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('rgn_theme_mode', darkMode ? 'dark' : 'light');
      } catch {
        // Ignore storage write errors in restricted contexts
      }
    }
  }, [darkMode]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Player Profile & Cosmetic Inventory States
  const [coinsBalance, setCoinsBalance] = useState<number>(() =>
    typeof initialSavedSession?.cachedProfile?.coinsBalance === 'number'
      ? initialSavedSession.cachedProfile.coinsBalance
      : 50
  );
  const [equippedRingId, setEquippedRingId] = useState<string | null>('ring_emerald');
  const [ownedFrameIds, setOwnedFrameIds] = useState<string[]>(['frame_none', 'frame_emerald']);
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [profileMeta, setProfileMeta] = useState<{
    bio: string;
    city: string;
    coverGradient: string;
  }>({
    bio: 'Gaming Arena Strategist · Verified Player ID',
    city: 'New Delhi, India',
    coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
  });

  // Active Modals & Universal Menu State
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showProfileDashboard, setShowProfileDashboard] = useState(false);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [showBottomGiftSheet, setShowBottomGiftSheet] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [isGoldShopOpen, setIsGoldShopOpen] = useState(false);
  const [toastAlert, setToastAlert] = useState<string | null>(null);

  // Incomplete registration recovery & rejection notice
  const [pendingRegDraft, setPendingRegDraft] = useState<PendingRegistrationDraft | null>(null);
  const [pendingRetryPassword, setPendingRetryPassword] = useState('');
  const [pendingSyncBusy, setPendingSyncBusy] = useState(false);
  const [pendingSyncError, setPendingSyncError] = useState<string | null>(null);
  const [rejectionDismissedForSession, setRejectionDismissedForSession] = useState(false);

  // Live Animated Per-Screen Natural Wallpaper State
  const [wallpaperState, setWallpaperState] = useState<{
    wallpapers: LiveWallpaperConfig[];
    activeId: string;
  }>(() => loadWallpaperState());
  const [pageWallpapers, setPageWallpapers] = useState<Record<PlatformScreenId, string>>(() => ({
    ...DEFAULT_PAGE_WALLPAPERS,
  }));
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [resolvedSponsorCard, setResolvedSponsorCard] = useState<SponsorResolvedCard | null>(null);
  const [sessionChecked, setSessionChecked] = useState<boolean>(() =>
    Boolean(initialSavedSession?.token)
  );
  const [showCoinIntro, setShowCoinIntro] = useState(false);
  const [homeSliderDismissed, setHomeSliderDismissed] = useState(true);
  const [controlUnlockOpen, setControlUnlockOpen] = useState(false);

  // Mandatory First-Login Password Change Pop-Up state
  const [forceCurPw, setForceCurPw] = useState('');
  const [forceNewPw, setForceNewPw] = useState('');
  const [forceConfirmPw, setForceConfirmPw] = useState('');
  const [forcePwBusy, setForcePwBusy] = useState(false);
  const [forcePwError, setForcePwError] = useState<string | null>(null);

  const clientPrefsHydratedRef = useRef(false);
  const skipNextPrefsSyncRef = useRef(false);
  const userIdRef = useRef(user.id);
  userIdRef.current = user.id;
  const playerTokenRef = useRef(playerToken);
  playerTokenRef.current = playerToken;
  const lastHydratedUidRef = useRef<string | null>(null);
  const authEpochRef = useRef(0);

  const isPlayerLoggedIn = Boolean(playerToken || firebaseUser);

  useEffect(() => {
    if (!firebaseUser?.emailVerified || !user.id || firebaseUser.uid !== user.id) return;
    void FirestoreService.syncPlayerDirectoryEntry(user);
  }, [firebaseUser?.uid, firebaseUser?.emailVerified, user.id, user.shortUserId, user.name, user.level, user.charmPoints, user.avatarUrl, user.avatarFrame]);
  const isMasterOwner = Boolean(
    isPlayerLoggedIn && (user.isMasterOwner || user.id === 'admin_rainaksh')
  );
  const canShowControlButton = Boolean(
    isPlayerLoggedIn && (isMasterOwner || user.canAccessControl)
  );
  const isAdminAuthorized = Boolean(
    isPlayerLoggedIn && adminToken && (isMasterOwner || user.canAccessControl)
  );

  const activeScreenId: PlatformScreenId = (activeTab as PlatformScreenId) || 'home';

  const activeWallpaper = useMemo(
    () =>
      getWallpaperForScreen(
        wallpaperState.wallpapers,
        pageWallpapers,
        wallpaperState.activeId,
        activeScreenId
      ),
    [wallpaperState, pageWallpapers, activeScreenId]
  );

  // Silently redirect unauthorized visitors/normal players away from #admin
  useEffect(() => {
    if (sessionChecked && activeTab === 'admin' && !isAdminAuthorized) {
      setActiveTab('home');
    }
  }, [sessionChecked, activeTab, isAdminAuthorized, setActiveTab]);

  // Always open every dedicated page/tab/profile view right at the top (no hunting up/down)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab, showProfileDashboard, showEditProfile]);

  const handleSelectWallpaperForScreen = (screenId: PlatformScreenId, wallpaperId: string) => {
    setWallpaperState((prev) => ({ ...prev, activeId: wallpaperId }));
    setPageWallpapers((prev) => ({ ...prev, [screenId]: wallpaperId }));
  };

  const handleApplyWallpaperToAllScreens = (wallpaperId: string) => {
    const all: Record<PlatformScreenId, string> = { ...DEFAULT_PAGE_WALLPAPERS };
    (Object.keys(all) as PlatformScreenId[]).forEach((k) => {
      all[k] = wallpaperId;
    });
    setWallpaperState((prev) => ({ ...prev, activeId: wallpaperId }));
    setPageWallpapers(all);
  };

  const handleResetScreenWallpaperDefaults = () => {
    setPageWallpapers({ ...DEFAULT_PAGE_WALLPAPERS });
    setWallpaperState((prev) => ({
      ...prev,
      activeId: DEFAULT_PAGE_WALLPAPERS[activeScreenId] || BUILTIN_WALLPAPERS[0].id,
    }));
  };

  const handleSaveWallpaper = (
    wallpaper: LiveWallpaperConfig,
    mode: 'update' | 'add',
    targetScreen?: PlatformScreenId
  ) => {
    setWallpaperState((prev) => {
      if (mode === 'add') {
        return {
          wallpapers: [wallpaper, ...prev.wallpapers],
          activeId: wallpaper.id,
        };
      }
      const exists = prev.wallpapers.some((w) => w.id === wallpaper.id);
      const nextList = exists
        ? prev.wallpapers.map((w) => (w.id === wallpaper.id ? wallpaper : w))
        : [wallpaper, ...prev.wallpapers];
      return {
        wallpapers: nextList,
        activeId: wallpaper.id,
      };
    });
    if (targetScreen) {
      setPageWallpapers((prev) => ({ ...prev, [targetScreen]: wallpaper.id }));
    }
  };

  const handleDeleteWallpaper = (id: string) => {
    setWallpaperState((prev) => {
      const filtered = prev.wallpapers.filter((w) => w.id !== id || w.isBuiltin);
      const nextList = filtered.length > 0 ? filtered : BUILTIN_WALLPAPERS;
      const nextActiveId = nextList.some((w) => w.id === prev.activeId)
        ? prev.activeId
        : nextList[0].id;
      return { wallpapers: nextList, activeId: nextActiveId };
    });
  };

  const handleResetBuiltinWallpaper = (id: string) => {
    const fallback = BUILTIN_WALLPAPERS.find((w) => w.id === id);
    if (!fallback) return;
    setWallpaperState((prev) => ({
      wallpapers: prev.wallpapers.map((w) => (w.id === id ? { ...fallback } : w)),
      activeId: id,
    }));
  };

  const logUserActivity = (module: string, action: string, details: string) => {
    void LiveApi.logActivity({
      userId: user.id,
      userName: user.name,
      shortUserId: user.shortUserId,
      username: user.username,
      module,
      action,
      details,
    }).catch(() => {});

    if (firebaseUser) {
      void FirestoreService.logUserActivity({
        userId: firebaseUser.uid,
        shortUserId: user.shortUserId,
        username: user.username,
        module,
        action,
        details,
      });
    }
  };

  const triggerNotification = (
    title: string,
    message: string,
    type: PushNotification['type'] = 'game',
    options?: { silent?: boolean }
  ) => {
    const newNotif: PushNotification = {
      id: `notif_${Date.now()}`,
      title,
      message,
      timestamp: 'Just now',
      read: false,
      type,
    };
    setNotifications((prev) => [newNotif, ...prev]);
    setToastAlert(`${title}: ${message}`);
    if (!options?.silent) {
      soundEngine.playChime();
    }
    if (firebaseUser) {
      FirestoreService.createNotification(firebaseUser.uid, newNotif).catch(() => {});
    }
    setTimeout(() => {
      setToastAlert((curr) => (curr === `${title}: ${message}` ? null : curr));
    }, 4500);
  };

  const applyServerUserRecord = (
    serverUser: ServerUserRecord,
    token?: string,
    options?: { forceTokenUpdate?: boolean }
  ) => {
    const tokenToPersist = token || playerTokenRef.current;
    if (tokenToPersist) {
      savePersistedPlayerSession({
        uid: serverUser.uid,
        token: tokenToPersist,
        expiresAt: Date.now() + 365 * 24 * 60 * 60 * 1000,
        shortUserId: serverUser.shortUserId,
        username: serverUser.username,
        savedAt: new Date().toISOString(),
        cachedProfile: serverUser,
      });
    }
    if (token) {
      const shouldCommitToken =
        !playerTokenRef.current ||
        userIdRef.current !== serverUser.uid ||
        Boolean(options?.forceTokenUpdate);
      if (shouldCommitToken) {
        authEpochRef.current += 1;
        playerTokenRef.current = token;
        setPlayerToken(token);
      } else {
        playerTokenRef.current = token;
      }
    }
    const mergedStreak = mergeStreakState(
      loadStreakState(serverUser.uid),
      serverUser.dailyStreakState
    );
    if (serverUser.dailyStreakState) {
      saveStreakState(serverUser.uid, mergedStreak);
    }
    const mergedReferral = mergeReferralState(
      loadReferralState(serverUser.uid),
      serverUser.referralState ||
        (serverUser.referredBy
          ? { appliedCode: serverUser.referredBy }
          : undefined)
    );
    if (serverUser.referralState || serverUser.referredBy) {
      saveReferralState(serverUser.uid, mergedReferral);
    }
    const mergedBadges = mergeClaimedAchievementIds(
      loadClaimedAchievementIds(serverUser.uid),
      serverUser.claimedAchievementIds
    );
    if (serverUser.claimedAchievementIds?.length) {
      saveClaimedAchievementIds(serverUser.uid, mergedBadges);
    }

    setUser((prev) => ({
      ...prev,
      id: serverUser.uid,
      shortUserId: serverUser.shortUserId || prev.shortUserId,
      fixedRoomId: serverUser.fixedRoomId || prev.fixedRoomId,
      fixedGamingId: serverUser.fixedGamingId || prev.fixedGamingId,
      username: serverUser.username ?? prev.username,
      name: serverUser.name || prev.name,
      email: serverUser.email || prev.email,
      isEmailVerified: true,
      avatarUrl: resolvePlayerAvatar(serverUser.avatarUrl || prev.avatarUrl || DEFAULT_AVATAR_URL),
      avatarFrame: serverUser.avatarFrame || prev.avatarFrame,
      equippedSkin: serverUser.equippedSkin ?? prev.equippedSkin,
      role: serverUser.role || prev.role,
      tier: serverUser.tier || prev.tier,
      joinedDate: serverUser.joinedDate || prev.joinedDate,
      referralCode: serverUser.shortUserId || prev.referralCode,
      kycStatus: serverUser.kycStatus || prev.kycStatus,
      xp: serverUser.xp ?? prev.xp,
      level: serverUser.level ?? prev.level,
      charmPoints: serverUser.charmPoints ?? prev.charmPoints,
      activeness: serverUser.activeness ?? prev.activeness,
      claimedActivenessChests:
        serverUser.claimedActivenessChests ?? prev.claimedActivenessChests,
      completedTaskIds: serverUser.completedTaskIds ?? prev.completedTaskIds,
      gamesPlayed: serverUser.gamesPlayed ?? prev.gamesPlayed,
      gamesWon: serverUser.gamesWon ?? prev.gamesWon,
      winStreak: serverUser.winStreak ?? prev.winStreak,
      bestWinStreak: Math.max(serverUser.bestWinStreak || 0, serverUser.winStreak || 0),
      voiceRoomSeconds: serverUser.voiceRoomSeconds ?? prev.voiceRoomSeconds ?? 0,
      claimedMissionIds: serverUser.claimedMissionIds ?? prev.claimedMissionIds ?? [],
      equippedTitle:
        'equippedTitle' in serverUser ? serverUser.equippedTitle : prev.equippedTitle,
      equippedBadge:
        'equippedBadge' in serverUser ? serverUser.equippedBadge : prev.equippedBadge,
      gender: 'gender' in serverUser ? serverUser.gender : prev.gender,
      birthday: 'birthday' in serverUser ? serverUser.birthday : prev.birthday,
      freeFireUid: serverUser.freeFireUid ?? prev.freeFireUid,
      pubgBgmiId: serverUser.pubgBgmiId ?? prev.pubgBgmiId,
      wePlayId: serverUser.wePlayId ?? prev.wePlayId,
      payoutUpiId: serverUser.payoutUpiId ?? prev.payoutUpiId,
      approvalStatus: serverUser.approvalStatus || prev.approvalStatus || 'pending',
      rejectionReason: serverUser.rejectionReason ?? prev.rejectionReason,
      reviewedAt: serverUser.reviewedAt ?? prev.reviewedAt,
      ownedRingIds: serverUser.ownedRingIds ?? prev.ownedRingIds,
      equippedRingId: serverUser.equippedRingId ?? prev.equippedRingId,
      ownedFrameIds: serverUser.ownedFrameIds ?? prev.ownedFrameIds,
      ownedSkinIds: serverUser.ownedSkinIds ?? prev.ownedSkinIds,
      membershipTier: serverUser.membershipTier ?? prev.membershipTier ?? 'FREE',
      membershipActivatedAt:
        serverUser.membershipActivatedAt ?? prev.membershipActivatedAt,
      mustChangePassword: Boolean(serverUser.mustChangePassword),
      enrolledByUid: serverUser.enrolledByUid ?? prev.enrolledByUid,
      privacyPrefs: serverUser.privacyPrefs ?? prev.privacyPrefs,
      firstRechargeClaimed: Boolean(
        serverUser.firstRechargeClaimed ?? prev.firstRechargeClaimed
      ),
      canAccessControl: Boolean(serverUser.canAccessControl),
      hasControlPassword: Boolean(serverUser.hasControlPassword),
      isMasterOwner: Boolean(serverUser.isMasterOwner || serverUser.uid === 'admin_rainaksh'),
      referredBy: serverUser.referredBy ?? prev.referredBy,
      dailyStreakState: mergedStreak,
      referralState: mergedReferral,
      claimedAchievementIds: mergedBadges,
    }));
    if (!serverUser.isMasterOwner && serverUser.uid !== 'admin_rainaksh' && !serverUser.canAccessControl) {
      setAdminToken(null);
    }
    if (typeof serverUser.coinsBalance === 'number') {
      setCoinsBalance(serverUser.coinsBalance);
    }
    if (serverUser.equippedRingId !== undefined) {
      setEquippedRingId(serverUser.equippedRingId);
    }
    if (Array.isArray(serverUser.ownedFrameIds) && serverUser.ownedFrameIds.length > 0) {
      setOwnedFrameIds(serverUser.ownedFrameIds);
    }
    setProfileMeta((prev) => ({
      bio: serverUser.bio || prev.bio,
      city: serverUser.city || prev.city,
      coverGradient: serverUser.coverGradient || prev.coverGradient,
    }));
    if (serverUser.approvalStatus === 'rejected') {
      setRejectionDismissedForSession(false);
    }
  };

  const refreshPlayerNotifications = async (uid: string) => {
    lastHydratedUidRef.current = uid;
    try {
      const notifRes = await LiveApi.getNotifications(uid);
      if (notifRes.notifications.length > 0) {
        setNotifications(notifRes.notifications);
      }
    } catch {
      // Non-fatal network retry
    }
  };

  const hydrateClientPrefs = (prefs?: ClientPreferencesState | null) => {
    if (!prefs) return;
    skipNextPrefsSyncRef.current = true;
    if (typeof prefs.darkMode === 'boolean') {
      setDarkMode(prefs.darkMode);
    }
    if (prefs.language) {
      setLanguage(prefs.language);
    }
    if (typeof prefs.soundEnabled === 'boolean') {
      soundEngine.hydrateFromCloud(prefs.soundEnabled);
    }
    if (Array.isArray(prefs.wallpapers) || prefs.activeWallpaperId) {
      setWallpaperState(
        mergeWallpapersWithBuiltins(prefs.wallpapers, prefs.activeWallpaperId)
      );
    }
    if (prefs.pageWallpapers && typeof prefs.pageWallpapers === 'object') {
      setPageWallpapers(normalizePageWallpapers(prefs.pageWallpapers));
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light';
  }, [darkMode]);

  useEffect(() => {
    if (!clientPrefsHydratedRef.current) return;
    if (skipNextPrefsSyncRef.current) {
      skipNextPrefsSyncRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      void LiveApi.patchClientState(
        {
          darkMode,
          language,
          wallpapers: wallpaperState.wallpapers,
          activeWallpaperId: wallpaperState.activeId,
          pageWallpapers,
        },
        playerTokenRef.current
      ).catch(() => {});
    }, 250);
    return () => window.clearTimeout(timer);
  }, [darkMode, language, wallpaperState, pageWallpapers]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Restore Session & SiteConfig in parallel for fast startup (never auto-logout on transient network issues)
  useEffect(() => {
    const restoreSessionAndDrafts = async () => {
      const startEpoch = authEpochRef.current;
      const memoryDraft = loadPendingRegistration();
      const memorySession = loadPersistedPlayerSession();

      const siteConfigPromise = LiveApi.getSiteConfig()
        .then((res) => {
          if (res?.siteConfig) {
            setSiteConfig({
              ...DEFAULT_SITE_CONFIG,
              ...res.siteConfig,
            });
          }
        })
        .catch(() => {});

      try {
        const restored = await LiveApi.restoreSession(memorySession?.token || null, true);

        if (restored.clientPrefs) {
          hydrateClientPrefs(restored.clientPrefs);
        }
        clientPrefsHydratedRef.current = true;

        // Ignore stale response only if auth state changed while request was in flight
        if (authEpochRef.current !== startEpoch) {
          return;
        }

        const cloudDraft = restored.pendingRegistration || memoryDraft;
        if (restored.ok && restored.user && restored.token) {
          clearPendingRegistration();
          setPendingRegDraft(null);
          applyServerUserRecord(restored.user, restored.token);
          setAdminToken(
            (restored.user.isMasterOwner || restored.user.uid === 'admin_rainaksh') &&
              restored.adminToken
              ? restored.adminToken
              : null
          );
          realtimeHub.identify(restored.user.uid, restored.token);
          void refreshPlayerNotifications(restored.user.uid);
        } else if (restored.invalidToken) {
          // Only clear stored session when server explicitly confirms token is revoked/invalid
          playerTokenRef.current = null;
          setPlayerToken(null);
          setAdminToken(null);
          clearPersistedPlayerSession();
          if (cloudDraft && (cloudDraft.syncFailed || memoryDraft)) {
            setPendingRegDraft(cloudDraft);
            setPendingRetryPassword('');
            setPendingSyncError(cloudDraft.lastError || null);
          }
        } else if (!memorySession?.token) {
          setAdminToken(null);
          if (cloudDraft && (cloudDraft.syncFailed || memoryDraft)) {
            setPendingRegDraft(cloudDraft);
            setPendingRetryPassword('');
            setPendingSyncError(cloudDraft.lastError || null);
          }
        }
      } catch {
        if (authEpochRef.current !== startEpoch) {
          return;
        }
        clientPrefsHydratedRef.current = true;
        if (memoryDraft && !memorySession?.token) {
          setPendingRegDraft(memoryDraft);
          setPendingRetryPassword('');
          setPendingSyncError(memoryDraft.lastError || null);
        }
      } finally {
        setSessionChecked(true);
      }

      await siteConfigPromise;
    };

    void restoreSessionAndDrafts();

    // Keep multiple browser tabs synced (logout only propagates on explicit user logout)
    const unsubStorage = subscribeToSessionChanges((next) => {
      if (!next) {
        authEpochRef.current += 1;
        playerTokenRef.current = null;
        setPlayerToken(null);
        setAdminToken(null);
        setControlUnlockOpen(false);
        setUser(createFreshPlayerProfile());
        return;
      }
      if (next.token !== playerTokenRef.current) {
        playerTokenRef.current = next.token;
        setPlayerToken(next.token);
        void LiveApi.restoreSession(next.token, true)
          .then((res) => {
            if (res.ok && res.user && res.token) {
              applyServerUserRecord(res.user, res.token, { forceTokenUpdate: true });
            }
          })
          .catch(() => {});
      }
    });

    // Store cleanup reference alongside WebSocket unmount below
    void unsubStorage;
    return () => {
      unsubStorage();
    };
  }, []);

  // Live WebSocket Sync & Referral resolution
  useEffect(() => {

    const unsubWs = realtimeHub.subscribe((msg) => {
      const activeUid = userIdRef.current;
      if (msg.type === 'site:config' && msg.payload) {
        setSiteConfig({
          ...DEFAULT_SITE_CONFIG,
          ...((msg.payload || {}) as Partial<SiteConfig>),
        });
      } else if (
        msg.type === 'players:update' ||
        msg.type === 'friends:update' ||
        msg.type === 'payments:update'
      ) {
        const p = msg.payload as
          | {
              uid?: string;
              online?: boolean;
              coinsBalance?: number;
              xp?: number;
              level?: number;
              charmPoints?: number;
              tier?: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
              membershipTier?: 'FREE' | 'VIP' | 'PREMIUM';
              activeness?: number;
              gamesPlayed?: number;
              gamesWon?: number;
              winStreak?: number;
              approvalStatus?: 'pending' | 'approved' | 'rejected';
              rejectionReason?: string;
              firstRechargeClaimed?: boolean;
              privacyPrefs?: {
                showCity: boolean;
                showBio: boolean;
                showRoomId: boolean;
                showGamingStats: boolean;
              };
              status?: string;
              orderId?: string;
              fulfilledRewardsSummary?: string;
            }
          | undefined;
        if (p?.uid && p.uid === activeUid) {
          if (
            msg.type === 'players:update' &&
            Object.keys(p).every((k) => k === 'uid' || k === 'online')
          ) {
            return;
          }
          if (typeof p.coinsBalance === 'number') {
            setCoinsBalance(Math.max(0, Math.floor(p.coinsBalance)));
          }
          const hasProfilePatch =
            p.approvalStatus ||
            typeof p.firstRechargeClaimed === 'boolean' ||
            typeof p.xp === 'number' ||
            typeof p.level === 'number' ||
            typeof p.charmPoints === 'number' ||
            p.tier !== undefined ||
            p.membershipTier !== undefined ||
            typeof p.activeness === 'number' ||
            typeof p.gamesPlayed === 'number' ||
            typeof p.gamesWon === 'number' ||
            typeof p.winStreak === 'number';
          if (hasProfilePatch) {
            setUser((prev) => ({
              ...prev,
              ...(typeof p.xp === 'number' ? { xp: Math.max(0, Math.floor(p.xp)) } : {}),
              ...(typeof p.level === 'number' ? { level: Math.max(1, Math.floor(p.level)) } : {}),
              ...(typeof p.charmPoints === 'number'
                ? { charmPoints: Math.max(0, Math.floor(p.charmPoints)) }
                : {}),
              ...(p.tier ? { tier: p.tier } : {}),
              ...(p.membershipTier ? { membershipTier: p.membershipTier } : {}),
              ...(typeof p.activeness === 'number'
                ? { activeness: Math.max(0, Math.min(100, Math.floor(p.activeness))) }
                : {}),
              ...(typeof p.gamesPlayed === 'number'
                ? { gamesPlayed: Math.max(0, Math.floor(p.gamesPlayed)) }
                : {}),
              ...(typeof p.gamesWon === 'number'
                ? { gamesWon: Math.max(0, Math.floor(p.gamesWon)) }
                : {}),
              ...(typeof p.winStreak === 'number'
                ? { winStreak: Math.max(0, Math.floor(p.winStreak)) }
                : {}),
              ...(p.approvalStatus ? { approvalStatus: p.approvalStatus } : {}),
              ...(p.rejectionReason !== undefined
                ? { rejectionReason: p.rejectionReason }
                : {}),
              ...(typeof p.firstRechargeClaimed === 'boolean'
                ? { firstRechargeClaimed: p.firstRechargeClaimed }
                : {}),
            }));
            if (p.approvalStatus === 'rejected') {
              setRejectionDismissedForSession(false);
            }
          }
          if (msg.type === 'payments:update' && p.status === 'approved') {
            soundEngine.playCashSound();
            triggerNotification(
              'Gold Coins Credited!',
              p.fulfilledRewardsSummary
                ? `${p.fulfilledRewardsSummary}`
                : `Your Gold balance was synced automatically (${p.orderId || 'Verified'}).`,
              'reward',
              { silent: true }
            );
          }
          if (playerTokenRef.current) {
            void LiveApi.restoreSession(playerTokenRef.current, true)
              .then((res) => {
                if (res.ok && res.user) {
                  applyServerUserRecord(res.user);
                  if (
                    (res.user.isMasterOwner || res.user.uid === 'admin_rainaksh') &&
                    res.adminToken
                  ) {
                    setAdminToken(res.adminToken);
                  }
                }
              })
              .catch(() => {});
          }
          void refreshPlayerNotifications(activeUid);
        }
      } else if (msg.type === 'notifications:update' && msg.payload) {
        const p = msg.payload as { uid?: string; notifications?: PushNotification[] };
        if (p.uid === activeUid && Array.isArray(p.notifications)) {
          setNotifications(p.notifications);
        }
      }
    });

    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref');
    if (refCode && refCode.trim().length >= 3) {
      LiveApi.resolveReferral(refCode.trim())
        .then((res) => {
          if (res.found && res.referrer) {
            setResolvedSponsorCard(res.referrer);
            setUser((prev) => ({
              ...prev,
              referredBy: res.referrer?.shortUserId,
            }));
          }
        })
        .catch(() => {});
    }

    return () => {
      unsubWs();
    };
  }, []);

  // Hydrate notifications on identity change
  useEffect(() => {
    if (!sessionChecked) return;
    realtimeHub.identify(user.id, playerTokenRef.current);
    if (lastHydratedUidRef.current === user.id && (playerTokenRef.current || firebaseUser)) {
      return;
    }
    if (playerToken || firebaseUser) {
      void refreshPlayerNotifications(user.id);
    }
  }, [sessionChecked, user.id, playerToken, firebaseUser]);

  // Silent rolling session keep-alive on interval, app foreground resume & reconnect (never auto-logs out on errors)
  useEffect(() => {
    if (!playerToken) return;
    let lastPingAt = Date.now();
    const refreshRollingSession = (force = false) => {
      const tok = playerTokenRef.current;
      if (!tok) return;
      if (!force && Date.now() - lastPingAt < 60_000) return;
      lastPingAt = Date.now();
      void LiveApi.restoreSession(tok, true)
        .then((res) => {
          if (res.ok && res.user) {
            applyServerUserRecord(res.user, res.token);
            if (
              (res.user.isMasterOwner || res.user.uid === 'admin_rainaksh') &&
              res.adminToken
            ) {
              setAdminToken(res.adminToken);
            }
          }
        })
        .catch(() => {});
    };

    const interval = window.setInterval(() => refreshRollingSession(true), 15 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshRollingSession(false);
    };
    const onReconnect = () => refreshRollingSession(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onReconnect);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onReconnect);
    };
  }, [playerToken]);

  // Firebase Auth listener for Google Sign-In
  useEffect(() => {
    let unsubProfile: (() => void) | null = null;
    let unsubCreds: (() => void) | null = null;
    let unsubNotifs: (() => void) | null = null;

    const cleanupSubs = () => {
      unsubProfile?.();
      unsubCreds?.();
      unsubNotifs?.();
    };

    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      cleanupSubs();
      setFirebaseUser(fbUser);

      if (!fbUser) {
        setPrivateCredentials(null);
        return;
      }

      // If another account is already active via password login/restore, never hijack the session
      if (playerTokenRef.current && userIdRef.current && userIdRef.current !== fbUser.uid) {
        return;
      }

      try {
        const fbSyncEpoch = authEpochRef.current;
        const refParam = new URLSearchParams(window.location.search).get('ref') || undefined;
        await FirestoreService.ensureUserProvisioned(fbUser, refParam);

        fbUser
          .getIdToken()
          .then((idToken) =>
            LiveApi.syncFirebaseSession({
              idToken,
              referredByCode: refParam,
            })
          )
          .then((sessionRes) => {
            if (
              authEpochRef.current !== fbSyncEpoch ||
              (playerTokenRef.current && userIdRef.current && userIdRef.current !== fbUser.uid)
            ) {
              return;
            }
            if (sessionRes?.ok && sessionRes.user) {
              if (sessionRes.clientPrefs) {
                hydrateClientPrefs(sessionRes.clientPrefs);
              }
              applyServerUserRecord(sessionRes.user, sessionRes.token, {
                forceTokenUpdate: true,
              });
              setAdminToken(
                (sessionRes.user.isMasterOwner || sessionRes.user.uid === 'admin_rainaksh') &&
                  sessionRes.adminToken
                  ? sessionRes.adminToken
                  : null
              );
              realtimeHub.identify(sessionRes.user.uid, sessionRes.token);
              void refreshPlayerNotifications(sessionRes.user.uid);
            }
          })
          .catch(() => {});

        unsubProfile = FirestoreService.subscribeToUserProfile(
          fbUser.uid,
          fbUser.email || 'player@ioisplay.gg',
          (profile) => {
            if (playerTokenRef.current && userIdRef.current !== fbUser.uid) {
              return;
            }
            setUser((prev) => ({
              ...profile,
              shortUserId: prev.shortUserId || profile.shortUserId,
              fixedRoomId: prev.fixedRoomId || profile.fixedRoomId,
              fixedGamingId: prev.fixedGamingId || profile.fixedGamingId,
              role: prev.role || profile.role,
              xp: prev.xp,
              level: prev.level,
              charmPoints: prev.charmPoints,
              avatarFrame: prev.avatarFrame || profile.avatarFrame,
              gamesPlayed: prev.gamesPlayed,
              gamesWon: prev.gamesWon,
              winStreak: prev.winStreak,
              bestWinStreak: prev.bestWinStreak || 0,
              claimedMissionIds: prev.claimedMissionIds || [],
              equippedTitle: prev.equippedTitle || profile.equippedTitle,
              freeFireUid: prev.freeFireUid,
              pubgBgmiId: prev.pubgBgmiId,
              wePlayId: prev.wePlayId,
              avatarUrl:
                prev.avatarUrl && prev.avatarUrl.length > 500
                  ? prev.avatarUrl
                  : profile.avatarUrl,
            }));
          }
        );
        unsubCreds = FirestoreService.subscribeToPrivateCredentials(fbUser.uid, (creds) => {
          if (userIdRef.current !== fbUser.uid) return;
          setPrivateCredentials(creds);
        });
        unsubNotifs = FirestoreService.subscribeToNotifications(fbUser.uid, (notifs) => {
          if (userIdRef.current !== fbUser.uid) return;
          setNotifications(notifs);
        });
      } catch (err) {
        console.error('Firebase sync initialization failed:', err);
      }
    });

    return () => {
      cleanupSubs();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    StorageService.saveUser(user);
  }, [user]);

  useEffect(() => {
    StorageService.saveNotifications(notifications);
  }, [notifications]);

  const equippedRing = useMemo(() => {
    if (!equippedRingId) return null;
    const ringNames: Record<string, string> = {
      ring_emerald: 'Emerald Ring',
      ring_amber: 'Solar Gold Ring',
      ring_royal: 'Royal Crown Ring',
      ring_obsidian: 'Obsidian Elite Ring',
    };
    return { id: equippedRingId, name: ringNames[equippedRingId] || 'Signature Ring' };
  }, [equippedRingId]);

  const handleOpenAuth = (initialTab?: AuthModalTab) => {
    triggerCoinFlipBurst('auth');
    const safeTab =
      isPlayerLoggedIn && (initialTab === 'login' || initialTab === 'register' || !initialTab)
        ? 'profile'
        : initialTab;
    setAuthInitialTab(safeTab);
    setIsAuthModalOpen(true);
  };

  const handleTabSwitch = (nextTab: string, arenaSubTab?: ArenaGameTab) => {
    setShowEditProfile(false);
    setShowProfileDashboard(false);
    if (nextTab === 'admin') {
      if (isAdminAuthorized) {
        setActiveTab('admin');
        return;
      }
      if (canShowControlButton) {
        setControlUnlockOpen(true);
        return;
      }
      setActiveTab('home');
      return;
    }
    if (!isPlayerLoggedIn && nextTab !== 'home') {
      handleOpenAuth('login');
      return;
    }
    if (nextTab === 'arena' && arenaSubTab) {
      setRequestedArenaTab(arenaSubTab);
    }
    if (nextTab !== 'voice3d') {
      setRequestedVoiceRoomId(null);
    }
    setActiveTab(nextTab);
    if (isPlayerLoggedIn) {
      logUserActivity(nextTab, 'Opened Module', `Switched view to ${nextTab}`);
    }
  };

  // Unified Real Coins & Gaming Progression Handler (+coins on win, -coins on loss)
  const awardGameProgress = (params: {
    coins: number;
    xp: number;
    charms: number;
    won?: boolean;
    matchPlayed?: boolean;
    gameMode: string;
    silentSound?: boolean;
  }) => {
    const mult = Math.max(1, siteConfig.xpMultiplier || 1);
    const coinsDelta = Math.round(Number(params.coins) || 0);
    const xpEarned = Math.max(0, Math.round(params.xp * mult));
    const charms = Math.max(0, Math.round(params.charms));

    const nextCoins = Math.max(0, coinsBalance + coinsDelta);
    setCoinsBalance(nextCoins);

    const projectedXp = user.xp + xpEarned;
    const projectedLevel = computePlayerLevel(projectedXp);
    const leveledUpTo = projectedLevel > user.level ? projectedLevel : null;

    setUser((prev) => {
      const nextXp = prev.xp + xpEarned;
      const nextLevel = computePlayerLevel(nextXp);
      const nextTier = computePlayerTier(nextLevel);
      const nextWinStreak = params.matchPlayed
        ? params.won
          ? prev.winStreak + 1
          : 0
        : prev.winStreak;
      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
        tier: nextTier,
        charmPoints: prev.charmPoints + charms,
        gamesPlayed: prev.gamesPlayed + (params.matchPlayed ? 1 : 0),
        gamesWon: prev.gamesWon + (params.won ? 1 : 0),
        winStreak: nextWinStreak,
        bestWinStreak: Math.max(prev.bestWinStreak || 0, nextWinStreak),
      };
    });

    void LiveApi.awardGameProgress({
      userId: user.id,
      userName: user.name,
      coins: coinsDelta,
      xp: params.xp,
      charms,
      won: params.won,
      matchPlayed: params.matchPlayed,
      gameMode: params.gameMode,
    })
      .then((res) => {
        if (res?.user) {
          applyServerUserRecord(res.user);
        }
      })
      .catch(() => {});

    const coinLabel = coinsDelta >= 0 ? `+${coinsDelta}` : `${coinsDelta}`;
    logUserActivity(
      'gaming_arena',
      params.gameMode,
      `${coinLabel} Gold Coins, +${xpEarned} XP, +${charms} Charms`
    );

    if (leveledUpTo) {
      soundEngine.playLevelUp();
      triggerNotification(
        `Level Up! Reached LVL ${leveledUpTo}`,
        `${params.gameMode} boosted you to Level ${leveledUpTo}!`,
        'campaign',
        { silent: true }
      );
    } else if (coinsDelta > 0 || xpEarned >= 50) {
      triggerNotification(
        params.won ? 'Match Victory Reward' : 'Game Progress Earned',
        `${params.gameMode}: +${coinsDelta} Gold Coins · +${xpEarned} XP · +${charms} Charms`,
        'game',
        { silent: params.silentSound }
      );
    } else if (coinsDelta < 0) {
      triggerNotification(
        'Match Coins Settled',
        `${params.gameMode}: ${coinsDelta} Gold Coins deducted on loss.`,
        'game',
        { silent: true }
      );
    }
  };

  const handleClaimMission = (payload: MissionClaimPayload) => {
    const claimed = user.claimedMissionIds || [];
    if (claimed.includes(payload.missionId)) return;
    const nextClaimed = [...claimed, payload.missionId];
    const nextTitle = payload.exclusiveTitle || user.equippedTitle;
    const nextFrame = payload.exclusiveFrameId || user.avatarFrame;

    if (payload.exclusiveFrameId) {
      setOwnedFrameIds((prev) =>
        prev.includes(payload.exclusiveFrameId!) ? prev : [...prev, payload.exclusiveFrameId!]
      );
    }

    setUser((prev) => ({
      ...prev,
      claimedMissionIds: nextClaimed,
      equippedTitle: payload.exclusiveTitle || prev.equippedTitle,
      avatarFrame: payload.exclusiveFrameId || prev.avatarFrame,
    }));

    void LiveApi.syncProgression(user.id, {
      claimedMissionIds: nextClaimed,
      ...(nextTitle ? { equippedTitle: nextTitle } : {}),
      ...(nextFrame ? { avatarFrame: nextFrame } : {}),
    }).catch(() => {});

    awardGameProgress({
      coins: payload.coins,
      xp: payload.xp,
      charms: payload.charms,
      won: false,
      matchPlayed: false,
      gameMode: `Mission: ${payload.trackTitle} (${payload.tierTitle})`,
      silentSound: true,
    });
  };

  const handlePlayerAuthenticated = (
    serverUser: ServerUserRecord,
    token: string,
    clientPrefs?: ClientPreferencesState | null,
    nextAdminToken?: string | null
  ) => {
    clearPendingRegistration({ skipCloud: true });
    setPendingRegDraft(null);
    setRejectionDismissedForSession(false);
    setResolvedSponsorCard(null);
    if (auth.currentUser && auth.currentUser.uid !== serverUser.uid) {
      void auth.signOut().catch(() => {});
    }
    if (clientPrefs) {
      hydrateClientPrefs(clientPrefs);
    }
    applyServerUserRecord(serverUser, token, { forceTokenUpdate: true });
    setControlUnlockOpen(false);
    setAdminToken(
      (serverUser.isMasterOwner || serverUser.uid === 'admin_rainaksh') && nextAdminToken
        ? nextAdminToken
        : null
    );
    realtimeHub.identify(serverUser.uid, token);
    void refreshPlayerNotifications(serverUser.uid);
    setActiveTab('home');
    setShowEditProfile(false);
    setShowProfileDashboard(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
    triggerNotification(
      `Welcome ${serverUser.name}`,
      `Verified ID: ${serverUser.shortUserId} · Room: ${serverUser.fixedRoomId} · Gaming ID: ${serverUser.fixedGamingId}`,
      'security'
    );
  };

  const handleForcedPasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setForcePwError(null);
    if (!playerTokenRef.current) {
      setForcePwError('Session expired. Please sign in again.');
      return;
    }
    if (forceNewPw.length < 6) {
      setForcePwError('New password must be at least 6 characters.');
      return;
    }
    if (forceNewPw === forceCurPw) {
      setForcePwError('Choose a new password different from your temporary password.');
      return;
    }
    if (forceNewPw !== forceConfirmPw) {
      setForcePwError('New password and confirmation do not match.');
      return;
    }
    setForcePwBusy(true);
    try {
      const res = await LiveApi.changeMyPassword(playerTokenRef.current, {
        currentPassword: forceCurPw,
        newPassword: forceNewPw,
      });
      if (res.user) {
        applyServerUserRecord(res.user, res.token);
        if (
          (res.user.isMasterOwner || res.user.uid === 'admin_rainaksh') &&
          res.adminToken
        ) {
          setAdminToken(res.adminToken);
        }
        if (res.token) {
          realtimeHub.identify(res.user.uid, res.token);
        }
      }
      setForceCurPw('');
      setForceNewPw('');
      setForceConfirmPw('');
      soundEngine.playCashSound();
      triggerNotification(
        'Private Password Set!',
        'Your temporary password has been replaced cleanly.',
        'security'
      );
    } catch (err) {
      setForcePwError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setForcePwBusy(false);
    }
  };

  const handleRetryPendingRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRegDraft) return;
    setPendingSyncBusy(true);
    setPendingSyncError(null);
    try {
      const res = await LiveApi.registerAccount({
        name: pendingRegDraft.name,
        username: pendingRegDraft.username,
        email: pendingRegDraft.email,
        password: pendingRetryPassword,
        city: pendingRegDraft.city,
        bio: pendingRegDraft.bio,
        freeFireUid: pendingRegDraft.freeFireUid,
        pubgBgmiId: pendingRegDraft.pubgBgmiId,
        wePlayId: pendingRegDraft.wePlayId,
        referredByCode: pendingRegDraft.referredByCode,
      });
      clearPendingRegistration();
      setPendingRegDraft(null);
      setPendingRetryPassword('');
      handlePlayerAuthenticated(res.user, res.token, res.clientPrefs, null);
      soundEngine.playCashSound();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Cloud sync retry failed.';
      setPendingSyncError(msg);
      savePendingRegistration({
        ...pendingRegDraft,
        password: undefined,
        syncFailed: true,
        lastError: msg,
        attempts: (pendingRegDraft.attempts || 1) + 1,
      });
    } finally {
      setPendingSyncBusy(false);
    }
  };

  const handlePlayerLogout = async () => {
    authEpochRef.current += 1;
    const activeToken = playerTokenRef.current;
    playerTokenRef.current = null;
    realtimeHub.clearIdentity();
    clearPersistedPlayerSession();
    setPlayerToken(null);
    setAdminToken(null);
    setControlUnlockOpen(false);
    setRejectionDismissedForSession(false);
    if (activeToken) {
      void LiveApi.logoutAccount(activeToken).catch(() => {});
    }
    if (firebaseUser) {
      void auth.signOut().catch(() => {});
    }
    const fresh = createFreshPlayerProfile();
    setUser(fresh);
    setCoinsBalance(50);
    setEquippedRingId('ring_emerald');
    setOwnedFrameIds(['frame_none', 'frame_emerald']);
    setFriends([]);
    setIsMenuOpen(false);
    setShowEditProfile(false);
    setShowProfileDashboard(false);
    setActiveTab('home');
    setProfileMeta({
      bio: 'Gaming Arena Strategist · Verified Player ID',
      city: 'New Delhi, India',
      coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
    });
    setIsAuthModalOpen(false);
    void LiveApi.restoreSession(null, true)
      .then((res) => {
        if (res.clientPrefs) hydrateClientPrefs(res.clientPrefs);
      })
      .catch(() => {});
    triggerNotification(
      'Logged Out Cleanly',
      'Your account stays safely saved on the server. Sign in anytime with your ID, username, or email.',
      'security'
    );
  };

  const handleUpdateAvatar = (newAvatarUrl: string, avatarConfig?: VirtualAvatarConfig) => {
    setUser((prev) => ({
      ...prev,
      avatarUrl: newAvatarUrl,
      avatarConfig: avatarConfig || prev.avatarConfig,
    }));
    const profilePatch: Record<string, unknown> = { avatarUrl: newAvatarUrl };
    if (avatarConfig) {
      profilePatch.avatarConfig = avatarConfig as unknown as Record<string, unknown>;
    }
    if (playerToken) {
      void LiveApi.updateMyProfile(playerToken, profilePatch).catch(() => {});
    } else {
      void LiveApi.updateUserProfile(user.id, profilePatch).catch(() => {});
    }
    if (firebaseUser && newAvatarUrl.length <= 500) {
      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
        avatarUrl: newAvatarUrl,
      }).catch(() => {});
    }
    logUserActivity('profile', 'Updated Avatar', 'Customized player avatar & studio frame');
    triggerNotification(
      'Profile Picture Updated',
      'Your avatar is now live on your Verified ID & Leaderboards.',
      'security'
    );
  };

  const handleUpdateAvatarFrame = (frameId: string) => {
    setUser((prev) => ({ ...prev, avatarFrame: frameId }));
    if (playerToken) {
      void LiveApi.updateMyProfile(playerToken, { avatarFrame: frameId }).catch(() => {});
    } else {
      void LiveApi.updateUserProfile(user.id, { avatarFrame: frameId }).catch(() => {});
    }
    triggerNotification('Avatar Frame Equipped', 'Updated your profile avatar frame.', 'reward');
  };

  const handleBonusAwarded = (coins: number, xp: number) => {
    awardGameProgress({
      coins,
      xp,
      charms: 25,
      won: false,
      matchPlayed: false,
      gameMode: 'Verification Bonus',
    });
  };

  const handleResetData = () => {
    StorageService.resetToDefaults();
    const fresh = StorageService.getUser();
    setUser(fresh);
    setCoinsBalance(50);
    triggerNotification('Profile Cache Cleared', 'Local preview cache reset cleanly.', 'security');
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  // Attractive 5-Slot Footer Dock (NO login/register buttons in footer — pure gaming navigation)
  const unifiedBottomTabs = [
    { id: 'home', label: 'Home', icon: Home, accent: 'text-amber-600 dark:text-amber-300', activeBg: 'from-amber-400/25 to-amber-500/10', isCenter: false },
    { id: 'arena', label: 'Arena', icon: Gamepad2, accent: 'text-cyan-700 dark:text-cyan-300', activeBg: 'from-cyan-400/25 to-sky-500/10', isCenter: false },
    {
      id: 'voice3d',
      label: 'Voice',
      icon: Mic,
      accent: 'text-white',
      activeBg: '',
      isCenter: true,
    },
    { id: 'remotedesk', label: 'RGN Desk', icon: Monitor, accent: 'text-emerald-700 dark:text-emerald-300', activeBg: 'from-emerald-400/25 to-teal-500/10', isCenter: false },
    isPlayerLoggedIn
      ? { id: 'control', label: 'Profile', icon: User, accent: 'text-violet-700 dark:text-violet-300', activeBg: 'from-violet-400/25 to-fuchsia-500/10', isCenter: false }
      : { id: 'menu', label: 'Menu', icon: LayoutGrid, accent: 'text-amber-600 dark:text-amber-300', activeBg: 'from-amber-400/25 to-orange-500/10', isCenter: false },
  ];

  return (
    <div
      className={`min-h-dvh overflow-x-clip relative text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-amber-400 selection:text-slate-950 ${
        activeWallpaper.enabled
          ? 'bg-transparent'
          : 'bg-slate-50 dark:bg-[#050a14] page-atmosphere'
      }`}
    >
      {/* Full-Viewport Live Animated Wallpaper Engine */}
      <LiveWallpaperLayer wallpaper={activeWallpaper} darkMode={darkMode} />

      {/* Render Cold-Start Auto Wake-Up Status Banner */}
      <ServerWakeupBanner />

      {/* Live Admin Broadcast Banner */}
      {siteConfig?.announcementBanner &&
        dismissedBannerText !== siteConfig.announcementBanner && (
          <div className="relative z-20 shrink-0 w-full bg-slate-900/95 text-emerald-300 px-3 sm:px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2 border-b border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <Megaphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{siteConfig.announcementBanner}</span>
            <button
              type="button"
              onClick={() => setDismissedBannerText(siteConfig.announcementBanner)}
              aria-label="Dismiss announcement"
              className="ml-1 p-0.5 rounded hover:bg-white/10 text-slate-400 hover:text-white shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* Floating Push Toast (positioned cleanly above bottom link bar + footer dock) */}
      {toastAlert && (
        <div className="fixed bottom-32 left-3 right-3 sm:left-auto sm:right-4 z-50 max-w-sm mx-auto sm:mx-0 bg-slate-900/95 backdrop-blur-md text-white rounded-xl p-3.5 shadow-2xl border border-amber-400/35 flex items-start gap-3 animate-in slide-in-from-bottom-4 duration-200">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs min-w-0">
            <span className="font-semibold block text-emerald-300">Live Gaming Alert</span>
            <span className="text-slate-200 break-words">{toastAlert}</span>
          </div>
        </div>
      )}

      {/* Top Navigation & Menu Drawer (Admin strictly hidden unless RAINAKSH logged in) */}
      <Navbar
        activeTab={isPlayerLoggedIn ? activeTab : 'home'}
        setActiveTab={(tab) => handleTabSwitch(tab)}
        language={language}
        setLanguage={setLanguage}
        user={user}
        coinsBalance={coinsBalance}
        unreadNotifsCount={unreadNotifsCount}
        isAdminAuthorized={isAdminAuthorized}
        isPlayerLoggedIn={isPlayerLoggedIn}
        siteConfig={siteConfig}
        onOpenNotifications={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setIsNotificationOpen(true);
        }}
        onOpenAuth={handleOpenAuth}
        onLogoutPlayer={() => void handlePlayerLogout()}
        onOpenProfileEditor={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setGiftModalOpen(true);
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenWallpaperStudio={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setWallpaperModalOpen(true);
        }}
        hasLiveWallpaper={activeWallpaper.enabled}
        canShowControlButton={canShowControlButton}
        onOpenControlGate={() => {
          if (isAdminAuthorized) {
            handleTabSwitch('admin');
          } else if (canShowControlButton) {
            setControlUnlockOpen(true);
          }
        }}
        onOpenGoldShop={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setIsGoldShopOpen(true);
        }}
        onNavigateArenaSubTab={(subTab) => handleTabSwitch('arena', subTab)}
        menuOpen={isMenuOpen}
        onMenuOpenChange={(open) => setIsMenuOpen(open)}
      />

      {/* Page Transition Glow Sweep Bar */}
      {!(activeWallpaper.enabled && activeTab === 'home') && (
        <div
          key={`sweep-${activeTab}`}
          aria-hidden="true"
          className="relative z-10 shrink-0 page-route-sweep h-[2px] w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 pointer-events-none"
        />
      )}

      {/* Main Content Viewport */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3.5 sm:py-5 flex flex-col rgn-main-pad">
        {!isOnline && (
          <div className="mb-3 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Offline Cache Mode active — your Verified Player ID and local settings remain ready until connection returns.
            </span>
          </div>
        )}

        <div key={activeTab} className="page-stage-enter flex-1 flex flex-col gap-4 min-w-0">
          {siteConfig?.maintenanceMode && !isAdminAuthorized ? (
            <div className="iois-card border-amber-200 dark:border-amber-800 p-8 sm:p-12 text-center space-y-3 max-w-xl mx-auto my-auto">
              <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Scheduled Arena Upgrade
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                Gaming Arena is undergoing a quick maintenance update. All player IDs, XP, and records remain 100% safe.
              </p>
            </div>
          ) : (
            <>
              {isPlayerLoggedIn && showEditProfile && activeTab === 'home' ? (
                <Suspense fallback={<ModuleLoadingSkeleton />}>
                  <EditProfileView
                    user={user}
                    coinsBalance={coinsBalance}
                    profileMeta={profileMeta}
                    playerToken={playerToken}
                    onApplyServerUser={applyServerUserRecord}
                    onUpdateLocalProfileMeta={(meta) => setProfileMeta(meta)}
                    onNotify={triggerNotification}
                    onOpenProfileEditor={() => setGiftModalOpen(true)}
                    onNavigateTab={handleTabSwitch}
                    onBack={() => setShowEditProfile(false)}
                  />
                </Suspense>
              ) : isPlayerLoggedIn && showProfileDashboard && activeTab === 'home' ? (
                <Suspense fallback={<ModuleLoadingSkeleton />}>
                  <PlayerProfileDashboard
                    user={user}
                    coinsBalance={coinsBalance}
                    profileMeta={profileMeta}
                    playerToken={playerToken}
                    isAdminAuthorized={isAdminAuthorized}
                    friends={friends}
                    wallpapers={wallpaperState.wallpapers}
                    activeWallpaper={activeWallpaper}
                    onQuickSelectWallpaper={(wpId) =>
                      handleSelectWallpaperForScreen(activeScreenId, wpId)
                    }
                    onApplyServerUser={applyServerUserRecord}
                    onUpdateLocalProfileMeta={(meta) => setProfileMeta(meta)}
                    onNotify={triggerNotification}
                    onOpenProfileEditor={() => setGiftModalOpen(true)}
                    onOpenAuth={handleOpenAuth}
                    onOpenWallpaperStudio={() => setWallpaperModalOpen(true)}
                    onNavigateTab={handleTabSwitch}
                    onLogoutPlayer={handlePlayerLogout}
                    onOpenEditProfile={() => {
                      setShowEditProfile(true);
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }}
                    onOpenGoldShop={() => setIsGoldShopOpen(true)}
                    onOpenGiftSheet={() => setShowBottomGiftSheet(true)}
                    onClose={() => setShowProfileDashboard(false)}
                    isFullView
                  />
                </Suspense>
              ) : (
                (!isPlayerLoggedIn || activeTab === 'home') && (
                  <HomeDashboard
                    user={user}
                    coinsBalance={coinsBalance}
                    profileMeta={profileMeta}
                    isPlayerLoggedIn={isPlayerLoggedIn}
                    isAdminAuthorized={isAdminAuthorized}
                    equippedRingName={equippedRing?.name || null}
                    siteConfig={siteConfig}
                    language={language}
                    playerToken={playerToken}
                    friends={friends}
                    sponsorCard={resolvedSponsorCard}
                    onSelectSponsor={(card) => {
                      setResolvedSponsorCard(card);
                      if (card) {
                        setUser((prev) => ({ ...prev, referredBy: card.shortUserId }));
                      }
                    }}
                    onClearSponsor={() => {
                      setResolvedSponsorCard(null);
                      setUser((prev) => ({ ...prev, referredBy: undefined }));
                    }}
                    onApplyServerUser={applyServerUserRecord}
                    onUpdateLocalProfileMeta={(meta) => setProfileMeta(meta)}
                    onNotify={triggerNotification}
                    wallpapers={wallpaperState.wallpapers}
                    activeWallpaper={activeWallpaper}
                    onQuickSelectWallpaper={(wpId) =>
                      handleSelectWallpaperForScreen(activeScreenId, wpId)
                    }
                    onNavigateTab={handleTabSwitch}
                    onOpenAuth={handleOpenAuth}
                    onLogoutPlayer={handlePlayerLogout}
                    onOpenProfileEditor={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setGiftModalOpen(true);
                    }}
                    onOpenPlayerDashboard={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setActiveTab('home');
                      setShowEditProfile(false);
                      setShowProfileDashboard(true);
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }}
                    onOpenEditProfile={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setActiveTab('home');
                      setShowProfileDashboard(true);
                      setShowEditProfile(true);
                      window.scrollTo({ top: 0, behavior: 'auto' });
                    }}
                    onOpenGoldShop={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setIsGoldShopOpen(true);
                    }}
                    onOpenDailyStreak={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setDailyStreakOpen(true);
                    }}
                    onPlayerAuthenticated={handlePlayerAuthenticated}
                    onOpenWallpaperStudio={() => setWallpaperModalOpen(true)}
                    onOpenMenu={() => {
                      if (isPlayerLoggedIn) setIsMenuOpen(true);
                    }}
                    unreadNotifsCount={unreadNotifsCount}
                    onOpenNotifications={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setIsNotificationOpen(true);
                    }}
                    onOpenVoiceRoom={(roomId) => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setRequestedVoiceRoomId(roomId || null);
                      handleTabSwitch('voice3d');
                    }}
                    onReplayIntro={() => {
                      triggerCoinFlipBurst('intro');
                      setShowCoinIntro(true);
                    }}
                  />
                )
              )}

              {isPlayerLoggedIn && activeTab !== 'home' && (
                <div className="flex-1 min-w-0 flex flex-col">
                  <Suspense fallback={<ModuleLoadingSkeleton />}>
                    {activeTab === 'voice3d' && siteConfig.voice3dEnabled && (
                      <VoiceRoomSystem
                        user={user}
                        coinsBalance={coinsBalance}
                        playerToken={playerToken}
                        initialRoomId={requestedVoiceRoomId}
                        onApplyServerUser={applyServerUserRecord}
                        onNotify={triggerNotification}
                        onOpenGoldShop={() => setIsGoldShopOpen(true)}
                      />
                    )}

                    {activeTab === 'arena' && siteConfig.arenaGamingEnabled && (
                      <GamingArena
                        user={user}
                        coinsBalance={coinsBalance}
                        requestedTab={requestedArenaTab}
                        onAwardProgress={awardGameProgress}
                        onClaimMission={handleClaimMission}
                        onOpenGoldShop={() => setIsGoldShopOpen(true)}
                      />
                    )}

                    {activeTab === 'remotedesk' && (
                      <section className="rgn-frame-card rounded-[24px] overflow-hidden flex flex-col">
                        <div className="px-3.5 sm:px-4 py-3 border-b border-slate-200 dark:border-amber-400/25 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#0a1222]">
                          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                            <Monitor className="w-5 h-5 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5 sm:mt-0" />
                            <div className="min-w-0">
                              <h2 className="text-sm font-black text-slate-900 dark:text-white leading-snug break-words">
                                Rainaksh Desk System · Screen Sharing System
                              </h2>
                              <p className="text-[11px] text-cyan-800 dark:text-cyan-300/90 leading-snug break-words">
                                Full Window Screen Share, Remote Control, Live Chat &amp; Desktop/Tablet Install
                              </p>
                            </div>
                          </div>
                          <a
                            href="./remote-desk.html"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rgn-action-gradient min-h-[40px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all w-full sm:w-auto shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>Open Full App / Install</span>
                          </a>
                        </div>
                        <iframe
                          src="./remote-desk.html"
                          title="Rainaksh Desk System - Screen Sharing System"
                          allow="display-capture *; microphone *; clipboard-write *; fullscreen *"
                          className="w-full h-[calc(100dvh-16rem)] min-h-[420px] max-h-[860px] border-0 bg-slate-100 dark:bg-[#050a14]"
                        />
                      </section>
                    )}

                    {activeTab === 'admin' && isAdminAuthorized && (
                      <AdminPanel
                        language={language}
                        onResetData={handleResetData}
                        isAdminAuthorized={isAdminAuthorized}
                        adminToken={adminToken}
                        siteConfig={siteConfig}
                        onSiteConfigUpdated={setSiteConfig}
                        onPreviewSlider={() => setHomeSliderDismissed(false)}
                        isMasterOwner={isMasterOwner}
                      />
                    )}
                  </Suspense>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Unified Bottom Dock: Single-Line rainaksh.github.io Portal Strip + Upgraded Attractive Footer Navigation (Zero Login/Register Buttons) */}
      <footer className="fixed bottom-0 inset-x-0 z-30 pb-[env(safe-area-inset-bottom)] rgn-footer-dock">
        {/* Single-line LIVE link bar moved cleanly to the bottom */}
        <WorkFromHomeNotice variant="ticker" />

        <nav aria-label="Primary Bottom Navigation" className="relative w-full">
          <div className="max-w-3xl mx-auto px-1 min-[380px]:px-2 sm:px-5 min-h-[68px] py-1.5 grid grid-cols-5 items-center gap-1 sm:gap-2.5">
            {unifiedBottomTabs.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'home'
                  ? activeTab === 'home' && !showProfileDashboard && !showEditProfile && !isMenuOpen
                  : item.id === 'control'
                  ? isPlayerLoggedIn && (showProfileDashboard || showEditProfile) && activeTab === 'home'
                  : item.id === 'menu'
                  ? isMenuOpen
                  : activeTab === item.id && !isMenuOpen;

              const handleNavClick = () => {
                soundEngine.playClick();
                if (item.id === 'menu') {
                  setIsMenuOpen((prev) => !prev);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                  return;
                }
                setIsMenuOpen(false);
                if (item.id === 'home') {
                  setShowEditProfile(false);
                  setShowProfileDashboard(false);
                  setActiveTab('home');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                  return;
                }
                if (!isPlayerLoggedIn) {
                  handleOpenAuth('login');
                  return;
                }
                if (item.id === 'control') {
                  setShowEditProfile(false);
                  setActiveTab('home');
                  setShowProfileDashboard(true);
                  window.scrollTo({ top: 0, behavior: 'auto' });
                  return;
                }
                handleTabSwitch(item.id);
              };

              if (item.isCenter) {
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={handleNavClick}
                    className="relative flex flex-col items-center justify-center min-w-0 min-h-[56px] gap-1 px-0.5 group focus-visible:outline-none"
                  >
                    <span className="rgn-bottom-center-fab -mt-3.5 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center text-white shrink-0 transition-opacity duration-150 group-hover:brightness-110">
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                    </span>
                    <span className="text-[9.5px] min-[380px]:text-[10.5px] sm:text-[11px] font-black text-amber-800 dark:text-amber-300 leading-tight text-center tracking-tight break-words">
                      {item.label}
                    </span>
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={handleNavClick}
                  className={`relative flex flex-col items-center justify-center gap-1 min-w-0 min-h-[54px] overflow-hidden rounded-2xl px-0.5 min-[380px]:px-1.5 py-1.5 transition-colors focus-visible:outline-none border ${
                    isActive
                      ? 'rgn-bottom-active-card text-amber-900 dark:text-[#facc15]'
                      : 'border-slate-200/90 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.09] hover:border-amber-500/45 dark:hover:border-amber-400/35'
                  }`}
                >
                  <span
                    className={`flex items-center justify-center w-6 h-6 rounded-lg shrink-0 ${
                      isActive ? 'bg-amber-500/20 dark:bg-amber-400/20 text-amber-800 dark:text-[#facc15]' : item.accent
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px]" />
                  </span>
                  <span className="text-[9.5px] min-[380px]:text-[10px] sm:text-[11px] font-extrabold leading-tight text-center tracking-tight max-w-full">
                    {item.label}
                  </span>
                  {isActive && (
                    <span
                      className="w-4 h-[2.5px] rounded-full bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 dark:from-amber-300 dark:via-yellow-400 dark:to-amber-300 shrink-0 shadow-[0_0_8px_rgba(245,158,11,0.55)] dark:shadow-[0_0_8px_rgba(250,204,21,0.85)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </footer>

      {/* Notifications Drawer */}
      <NotificationCenter
        isOpen={isNotificationOpen}
        onClose={() => setIsNotificationOpen(false)}
        notifications={notifications}
        onMarkAsRead={(id) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          );
          void LiveApi.markNotificationRead(user.id, id).catch(() => {});
          if (firebaseUser) {
            FirestoreService.markNotificationRead(id).catch(() => {});
          }
        }}
        onClearAll={() => {
          const hasRead = notifications.some((n) => n.read);
          if (hasRead) {
            setNotifications((prev) => prev.filter((n) => !n.read));
            void LiveApi.clearReadNotifications(user.id)
              .then((res) => setNotifications(res.notifications))
              .catch(() => {});
          } else {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            void LiveApi.markAllNotificationsRead(user.id).catch(() => {});
            if (firebaseUser) {
              notifications.forEach((n) => {
                if (!n.read) FirestoreService.markNotificationRead(n.id).catch(() => {});
              });
            }
          }
        }}
        language={language}
      />

      <Suspense fallback={null}>
        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => {
              setIsAuthModalOpen(false);
              setAuthInitialTab(undefined);
            }}
            initialTab={authInitialTab}
            user={user}
            setUser={setUser}
            firebaseUser={firebaseUser}
            privateCredentials={privateCredentials}
            language={language}
            onBonusAwarded={handleBonusAwarded}
            playerToken={playerToken}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onPlayerAuthenticated={(srvUser, tok, nextAdminToken, prefs) =>
              handlePlayerAuthenticated(srvUser, tok, prefs, nextAdminToken)
            }
            onPasswordChanged={(srvUser, rotatedToken, rotatedAdminToken) => {
              applyServerUserRecord(srvUser, rotatedToken, { forceTokenUpdate: true });
              if (
                (srvUser.isMasterOwner || srvUser.uid === 'admin_rainaksh') &&
                rotatedAdminToken
              ) {
                setAdminToken(rotatedAdminToken);
              }
            }}
            onPlayerLogout={handlePlayerLogout}
          />
        )}

        {giftModalOpen && (
          <GiftAndProfileModal
            isOpen={giftModalOpen}
            onClose={() => setGiftModalOpen(false)}
            user={user}
            onUpdateAvatar={handleUpdateAvatar}
            onUpdateAvatarFrame={handleUpdateAvatarFrame}
            ownedFrameIds={ownedFrameIds}
            coinsBalance={coinsBalance}
            onUpdateCoins={(delta) =>
              setCoinsBalance((prev) => Math.max(0, prev + delta))
            }
            recipient={null}
            onToggleFriend={() => {}}
            onTriggerNotification={triggerNotification}
          />
        )}

        {wallpaperModalOpen && (
          <LiveWallpaperStudioModal
            isOpen={wallpaperModalOpen}
            onClose={() => setWallpaperModalOpen(false)}
            wallpapers={wallpaperState.wallpapers}
            activeId={activeWallpaper.id}
            currentScreen={activeScreenId}
            pageWallpapers={pageWallpapers}
            darkMode={darkMode}
            onSelectWallpaperForScreen={handleSelectWallpaperForScreen}
            onApplyToAllScreens={handleApplyWallpaperToAllScreens}
            onResetScreenDefaults={handleResetScreenWallpaperDefaults}
            onSaveWallpaper={handleSaveWallpaper}
            onDeleteWallpaper={handleDeleteWallpaper}
            onResetBuiltin={handleResetBuiltinWallpaper}
          />
        )}

        {isAdminAuthorized && (siteConfig.homeSliderPhotos?.length || 0) > 0 && (
          <HomePromoSliderModal
            photos={siteConfig.homeSliderPhotos || []}
            isOpen={
              activeTab === 'admin' &&
              !showCoinIntro &&
              !isAuthModalOpen &&
              !homeSliderDismissed
            }
            onClose={() => setHomeSliderDismissed(true)}
          />
        )}

        {isGoldShopOpen && isPlayerLoggedIn && (
          <GoldShopModal
            isOpen={isGoldShopOpen}
            onClose={() => setIsGoldShopOpen(false)}
            user={user}
            coinsBalance={coinsBalance}
            playerToken={playerToken}
            onApplyServerUser={(srv, tok) => applyServerUserRecord(srv, tok ?? undefined)}
            onNotify={(title, msg, type) => triggerNotification(title, msg, type || 'reward')}
            onNavigateArena={() => {
              setIsGoldShopOpen(false);
              handleTabSwitch('arena');
            }}
          />
        )}
      </Suspense>

      {/* 3-Stage Auto-Spinning Coin-Flip Intro Screen */}
      <CoinFlipIntroStage
        isOpen={sessionChecked && showCoinIntro && !isPlayerLoggedIn && activeTab !== 'admin'}
        sponsorCard={resolvedSponsorCard}
        onClose={() => setShowCoinIntro(false)}
        onSelectRegister={() => handleOpenAuth('register')}
        onSelectLogin={() => handleOpenAuth('login')}
        onSelectSponsor={() => {
          setShowCoinIntro(false);
        }}
      />

      <CoinFlipLogoBurstOverlay />
      <LiveGiftOverlay currentUserId={user.id} />
      {isPlayerLoggedIn && (
        <Suspense fallback={null}>
          <GiftComboLauncher
            user={user}
            coinsBalance={coinsBalance}
            playerToken={playerToken}
            onApplyServerUser={applyServerUserRecord}
            onNotify={(title, msg, type) =>
              triggerNotification(title, msg, type || 'reward')
            }
            onOpenGoldShop={() => setIsGoldShopOpen(true)}
          />
        </Suspense>
      )}

      {/* Collapsible Floating Rewards Dock & Gifts Drawer Trigger */}
      {isPlayerLoggedIn && activeTab !== 'voice' && activeTab !== 'admin' && (
        <QuickRewardsDock
          hasClaimableBadge={
            countClaimableAchievements(
              buildAchievementContext({
                userId: user.id,
                gamesPlayed: user.gamesPlayed,
                gamesWon: user.gamesWon,
                winStreak: user.winStreak,
                bestWinStreak: user.bestWinStreak,
                coinsBalance,
                level: user.level,
                charmPoints: user.charmPoints,
              }),
              user.id
            ) > 0
          }
          hasClaimableStreak={canClaimStreakToday(user.id)}
          onOpenAchievements={() => setAchievementsModalOpen(true)}
          onOpenRefer={() => setReferModalOpen(true)}
          onOpenStreak={() => setDailyStreakOpen(true)}
          onOpenTour={() => setShowOnboarding(true)}
          onOpenGifts={() => setShowBottomGiftSheet(true)}
        />
      )}

      <Suspense fallback={null}>
        {dailyStreakOpen && (
          <DailyStreakModal
            isOpen={dailyStreakOpen}
            onClose={() => setDailyStreakOpen(false)}
            userId={user.id}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onRequireLogin={() => handleOpenAuth('login')}
            serverState={user.dailyStreakState}
            onSyncState={(nextState) => {
              setUser((prev) => ({ ...prev, dailyStreakState: nextState }));
              void LiveApi.syncProgression(user.id, {
                dailyStreakState: nextState,
                claimReason: `Daily Streak Day ${nextState.currentDay}`,
              }).catch(() => {});
            }}
            onClaimReward={({ day, coins, xp }) => {
              awardGameProgress({
                coins,
                xp,
                charms: day * 5,
                won: false,
                matchPlayed: false,
                gameMode: `Daily Streak Day ${day}`,
                silentSound: true,
              });
            }}
          />
        )}
        {referModalOpen && (
          <ReferAndEarnModal
            isOpen={referModalOpen}
            onClose={() => setReferModalOpen(false)}
            userId={user.id}
            inviteCode={user.referralCode || user.shortUserId}
            referredBy={user.referredBy}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onRequireLogin={() => handleOpenAuth('login')}
            serverState={user.referralState}
            onSyncState={(nextState) => {
              setUser((prev) => ({
                ...prev,
                referralState: nextState,
                referredBy: nextState.appliedCode || prev.referredBy,
              }));
              void LiveApi.syncProgression(user.id, {
                referralState: nextState,
                claimReason: 'Refer & Earn Sync',
              }).catch(() => {});
            }}
            onRewardCoins={({ coins, xp, label }) => {
              awardGameProgress({
                coins,
                xp,
                charms: 10,
                won: false,
                matchPlayed: false,
                gameMode: label,
                silentSound: true,
              });
            }}
          />
        )}
        {achievementsModalOpen && (
          <AchievementsModal
            isOpen={achievementsModalOpen}
            onClose={() => setAchievementsModalOpen(false)}
            userId={user.id}
            gamesPlayed={user.gamesPlayed}
            gamesWon={user.gamesWon}
            winStreak={user.winStreak}
            bestWinStreak={user.bestWinStreak}
            coinsBalance={coinsBalance}
            level={user.level}
            charmPoints={user.charmPoints}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onRequireLogin={() => handleOpenAuth('login')}
            serverClaimedIds={user.claimedAchievementIds}
            onSyncClaimedIds={(nextIds) => {
              setUser((prev) => ({ ...prev, claimedAchievementIds: nextIds }));
              void LiveApi.syncProgression(user.id, {
                claimedAchievementIds: nextIds,
                claimReason: 'Achievement Badge Claim',
              }).catch(() => {});
            }}
            onClaimReward={({ title, coins, xp }) => {
              awardGameProgress({
                coins,
                xp,
                charms: 15,
                won: false,
                matchPlayed: false,
                gameMode: `Badge: ${title}`,
                silentSound: true,
              });
            }}
          />
        )}
        <OnboardingTourModal
          isOpen={showOnboarding && isPlayerLoggedIn}
          onClose={() => setShowOnboarding(false)}
          onOpenGiftSheet={() => setShowBottomGiftSheet(true)}
        onOpenRooms={() => setActiveTab('voice')}
      />

      {/* Global Bottom-Sheet Slide-Up Gifts Drawer */}
      <BottomGiftSheet
        isOpen={showBottomGiftSheet && isPlayerLoggedIn}
        onClose={() => setShowBottomGiftSheet(false)}
        user={user}
        coinsBalance={coinsBalance}
        playerToken={playerToken}
        onApplyServerUser={applyServerUserRecord}
        onNotify={(title, msg, type) =>
          triggerNotification(
            title,
            msg,
            type === 'system' || type === 'message' ? 'social' : type || 'reward'
          )
        }
        onOpenGoldShop={() => setIsGoldShopOpen(true)}
      />
      </Suspense>

      {controlUnlockOpen && canShowControlButton && (
        <ControlUnlockModal
          isOpen={controlUnlockOpen}
          onClose={() => setControlUnlockOpen(false)}
          playerToken={playerToken}
          userShortId={user.shortUserId}
          onUnlocked={({ adminToken: tok, user: srv }) => {
            setAdminToken(tok);
            applyServerUserRecord(srv);
            setControlUnlockOpen(false);
            setActiveTab('admin');
          }}
        />
      )}

      {/* Incomplete Registration Cloud Sync Recovery Modal */}
      {pendingRegDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-amber-300 dark:border-amber-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Incomplete Registration Sync Detected
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Your registration draft for <strong>@{pendingRegDraft.username}</strong> ({pendingRegDraft.email}) was held in cloud recovery. Retry syncing to activate your account permanently.
                </p>
              </div>
            </div>

            {pendingSyncError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs">
                {pendingSyncError}
              </div>
            )}

            <form onSubmit={handleRetryPendingRegistration} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Confirm Password to Complete Cloud Sync:
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pendingRetryPassword}
                  onChange={(e) => setPendingRetryPassword(e.target.value)}
                  placeholder="Enter your registration password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={pendingSyncBusy}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition-colors disabled:opacity-60"
                >
                  {pendingSyncBusy ? 'Syncing to Cloud...' : 'Retry Cloud Sync'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearPendingRegistration();
                    setPendingRegDraft(null);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold hover:bg-slate-200"
                >
                  Dismiss Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Persistent Admin Rejection Reason Popup */}
      {isPlayerLoggedIn && user.approvalStatus === 'rejected' && !rejectionDismissedForSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="coin-flip-popup-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-rose-300 dark:border-rose-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Account Rejected by Admin
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                  {user.shortUserId} · {user.username ? `@${user.username}` : user.email}
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs space-y-1">
              <div className="font-bold text-rose-800 dark:text-rose-300">Rejection Reason:</div>
              <p className="text-rose-900 dark:text-rose-200 leading-relaxed">
                {user.rejectionReason ||
                  'Your registration details need review. Please update your profile.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectionDismissedForSession(true);
                  handleOpenAuth('profile');
                }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white text-xs font-bold"
              >
                Review / Edit Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setRejectionDismissedForSession(false);
                  void handlePlayerLogout();
                }}
                className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Logout
              </button>
              <button
                type="button"
                onClick={() => setRejectionDismissedForSession(true)}
                className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Non-Dismissible First-Login Password Change Pop-Up */}
      {isPlayerLoggedIn && user.mustChangePassword === true && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="force-password-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/88 backdrop-blur-md"
        >
          <div className="coin-flip-popup-card bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border-2 border-emerald-500 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="force-password-title"
                  className="text-base font-extrabold text-slate-900 dark:text-white"
                >
                  First-Login Security: Set Your Own Password
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Your account <strong>{user.shortUserId}</strong> requires setting a private password now.
                </p>
              </div>
            </div>

            {forcePwError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium">
                {forcePwError}
              </div>
            )}

            <form onSubmit={handleForcedPasswordUpdate} autoComplete="off" className="space-y-3 text-xs">
              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Temporary Password:
                </label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={forceCurPw}
                  onChange={(e) => setForceCurPw(e.target.value)}
                  placeholder="Enter current temporary password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  New Private Password (min 6 chars):
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={forceNewPw}
                  onChange={(e) => setForceNewPw(e.target.value)}
                  placeholder="Choose a unique new password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div className="min-w-0">
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Confirm New Password:
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={forceConfirmPw}
                  onChange={(e) => setForceConfirmPw(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={forcePwBusy}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition-colors disabled:opacity-60"
              >
                {forcePwBusy ? 'Locking Your New Password...' : 'Save Private Password & Unlock'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
