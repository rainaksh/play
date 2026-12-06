import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  Copy,
  Crown,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Flame,
  Gamepad2,
  Image as ImageIcon,
  Link2,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Mic,
  Palette,
  QrCode,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trophy,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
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
    clientPrefs?: ClientPreferencesState
  ) => void;
  onOpenWallpaperStudio?: () => void;
  onOpenHistoryVault?: () => void;
  onOpenMenu?: () => void;
  onOpenUpiPayment?: (planId?: string) => void;
  unreadNotifsCount?: number;
  onOpenNotifications?: () => void;
}

type LoggedInHubTab = 'overview' | 'profile' | 'privacy' | 'enroll' | 'themes';
type VisitorTab = 'register' | 'sponsor' | 'login';
type SponsorScreenAction = 'register' | 'login';

const COVER_GRADIENTS = [
  { id: 'from-emerald-700 via-teal-700 to-slate-900', label: 'Emerald Peaks' },
  { id: 'from-sky-700 via-indigo-700 to-slate-950', label: 'Ocean Twilight' },
  { id: 'from-amber-600 via-rose-700 to-slate-900', label: 'Sunset Dunes' },
  { id: 'from-violet-700 via-fuchsia-700 to-slate-950', label: 'Aurora Crown' },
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
  sponsorCard,
  onSelectSponsor,
  onClearSponsor,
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
  onOpenHistoryVault,
  onOpenMenu,
  onOpenUpiPayment,
  unreadNotifsCount = 0,
  onOpenNotifications,
}) => {
  const [copiedIdKey, setCopiedIdKey] = useState<string | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Unified Top Search State (Games, Modules, Friends, Sponsor Lookup)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Screen 1 & 2 (Logged-out) state
  const [visitorTab, setVisitorTab] = useState<VisitorTab>('register');
  const [sponsorScreenAction, setSponsorScreenAction] = useState<SponsorScreenAction>('register');
  const [sponsorLookupInput, setSponsorLookupInput] = useState('');
  const [sponsorLookupBusy, setSponsorLookupBusy] = useState(false);
  const [sponsorLookupError, setSponsorLookupError] = useState<string | null>(null);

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

  // Screen 3 (Logged-in) Clean Tabbed Hub state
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

  // Privacy toggles (off by default)
  const [privacyDraft, setPrivacyDraft] = useState<PrivacyPrefs>(
    user.privacyPrefs || {
      showCity: false,
      showBio: false,
      showRoomId: false,
      showGamingStats: false,
    }
  );
  const [privacySaving, setPrivacySaving] = useState(false);

  // Downline member enrollment state
  const [enrollName, setEnrollName] = useState('');
  const [enrollUsername, setEnrollUsername] = useState('');
  const [enrollEmail, setEnrollEmail] = useState('');
  const [enrollTempPass, setEnrollTempPass] = useState('');
  const [enrollCity, setEnrollCity] = useState('');
  const [enrollBusy, setEnrollBusy] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);
  const [enrolledMember, setEnrolledMember] = useState<ServerUserRecord | null>(null);
  const [enrollUsernameStatus, setEnrollUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason: string | null;
  }>({ checking: false, available: null, reason: null });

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

  // Debounced username uniqueness check for Sponsor downline enrollment
  useEffect(() => {
    const clean = enrollUsername.trim().toLowerCase().replace(/^@/, '');
    if (!clean || clean.length < 3) {
      setEnrollUsernameStatus({ checking: false, available: null, reason: null });
      return;
    }
    let active = true;
    setEnrollUsernameStatus({ checking: true, available: null, reason: null });
    const timer = setTimeout(() => {
      LiveApi.checkAvailability({ username: clean })
        .then((res) => {
          if (!active) return;
          setEnrollUsernameStatus({
            checking: false,
            available: res.usernameAvailable,
            reason: res.usernameReason,
          });
        })
        .catch(() => {
          if (!active) return;
          setEnrollUsernameStatus({ checking: false, available: null, reason: null });
        });
    }, 280);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [enrollUsername]);

  const showToast = (msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(null), 2600);
  };

  const copyId = (text: string, key: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedIdKey(key);
    soundEngine.playClick();
    setTimeout(() => setCopiedIdKey(null), 1600);
  };

  const inviteUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    return `${window.location.origin}/?ref=${encodeURIComponent(user.shortUserId)}`;
  }, [user.shortUserId]);

  const handleShareSponsorLink = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Join me on ioisplay — ${user.name}`,
          text: `Use my Sponsor ID ${user.shortUserId} (@${user.username || 'player'}) to join ioisplay!`,
          url: inviteUrl,
        });
        showToast('Sponsor link shared!');
        return;
      }
    } catch {
      // Fallback to clipboard copy
    }
    copyId(inviteUrl, 'inviteLink');
    showToast(`Copied invite link (${user.shortUserId})`);
  };

  const lookupAndApplySponsor = async (rawCode: string) => {
    const code = rawCode.trim();
    if (code.length < 3) {
      setSponsorLookupError('Enter a valid Sponsor User ID (e.g. PLAYERRK01) or @username.');
      return;
    }
    setSponsorLookupBusy(true);
    setSponsorLookupError(null);
    try {
      const res = await LiveApi.resolveReferral(code);
      if (res.found && res.referrer) {
        onSelectSponsor(res.referrer);
        setSponsorScreenAction('register');
        setAuthError(null);
        setSearchQuery('');
        setSearchFocused(false);
        soundEngine.playChime();
      } else {
        setSponsorLookupError('No member matched that Sponsor ID or @username.');
      }
    } catch (err) {
      setSponsorLookupError(err instanceof Error ? err.message : 'Unable to verify sponsor ID.');
    } finally {
      setSponsorLookupBusy(false);
    }
  };

  const handleResolveSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    await lookupAndApplySponsor(sponsorLookupInput);
  };

  const handleDirectOrSponsorRegister = async (e: React.FormEvent) => {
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
        referredByCode: sponsorCard?.shortUserId || undefined,
      });
      soundEngine.playCashSound();
      onPlayerAuthenticated(res.user, res.token, res.clientPrefs);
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
      onPlayerAuthenticated(res.user, res.token, res.clientPrefs);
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

  const handleEnrollMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnrollError(null);
    const cleanName = enrollName.trim();
    const cleanUser = enrollUsername.trim().toLowerCase().replace(/^@/, '');
    const cleanEmail = enrollEmail.trim().toLowerCase();
    if (!cleanName || cleanUser.length < 3 || !cleanEmail.includes('@') || enrollTempPass.length < 6) {
      setEnrollError('Fill name, unique @username (3+ chars), valid email, and temporary password (6+ chars).');
      return;
    }
    if (enrollUsernameStatus.available === false) {
      setEnrollError(enrollUsernameStatus.reason || 'That @username is already taken.');
      return;
    }
    setEnrollBusy(true);
    try {
      const res = await LiveApi.enrollMemberUnderSponsor(playerToken, {
        name: cleanName,
        username: cleanUser,
        email: cleanEmail,
        initialPassword: enrollTempPass,
        city: enrollCity.trim() || undefined,
      });
      setEnrolledMember(res.member);
      setEnrollName('');
      setEnrollUsername('');
      setEnrollEmail('');
      setEnrollTempPass('');
      setEnrollCity('');
      soundEngine.playCashSound();
      onNotify(
        'Downline Member Created',
        `${res.member.name} (${res.member.shortUserId}) joined under your Sponsor ID. They must change their password on first login.`,
        'social'
      );
    } catch (err) {
      setEnrollError(err instanceof Error ? err.message : 'Failed to create member ID.');
    } finally {
      setEnrollBusy(false);
    }
  };

  const xpProgressPct = xpForNextLevel(user.xp).progressPct;
  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.relationship === 'friend'),
    [friends]
  );
  const onlineFriendsCount = useMemo(
    () => acceptedFriends.filter((f) => f.status !== 'offline').length,
    [acceptedFriends]
  );

  // Instant Search Index across Games, Modules, Friends & Sponsor lookup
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
              id: 'game_connect4',
              title: 'Connect-4 Live',
              subtitle: 'Real-time multiplayer match',
              icon: Gamepad2,
              onSelect: () => onNavigateTab('arena'),
            },
            {
              id: 'game_ludo',
              title: 'Ludo Sprint',
              subtitle: 'Multi-player board arena',
              icon: Gamepad2,
              onSelect: () => onNavigateTab('arena'),
            },
            {
              id: 'game_tournaments',
              title: 'Custom Rooms & Scrims',
              subtitle: 'FF, BGMI & party tournaments',
              icon: Trophy,
              onSelect: () => onNavigateTab('arena', 'tournaments'),
            },
          ]
        : []),
      ...(siteConfig.voice3dEnabled || siteConfig.arenaGamingEnabled
        ? [
            {
              id: 'mod_stage',
              title: '3D Voice Party Stage',
              subtitle: `Room ${user.fixedRoomId} · Mic & Gifts`,
              icon: Mic,
              onSelect: () => onNavigateTab('voice3d'),
            },
          ]
        : []),
      ...(siteConfig.socialEnabled
        ? [
            {
              id: 'mod_social',
              title: 'Social Hub, Friends & Chat',
              subtitle: 'Moments feed, DMs & Guilds',
              icon: Users,
              onSelect: () => onNavigateTab('social'),
            },
          ]
        : []),
      ...(siteConfig.dailyWheelEnabled
        ? [
            {
              id: 'mod_daily',
              title: 'Daily Spin & Tasks',
              subtitle: `${user.streakDays}d streak bonus`,
              icon: Flame,
              onSelect: () => onNavigateTab('daily'),
            },
          ]
        : []),
      ...(siteConfig.shopEnabled
        ? [
            {
              id: 'mod_shop',
              title: 'Shop & Music Playlist',
              subtitle: 'Frames, 3D rings & beats',
              icon: ShoppingBag,
              onSelect: () => onNavigateTab('shop'),
            },
          ]
        : []),
      ...(siteConfig.squadEnabled
        ? [
            {
              id: 'mod_squad',
              title: 'Squad & Invites',
              subtitle: 'Team tree & referrals',
              icon: UserPlus,
              onSelect: () => onNavigateTab('squad'),
            },
          ]
        : []),
      ...(siteConfig.mapsEnabled
        ? [
            {
              id: 'mod_maps',
              title: 'Maps Explorer',
              subtitle: 'Nearby venues & routes',
              icon: Compass,
              onSelect: () => onNavigateTab('maps'),
            },
          ]
        : []),
      ...(siteConfig.workspaceEnabled
        ? [
            {
              id: 'mod_workspace',
              title: 'Google Workspace Hub',
              subtitle: 'Drive, Docs & Sheets',
              icon: FileSpreadsheet,
              onSelect: () => onNavigateTab('workspace'),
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
      ...(onOpenUpiPayment
        ? [
            {
              id: 'mod_vip',
              title: 'VIP Pass & Game Coins',
              subtitle: 'Official UPI QR recharge',
              icon: QrCode,
              onSelect: () => onOpenUpiPayment(),
            },
          ]
        : []),
      ...(onOpenHistoryVault
        ? [
            {
              id: 'mod_vault',
              title: 'Cloud History Vault',
              subtitle: 'Coins, gifts & name logs',
              icon: Coins,
              onSelect: () => onOpenHistoryVault(),
            },
          ]
        : []),
      ...(isAdminAuthorized
        ? [
            {
              id: 'mod_admin',
              title: 'Staff Admin Console',
              subtitle: 'Users & platform settings',
              icon: Shield,
              onSelect: () => onNavigateTab('admin'),
            },
          ]
        : []),
      ...(isPlayerLoggedIn
        ? acceptedFriends.map((f) => ({
            id: `friend_${f.id}`,
            title: f.name,
            subtitle: `Friend · ${f.shortUserId || 'Message in Social Hub'}`,
            icon: MessageSquare,
            onSelect: () => onNavigateTab('social'),
          }))
        : []),
    ];
    return items;
  }, [
    acceptedFriends,
    isAdminAuthorized,
    isPlayerLoggedIn,
    onNavigateTab,
    onOpenHistoryVault,
    onOpenUpiPayment,
    onOpenWallpaperStudio,
    siteConfig,
    user.fixedRoomId,
    user.streakDays,
  ]);

  const filteredSearchResults = useMemo(() => {
    if (!isPlayerLoggedIn) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableActions
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [isPlayerLoggedIn, searchQuery, searchableActions]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (filteredSearchResults.length > 0) {
      soundEngine.playClick();
      filteredSearchResults[0].onSelect();
      setSearchQuery('');
      setSearchFocused(false);
      return;
    }
    if (!isPlayerLoggedIn && q.length >= 3) {
      await lookupAndApplySponsor(q);
    }
  };

  // Shared Clean Top Search Bar
  const renderTopSearchBar = (placeholder: string) => (
    <div className="relative z-20">
      <form onSubmit={handleSearchSubmit} className="relative">
        <Search className="w-4 h-4 text-slate-400 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={placeholder}
          aria-label="Search games, features, friends, or sponsor ID"
          className="w-full min-h-[46px] pl-10 pr-24 rounded-2xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />
        {searchQuery && (
          <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
            {!isPlayerLoggedIn && searchQuery.trim().length >= 3 && (
              <button
                type="submit"
                disabled={sponsorLookupBusy}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
              >
                {sponsorLookupBusy ? '...' : 'Go'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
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
                      soundEngine.playClick();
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
          ) : !isPlayerLoggedIn ? (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                void lookupAndApplySponsor(searchQuery);
              }}
              className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-xs font-bold text-emerald-700 dark:text-emerald-300"
            >
              <span>Check "{searchQuery.trim()}" as a Sponsor ID or @username</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <div className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
              No matching games, friends, or tools found.
            </div>
          )}
        </div>
      )}
    </div>
  );

  // =========================================================================
  // LOGGED-OUT EXPERIENCE: SCREEN 1 (NEW VISITOR) OR SCREEN 2 (SPONSOR LINK)
  // =========================================================================
  if (!isPlayerLoggedIn) {
    return (
      <div className="flex flex-col gap-5 max-w-6xl w-full mx-auto overflow-x-hidden">
        {/* Top Search Bar (Sponsor Lookup Only Until Login) */}
        {renderTopSearchBar('Enter Sponsor User ID or @username to check Sponsor Card...')}

        {/* Clean Welcome & Brand Purpose Banner (3D Spinning Logo + Single Purpose Statement) */}
        <section className="iois-hero-bar p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
            <BrandLogo
              size="lg"
              variant="dark"
              spinMode="3d"
              showTagline
              tagline="Live Multiplayer Games & 3D Party Stage"
            />
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-white leading-snug">
                {sponsorCard
                  ? `Invited by ${sponsorCard.displayName} (${sponsorCard.shortUserId})`
                  : 'Play real-time multiplayer games & connect in 3D rooms.'}
              </p>
              <p className="text-xs text-slate-300 mt-1 max-w-lg">
                {sponsorCard
                  ? 'Sponsor Name, @username and User ID are verified below with personal info protected.'
                  : 'Sign in or create your unique ID to unlock your dashboard, 3D voice room, and friends.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (sponsorCard) {
                  setSponsorScreenAction('login');
                } else {
                  setVisitorTab('login');
                }
              }}
              className="iois-btn min-h-[44px] bg-white/10 hover:bg-white/20 text-white border border-white/15"
            >
              <LogIn className="w-4 h-4 text-emerald-300" />
              <span>Sign In</span>
            </button>
            {onOpenWallpaperStudio && (
              <button
                type="button"
                onClick={onOpenWallpaperStudio}
                className="iois-btn min-h-[44px] bg-amber-400 hover:bg-amber-300 text-slate-950"
              >
                <Palette className="w-4 h-4" />
                <span>Themes</span>
              </button>
            )}
          </div>
        </section>

        {/* SCREEN 2: SPONSOR-LINK VISITOR VIEW */}
        {sponsorCard ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Privacy-Masked Sponsor ID Card (5 cols) */}
            <div className="lg:col-span-5 iois-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4" />
                  Verified Sponsor
                </span>
                <button
                  type="button"
                  onClick={onClearSponsor}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1 min-h-[36px]"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Change</span>
                </button>
              </div>

              {/* Clear Identity (Always Clear: Name, @username, User ID) */}
              <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center gap-3.5 border border-emerald-500/30">
                <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center text-xl font-black text-emerald-200 shrink-0 overflow-hidden">
                  {sponsorCard.avatarUrl ? (
                    <img
                      src={sponsorCard.avatarUrl}
                      alt={sponsorCard.displayName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    sponsorCard.displayName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-extrabold truncate">{sponsorCard.displayName}</h2>
                  <div className="text-xs font-mono text-emerald-300 mt-0.5 flex flex-wrap items-center gap-2">
                    <span>ID: {sponsorCard.shortUserId}</span>
                    {sponsorCard.username && <span>· @{sponsorCard.username}</span>}
                  </div>
                </div>
              </div>

              {/* Privacy-Masked Fields (Clean Hairline Rows) */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">City</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {sponsorCard.city || <span className="text-slate-400 font-mono">••••• Hidden</span>}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Room ID</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {sponsorCard.fixedRoomId || <span className="text-slate-400">•••• Private</span>}
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500 dark:text-slate-400">Stats &amp; Bio</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100 text-right truncate max-w-[60%]">
                    {sponsorCard.level !== null
                      ? `${sponsorCard.tier || 'Player'} · Lv.${sponsorCard.level}`
                      : <span className="text-slate-400 font-mono">••••• Masked</span>}
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Focused Action Card (7 cols — ONE Primary CTA at a time) */}
            <div className="lg:col-span-7 iois-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {sponsorScreenAction === 'register'
                    ? `Join Under ${sponsorCard.shortUserId}`
                    : 'Sign In to Your Account'}
                </h2>
                <div className="iois-tab-strip-light scrollbar-none">
                  <button
                    type="button"
                    onClick={() => {
                      setSponsorScreenAction('register');
                      setAuthError(null);
                    }}
                    className={`iois-tab-btn ${
                      sponsorScreenAction === 'register'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Create ID
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSponsorScreenAction('login');
                      setAuthError(null);
                    }}
                    className={`iois-tab-btn ${
                      sponsorScreenAction === 'login'
                        ? 'bg-slate-900 text-white dark:bg-emerald-600'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Sign In
                  </button>
                </div>
              </div>

              {authError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold">
                  {authError}
                </div>
              )}

              {sponsorScreenAction === 'register' ? (
                <form onSubmit={handleDirectOrSponsorRegister} className="space-y-3.5 text-sm">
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
                        placeholder="e.g. Aarav Sharma"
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
                        placeholder="e.g. aaravpro"
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                      />
                      {regUsername.trim().length >= 3 && (
                        <div className="mt-1 text-[11px] font-semibold">
                          {usernameStatus.checking ? (
                            <span className="text-slate-500">Checking availability...</span>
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

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{authBusy ? 'Creating ID...' : `Join & Create ID (${sponsorCard.shortUserId})`}</span>
                  </button>
                </form>
              ) : (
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
                      placeholder="PLAYERRK01 or @username"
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
                      placeholder="Enter password"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{authBusy ? 'Signing In...' : 'Sign In & Sync Dashboard'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        ) : (
          /* SCREEN 1: CLEAN NEW VISITOR HOME (1 Focused Card + Simple 3-Tab Switch + Whitespace) */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Single Focused Action Card (7 cols) */}
            <div className="lg:col-span-7 iois-card p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  {visitorTab === 'register'
                    ? 'Create Your Free ID'
                    : visitorTab === 'sponsor'
                    ? 'Enter Sponsor ID'
                    : 'Member Sign In'}
                </h2>

                <div className="iois-tab-strip-light scrollbar-none">
                  {[
                    { id: 'register', label: 'New ID' },
                    { id: 'sponsor', label: 'Sponsor ID' },
                    { id: 'login', label: 'Sign In' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setVisitorTab(tab.id as VisitorTab);
                        setAuthError(null);
                        setSponsorLookupError(null);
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

              {authError && visitorTab !== 'sponsor' && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold">
                  {authError}
                </div>
              )}

              {visitorTab === 'register' && (
                <form onSubmit={handleDirectOrSponsorRegister} className="space-y-3.5 text-sm">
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

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{authBusy ? 'Creating ID...' : 'Start Playing & Create Free ID'}</span>
                  </button>
                </form>
              )}

              {visitorTab === 'sponsor' && (
                <div className="space-y-4">
                  <form onSubmit={handleResolveSponsor} className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      Sponsor&apos;s User ID or @username
                    </label>
                    <input
                      type="text"
                      value={sponsorLookupInput}
                      onChange={(e) => setSponsorLookupInput(e.target.value)}
                      placeholder="e.g. PLAYERRK01 or @sponsorname"
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sponsorLookupBusy}
                      className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md transition-colors"
                    >
                      <Search className="w-4 h-4" />
                      <span>{sponsorLookupBusy ? 'Checking...' : 'Verify Sponsor Card'}</span>
                    </button>
                  </form>

                  {sponsorLookupError && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold">
                      {sponsorLookupError}
                    </div>
                  )}

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Don&apos;t have a sponsor? Switch to{' '}
                    <button
                      type="button"
                      onClick={() => setVisitorTab('register')}
                      className="font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      New ID
                    </button>{' '}
                    to create your account directly.
                  </p>
                </div>
              )}

              {visitorTab === 'login' && (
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
                      placeholder="PLAYERRK01 or @username"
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
                    <span>{authBusy ? 'Restoring Session...' : 'Sign In & Sync Account'}</span>
                  </button>
                </form>
              )}
            </div>

            {/* Right: Simple 3-Item Feature Highlights (5 cols, Spacious Hairline List) */}
            <div className="lg:col-span-5 iois-card p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  What You Get on ioisplay
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  1,500 Welcome Coins · Synced across phone &amp; desktop
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                <button
                  type="button"
                  onClick={() => setVisitorTab('register')}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Gamepad2 className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Live Multi-User Games
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Sign in to play Connect-4, Ludo &amp; Trivia
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setVisitorTab('register')}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Mic className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        3D Voice Party Rooms
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Fixed Room ID, gifts &amp; avatar rings
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => setVisitorTab('register')}
                  className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:opacity-85 transition-opacity min-h-[56px]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Friends &amp; Cross-Device Sync
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        Moments, direct chat &amp; saved themes
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // LOGGED-IN EXPERIENCE: SCREEN 3 (CLEAN, PERSONALIZED, ZERO REGISTER/LOGIN UI)
  // =========================================================================
  const essentialQuickActions = [
    {
      id: 'arena',
      label: 'Live Games',
      sub: 'Connect-4 · Ludo · Trivia',
      icon: Gamepad2,
      tone: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60',
      onClick: () => onNavigateTab('arena'),
    },
    {
      id: 'voice3d',
      label: '3D Stage',
      sub: `Room ${user.fixedRoomId} · Voice`,
      icon: Mic,
      tone: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60',
      onClick: () => onNavigateTab('voice3d'),
    },
    {
      id: 'social',
      label: 'Social & Chat',
      sub: `${acceptedFriends.length} Friends · ${onlineFriendsCount} Online`,
      icon: Users,
      tone: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60',
      onClick: () => onNavigateTab('social'),
    },
    {
      id: 'daily',
      label: 'Daily Spin',
      sub: `${user.streakDays}d Streak Bonus`,
      icon: Flame,
      tone: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60',
      onClick: () => onNavigateTab('daily'),
    },
  ];

  return (
    <div className="flex flex-col gap-5 max-w-6xl w-full mx-auto overflow-x-hidden">
      {statusToast && (
        <div className="px-4 py-2.5 rounded-xl bg-slate-900 text-emerald-300 text-xs font-bold flex items-center justify-between border border-emerald-500/40 shadow-md">
          <span className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{statusToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            className="text-slate-400 hover:text-white shrink-0"
            aria-label="Dismiss toast"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 1. Top Search Bar */}
      {renderTopSearchBar('Search games, friends, rooms, or themes...')}

      {/* 2. Personalized Greeting + Quick Updates + ONE Primary CTA */}
      <section className="iois-hero-bar p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={onOpenProfileEditor}
            title="Edit Avatar & Frames"
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden bg-slate-800 border-2 border-white/80 shrink-0 ${getAvatarFrameClass(
              user.avatarFrame
            )}`}
          >
            {!avatarError && user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white font-black text-lg">
                {user.name.charAt(0).toUpperCase()}
              </div>
            )}
          </button>

          <div className="min-w-0">
            <h1 className="text-base sm:text-xl font-extrabold text-white truncate">
              Hello, {user.name}!
            </h1>
            <div className="text-xs font-mono tabular-nums text-emerald-300 truncate mt-0.5">
              {user.shortUserId} · Room {user.fixedRoomId} · Lv.{user.level} ·{' '}
              {coinsBalance.toLocaleString()} Coins
            </div>
            {/* Quick Contextual Update Link */}
            <div className="mt-1.5 flex items-center gap-3 text-xs">
              {onOpenNotifications && (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="inline-flex items-center gap-1.5 text-amber-300 hover:text-amber-200 font-semibold"
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>
                    {unreadNotifsCount > 0
                      ? `${unreadNotifsCount} New Notification${unreadNotifsCount > 1 ? 's' : ''}`
                      : `Daily Streak: Day ${user.streakDays}`}
                  </span>
                </button>
              )}
              {onOpenWallpaperStudio && (
                <button
                  type="button"
                  onClick={onOpenWallpaperStudio}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white font-semibold"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>Themes</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ONE Prominent Primary CTA + Quiet Secondary Link */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigateTab('arena')}
            className="min-h-[48px] px-6 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-colors"
          >
            <Gamepad2 className="w-5 h-5" />
            <span>Play Live Games</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('voice3d')}
            className="min-h-[48px] px-4 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 border border-white/15 transition-colors"
          >
            <Mic className="w-4 h-4 text-sky-300" />
            <span>3D Stage</span>
          </button>
        </div>
      </section>

      {/* 3. Essential 4-Option Quick Access (Clean Whitespace, Zero Crowding) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Quick Access
          </h2>
          {onOpenMenu && (
            <button
              type="button"
              onClick={onOpenMenu}
              className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1"
            >
              <span>All Apps &amp; Settings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {essentialQuickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  item.onClick();
                }}
                className="iois-card p-4 text-left flex items-center gap-3 min-h-[76px] hover:border-emerald-400 transition-colors"
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${item.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    {item.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {item.sub}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Focused Personal & Account Workspace (One Clear Panel at a Time) */}
      <section className="iois-card p-5 sm:p-6 space-y-5">
        <div className="iois-tab-strip-light scrollbar-none">
          {[
            { id: 'overview', label: 'My ID & Squad' },
            { id: 'profile', label: 'Edit Profile' },
            { id: 'privacy', label: 'Privacy' },
            { id: 'enroll', label: 'Add Member' },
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

        {hubTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Digital Identity & Sponsor Link (7 cols) */}
            <div className="lg:col-span-7 space-y-4">
              <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700">
                <div className={`h-14 bg-gradient-to-r ${profileMeta.coverGradient || COVER_GRADIENTS[0].id} px-4 flex items-center justify-between`}>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    Permanent ID Locked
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
                  </div>

                  {/* Clean Unboxed Stats Grid */}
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
                        {user.charmPoints}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">Charms</div>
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

              {/* Sponsor Invite Share Strip */}
              <div className="p-3.5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-emerald-300">
                    Your Sponsor Invite Link
                  </div>
                  <div className="text-xs font-mono truncate text-slate-200 mt-0.5">
                    /?ref={user.shortUserId}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyId(inviteUrl, 'inviteLink')}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5"
                  >
                    {copiedIdKey === 'inviteLink' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Link2 className="w-3.5 h-3.5" />
                    )}
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleShareSponsorLink}
                    className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Friends & Quick Tools (5 cols) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Friends Online ({onlineFriendsCount}/{acceptedFriends.length})
                </h3>
                <button
                  type="button"
                  onClick={() => onNavigateTab('social')}
                  className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline"
                >
                  Open Social Hub →
                </button>
              </div>

              {acceptedFriends.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-xs text-slate-500 dark:text-slate-400">
                  Add friends in Social Hub to chat live, post moments, and play in the same room.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl px-3">
                  {acceptedFriends.slice(0, 3).map((f) => (
                    <div
                      key={f.id}
                      className="py-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            f.status === 'online'
                              ? 'bg-emerald-500'
                              : f.status === 'in_room'
                              ? 'bg-sky-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {f.name}
                        </span>
                        {f.shortUserId && (
                          <span className="text-[11px] font-mono text-slate-400 shrink-0">
                            {f.shortUserId}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigateTab('social')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs shrink-0"
                      >
                        Chat
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Subtle Secondary Account Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {onOpenHistoryVault && (
                  <button
                    type="button"
                    onClick={onOpenHistoryVault}
                    className="iois-btn min-h-[42px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
                  >
                    <Coins className="w-3.5 h-3.5 text-amber-500" />
                    <span>Activity Vault</span>
                  </button>
                )}
                {onOpenUpiPayment && (
                  <button
                    type="button"
                    onClick={() => onOpenUpiPayment()}
                    className="iois-btn min-h-[42px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
                  >
                    <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                    <span>VIP Pass</span>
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
                Sponsor Card Privacy Controls
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                On your Sponsor link, your <strong>Name</strong>, <strong>@{user.username || 'username'}</strong>, and <strong>{user.shortUserId}</strong> are shown clearly. All personal fields below stay hidden unless enabled.
              </p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl px-4">
              {[
                {
                  key: 'showCity' as const,
                  label: 'Show City on Sponsor Card',
                  valueText: editCity || 'Not set',
                },
                {
                  key: 'showBio' as const,
                  label: 'Show Bio on Sponsor Card',
                  valueText: editBio || 'Not set',
                },
                {
                  key: 'showRoomId' as const,
                  label: 'Show Fixed Room ID on Sponsor Card',
                  valueText: user.fixedRoomId,
                },
                {
                  key: 'showGamingStats' as const,
                  label: 'Show Tier, Level & Wins on Sponsor Card',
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

        {hubTab === 'enroll' && (
          <div className="space-y-4 max-w-2xl">
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs space-y-1">
              <div className="text-sm font-extrabold flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" />
                Enroll New Member Under {user.shortUserId}
              </div>
              <p className="text-emerald-800 dark:text-emerald-300 leading-relaxed">
                Creates a unique ID with a temporary password. The new member must change their password on first login so only they control their account.
              </p>
            </div>

            {enrollError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-semibold">
                {enrollError}
              </div>
            )}

            {enrolledMember && (
              <div className="p-4 rounded-2xl bg-slate-900 text-white border border-emerald-400/50 space-y-1 text-xs">
                <div className="font-extrabold text-emerald-300 text-sm">
                  Enrolled {enrolledMember.name}
                </div>
                <div className="font-mono">
                  User ID: <strong>{enrolledMember.shortUserId}</strong> · @{enrolledMember.username} · Room {enrolledMember.fixedRoomId}
                </div>
              </div>
            )}

            <form onSubmit={handleEnrollMember} className="space-y-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Member Name
                  </label>
                  <input
                    type="text"
                    required
                    value={enrollName}
                    onChange={(e) => setEnrollName(e.target.value)}
                    placeholder="Full name"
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
                    value={enrollUsername}
                    onChange={(e) => setEnrollUsername(e.target.value)}
                    placeholder="e.g. rohit99"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                  />
                  {enrollUsername.trim().length >= 3 && (
                    <div className="mt-1 text-[11px] font-semibold">
                      {enrollUsernameStatus.checking ? (
                        <span className="text-slate-500">Checking...</span>
                      ) : enrollUsernameStatus.available === true ? (
                        <span className="text-emerald-600 dark:text-emerald-400">Available</span>
                      ) : enrollUsernameStatus.available === false ? (
                        <span className="text-rose-600 dark:text-rose-400">
                          {enrollUsernameStatus.reason || 'Unavailable'}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Member Email
                  </label>
                  <input
                    type="email"
                    required
                    value={enrollEmail}
                    onChange={(e) => setEnrollEmail(e.target.value)}
                    placeholder="member@example.com"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Initial Temporary Password
                  </label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={enrollTempPass}
                    onChange={(e) => setEnrollTempPass(e.target.value)}
                    placeholder="6+ characters"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={enrollBusy}
                className="min-h-[48px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>{enrollBusy ? 'Creating Member...' : `Create Member Under ${user.shortUserId}`}</span>
              </button>
            </form>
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
    </div>
  );
};
