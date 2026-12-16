import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowUp,
  Compass,
  Gamepad2,
  Image as ImageIcon,
  Megaphone,
  ShieldCheck,
  Sparkles,
  User,
  WifiOff,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { HomeDashboard } from './components/HomeDashboard';
import { PlayerProfileDashboard } from './components/PlayerProfileDashboard';
import { EditProfileView } from './components/EditProfileView';
import { NotificationCenter } from './components/NotificationCenter';
import { LiveWallpaperLayer } from './components/LiveWallpaperLayer';
import { CoinFlipIntroStage } from './components/CoinFlipIntroStage';
import { CoinFlipLogoBurstOverlay, triggerCoinFlipBurst } from './components/CoinFlipLogoBurst';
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
  voice3dEnabled: false,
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
  const [authInitialTab, setAuthInitialTab] = useState<AuthModalTab | undefined>(undefined);
  const [language, setLanguage] = useState<SupportedLanguage>('hinglish');

  // Firebase Auth & Credentials state
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [privateCredentials, setPrivateCredentials] =
    useState<PrivateCredentialsRecord | null>(null);

  // Server SiteConfig & Verified-Account Admin Token (strictly issued on RAINAKSH login/restore)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(null);

  // Core Player & Notification States
  const [user, setUser] = useState<UserProfile>(() => StorageService.getUser());
  const [notifications, setNotifications] = useState<PushNotification[]>(() =>
    StorageService.getNotifications()
  );

  // Dark Mode & Network Status
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Player Profile & Cosmetic Inventory States
  const [coinsBalance, setCoinsBalance] = useState<number>(1500);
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
  const [sessionChecked, setSessionChecked] = useState(false);
  const [showCoinIntro, setShowCoinIntro] = useState(false);
  const [homeSliderDismissed, setHomeSliderDismissed] = useState(true);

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

  const isPlayerLoggedIn = Boolean(playerToken || firebaseUser);
  const isAdminAuthorized = Boolean(isPlayerLoggedIn && adminToken && user.role === 'admin');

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

  const applyServerUserRecord = (serverUser: ServerUserRecord, token?: string) => {
    if (token) {
      playerTokenRef.current = token;
      setPlayerToken(token);
      savePersistedPlayerSession({
        uid: serverUser.uid,
        token,
        expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
        shortUserId: serverUser.shortUserId,
        username: serverUser.username,
        savedAt: new Date().toISOString(),
      });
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
      avatarUrl: serverUser.avatarUrl || prev.avatarUrl || DEFAULT_AVATAR_URL,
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
    }));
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

  // Restore Session & SiteConfig + Live WebSocket Sync
  useEffect(() => {
    const restoreSessionAndDrafts = async () => {
      const memoryDraft = loadPendingRegistration();
      const memorySession = loadPersistedPlayerSession();

      try {
        const restored = await LiveApi.restoreSession(memorySession?.token || null, true);

        if (restored.clientPrefs) {
          hydrateClientPrefs(restored.clientPrefs);
        }
        clientPrefsHydratedRef.current = true;

        const cloudDraft = restored.pendingRegistration || memoryDraft;
        if (restored.ok && restored.user && restored.token) {
          clearPendingRegistration();
          setPendingRegDraft(null);
          applyServerUserRecord(restored.user, restored.token);
          setAdminToken(
            restored.user.role === 'admin' && restored.adminToken
              ? restored.adminToken
              : null
          );
          realtimeHub.identify(restored.user.uid, restored.token);
          void refreshPlayerNotifications(restored.user.uid);
        } else {
          setAdminToken(null);
          clearPersistedPlayerSession();
          if (cloudDraft && (cloudDraft.syncFailed || memoryDraft)) {
            setPendingRegDraft(cloudDraft);
            setPendingRetryPassword(memoryDraft?.password || cloudDraft.password || '');
            setPendingSyncError(cloudDraft.lastError || null);
          }
        }
      } catch (err) {
        setAdminToken(null);
        clientPrefsHydratedRef.current = true;
        if (memoryDraft) {
          setPendingRegDraft(memoryDraft);
          setPendingRetryPassword(memoryDraft.password || '');
          setPendingSyncError(memoryDraft.lastError || null);
        }
        const msg = err instanceof Error ? err.message : '';
        if (!/expired|invalid|unauthorized|401/i.test(msg)) {
          setToastAlert('Could not reach cloud server on startup. Retry connection when online.');
        }
      } finally {
        setSessionChecked(true);
      }
    };

    void restoreSessionAndDrafts();

    LiveApi.getSiteConfig()
      .then((res) => {
        if (res?.siteConfig) {
          setSiteConfig({
            ...DEFAULT_SITE_CONFIG,
            ...res.siteConfig,
          });
        }
      })
      .catch(() => {});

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
              coinsBalance?: number;
              xp?: number;
              level?: number;
              charmPoints?: number;
              approvalStatus?: 'pending' | 'approved' | 'rejected';
              rejectionReason?: string;
              firstRechargeClaimed?: boolean;
              status?: string;
              orderId?: string;
              fulfilledRewardsSummary?: string;
            }
          | undefined;
        if (p?.uid && p.uid === activeUid) {
          if (typeof p.coinsBalance === 'number') {
            setCoinsBalance(Math.max(0, Math.floor(p.coinsBalance)));
          }
          if (p.approvalStatus || typeof p.firstRechargeClaimed === 'boolean') {
            setUser((prev) => ({
              ...prev,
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
                  applyServerUserRecord(res.user, res.token);
                  setAdminToken(
                    res.user.role === 'admin' && res.adminToken ? res.adminToken : null
                  );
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

      try {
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
            if (sessionRes?.ok && sessionRes.user) {
              if (sessionRes.clientPrefs) {
                hydrateClientPrefs(sessionRes.clientPrefs);
              }
              playerTokenRef.current = sessionRes.token;
              setPlayerToken(sessionRes.token);
              setAdminToken(null);
              applyServerUserRecord(sessionRes.user, sessionRes.token);
              realtimeHub.identify(sessionRes.user.uid, sessionRes.token);
              void refreshPlayerNotifications(sessionRes.user.uid);
            }
          })
          .catch(() => {});

        unsubProfile = FirestoreService.subscribeToUserProfile(
          fbUser.uid,
          fbUser.email || 'player@ioisplay.gg',
          (profile) => {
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
        unsubCreds = FirestoreService.subscribeToPrivateCredentials(
          fbUser.uid,
          setPrivateCredentials
        );
        unsubNotifs = FirestoreService.subscribeToNotifications(
          fbUser.uid,
          setNotifications
        );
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
      if (!isAdminAuthorized) {
        setActiveTab('home');
        return;
      }
      setActiveTab('admin');
      return;
    }
    if (!isPlayerLoggedIn && nextTab !== 'home') {
      handleOpenAuth('login');
      return;
    }
    if (nextTab === 'arena' && arenaSubTab) {
      setRequestedArenaTab(arenaSubTab);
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

    if (firebaseUser) {
      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
        coinsBalance: nextCoins,
      }).catch(() => {});
    }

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
    clearPendingRegistration();
    setPendingRegDraft(null);
    setRejectionDismissedForSession(false);
    setResolvedSponsorCard(null);
    if (clientPrefs) {
      hydrateClientPrefs(clientPrefs);
    }
    applyServerUserRecord(serverUser, token);
    setAdminToken(
      serverUser.role === 'admin' && nextAdminToken ? nextAdminToken : null
    );
    realtimeHub.identify(serverUser.uid, token);
    void refreshPlayerNotifications(serverUser.uid);
    setActiveTab('home');
    setShowEditProfile(false);
    setShowProfileDashboard(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
        if (res.user.role === 'admin' && res.adminToken) {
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
        password: pendingRetryPassword || pendingRegDraft.password,
        syncFailed: true,
        lastError: msg,
        attempts: (pendingRegDraft.attempts || 1) + 1,
      });
    } finally {
      setPendingSyncBusy(false);
    }
  };

  const handlePlayerLogout = async () => {
    const activeToken = playerTokenRef.current;
    playerTokenRef.current = null;
    realtimeHub.clearIdentity();
    clearPersistedPlayerSession();
    setPlayerToken(null);
    setAdminToken(null);
    setRejectionDismissedForSession(false);
    if (activeToken) {
      void LiveApi.logoutAccount(activeToken).catch(() => {});
    }
    if (firebaseUser) {
      void auth.signOut().catch(() => {});
    }
    const fresh = createFreshPlayerProfile();
    setUser(fresh);
    setCoinsBalance(1500);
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
    setCoinsBalance(1500);
    triggerNotification('Profile Cache Cleared', 'Local preview cache reset cleanly.', 'security');
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  const mobileBottomTabs = [
    { id: 'top', label: 'Back to top', icon: ArrowUp },
    { id: 'arena', label: 'Arena', icon: Gamepad2 },
    { id: 'slider', label: 'Slider', icon: ImageIcon },
    { id: 'explore', label: 'Explore', icon: Compass },
    ...(isAdminAuthorized ? [{ id: 'admin', label: 'Admin', icon: ShieldCheck }] : []),
    { id: 'me', label: 'Me', icon: User },
  ];

  return (
    <div
      className={`min-h-dvh overflow-x-hidden relative text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white ${
        activeWallpaper.enabled
          ? 'bg-transparent'
          : 'bg-slate-50 dark:bg-slate-950 page-atmosphere'
      }`}
    >
      {/* Full-Viewport Live Animated Wallpaper Engine */}
      <LiveWallpaperLayer wallpaper={activeWallpaper} darkMode={darkMode} />

      {/* Live Admin Announcement Banner */}
      {siteConfig?.announcementBanner && (
        <div className="relative z-20 shrink-0 w-full bg-slate-900/95 text-emerald-300 px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2 border-b border-slate-800">
          <Megaphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">{siteConfig.announcementBanner}</span>
        </div>
      )}

      {/* Top Floating Push Toast */}
      {toastAlert && (
        <div className="fixed top-16 sm:top-18 right-3 sm:right-4 z-50 max-w-xs sm:max-w-sm bg-slate-900 text-white rounded-xl p-3.5 shadow-2xl border border-slate-700 flex items-start gap-3 animate-in slide-in-from-top-4 duration-200">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-semibold block text-emerald-300">Live Gaming Alert</span>
            <span className="text-slate-200">{toastAlert}</span>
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
        onOpenSliderPopup={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setHomeSliderDismissed(false);
        }}
        onOpenGoldShop={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setIsGoldShopOpen(true);
        }}
        onNavigateArenaSubTab={(subTab) => handleTabSwitch('arena', subTab)}
        menuOpen={isPlayerLoggedIn ? isMenuOpen : false}
        onMenuOpenChange={(open) => {
          if (isPlayerLoggedIn) setIsMenuOpen(open);
        }}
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
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col pb-20 lg:pb-8">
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
              ) : isPlayerLoggedIn && showProfileDashboard && activeTab === 'home' ? (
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
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenGoldShop={() => setIsGoldShopOpen(true)}
                  onClose={() => setShowProfileDashboard(false)}
                  isFullView
                />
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
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onOpenEditProfile={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setActiveTab('home');
                      setShowProfileDashboard(true);
                      setShowEditProfile(true);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onOpenGoldShop={() => {
                      if (!isPlayerLoggedIn) {
                        handleOpenAuth('login');
                        return;
                      }
                      setIsGoldShopOpen(true);
                    }}
                    onPlayerAuthenticated={handlePlayerAuthenticated}
                    onOpenWallpaperStudio={() => setWallpaperModalOpen(true)}
                    onOpenSliderPopup={() => setHomeSliderDismissed(false)}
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

                    {activeTab === 'admin' && isAdminAuthorized && (
                      <AdminPanel
                        language={language}
                        onResetData={handleResetData}
                        isAdminAuthorized={isAdminAuthorized}
                        adminToken={adminToken}
                        siteConfig={siteConfig}
                        onSiteConfigUpdated={setSiteConfig}
                      />
                    )}
                  </Suspense>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation matching screenshot (Strict Login Gate on options, Admin strictly for RAINAKSH) */}
      <nav
        aria-label="Mobile Navigation"
        className={`lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 grid ${
          isAdminAuthorized ? 'grid-cols-6' : 'grid-cols-5'
        } items-center shadow-lg`}
      >
        {mobileBottomTabs.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'top'
              ? activeTab === 'home' &&
                !showProfileDashboard &&
                !showEditProfile &&
                !isMenuOpen &&
                homeSliderDismissed
              : item.id === 'slider'
              ? !homeSliderDismissed
              : item.id === 'me'
              ? ((showProfileDashboard || showEditProfile) && activeTab === 'home') || isMenuOpen
              : activeTab === item.id && !isMenuOpen;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                if (item.id === 'top') {
                  setShowEditProfile(false);
                  setShowProfileDashboard(false);
                  setIsMenuOpen(false);
                  setActiveTab('home');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                  return;
                }
                if (!isPlayerLoggedIn) {
                  handleOpenAuth('login');
                  return;
                }
                if (item.id === 'arena') {
                  handleTabSwitch('arena');
                } else if (item.id === 'slider') {
                  setHomeSliderDismissed(false);
                } else if (item.id === 'explore') {
                  setShowEditProfile(false);
                  setShowProfileDashboard(false);
                  setIsMenuOpen(false);
                  setActiveTab('home');
                  window.setTimeout(() => {
                    document
                      .getElementById('explore-section')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 60);
                } else if (item.id === 'me') {
                  setIsMenuOpen(false);
                  setShowEditProfile(false);
                  setActiveTab('home');
                  setShowProfileDashboard(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                  handleTabSwitch(item.id);
                }
              }}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-bold transition-colors min-h-[44px] ${
                isActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="leading-none truncate max-w-full">{item.label}</span>
              {isActive && (
                <span className="w-1 h-1 rounded-full bg-emerald-500 mt-0.5" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </nav>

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
            onPlayerAuthenticated={(srvUser, tok, nextAdminToken) =>
              handlePlayerAuthenticated(srvUser, tok, undefined, nextAdminToken)
            }
            onPasswordChanged={(srvUser, rotatedToken, rotatedAdminToken) => {
              applyServerUserRecord(srvUser, rotatedToken);
              if (srvUser.role === 'admin' && rotatedAdminToken) {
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

        {(siteConfig.homeSliderPhotos?.length || 0) > 0 && (
          <HomePromoSliderModal
            photos={siteConfig.homeSliderPhotos || []}
            isOpen={
              activeTab === 'home' &&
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

            <form onSubmit={handleForcedPasswordUpdate} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Temporary Password:
                </label>
                <input
                  type="password"
                  required
                  value={forceCurPw}
                  onChange={(e) => setForceCurPw(e.target.value)}
                  placeholder="Enter current temporary password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  New Private Password (min 6 chars):
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={forceNewPw}
                  onChange={(e) => setForceNewPw(e.target.value)}
                  placeholder="Choose a unique new password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Confirm New Password:
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={forceConfirmPw}
                  onChange={(e) => setForceConfirmPw(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                disabled={forcePwBusy}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold transition-colors disabled:opacity-60"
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
