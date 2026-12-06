import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  Flame,
  Gamepad2,
  Home,
  Megaphone,
  Menu,
  Sparkles,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { Navbar } from './components/Navbar';
import { BrandLogo } from './components/BrandLogo';
import { HomeDashboard } from './components/HomeDashboard';
import { NotificationCenter } from './components/NotificationCenter';
import { LiveWallpaperLayer } from './components/LiveWallpaperLayer';
import type { ArenaGameTab } from './components/GamingArena';
import type { DailyGamingTask } from './components/DailyRewards';
import type { AuthModalTab } from './components/AuthModal';
import {
  INITIAL_PLAYLIST_TRACKS,
  MISSION_TRACKS,
  SHOP_CATALOG,
  getMetricValueForUser,
  type MissionClaimPayload,
} from './data/catalog';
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
  DirectChatMessage,
  FriendRecord,
  FriendRelationshipTag,
  GlobalChatMessage,
  GuildFamilyRecord,
  LiveWallpaperConfig,
  MomentPost,
  PlatformScreenId,
  PlaylistTrack,
  PrivacyPrefs,
  PrivateCredentialsRecord,
  PushNotification,
  ServerUserRecord,
  ShopItem,
  SiteConfig,
  SponsorResolvedCard,
  SquadMember,
  StoryItem,
  SupportedLanguage,
  UserProfile,
  VirtualGift,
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
const VoiceRoom3D = lazy(() =>
  import('./components/VoiceRoom3D').then((m) => ({ default: m.VoiceRoom3D }))
);
const SocialProfileHub = lazy(() =>
  import('./components/SocialProfileHub').then((m) => ({ default: m.SocialProfileHub }))
);
const ShopView = lazy(() =>
  import('./components/ShopView').then((m) => ({ default: m.ShopView }))
);
const MusicPlaylistPlayer = lazy(() =>
  import('./components/MusicPlaylistPlayer').then((m) => ({ default: m.MusicPlaylistPlayer }))
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel }))
);
const DailyRewards = lazy(() =>
  import('./components/DailyRewards').then((m) => ({ default: m.DailyRewards }))
);
const ReferralHub = lazy(() =>
  import('./components/ReferralHub').then((m) => ({ default: m.ReferralHub }))
);
const MapsExplorerView = lazy(() =>
  import('./components/MapsExplorerView').then((m) => ({ default: m.MapsExplorerView }))
);
const WorkspaceHub = lazy(() =>
  import('./components/WorkspaceHub').then((m) => ({ default: m.WorkspaceHub }))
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
const UserHistoryVaultModal = lazy(() =>
  import('./components/UserHistoryVaultModal').then((m) => ({
    default: m.UserHistoryVaultModal,
  }))
);
const UpiQrPaymentModal = lazy(() =>
  import('./components/UpiQrPaymentModal').then((m) => ({ default: m.UpiQrPaymentModal }))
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
  dailyWheelEnabled: true,
  voice3dEnabled: true,
  arenaGamingEnabled: true,
  squadEnabled: true,
  shopEnabled: true,
  mapsEnabled: true,
  workspaceEnabled: true,
  socialEnabled: true,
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

  // Server SiteConfig & Hidden-Passcode Authorization (strictly in-memory only!)
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [requiresAdminBootstrap, setRequiresAdminBootstrap] = useState(false);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [playerToken, setPlayerToken] = useState<string | null>(null);

  // Tier 2 GMP Quota Warning Banner State
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  // Core Player, Squad & Notification States
  const [user, setUser] = useState<UserProfile>(() => StorageService.getUser());
  const [squad, setSquad] = useState<SquadMember[]>(() => StorageService.getSquad());
  const [notifications, setNotifications] = useState<PushNotification[]>(() =>
    StorageService.getNotifications()
  );

  // Dark Mode & Network Status
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Social, Shop, Voice Room & Music States (100% Live Server Hydrated)
  const [coinsBalance, setCoinsBalance] = useState<number>(1500);
  const [ownedRingIds, setOwnedRingIds] = useState<string[]>(['ring_emerald']);
  const [equippedRingId, setEquippedRingId] = useState<string | null>('ring_emerald');
  const [ownedFrameIds, setOwnedFrameIds] = useState<string[]>(['frame_none', 'frame_emerald']);
  const [ownedSkinIds, setOwnedSkinIds] = useState<string[]>([]);
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [moments, setMoments] = useState<MomentPost[]>([]);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectChatMessage[]>([]);
  const [globalChatMessages, setGlobalChatMessages] = useState<GlobalChatMessage[]>([]);
  const [guilds, setGuilds] = useState<GuildFamilyRecord[]>([]);
  const [playlistTracks, setPlaylistTracks] = useState<PlaylistTrack[]>(INITIAL_PLAYLIST_TRACKS);
  const [profileMeta, setProfileMeta] = useState<{
    bio: string;
    city: string;
    coverGradient: string;
  }>({
    bio: 'ioisplay Strategist · 3D Voice Stage & Live Multiplayer',
    city: 'New Delhi, India',
    coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
  });

  // Music sync for 3D Voice Room dancing
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicBpm, setMusicBpm] = useState(110);

  // Active Modals & Universal 3D Menu State
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [giftModalOpen, setGiftModalOpen] = useState(false);
  const [giftRecipient, setGiftRecipient] = useState<FriendRecord | null>(null);
  const [toastAlert, setToastAlert] = useState<string | null>(null);
  const [historyVaultModal, setHistoryVaultModal] = useState<{
    isOpen: boolean;
    uid: string;
    name?: string;
  }>({ isOpen: false, uid: '' });
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentInitialPlanId, setPaymentInitialPlanId] = useState<string>('membership_vip');

  // Incomplete registration sync recovery & admin rejection notice states
  const [pendingRegDraft, setPendingRegDraft] = useState<PendingRegistrationDraft | null>(null);
  const [pendingRetryPassword, setPendingRetryPassword] = useState('');
  const [pendingSyncBusy, setPendingSyncBusy] = useState(false);
  const [pendingSyncError, setPendingSyncError] = useState<string | null>(null);
  const [rejectionDismissedForSession, setRejectionDismissedForSession] = useState(false);
  const [lastStageGiftBurst, setLastStageGiftBurst] = useState<{
    id: string;
    icon: string;
    name: string;
    senderName: string;
    comboCount?: number;
  } | null>(null);

  // Live Animated Per-Screen Natural Wallpaper State (Add, Update, Edit, Delete, Persisted to Cloud)
  const [wallpaperState, setWallpaperState] = useState<{
    wallpapers: LiveWallpaperConfig[];
    activeId: string;
  }>(() => loadWallpaperState());
  const [pageWallpapers, setPageWallpapers] = useState<Record<PlatformScreenId, string>>(() => ({
    ...DEFAULT_PAGE_WALLPAPERS,
  }));
  const [wallpaperModalOpen, setWallpaperModalOpen] = useState(false);
  const [resolvedSponsorCard, setResolvedSponsorCard] = useState<SponsorResolvedCard | null>(null);

  // Mandatory First-Login Password Change Pop-Up state (when enrolled by sponsor)
  const [forceCurPw, setForceCurPw] = useState('');
  const [forceNewPw, setForceNewPw] = useState('');
  const [forceConfirmPw, setForceConfirmPw] = useState('');
  const [forcePwBusy, setForcePwBusy] = useState(false);
  const [forcePwError, setForcePwError] = useState<string | null>(null);

  const clientPrefsHydratedRef = useRef(false);
  const skipNextPrefsSyncRef = useRef(false);

  const activeScreenId: PlatformScreenId =
    (activeTab as PlatformScreenId) || 'home';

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

  const isFirebaseAdmin =
    Boolean(firebaseUser?.emailVerified) && firebaseUser?.email === 'accaiwork@gmail.com';
  const isAdminAuthorized = Boolean(adminToken) || isFirebaseAdmin;
  const isPlayerLoggedIn = Boolean(playerToken || firebaseUser);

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

  const userIdRef = useRef(user.id);
  userIdRef.current = user.id;
  const playerTokenRef = useRef(playerToken);
  playerTokenRef.current = playerToken;
  const playlistHydratedRef = useRef(false);
  const voiceSyncAccumRef = useRef(0);
  const prevMilestonesRef = useRef<{
    userId: string;
    missionIds: Set<string>;
    activenessThresholds: Set<number>;
  } | null>(null);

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
      equippedTitle: serverUser.equippedTitle || prev.equippedTitle,
      freeFireUid: serverUser.freeFireUid ?? prev.freeFireUid,
      pubgBgmiId: serverUser.pubgBgmiId ?? prev.pubgBgmiId,
      wePlayId: serverUser.wePlayId ?? prev.wePlayId,
      approvalStatus: serverUser.approvalStatus || prev.approvalStatus || 'pending',
      rejectionReason: serverUser.rejectionReason ?? prev.rejectionReason,
      reviewedAt: serverUser.reviewedAt ?? prev.reviewedAt,
      ownedRingIds: serverUser.ownedRingIds ?? prev.ownedRingIds,
      equippedRingId: serverUser.equippedRingId ?? prev.equippedRingId,
      ownedFrameIds: serverUser.ownedFrameIds ?? prev.ownedFrameIds,
      ownedSkinIds: serverUser.ownedSkinIds ?? prev.ownedSkinIds,
      customPlaylistTracks: serverUser.customPlaylistTracks ?? prev.customPlaylistTracks,
      giftWall: serverUser.giftWall ?? prev.giftWall,
      membershipTier: serverUser.membershipTier ?? prev.membershipTier ?? 'FREE',
      membershipActivatedAt:
        serverUser.membershipActivatedAt ?? prev.membershipActivatedAt,
      mustChangePassword: Boolean(serverUser.mustChangePassword),
      enrolledByUid: serverUser.enrolledByUid ?? prev.enrolledByUid,
      privacyPrefs: serverUser.privacyPrefs ?? prev.privacyPrefs,
    }));
    if (typeof serverUser.coinsBalance === 'number') {
      setCoinsBalance(serverUser.coinsBalance);
    }
    if (Array.isArray(serverUser.ownedRingIds) && serverUser.ownedRingIds.length > 0) {
      setOwnedRingIds(serverUser.ownedRingIds);
    }
    if (serverUser.equippedRingId !== undefined) {
      setEquippedRingId(serverUser.equippedRingId);
    }
    if (Array.isArray(serverUser.ownedFrameIds) && serverUser.ownedFrameIds.length > 0) {
      setOwnedFrameIds(serverUser.ownedFrameIds);
    }
    if (Array.isArray(serverUser.ownedSkinIds)) {
      setOwnedSkinIds(serverUser.ownedSkinIds);
    }
    if (
      Array.isArray(serverUser.customPlaylistTracks) &&
      serverUser.customPlaylistTracks.length > 0
    ) {
      playlistHydratedRef.current = false;
      setPlaylistTracks(serverUser.customPlaylistTracks);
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

  const refreshGuilds = async () => {
    try {
      const res = await LiveApi.getGuilds();
      setGuilds(res.guilds || []);
    } catch {
      // ignore network error
    }
  };

  const refreshSocialLiveData = async (uid: string) => {
    try {
      const [dirRes, momRes, styRes, chatRes, notifRes, squadRes, globalRes, guildsRes] =
        await Promise.all([
          LiveApi.getPlayerDirectory(uid),
          LiveApi.getMoments(uid),
          LiveApi.getStories(),
          LiveApi.getDirectMessages(uid),
          LiveApi.getNotifications(uid),
          LiveApi.getSquadMembers(uid),
          LiveApi.getGlobalChat(),
          LiveApi.getGuilds(),
        ]);
      setFriends(dirRes.players);
      setMoments(momRes.moments);
      setStories(styRes.stories);
      setDirectMessages(chatRes.messages);
      if (notifRes.notifications.length > 0) {
        setNotifications(notifRes.notifications);
      }
      setSquad(squadRes.squad);
      setGlobalChatMessages(globalRes.messages || []);
      setGuilds(guildsRes.guilds || []);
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

  // Unified Cross-Device Cloud Sync for Dark Mode, Language, Per-Screen Natural Wallpapers
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    if (!clientPrefsHydratedRef.current) return;
    if (skipNextPrefsSyncRef.current) {
      skipNextPrefsSyncRef.current = false;
      return;
    }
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

  // Restore HttpOnly-cookie cloud session, preferences & incomplete registration recovery drafts (zero localStorage)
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
          realtimeHub.identify(restored.user.uid, restored.token);
          void refreshSocialLiveData(restored.user.uid);
        } else {
          clearPersistedPlayerSession();
          if (cloudDraft && (cloudDraft.syncFailed || memoryDraft)) {
            setPendingRegDraft(cloudDraft);
            setPendingRetryPassword(memoryDraft?.password || cloudDraft.password || '');
            setPendingSyncError(cloudDraft.lastError || null);
          }
        }
      } catch (err) {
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
      }
    };

    void restoreSessionAndDrafts();

    LiveApi.getSiteConfig()
      .then((res) => {
        setSiteConfig({ ...DEFAULT_SITE_CONFIG, ...(res?.siteConfig || {}) });
        setRequiresAdminBootstrap(Boolean(res?.requiresBootstrap));
      })
      .catch(() => {});

    LiveApi.getApiHealth().catch(() => {});

    const unsubWs = realtimeHub.subscribe((msg) => {
      const activeUid = userIdRef.current;
      if (msg.type === 'site:config' && msg.payload) {
        setSiteConfig({
          ...DEFAULT_SITE_CONFIG,
          ...((msg.payload || {}) as Partial<SiteConfig>),
        });
      } else if (msg.type === 'friends:update' || msg.type === 'players:update') {
        const p = msg.payload as
          | { uid?: string; approvalStatus?: 'pending' | 'approved' | 'rejected'; rejectionReason?: string }
          | undefined;
        if (p?.uid && p.uid === activeUid && p.approvalStatus) {
          setUser((prev) => ({
            ...prev,
            approvalStatus: p.approvalStatus,
            rejectionReason: p.rejectionReason ?? prev.rejectionReason,
          }));
          if (p.approvalStatus === 'rejected') {
            setRejectionDismissedForSession(false);
          }
          void LiveApi.restoreSession(playerTokenRef.current, true)
            .then((res) => {
              if (res.ok && res.user) applyServerUserRecord(res.user, res.token);
            })
            .catch(() => {});
        }
        void LiveApi.getPlayerDirectory(activeUid)
          .then((r) => setFriends(r.players))
          .catch(() => {});
      } else if (msg.type === 'payments:update' && msg.payload) {
        const pay = msg.payload as {
          uid?: string;
          status?: string;
          planTitle?: string;
          amountInr?: number;
          fulfilledRewardsSummary?: string;
          rejectionReason?: string;
        };
        if (pay.uid && pay.uid === activeUid) {
          if (pay.status === 'approved') {
            soundEngine.playCashSound();
            triggerNotification(
              'UPI Payment Approved!',
              `${pay.planTitle || 'Order'} (₹${pay.amountInr || ''}) verified. ${pay.fulfilledRewardsSummary || 'Rewards credited!'}`.trim(),
              'reward',
              { silent: true }
            );
          } else if (pay.status === 'rejected') {
            triggerNotification(
              'UPI Payment Rejected',
              pay.rejectionReason || 'Please review UTR details in UPI Receipts.',
              'security'
            );
          }
          void LiveApi.restoreSession(playerTokenRef.current, true)
            .then((res) => {
              if (res.ok && res.user) applyServerUserRecord(res.user, res.token);
            })
            .catch(() => {});
        }
      } else if (msg.type === 'stage:gift' && msg.payload) {
        const g = msg.payload as {
          giftName?: string;
          giftIcon?: string;
          senderName?: string;
          toName?: string;
          comboCount?: number;
          refundedCoins?: number;
        };
        setLastStageGiftBurst({
          id: `gift_${Date.now()}`,
          icon: g.giftIcon || '🎁',
          name: g.giftName || 'Gift',
          senderName: g.senderName || 'Player',
          comboCount: g.comboCount,
        });
        if (g.giftName && g.senderName) {
          setToastAlert(
            `${g.giftIcon || '🎁'} ${g.senderName} sent ${g.giftName} to ${g.toName || 'Partner'}${
              g.comboCount && g.comboCount >= 2 ? ` (${g.comboCount}x Combo!)` : ''
            }`
          );
        }
      } else if (msg.type === 'moments:update') {
        void LiveApi.getMoments(activeUid)
          .then((r) => setMoments(r.moments))
          .catch(() => {});
      } else if (msg.type === 'stories:update') {
        void LiveApi.getStories()
          .then((r) => setStories(r.stories))
          .catch(() => {});
      } else if (msg.type === 'guilds:update') {
        void refreshGuilds();
      } else if (msg.type === 'chat:global' && msg.payload) {
        const gmsg = msg.payload as GlobalChatMessage;
        setGlobalChatMessages((prev) =>
          prev.some((m) => m.id === gmsg.id) ? prev : [...prev, gmsg]
        );
        if ((gmsg.userId || gmsg.senderUid) !== activeUid) {
          soundEngine.playMessage();
        }
      } else if (msg.type === 'notifications:update' && msg.payload) {
        const p = msg.payload as { uid?: string; notifications?: PushNotification[] };
        if (p.uid === activeUid && Array.isArray(p.notifications)) {
          setNotifications(p.notifications);
        }
      } else if (msg.type === 'chat:dm' && msg.payload) {
        const dm = msg.payload as DirectChatMessage;
        if (dm.fromUid === activeUid || dm.toUid === activeUid) {
          setDirectMessages((prev) =>
            prev.some((existing) => existing.id === dm.id) ? prev : [...prev, dm]
          );
          if (dm.fromUid !== activeUid) {
            soundEngine.playMessage();
          }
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
            setToastAlert(
              `Sponsor Verified: ${res.referrer.displayName} (${res.referrer.shortUserId}${
                res.referrer.username ? ` · @${res.referrer.username}` : ''
              })`
            );
          }
        })
        .catch(() => {});
    }

    return () => {
      unsubWs();
    };
  }, []);

  // Register / hydrate player from live server registry & load live social state
  useEffect(() => {
    realtimeHub.identify(user.id, playerTokenRef.current);
    const isGuestPreview = !playerToken && !firebaseUser && /^usr_/.test(user.id);
    LiveApi.registerUser({
      uid: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl.length <= 80000 ? user.avatarUrl : undefined,
      bio: profileMeta.bio,
      city: profileMeta.city,
      kycStatus: user.kycStatus,
      coinsBalance,
      xp: user.xp,
      charmPoints: user.charmPoints,
      referredByCode: user.referredBy,
      requestedShortId: user.shortUserId,
      username: user.username,
      isGuest: isGuestPreview,
    })
      .then((res) => {
        if (res.user && !res.isGuest) {
          applyServerUserRecord(res.user);
        }
        if (res.isNewUser && res.welcomeNotification) {
          setToastAlert(res.welcomeNotification.title);
          soundEngine.playChime();
        }
        void refreshSocialLiveData(user.id);
      })
      .catch(() => {
        void refreshSocialLiveData(user.id);
      });
  }, [user.id, user.referredBy]);

  // Google Maps Platform Tier 2 Quota Exceeded Event Listener
  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Firebase Auth & Firestore Subscriptions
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

        // Bridge real Firebase ID token into live Express session + Fixed IDs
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
              setUser((prev) => ({
                ...prev,
                id: sessionRes.user.uid,
                shortUserId: sessionRes.user.shortUserId || prev.shortUserId,
                fixedRoomId: sessionRes.user.fixedRoomId || prev.fixedRoomId,
                fixedGamingId: sessionRes.user.fixedGamingId || prev.fixedGamingId,
                username: sessionRes.user.username || prev.username,
                referralCode: sessionRes.user.shortUserId || prev.referralCode,
                avatarFrame: sessionRes.user.avatarFrame || prev.avatarFrame,
                equippedSkin: sessionRes.user.equippedSkin || prev.equippedSkin,
                activeness: sessionRes.user.activeness ?? prev.activeness,
                completedTaskIds: sessionRes.user.completedTaskIds ?? prev.completedTaskIds,
                claimedActivenessChests:
                  sessionRes.user.claimedActivenessChests ?? prev.claimedActivenessChests,
                mustChangePassword: Boolean(sessionRes.user.mustChangePassword),
                privacyPrefs: sessionRes.user.privacyPrefs ?? prev.privacyPrefs,
              }));
              realtimeHub.identify(sessionRes.user.uid, sessionRes.token);
              void refreshSocialLiveData(sessionRes.user.uid);
            }
          })
          .catch(() => {});

        unsubProfile = FirestoreService.subscribeToUserProfile(
          fbUser.uid,
          fbUser.email || 'player@ioisplay.gg',
          (profile) => {
            setUser((prev) => ({
              ...profile,
              shortUserId:
                prev.shortUserId && /^PLAYERRK/.test(prev.shortUserId)
                  ? prev.shortUserId
                  : profile.shortUserId,
              fixedRoomId:
                prev.fixedRoomId && /^[0-9]+$/.test(prev.fixedRoomId)
                  ? prev.fixedRoomId
                  : profile.fixedRoomId,
              fixedGamingId: prev.fixedGamingId || profile.fixedGamingId,
              xp: prev.xp,
              level: prev.level,
              charmPoints: prev.charmPoints,
              activeness: prev.activeness,
              completedTaskIds: prev.completedTaskIds,
              claimedActivenessChests: prev.claimedActivenessChests,
              avatarFrame: prev.avatarFrame || profile.avatarFrame,
              equippedSkin: prev.equippedSkin || profile.equippedSkin,
              gamesPlayed: prev.gamesPlayed,
              gamesWon: prev.gamesWon,
              winStreak: prev.winStreak,
              bestWinStreak: prev.bestWinStreak || 0,
              voiceRoomSeconds: prev.voiceRoomSeconds || 0,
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

  // In-memory state sync & Cloud Playlist Sync (Zero localStorage)
  useEffect(() => {
    StorageService.saveUser(user);
  }, [user]);

  useEffect(() => {
    StorageService.saveSquad(squad);
  }, [squad]);

  useEffect(() => {
    StorageService.saveNotifications(notifications);
  }, [notifications]);

  useEffect(() => {
    const persistable = playlistTracks.filter(
      (t) => !(t.sourceType === 'uploaded' && t.url?.startsWith('blob:'))
    );
    if (!playlistHydratedRef.current) {
      playlistHydratedRef.current = true;
      return;
    }
    if (isPlayerLoggedIn && user.id) {
      void LiveApi.saveUserPlaylist(user.id, persistable).catch(() => {});
    }
  }, [playlistTracks, isPlayerLoggedIn, user.id]);

  const equippedRing = useMemo(
    () => SHOP_CATALOG.find((item) => item.id === equippedRingId) || null,
    [equippedRingId]
  );

  const equippedRingHex = useMemo(() => {
    if (!equippedRing?.badgeColor) return null;
    return parseInt(equippedRing.badgeColor.replace('#', ''), 16);
  }, [equippedRing]);

  const handleOpenUpiPayment = (planId?: string) => {
    setPaymentInitialPlanId(planId || 'membership_vip');
    setPaymentModalOpen(true);
  };

  const handleOpenAuth = (initialTab?: AuthModalTab) => {
    const safeTab =
      isPlayerLoggedIn && (initialTab === 'login' || initialTab === 'register' || !initialTab)
        ? 'profile'
        : initialTab;
    setAuthInitialTab(safeTab);
    setIsAuthModalOpen(true);
  };

  const handleTabSwitch = (nextTab: string, arenaSubTab?: ArenaGameTab) => {
    if (nextTab === 'admin') {
      if (!isAdminAuthorized) {
        handleOpenAuth('admin_access');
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

  // Detect live milestone unlocks (Mission Control objectives & Activeness chests)
  useEffect(() => {
    const claimedMissions = new Set(user.claimedMissionIds || []);
    const eligibleMissions = new Set<string>();
    const newlyUnlockedLabels: string[] = [];

    for (const track of MISSION_TRACKS) {
      for (const tier of track.tiers) {
        if (claimedMissions.has(tier.id)) continue;
        const val = getMetricValueForUser(user, tier.metric || track.defaultMetric);
        if (val >= tier.target) {
          eligibleMissions.add(tier.id);
          if (
            prevMilestonesRef.current &&
            prevMilestonesRef.current.userId === user.id &&
            !prevMilestonesRef.current.missionIds.has(tier.id)
          ) {
            newlyUnlockedLabels.push(`${track.title}: ${tier.objective}`);
          }
        }
      }
    }

    const activeness = Math.min(100, Math.max(0, user.activeness ?? 15));
    const claimedChests = new Set(user.claimedActivenessChests || []);
    const eligibleChests = new Set<number>();
    for (const threshold of [25, 50, 75, 100]) {
      if (activeness >= threshold && !claimedChests.has(threshold)) {
        eligibleChests.add(threshold);
        if (
          prevMilestonesRef.current &&
          prevMilestonesRef.current.userId === user.id &&
          !prevMilestonesRef.current.activenessThresholds.has(threshold)
        ) {
          newlyUnlockedLabels.push(`${threshold}pt Activeness Chest unlocked`);
        }
      }
    }

    const hadSnapshotForUser =
      prevMilestonesRef.current && prevMilestonesRef.current.userId === user.id;

    prevMilestonesRef.current = {
      userId: user.id,
      missionIds: eligibleMissions,
      activenessThresholds: eligibleChests,
    };

    if (hadSnapshotForUser && newlyUnlockedLabels.length > 0) {
      soundEngine.playMilestoneAchieved();
      triggerNotification(
        'Milestone Achieved',
        `${newlyUnlockedLabels[0]} — ready to claim!`,
        'reward',
        { silent: true }
      );
    }
  }, [
    user.id,
    user.xp,
    user.charmPoints,
    user.gamesPlayed,
    user.gamesWon,
    user.winStreak,
    user.bestWinStreak,
    user.voiceRoomSeconds,
    user.activeness,
    user.claimedMissionIds,
    user.claimedActivenessChests,
  ]);

  // Unified Pure Gaming Progression Handler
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
    const coins = Math.max(0, Math.round(params.coins));
    const xpEarned = Math.max(0, Math.round(params.xp * mult));
    const charms = Math.max(0, Math.round(params.charms));

    const nextCoins = coinsBalance + coins;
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
      coins,
      xp: params.xp,
      charms,
      won: params.won,
      matchPlayed: params.matchPlayed,
      gameMode: params.gameMode,
    }).catch(() => {});

    logUserActivity(
      'gaming_arena',
      params.gameMode,
      `+${coins} Coins, +${xpEarned} XP, +${charms} Charms`
    );

    if (leveledUpTo) {
      soundEngine.playLevelUp();
      triggerNotification(
        `Level Up! Reached LVL ${leveledUpTo}`,
        `${params.gameMode} boosted you to Level ${leveledUpTo}!`,
        'campaign',
        { silent: true }
      );
    } else if (coins > 0 || xpEarned >= 50) {
      triggerNotification(
        params.won ? 'Match Victory Reward' : 'Game Progress Earned',
        `${params.gameMode}: +${coins} Coins · +${xpEarned} XP · +${charms} Charms`,
        'game',
        { silent: params.silentSound }
      );
    }
  };

  const handlePlayerAuthenticated = (
    serverUser: ServerUserRecord,
    token: string,
    clientPrefs?: ClientPreferencesState | null
  ) => {
    clearPendingRegistration();
    setPendingRegDraft(null);
    setRejectionDismissedForSession(false);
    setResolvedSponsorCard(null);
    if (clientPrefs) {
      hydrateClientPrefs(clientPrefs);
    }
    applyServerUserRecord(serverUser, token);
    realtimeHub.identify(serverUser.uid, token);
    void refreshSocialLiveData(serverUser.uid);
    triggerNotification(
      `Welcome ${serverUser.name}`,
      `Fixed ID: ${serverUser.shortUserId} · Room: ${serverUser.fixedRoomId} · Gaming ID: ${serverUser.fixedGamingId}`,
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
      setForcePwError('Choose a new password different from your temporary sponsor password.');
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
        'Your sponsor-issued temporary password has been replaced cleanly.',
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
      handlePlayerAuthenticated(res.user, res.token, res.clientPrefs);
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
    setOwnedRingIds(['ring_emerald']);
    setEquippedRingId('ring_emerald');
    setOwnedFrameIds(['frame_none', 'frame_emerald']);
    setOwnedSkinIds([]);
    setIsMenuOpen(false);
    setActiveTab('home');
    setProfileMeta({
      bio: 'Arena Strategist · 3D Voice Studio & Live Multiplayer',
      city: 'New Delhi, India',
      coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
    });
    setActiveTab('home');
    setIsAuthModalOpen(false);
    // Refresh anonymous visitor prefs without overwriting signed-out user's synced settings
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
    logUserActivity('profile', 'Updated Avatar', 'Customized player avatar studio');
    triggerNotification(
      'Profile Picture Updated',
      'Your virtual avatar is now live across 3D Voice Rooms, Global Chat & Leaderboards.',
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
    void LiveApi.syncProgression(user.id, { avatarFrame: frameId }).catch(() => {});
    triggerNotification('Avatar Frame Equipped', 'Updated your profile avatar frame.', 'reward');
  };

  const handleClaimDailyReward = (
    reward: { coins: number; xp: number; charms: number },
    isStreak: boolean,
    spinProof?: { spinId: string }
  ) => {
    const nextStreak = Math.min(7, user.streakDays + 1);
    if (isStreak) {
      setUser((prev) => ({
        ...prev,
        streakDays: nextStreak,
        lastClaimDate: new Date().toISOString(),
      }));
      if (firebaseUser) {
        FirestoreService.updateStreakCount(firebaseUser.uid, nextStreak).catch(() => {});
      }
    }

    awardGameProgress({
      coins: reward.coins,
      xp: reward.xp,
      charms: reward.charms,
      won: false,
      matchPlayed: false,
      gameMode: isStreak
        ? `Day ${user.streakDays} Login Streak`
        : `Fortune Wheel (${spinProof?.spinId || 'Live'})`,
    });
  };

  const handleBonusAwarded = (coins: number, xp: number) => {
    awardGameProgress({
      coins,
      xp,
      charms: 25,
      won: false,
      matchPlayed: false,
      gameMode: 'Email Verification Welcome Bonus',
    });
  };

  const handleBuyCharmPack = (item: ShopItem): boolean => {
    const cost = item.priceCoins || 0;
    if (coinsBalance < cost || cost <= 0) return false;

    const charms = item.charmBonus || 0;
    const xpGain = item.xpBonus || 0;
    const nextCoins = coinsBalance - cost;
    setCoinsBalance(nextCoins);

    setUser((prev) => {
      const nextXp = prev.xp + xpGain;
      const nextLevel = computePlayerLevel(nextXp);
      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
        tier: computePlayerTier(nextLevel),
        charmPoints: prev.charmPoints + charms,
      };
    });

    void LiveApi.purchaseShopItem({
      uid: user.id,
      itemId: item.id,
      itemType: 'charm_pack',
      itemName: item.name,
      priceCoins: cost,
      charmBonus: charms,
      xpBonus: xpGain,
    })
      .then((res) => {
        if (res.user) applyServerUserRecord(res.user);
      })
      .catch(() => {});

    if (firebaseUser) {
      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
        coinsBalance: nextCoins,
      }).catch(() => {});
    }

    logUserActivity('shop', 'Unlocked Charm Pack', `${item.name} (-${cost} Coins)`);
    triggerNotification(
      'Charm & XP Pack Unlocked',
      `${item.name}: +${charms} Charm Points & +${xpGain} XP added!`,
      'reward'
    );
    return true;
  };

  const handleBuyOrEquipRing = (item: ShopItem): string => {
    if (ownedRingIds.includes(item.id)) {
      const next = equippedRingId === item.id ? null : item.id;
      setEquippedRingId(next);
      void LiveApi.syncProgression(user.id, { equippedRingId: next }).catch(() => {});
      logUserActivity('shop', 'Toggled 3D Ring', `${item.name}`);
      return next
        ? `Equipped ${item.name} on your 3D avatar & social profile!`
        : `Unequipped ${item.name}.`;
    }

    const cost = item.priceCoins || 0;
    if (coinsBalance < cost) {
      return `You need ${cost - coinsBalance} more Game Coins to buy ${item.name}.`;
    }

    const nextCoins = coinsBalance - cost;
    setCoinsBalance(nextCoins);
    setOwnedRingIds((prev) => [...prev, item.id]);
    setEquippedRingId(item.id);

    void LiveApi.purchaseShopItem({
      uid: user.id,
      itemId: item.id,
      itemType: 'ring',
      itemName: item.name,
      priceCoins: cost,
      equipNow: true,
    })
      .then((res) => {
        if (res.user) applyServerUserRecord(res.user);
      })
      .catch(() => {});

    if (firebaseUser) {
      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
        coinsBalance: nextCoins,
      }).catch(() => {});
    }
    logUserActivity('shop', 'Purchased 3D Ring', `${item.name} (-${cost} Coins)`);
    triggerNotification(
      '3D Ring Unlocked',
      `Purchased and equipped ${item.name} for your 3D avatar!`,
      'campaign'
    );
    return `Unlocked & equipped ${item.name}!`;
  };

  const handleBuyOrEquipFrame = (item: ShopItem): string => {
    const fid = item.frameId || item.id;
    if (ownedFrameIds.includes(fid)) {
      const nextFrame = user.avatarFrame === fid ? 'frame_none' : fid;
      handleUpdateAvatarFrame(nextFrame);
      return nextFrame === 'frame_none'
        ? `Removed ${item.name}.`
        : `Equipped ${item.name} on your avatar!`;
    }
    const cost = item.priceCoins || 0;
    if (coinsBalance < cost) {
      return `You need ${cost - coinsBalance} more Game Coins to buy ${item.name}.`;
    }
    const nextCoins = coinsBalance - cost;
    setCoinsBalance(nextCoins);
    setOwnedFrameIds((prev) => [...prev, fid]);
    setUser((prev) => ({ ...prev, avatarFrame: fid }));
    void LiveApi.purchaseShopItem({
      uid: user.id,
      itemId: item.id,
      itemType: 'frame',
      itemName: item.name,
      priceCoins: cost,
      frameId: fid,
      equipNow: true,
    })
      .then((res) => {
        if (res.user) applyServerUserRecord(res.user);
      })
      .catch(() => {});
    if (firebaseUser) {
      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
        coinsBalance: nextCoins,
      }).catch(() => {});
    }
    triggerNotification('Avatar Frame Unlocked', `Equipped ${item.name}!`, 'reward');
    return `Unlocked & equipped ${item.name}!`;
  };

  const handleBuyCoinsPack = (item: ShopItem): string => {
    handleOpenUpiPayment(item.paymentPlanId || item.id);
    return `Opening Official IOIS PLAY UPI QR for ${item.name} (₹${item.priceInr || 49})...`;
  };

  const handleBuyOrEquipSkinOrPowerup = (item: ShopItem): string => {
    if (item.type === 'skin') {
      if (ownedSkinIds.includes(item.id)) {
        const nextSkin = user.equippedSkin === item.id ? undefined : item.id;
        setUser((prev) => ({ ...prev, equippedSkin: nextSkin }));
        void LiveApi.syncProgression(user.id, { equippedSkin: nextSkin || '' }).catch(() => {});
        return nextSkin ? `Equipped ${item.name}!` : `Unequipped ${item.name}.`;
      }
      const cost = item.priceCoins || 0;
      if (coinsBalance < cost) {
        return `You need ${cost - coinsBalance} more Coins for ${item.name}.`;
      }
      const nextCoins = coinsBalance - cost;
      setCoinsBalance(nextCoins);
      setOwnedSkinIds((prev) => [...prev, item.id]);
      setUser((prev) => ({ ...prev, equippedSkin: item.id }));
      void LiveApi.purchaseShopItem({
        uid: user.id,
        itemId: item.id,
        itemType: 'skin',
        itemName: item.name,
        priceCoins: cost,
        equipNow: true,
      })
        .then((res) => {
          if (res.user) applyServerUserRecord(res.user);
        })
        .catch(() => {});
      triggerNotification('3D Stage Skin Unlocked', `Purchased & equipped ${item.name}!`, 'reward');
      return `Unlocked & equipped ${item.name}!`;
    }

    const cost = item.priceCoins || 0;
    if (coinsBalance < cost) {
      return `You need ${cost - coinsBalance} more Coins for ${item.name}.`;
    }
    const nextCoins = coinsBalance - cost;
    const xpGain = item.xpBonus || 0;
    const actGain = item.activenessBonus || 25;
    const nextActiveness = Math.min(100, (user.activeness ?? 15) + actGain);
    const projectedNextLevel = computePlayerLevel(user.xp + xpGain);
    const leveledUpTo = projectedNextLevel > user.level ? projectedNextLevel : null;
    setCoinsBalance(nextCoins);
    setUser((prev) => {
      const nextXp = prev.xp + xpGain;
      const nextLevel = computePlayerLevel(nextXp);
      return {
        ...prev,
        xp: nextXp,
        level: nextLevel,
        tier: computePlayerTier(nextLevel),
        activeness: nextActiveness,
      };
    });
    void LiveApi.purchaseShopItem({
      uid: user.id,
      itemId: item.id,
      itemType: 'powerup',
      itemName: item.name,
      priceCoins: cost,
      xpBonus: xpGain,
      activenessBonus: actGain,
    })
      .then((res) => {
        if (res.user) applyServerUserRecord(res.user);
      })
      .catch(() => {});
    if (leveledUpTo) {
      soundEngine.playLevelUp();
      triggerNotification(
        `Level Up! Reached LVL ${leveledUpTo}`,
        `${item.name} boosted you to Level ${leveledUpTo}!`,
        'campaign',
        { silent: true }
      );
    } else {
      soundEngine.playTaskComplete();
      triggerNotification(
        'Power-Up Activated',
        `${item.name}: +${xpGain} XP & +${actGain} Activeness!`,
        'reward',
        { silent: true }
      );
    }
    return `Activated ${item.name}: +${xpGain} XP & +${actGain} Activeness!`;
  };

  const handleSendGiftCloud = async (
    gift: VirtualGift,
    recipient: FriendRecord | null,
    comboCount: number
  ) => {
    const res = await LiveApi.sendVirtualGift({
      fromUid: user.id,
      toUid: recipient?.id,
      toName: recipient?.name || 'Stage Partner',
      giftId: gift.id,
      giftName: gift.name,
      giftIcon: gift.icon,
      costCoins: gift.costCoins,
      charmBoost: gift.charmBoost,
      comboCount,
    });
    if (res.user) {
      applyServerUserRecord(res.user);
    }
    if (res.comboMessage) {
      triggerNotification('Gift Combo Return!', res.comboMessage, 'reward');
    }
    return {
      refundedCoins: res.refundedCoins,
      comboMessage: res.comboMessage,
    };
  };

  const handleCompleteDailyTask = (task: DailyGamingTask) => {
    const currentDone = user.completedTaskIds || [];
    if (currentDone.includes(task.id)) return;
    const nextDone = [...currentDone, task.id];
    const nextActiveness = Math.min(100, (user.activeness ?? 15) + task.activenessGain);
    setUser((prev) => ({
      ...prev,
      completedTaskIds: nextDone,
      activeness: nextActiveness,
    }));
    void LiveApi.syncProgression(user.id, {
      activeness: nextActiveness,
      completedTaskIds: nextDone,
    }).catch(() => {});
    awardGameProgress({
      coins: task.coins,
      xp: task.xp,
      charms: task.charmPoints,
      won: false,
      matchPlayed: false,
      gameMode: `Daily Task: ${task.title}`,
      silentSound: true,
    });
  };

  const handleClaimActivenessChest = (
    threshold: number,
    reward: { coins: number; xp: number; charms: number }
  ) => {
    const claimed = user.claimedActivenessChests || [];
    if (claimed.includes(threshold)) return;
    const nextClaimed = [...claimed, threshold];
    setUser((prev) => ({ ...prev, claimedActivenessChests: nextClaimed }));
    void LiveApi.syncProgression(user.id, {
      claimedActivenessChests: nextClaimed,
    }).catch(() => {});
    awardGameProgress({
      coins: reward.coins,
      xp: reward.xp,
      charms: reward.charms,
      won: false,
      matchPlayed: false,
      gameMode: `${threshold}pt Activeness Chest`,
      silentSound: true,
    });
  };

  const handleVoiceRoomTick = (secondsDelta: number) => {
    if (!Number.isFinite(secondsDelta) || secondsDelta <= 0) return;
    let nextTotal = 0;
    setUser((prev) => {
      nextTotal = (prev.voiceRoomSeconds || 0) + secondsDelta;
      return { ...prev, voiceRoomSeconds: nextTotal };
    });
    voiceSyncAccumRef.current += secondsDelta;
    if (voiceSyncAccumRef.current >= 15 && nextTotal > 0) {
      voiceSyncAccumRef.current = 0;
      void LiveApi.syncProgression(user.id, {
        voiceRoomSeconds: nextTotal,
      }).catch(() => {});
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

    if (payload.exclusiveRewardLabel) {
      triggerNotification(
        `Exclusive Unlock: ${payload.rank} Tier`,
        `${payload.trackTitle}: Unlocked ${payload.exclusiveRewardLabel}!`,
        'reward',
        { silent: true }
      );
    }
  };

  // Live Social, Friends, Moments, 24h Stories & WhatsApp Chat Handlers
  const handleToggleFriend = (friendId: string) => {
    const fr = friends.find((f) => f.id === friendId);
    if (!fr) return;
    if (fr.relationship === 'friend') {
      handleDeleteFriend(friendId);
    } else if (fr.relationship === 'incoming_request') {
      handleAcceptFriend(friendId);
    } else {
      handleAddFriend(friendId);
    }
  };

  const handleAcceptFriend = (id: string) => {
    setFriends((prev) =>
      prev.map((f) => (f.id === id ? { ...f, relationship: 'friend' } : f))
    );
    const fr = friends.find((f) => f.id === id);
    void LiveApi.acceptFriendRequest(user.id, id)
      .then(() => LiveApi.getPlayerDirectory(user.id).then((r) => setFriends(r.players)))
      .catch(() => {});
    if (fr) {
      logUserActivity('social', 'Accepted Friend', fr.name);
      triggerNotification('Friend Request Accepted', `You and ${fr.name} are now friends.`, 'social');
    }
  };

  const handleAddFriend = (id: string) => {
    setFriends((prev) =>
      prev.map((f) => (f.id === id ? { ...f, relationship: 'outgoing_request' } : f))
    );
    const fr = friends.find((f) => f.id === id);
    void LiveApi.sendFriendRequest(user.id, id)
      .then(() => LiveApi.getPlayerDirectory(user.id).then((r) => setFriends(r.players)))
      .catch(() => {});
    if (fr) {
      logUserActivity('social', 'Sent Friend Request', fr.name);
      triggerNotification('Friend Request Sent', `Invite sent to ${fr.name}.`, 'social');
    }
  };

  const handleDeleteFriend = (id: string) => {
    const fr = friends.find((f) => f.id === id);
    setFriends((prev) =>
      prev.map((f) => (f.id === id ? { ...f, relationship: 'suggested' } : f))
    );
    void LiveApi.removeFriend(user.id, id)
      .then(() => LiveApi.getPlayerDirectory(user.id).then((r) => setFriends(r.players)))
      .catch(() => {});
    if (fr) {
      triggerNotification('Friend Removed', `${fr.name} removed from your friends list.`, 'security');
    }
  };

  const handleCreateMoment = (
    post: Omit<MomentPost, 'id' | 'createdAt' | 'likes' | 'likedByMe' | 'comments'>
  ) => {
    void LiveApi.createMoment({
      ...post,
      authorShortId: user.shortUserId,
    })
      .then((res) => {
        setMoments((prev) =>
          prev.some((m) => m.id === res.moment.id) ? prev : [res.moment, ...prev]
        );
      })
      .catch(() => {});
    logUserActivity('social', 'Posted Moment', post.content.slice(0, 60));
    triggerNotification('Moment Published', 'Your post is live on the social feed.', 'social');
  };

  const handleToggleLikeMoment = (postId: string) => {
    setMoments((prev) =>
      prev.map((m) =>
        m.id === postId
          ? {
              ...m,
              likedByMe: !m.likedByMe,
              likes: m.likedByMe ? Math.max(0, m.likes - 1) : m.likes + 1,
            }
          : m
      )
    );
    void LiveApi.toggleMomentLike(postId, user.id).catch(() => {});
  };

  const handleCommentMoment = (postId: string, text: string) => {
    void LiveApi.addMomentComment(postId, {
      authorName: user.name,
      text,
    })
      .then((res) => {
        setMoments((prev) =>
          prev.map((m) =>
            m.id === postId
              ? { ...m, comments: [...m.comments, res.comment] }
              : m
          )
        );
      })
      .catch(() => {});
  };

  const handleDeleteMoment = (postId: string) => {
    setMoments((prev) => prev.filter((m) => m.id !== postId));
    void LiveApi.deleteMoment(postId, user.id).catch(() => {});
  };

  const handleCreateStory = async (payload: {
    caption: string;
    bgGradient: string;
    imageUrl?: string;
  }) => {
    const res = await LiveApi.createStory({
      authorId: user.id,
      authorName: user.name,
      authorAvatar: user.avatarUrl,
      caption: payload.caption,
      bgGradient: payload.bgGradient,
      imageUrl: payload.imageUrl,
    });
    setStories((prev) => (prev.some((s) => s.id === res.story.id) ? prev : [res.story, ...prev]));
    logUserActivity('social', 'Published 24h Story', payload.caption.slice(0, 60));
    triggerNotification('Story Live (24h)', 'Your story is now visible to players.', 'social');
  };

  const handleSetFriendTag = async (
    friendId: string,
    tag: FriendRelationshipTag | ''
  ) => {
    setFriends((prev) =>
      prev.map((f) =>
        f.id === friendId ? { ...f, relationshipTag: tag || undefined } : f
      )
    );
    await LiveApi.setFriendRelationshipTag(user.id, friendId, tag);
    triggerNotification(
      'Relationship Tag Updated',
      tag ? `Set relationship tag to ${tag}.` : 'Cleared relationship tag.',
      'social'
    );
  };

  const handleSendDirectMessage = async (
    toUid: string,
    text: string,
    attachmentUrl?: string,
    attachmentName?: string
  ) => {
    const res = await LiveApi.sendDirectMessage({
      fromUid: user.id,
      toUid,
      senderName: user.name,
      text,
      attachmentUrl,
      attachmentName,
    });
    setDirectMessages((prev) =>
      prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
    );
  };

  const handleSendGlobalChat = async (
    text: string,
    attachmentUrl?: string,
    attachmentName?: string
  ) => {
    const res = await LiveApi.sendGlobalChat({
      userId: user.id,
      shortUserId: user.shortUserId,
      username: user.username,
      senderName: user.name,
      senderAvatar: user.avatarUrl,
      text,
      attachmentUrl,
      attachmentName,
    });
    setGlobalChatMessages((prev) =>
      prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
    );
  };

  const handleResetData = () => {
    StorageService.resetToDefaults();
    const fresh = StorageService.getUser();
    setUser(fresh);
    setCoinsBalance(1500);
    void refreshSocialLiveData(fresh.id);
    triggerNotification('Profile Cache Cleared', 'Fresh local player session initialized.', 'security');
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  const mobileBottomTabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'arena', label: 'Games', icon: Gamepad2 },
    { id: 'voice3d', label: 'Stage', icon: Sparkles },
    { id: 'social', label: 'Social', icon: Users },
    { id: 'menu', label: 'Menu', icon: Menu },
  ];

  return (
    <div
      className={`min-h-dvh overflow-x-hidden relative text-slate-900 dark:text-slate-100 flex flex-col antialiased selection:bg-emerald-500 selection:text-white ${
        activeWallpaper.enabled
          ? 'bg-transparent'
          : 'bg-slate-50 dark:bg-slate-950 page-atmosphere'
      }`}
    >
      {/* Full-Viewport Live Animated Wallpaper Engine (Per-Screen Theme) */}
      <LiveWallpaperLayer wallpaper={activeWallpaper} darkMode={darkMode} />

      {/* Live Admin Announcement Banner */}
      {siteConfig?.announcementBanner && (
        <div className="relative z-20 shrink-0 w-full bg-slate-900/95 text-emerald-300 px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-2 border-b border-slate-800">
          <Megaphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">{siteConfig.announcementBanner}</span>
        </div>
      )}

      {/* Tier 2 Google Maps Platform Quota Exceeded Sticky Top Warning Banner */}
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="relative z-40 shrink-0 w-full bg-amber-50 border-b border-amber-300 px-4 py-2 text-xs text-amber-950 flex items-center justify-between gap-4 shadow-xs"
        >
          <div className="flex items-center gap-2 max-w-7xl mx-auto">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              <strong>Google Maps Demo Quota Notice:</strong> Map or Places requests hit a rate or quota limit. For uninterrupted production usage, upgrade to your own Google Cloud API key:{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-bold text-amber-900 hover:text-amber-700"
              >
                Quota & Key Guide
              </a>
              .
            </span>
          </div>
          <button
            onClick={() => setGmpQuotaExceeded(false)}
            className="p-1 text-amber-700 hover:text-amber-950 rounded-md shrink-0"
            aria-label="Dismiss Maps Quota Notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Floating Push Toast */}
      {toastAlert && (
        <div className="fixed top-16 sm:top-18 right-3 sm:right-4 z-50 max-w-xs sm:max-w-sm bg-slate-900 text-white rounded-xl p-3.5 shadow-2xl border border-slate-700 flex items-start gap-3 animate-in slide-in-from-top-4 duration-200">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-xs">
            <span className="font-semibold block text-emerald-300">ioisplay Live Alert</span>
            <span className="text-slate-200">{toastAlert}</span>
          </div>
        </div>
      )}

      {/* Adaptive Top Navigation + Universal 3D Menu Drawer (Member Dashboard Hidden Until Login) */}
      <Navbar
        activeTab={isPlayerLoggedIn || (activeTab === 'admin' && isAdminAuthorized) ? activeTab : 'home'}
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
          setGiftRecipient(null);
          setGiftModalOpen(true);
        }}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((prev) => !prev)}
        onOpenWallpaperStudio={() => setWallpaperModalOpen(true)}
        hasLiveWallpaper={activeWallpaper.enabled}
        onOpenHistoryVault={() => {
          if (!isPlayerLoggedIn) {
            handleOpenAuth('login');
            return;
          }
          setHistoryVaultModal({ isOpen: true, uid: user.id, name: user.name });
        }}
        onNavigateArenaSubTab={(subTab) => handleTabSwitch('arena', subTab)}
        menuOpen={isPlayerLoggedIn ? isMenuOpen : false}
        onMenuOpenChange={(open) => {
          if (isPlayerLoggedIn) setIsMenuOpen(open);
        }}
        onOpenUpiPayment={handleOpenUpiPayment}
      />

      {/* Page Transition Glow Sweep Bar */}
      {!(activeWallpaper.enabled && activeTab === 'home') && (
        <div
          key={`sweep-${activeTab}`}
          aria-hidden="true"
          className="relative z-10 shrink-0 page-route-sweep h-[2px] w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-amber-400 pointer-events-none"
        />
      )}

      {/* Main Content Viewport (Zero Profile Dashboard Rendered Until User Logs In) */}
      <main
        className={`relative z-10 flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col ${
          isPlayerLoggedIn ? 'pb-20 lg:pb-8' : 'pb-6'
        }`}
      >
        {!isOnline && (
          <div className="mb-3 shrink-0 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Offline Cache Mode active — your ioisplay Digital ID Card, Avatar, and local progress stay ready until connection returns.
            </span>
          </div>
        )}
        <div key={activeTab} className="page-stage-enter flex-1 flex flex-col gap-4 min-w-0">
        {siteConfig?.maintenanceMode && !isAdminAuthorized ? (
          <div className="iois-card border-amber-200 dark:border-amber-800 p-8 sm:p-12 text-center space-y-3 max-w-xl mx-auto my-auto">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Scheduled Arena Upgrade</h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ioisplay Arena is undergoing a brief live upgrade. Your Level, XP, Coins, Rings, and Charms remain 100% safe.
            </p>
          </div>
        ) : (
          <>
            {(!isPlayerLoggedIn ? !(activeTab === 'admin' && isAdminAuthorized) : activeTab === 'home') && (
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
                  setGiftRecipient(null);
                  setGiftModalOpen(true);
                }}
                onPlayerAuthenticated={handlePlayerAuthenticated}
                onOpenWallpaperStudio={() => setWallpaperModalOpen(true)}
                onOpenHistoryVault={() => {
                  if (!isPlayerLoggedIn) {
                    handleOpenAuth('login');
                    return;
                  }
                  setHistoryVaultModal({ isOpen: true, uid: user.id, name: user.name });
                }}
                onOpenMenu={() => {
                  if (isPlayerLoggedIn) setIsMenuOpen(true);
                }}
                onOpenUpiPayment={handleOpenUpiPayment}
                unreadNotifsCount={unreadNotifsCount}
                onOpenNotifications={() => {
                  if (!isPlayerLoggedIn) {
                    handleOpenAuth('login');
                    return;
                  }
                  setIsNotificationOpen(true);
                }}
              />
            )}

            {(isPlayerLoggedIn ? activeTab !== 'home' : activeTab === 'admin' && isAdminAuthorized) && (
              <div className="flex-1 min-w-0 flex flex-col">
                <Suspense fallback={<ModuleLoadingSkeleton />}>
              {activeTab === 'arena' && siteConfig.arenaGamingEnabled && (
                <GamingArena
                  user={user}
                  musicBpm={musicBpm}
                  voice3dEnabled={siteConfig.voice3dEnabled}
                  requestedTab={requestedArenaTab}
                  onAwardProgress={awardGameProgress}
                  onClaimMission={handleClaimMission}
                  onNavigateToVoice3D={() => handleTabSwitch('voice3d')}
                />
              )}

              {activeTab === 'voice3d' &&
                (siteConfig.voice3dEnabled || siteConfig.arenaGamingEnabled) && (
                  <VoiceRoom3D
                    user={user}
                    coinsBalance={coinsBalance}
                    equippedRingName={equippedRing?.name || null}
                    equippedRingHex={equippedRingHex}
                    friends={friends}
                    isMusicPlaying={isMusicPlaying}
                    musicBpm={musicBpm}
                    voice3dEnabled={siteConfig.voice3dEnabled}
                    arenaGamingEnabled={siteConfig.arenaGamingEnabled}
                    lastGiftBurst={lastStageGiftBurst}
                    onOpenGiftModal={(recipient) => {
                      setGiftRecipient(recipient || null);
                      setGiftModalOpen(true);
                    }}
                    onAwardProgress={awardGameProgress}
                    onOpenMultiplayerArena={() => handleTabSwitch('arena')}
                    onLogModuleUse={logUserActivity}
                    onVoiceTimeTick={handleVoiceRoomTick}
                  />
                )}

              {activeTab === 'social' && siteConfig.socialEnabled && (
                <SocialProfileHub
                  user={user}
                  bio={profileMeta.bio}
                  city={profileMeta.city}
                  coverGradient={profileMeta.coverGradient}
                  equippedRingName={equippedRing?.name || null}
                  onUpdateProfileDetails={(updates) => {
                    setUser((prev) => ({
                      ...prev,
                      name: updates.name,
                      freeFireUid: updates.freeFireUid ?? prev.freeFireUid,
                      pubgBgmiId: updates.pubgBgmiId ?? prev.pubgBgmiId,
                      wePlayId: updates.wePlayId ?? prev.wePlayId,
                    }));
                    setProfileMeta({
                      bio: updates.bio,
                      city: updates.city,
                      coverGradient: updates.coverGradient,
                    });
                    const patchPayload = {
                      name: updates.name,
                      bio: updates.bio,
                      city: updates.city,
                      coverGradient: updates.coverGradient,
                      freeFireUid: updates.freeFireUid,
                      pubgBgmiId: updates.pubgBgmiId,
                      wePlayId: updates.wePlayId,
                    };
                    if (playerToken) {
                      void LiveApi.updateMyProfile(playerToken, patchPayload).catch(() => {});
                    } else {
                      void LiveApi.updateUserProfile(user.id, patchPayload).catch(() => {});
                    }
                    if (firebaseUser) {
                      FirestoreService.updateUserProfileFields(firebaseUser.uid, {
                        displayName: updates.name,
                      }).catch(() => {});
                    }
                    logUserActivity('social', 'Updated Profile', updates.name);
                    triggerNotification(
                      'Profile Updated',
                      'Your profile details and cover theme were saved.',
                      'security'
                    );
                  }}
                  onUpdateAvatar={handleUpdateAvatar}
                  friends={friends}
                  onAcceptFriend={handleAcceptFriend}
                  onAddFriend={handleAddFriend}
                  onDeleteFriend={handleDeleteFriend}
                  onSetFriendTag={handleSetFriendTag}
                  moments={moments}
                  onCreateMoment={handleCreateMoment}
                  onToggleLikeMoment={handleToggleLikeMoment}
                  onCommentMoment={handleCommentMoment}
                  onDeleteMoment={handleDeleteMoment}
                  stories={stories}
                  onCreateStory={handleCreateStory}
                  directMessages={directMessages}
                  onSendDirectMessage={handleSendDirectMessage}
                  globalChatMessages={globalChatMessages}
                  onSendGlobalChat={handleSendGlobalChat}
                  guilds={guilds}
                  onRefreshGuilds={refreshGuilds}
                  onOpenGiftForFriend={(friend) => {
                    setGiftRecipient(friend);
                    setGiftModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'shop' && siteConfig.shopEnabled && (
                <div className="space-y-6 sm:space-y-8">
                  <ShopView
                    coinsBalance={coinsBalance}
                    charmPoints={user.charmPoints}
                    membershipTier={user.membershipTier}
                    approvalStatus={user.approvalStatus}
                    ownedRingIds={ownedRingIds}
                    equippedRingId={equippedRingId}
                    ownedFrameIds={ownedFrameIds}
                    equippedFrameId={user.avatarFrame || 'frame_none'}
                    ownedSkinIds={ownedSkinIds}
                    equippedSkinId={user.equippedSkin || null}
                    onBuyCharmPack={handleBuyCharmPack}
                    onBuyOrEquipRing={handleBuyOrEquipRing}
                    onBuyOrEquipFrame={handleBuyOrEquipFrame}
                    onBuyCoinsPack={handleBuyCoinsPack}
                    onBuyOrEquipSkinOrPowerup={handleBuyOrEquipSkinOrPowerup}
                    onOpenUpiPayment={handleOpenUpiPayment}
                  />
                  <MusicPlaylistPlayer
                    tracks={playlistTracks}
                    setTracks={setPlaylistTracks}
                    onPlaybackSync={(playing, bpm) => {
                      setIsMusicPlaying(playing);
                      setMusicBpm(bpm);
                    }}
                  />
                </div>
              )}

              {activeTab === 'maps' && siteConfig.mapsEnabled && <MapsExplorerView />}

              {activeTab === 'workspace' && siteConfig.workspaceEnabled && (
                <WorkspaceHub adminToken={adminToken} />
              )}

              {activeTab === 'squad' && siteConfig.squadEnabled && (
                <ReferralHub
                  user={user}
                  squad={squad}
                  language={language}
                  isFirebaseSignedIn={Boolean(firebaseUser)}
                  onUsernameUpdated={(uname) => {
                    setUser((prev) => ({ ...prev, username: uname }));
                    logUserActivity('squad', 'Updated Handle', `@${uname}`);
                  }}
                />
              )}

              {activeTab === 'daily' && siteConfig.dailyWheelEnabled && (
                <DailyRewards
                  user={user}
                  language={language}
                  onClaimReward={handleClaimDailyReward}
                  onCompleteTask={handleCompleteDailyTask}
                  onClaimActivenessChest={handleClaimActivenessChest}
                />
              )}

              {activeTab === 'admin' && (
                <AdminPanel
                  language={language}
                  onResetData={handleResetData}
                  isAdminAuthorized={isAdminAuthorized}
                  adminToken={adminToken}
                  siteConfig={siteConfig}
                  onSiteConfigUpdated={setSiteConfig}
                  onOpenAdminLogin={() => setIsAuthModalOpen(true)}
                  onInspectUserVault={(uid, name) =>
                    setHistoryVaultModal({ isOpen: true, uid, name })
                  }
                />
              )}
            </Suspense>
              </div>
            )}
          </>
        )}
        </div>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation Bar (Shown ONLY After User Logs In) */}
      {isPlayerLoggedIn && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-1.5 grid grid-cols-5 items-center shadow-lg"
        >
          {mobileBottomTabs.map((item) => {
            const Icon = item.icon;
            const isMenuBtn = item.id === 'menu';
            const isActive = isMenuBtn ? isMenuOpen : activeTab === item.id && !isMenuOpen;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (isMenuBtn) {
                    setIsMenuOpen((prev) => !prev);
                  } else {
                    handleTabSwitch(item.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors min-h-[44px] ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="leading-none">{item.label}</span>
                {isActive && (
                  <span className="w-1 h-1 rounded-full bg-emerald-500 mt-0.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Interactive Modals */}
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
            isAdminAuthorized={isAdminAuthorized}
            requiresAdminBootstrap={requiresAdminBootstrap}
            playerToken={playerToken}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onPlayerAuthenticated={handlePlayerAuthenticated}
            onPasswordChanged={(srvUser, rotatedToken) =>
              applyServerUserRecord(srvUser, rotatedToken)
            }
            onPlayerLogout={handlePlayerLogout}
            onAdminTokenIssued={(tok) => {
              setAdminToken(tok);
              setRequiresAdminBootstrap(false);
            }}
            onAdminLock={() => {
              setAdminToken(null);
              if (activeTab === 'admin') setActiveTab('arena');
            }}
            onOpenAdminPanel={() => setActiveTab('admin')}
            onOpenUpiPayment={handleOpenUpiPayment}
          />
        )}

        {paymentModalOpen && (
          <UpiQrPaymentModal
            isOpen={paymentModalOpen}
            onClose={() => setPaymentModalOpen(false)}
            initialPlanId={paymentInitialPlanId}
            user={user}
            isPlayerLoggedIn={isPlayerLoggedIn}
            onOpenAuth={(tab) => handleOpenAuth(tab)}
            onUserRecordUpdated={(srvUser) => applyServerUserRecord(srvUser)}
            onNotify={triggerNotification}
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
            onAwardCharms={(charms, giftName) => {
              setUser((prev) => ({
                ...prev,
                charmPoints: prev.charmPoints + charms,
              }));
              logUserActivity('voice3d_gifts', 'Sent Virtual Gift', `${giftName} (+${charms} Charms)`);
            }}
            recipient={giftRecipient}
            onToggleFriend={handleToggleFriend}
            onTriggerNotification={triggerNotification}
            onSendGiftCloud={handleSendGiftCloud}
            onGiftEffect={(giftName, icon) => {
              setLastStageGiftBurst({
                id: `local_gift_${Date.now()}`,
                icon,
                name: giftName,
                senderName: user.name,
              });
            }}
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

        {historyVaultModal.isOpen && (
          <UserHistoryVaultModal
            isOpen={historyVaultModal.isOpen}
            onClose={() => setHistoryVaultModal((prev) => ({ ...prev, isOpen: false }))}
            targetUid={historyVaultModal.uid || user.id}
            targetName={historyVaultModal.name || user.name}
            adminToken={adminToken}
          />
        )}
      </Suspense>

      {/* Incomplete Registration Cloud Sync Recovery Modal */}
      {pendingRegDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm">
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-amber-300 dark:border-amber-700 shadow-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Incomplete Registration Sync Detected
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Your registration draft for <strong>@{pendingRegDraft.username}</strong> ({pendingRegDraft.email}) was held in cloud recovery because final account creation did not complete. Retry syncing to activate your account permanently.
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

      {/* Persistent Admin Rejection Reason Popup (shown every login while rejected) */}
      {isPlayerLoggedIn && user.approvalStatus === 'rejected' && !rejectionDismissedForSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border border-rose-300 dark:border-rose-700 shadow-2xl p-6 space-y-4">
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
                {user.rejectionReason || 'Your registration details need review. Please update your profile or contact the admin.'}
              </p>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Your account data and cloud history remain safely preserved. This notice appears each time you log in until an admin approves your profile.
            </p>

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
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto overflow-x-hidden border-2 border-emerald-500 shadow-2xl p-6 space-y-4">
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
                  Your account <strong>{user.shortUserId}</strong> was enrolled by a Sponsor. Create a private password now so nobody else—not even your Sponsor—can access your ID.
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
                  Temporary Sponsor Password:
                </label>
                <input
                  type="password"
                  required
                  value={forceCurPw}
                  onChange={(e) => setForceCurPw(e.target.value)}
                  placeholder="Enter password shared by sponsor"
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

