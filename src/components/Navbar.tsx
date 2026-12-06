import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Globe,
  History,
  Home,
  Image as ImageIcon,
  KeyRound,
  LogIn,
  LogOut,
  MapPin,
  Menu,
  Mic,
  Moon,
  Play,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Swords,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SiteConfig,
  SupportedLanguage,
  UserProfile,
} from '../types';
import { translations } from '../utils/i18n';
import { soundEngine } from '../utils/sound';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import type { ArenaGameTab } from './GamingArena';
import type { AuthModalTab } from './AuthModal';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  user: UserProfile;
  coinsBalance: number;
  unreadNotifsCount: number;
  isAdminAuthorized: boolean;
  isPlayerLoggedIn: boolean;
  siteConfig: SiteConfig;
  onOpenNotifications: () => void;
  onOpenAuth: (initialTab?: AuthModalTab) => void;
  onLogoutPlayer: () => void;
  onOpenProfileEditor: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenWallpaperStudio?: () => void;
  hasLiveWallpaper?: boolean;
  onOpenHistoryVault?: () => void;
  onNavigateArenaSubTab?: (subTab: ArenaGameTab) => void;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
  onOpenUpiPayment?: (planId?: string) => void;
}

interface MenuTileItem {
  id: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  btnClass: string;
  active?: boolean;
  onClick: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  language,
  setLanguage,
  user,
  coinsBalance,
  unreadNotifsCount,
  isAdminAuthorized,
  isPlayerLoggedIn,
  siteConfig,
  onOpenNotifications,
  onOpenAuth,
  onLogoutPlayer,
  onOpenProfileEditor,
  darkMode,
  onToggleDarkMode,
  onOpenWallpaperStudio,
  hasLiveWallpaper = false,
  onOpenHistoryVault,
  onNavigateArenaSubTab,
  menuOpen: controlledMenuOpen,
  onMenuOpenChange,
  onOpenUpiPayment,
}) => {
  const t = translations[language];
  const [internalMenuOpen, setInternalMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => soundEngine.enabled);
  const [testSoundHint, setTestSoundHint] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);
  const testHintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isMenuOpen =
    controlledMenuOpen !== undefined ? controlledMenuOpen : internalMenuOpen;

  const setMenuOpen = (next: boolean) => {
    if (onMenuOpenChange) {
      onMenuOpenChange(next);
    } else {
      setInternalMenuOpen(next);
    }
  };

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleOutside = (evt: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(evt.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (evt: KeyboardEvent) => {
      if (evt.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMenuOpen]);

  useEffect(() => {
    return () => {
      if (testHintTimerRef.current) clearTimeout(testHintTimerRef.current);
    };
  }, []);

  const toggleSound = () => {
    const next = !soundEnabled;
    soundEngine.setEnabled(next);
    setSoundEnabled(next);
    if (next) soundEngine.playClick();
  };

  const handleTestSound = () => {
    soundEngine.playTestChime({ forcePreview: true });
    setTestSoundHint(
      soundEnabled ? 'Chime played' : 'Preview played (SFX muted)'
    );
    if (testHintTimerRef.current) clearTimeout(testHintTimerRef.current);
    testHintTimerRef.current = setTimeout(() => {
      setTestSoundHint(null);
    }, 2200);
  };

  // Show all enabled platform screens in one crisp, concise line (no multi-word header bloat)
  const shortNav =
    language === 'hi'
      ? {
          home: 'होम',
          arena: 'अरीना',
          voice3d: 'स्टेज',
          social: 'सोशल',
          shop: 'शॉप',
          daily: 'डेली',
          squad: 'स्क्वाड',
          maps: 'मैप्स',
          workspace: 'वर्क',
          admin: 'एडमिन',
        }
      : language === 'es'
      ? {
          home: 'Inicio',
          arena: 'Arena',
          voice3d: 'Sala 3D',
          social: 'Social',
          shop: 'Tienda',
          daily: 'Diario',
          squad: 'Equipo',
          maps: 'Mapas',
          workspace: 'Docs',
          admin: 'Admin',
        }
      : language === 'ar'
      ? {
          home: 'الرئيسية',
          arena: 'الساحة',
          voice3d: '3D',
          social: 'التواصل',
          shop: 'المتجر',
          daily: 'يومي',
          squad: 'الفريق',
          maps: 'خرائط',
          workspace: 'عمل',
          admin: 'إدارة',
        }
      : {
          home: 'Home',
          arena: 'Arena',
          voice3d: '3D Stage',
          social: 'Social',
          shop: 'Shop',
          daily: 'Daily',
          squad: 'Squad',
          maps: 'Maps',
          workspace: 'Docs',
          admin: 'Admin',
        };

  const primaryHeaderLinks = [
    { id: 'home', label: shortNav.home, icon: Home },
    ...(siteConfig.arenaGamingEnabled ? [{ id: 'arena', label: shortNav.arena, icon: Gamepad2 }] : []),
    ...(siteConfig.voice3dEnabled || siteConfig.arenaGamingEnabled
      ? [{ id: 'voice3d', label: shortNav.voice3d, icon: Mic }]
      : []),
    ...(siteConfig.socialEnabled ? [{ id: 'social', label: shortNav.social, icon: Users }] : []),
    ...(siteConfig.shopEnabled ? [{ id: 'shop', label: shortNav.shop, icon: ShoppingBag }] : []),
    ...(siteConfig.dailyWheelEnabled ? [{ id: 'daily', label: shortNav.daily, icon: Flame }] : []),
    ...(siteConfig.squadEnabled ? [{ id: 'squad', label: shortNav.squad, icon: UserPlus }] : []),
    ...(siteConfig.mapsEnabled ? [{ id: 'maps', label: shortNav.maps, icon: MapPin }] : []),
    ...(siteConfig.workspaceEnabled ? [{ id: 'workspace', label: shortNav.workspace, icon: Globe }] : []),
    ...(isAdminAuthorized ? [{ id: 'admin', label: shortNav.admin, icon: ShieldCheck }] : []),
  ];

  const closeAndRun = (fn: () => void) => {
    soundEngine.playClick();
    setMenuOpen(false);
    fn();
  };

  const gamingMenuTiles: MenuTileItem[] = [
    {
      id: 'home',
      label: t.navHome,
      subtitle: 'ID Card & Progress',
      icon: Home,
      btnClass: 'btn-3d btn-3d-slate bg-slate-900 hover:bg-slate-800 text-white',
      active: activeTab === 'home',
      onClick: () => closeAndRun(() => setActiveTab('home')),
    },
    ...(siteConfig.arenaGamingEnabled
      ? [
          {
            id: 'arena',
            label: t.navArena,
            subtitle: 'Connect-4 · Ludo · Quiz',
            icon: Gamepad2,
            btnClass: 'btn-3d btn-3d-emerald bg-emerald-600 hover:bg-emerald-500 text-white',
            active: activeTab === 'arena',
            onClick: () => closeAndRun(() => setActiveTab('arena')),
          },
          {
            id: 'custom_rooms',
            label: 'Custom Rooms',
            subtitle: 'FF · BGMI · Scrims',
            icon: Swords,
            btnClass: 'btn-3d btn-3d-amber bg-amber-500 hover:bg-amber-400 text-slate-950',
            onClick: () =>
              closeAndRun(() => {
                if (onNavigateArenaSubTab) {
                  onNavigateArenaSubTab('tournaments');
                } else {
                  setActiveTab('arena');
                }
              }),
          },
        ]
      : []),
    ...(siteConfig.voice3dEnabled
      ? [
          {
            id: 'voice3d',
            label: t.navVoice3d,
            subtitle: `Room ${user.fixedRoomId} · 3D Stage`,
            icon: Mic,
            btnClass: 'btn-3d btn-3d-sky bg-sky-600 hover:bg-sky-500 text-white',
            active: activeTab === 'voice3d',
            onClick: () => closeAndRun(() => setActiveTab('voice3d')),
          },
        ]
      : []),
    ...(siteConfig.dailyWheelEnabled
      ? [
          {
            id: 'daily',
            label: t.navDaily,
            subtitle: `Day ${user.streakDays} · Tasks & Wheel`,
            icon: Flame,
            btnClass: 'btn-3d btn-3d-rose bg-rose-600 hover:bg-rose-500 text-white',
            active: activeTab === 'daily',
            onClick: () => closeAndRun(() => setActiveTab('daily')),
          },
        ]
      : []),
  ];

  const socialAndToolsTiles: MenuTileItem[] = [
    ...(siteConfig.socialEnabled
      ? [
          {
            id: 'social',
            label: t.navSocial,
            subtitle: 'Friends, Chat & Guilds',
            icon: Users,
            btnClass: 'btn-3d btn-3d-indigo bg-indigo-600 hover:bg-indigo-500 text-white',
            active: activeTab === 'social',
            onClick: () => closeAndRun(() => setActiveTab('social')),
          },
        ]
      : []),
    ...(siteConfig.shopEnabled
      ? [
          {
            id: 'shop',
            label: 'Shop & Playlist',
            subtitle: 'Rings, Coins & Music',
            icon: ShoppingBag,
            btnClass: 'btn-3d btn-3d-amber bg-amber-500 hover:bg-amber-400 text-slate-950',
            active: activeTab === 'shop',
            onClick: () => closeAndRun(() => setActiveTab('shop')),
          },
        ]
      : []),
    ...(siteConfig.squadEnabled
      ? [
          {
            id: 'squad',
            label: t.navSquad,
            subtitle: 'Invites & @Handle',
            icon: UserPlus,
            btnClass: 'btn-3d btn-3d-teal bg-teal-600 hover:bg-teal-500 text-white',
            active: activeTab === 'squad',
            onClick: () => closeAndRun(() => setActiveTab('squad')),
          },
        ]
      : []),
    ...(siteConfig.mapsEnabled
      ? [
          {
            id: 'maps',
            label: 'Maps Explorer',
            subtitle: 'Venues & Live Places',
            icon: MapPin,
            btnClass: 'btn-3d btn-3d-sky bg-sky-600 hover:bg-sky-500 text-white',
            active: activeTab === 'maps',
            onClick: () => closeAndRun(() => setActiveTab('maps')),
          },
        ]
      : []),
    ...(siteConfig.workspaceEnabled
      ? [
          {
            id: 'workspace',
            label: 'Google Workspace',
            subtitle: 'Sheets, Drive & Forms',
            icon: Globe,
            btnClass: 'btn-3d btn-3d-emerald bg-emerald-700 hover:bg-emerald-600 text-white',
            active: activeTab === 'workspace',
            onClick: () => closeAndRun(() => setActiveTab('workspace')),
          },
        ]
      : []),
  ];

  const accountAndStudioTiles: MenuTileItem[] = [
    ...(onOpenUpiPayment
      ? [
          {
            id: 'upi_qr_payments',
            label: isPlayerLoggedIn ? 'VIP, Coins & Pass' : 'VIP, Coins & Join QR',
            subtitle: 'Pay via 8877490845@spicepay',
            icon: QrCode,
            btnClass: 'btn-3d btn-3d-amber bg-amber-500 hover:bg-amber-400 text-slate-950',
            onClick: () => closeAndRun(() => onOpenUpiPayment('membership_vip')),
          },
        ]
      : []),
    ...(onOpenHistoryVault
      ? [
          {
            id: 'history_vault',
            label: 'Cloud History Vault',
            subtitle: 'Activity, Coins & Gifts',
            icon: History,
            btnClass: 'btn-3d btn-3d-emerald bg-emerald-600 hover:bg-emerald-500 text-white',
            onClick: () => closeAndRun(onOpenHistoryVault),
          },
        ]
      : []),
    ...(onOpenWallpaperStudio
      ? [
          {
            id: 'live_wallpaper',
            label: 'Live Wallpaper',
            subtitle: hasLiveWallpaper ? 'Active · Edit Sky' : 'Off · Customize',
            icon: ImageIcon,
            btnClass: 'btn-3d btn-3d-sky bg-sky-600 hover:bg-sky-500 text-white',
            onClick: () => closeAndRun(onOpenWallpaperStudio),
          },
        ]
      : []),
    {
      id: 'avatar_gifts',
      label: 'Avatar & Gifts',
      subtitle: 'Portrait, Frames & Combos',
      icon: Sparkles,
      btnClass: 'btn-3d btn-3d-rose bg-rose-600 hover:bg-rose-500 text-white',
      onClick: () => closeAndRun(onOpenProfileEditor),
    },
    {
      id: 'security_vault',
      label: 'Security & IDs',
      subtitle: 'PIN, Password & Profile',
      icon: KeyRound,
      btnClass: 'btn-3d btn-3d-slate bg-slate-900 hover:bg-slate-800 text-white',
      onClick: () =>
        closeAndRun(() =>
          onOpenAuth(isPlayerLoggedIn ? 'credentials' : 'login')
        ),
    },
    {
      id: 'admin_console',
      label: isAdminAuthorized ? t.navAdmin : 'Staff Console',
      subtitle: isAdminAuthorized
        ? 'User Details Sheet & Config'
        : 'Unlock Admin Access',
      icon: ShieldCheck,
      btnClass: isAdminAuthorized
        ? 'btn-3d btn-3d-amber bg-amber-500 hover:bg-amber-400 text-slate-950'
        : 'btn-3d btn-3d-indigo bg-indigo-600 hover:bg-indigo-500 text-white',
      active: activeTab === 'admin',
      onClick: () =>
        closeAndRun(() =>
          isAdminAuthorized ? setActiveTab('admin') : onOpenAuth('admin_access')
        ),
    },
  ];

  const isSkyHeader = hasLiveWallpaper;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 z-40 shrink-0 w-full transition-colors ${
        isSkyHeader
          ? 'bg-slate-950/75 backdrop-blur-md border-b border-white/15 text-white'
          : 'bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800'
      }`}
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 sm:gap-4 min-h-[52px] sm:min-h-[56px] py-1">
          {/* Zone 1: Clean Brand Crest Only (No Crowded Inline Text) */}
          <div className="flex items-center min-w-0 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setActiveTab('home');
              }}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-xl px-1 py-0.5 transition-opacity hover:opacity-95 max-w-full"
              aria-label="ioisplay Home"
            >
              <BrandLogo
                brandName={t.brandName}
                size="sm"
                variant={darkMode || isSkyHeader ? 'dark' : 'light'}
                spinMode="3d"
              />
            </button>
          </div>

          {/* Zone 2: Logged-Out Visitor Controls vs. Logged-In Member Utilities */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Coins Shortcut (Logged-in members only) */}
            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setActiveTab(siteConfig.shopEnabled ? 'shop' : 'arena');
                }}
                title="Game Coins Balance"
                className={`iois-btn !min-h-[34px] !px-2 sm:!px-2.5 !text-[11px] sm:!text-xs font-mono tabular-nums border ${
                  isSkyHeader
                    ? 'text-amber-200 bg-white/10 hover:bg-white/20 border-white/15'
                    : 'text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 border-amber-200 dark:border-amber-800'
                }`}
              >
                <Coins
                  className={`w-3.5 h-3.5 ${
                    isSkyHeader ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
                  }`}
                />
                <span>{coinsBalance.toLocaleString()}</span>
              </button>
            )}

            {/* Quick Theme Studio */}
            {onOpenWallpaperStudio && (
              <button
                type="button"
                onClick={onOpenWallpaperStudio}
                title="Per-Screen Live Background & Themes"
                aria-label="Themes"
                className="iois-btn !min-h-[34px] !w-[34px] md:!w-auto !px-0 md:!px-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950"
              >
                <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden md:inline">Themes</span>
              </button>
            )}

            {/* Quick Night / Light Toggle */}
            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              className={`rounded-xl transition-colors h-[34px] w-[34px] flex items-center justify-center border shrink-0 ${
                isSkyHeader
                  ? 'text-amber-200 bg-white/10 hover:bg-white/20 border-white/15'
                  : 'text-slate-600 dark:text-amber-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
              }`}
              aria-label="Toggle Light/Dark Mode"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications (Logged-in members only) */}
            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={onOpenNotifications}
                className={`relative rounded-xl transition-colors h-[34px] w-[34px] flex items-center justify-center shrink-0 ${
                  isSkyHeader
                    ? 'text-sky-100 hover:text-white hover:bg-white/15'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full" />
                )}
              </button>
            )}

            {/* Profile Avatar (Logged-in members only) */}
            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={onOpenProfileEditor}
                className={`relative flex items-center justify-center w-8 h-8 rounded-xl overflow-hidden transition-all shrink-0 bg-slate-100 dark:bg-slate-800 ${getAvatarFrameClass(
                  user.avatarFrame
                )}`}
                title={`${user.name} (${user.shortUserId}) · Avatar & Gifts`}
              >
                {!avatarFailed && user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {user.name.charAt(0)}
                  </span>
                )}
              </button>
            )}

            {/* Subtle Staff Access Icon when logged out */}
            {!isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => (isAdminAuthorized ? setActiveTab('admin') : onOpenAuth('admin_access'))}
                title={isAdminAuthorized ? 'Open Staff Console' : 'Staff Console Login'}
                aria-label="Staff Console"
                className={`rounded-xl transition-colors h-[34px] w-[34px] flex items-center justify-center border shrink-0 ${
                  isAdminAuthorized
                    ? 'bg-emerald-600 text-white border-emerald-500'
                    : isSkyHeader
                    ? 'text-slate-200 bg-white/10 hover:bg-white/20 border-white/15'
                    : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border-slate-200 dark:border-slate-700'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            )}

            {/* Primary Sign In (Logged-out) / Account (Logged-in Desktop) */}
            <button
              type="button"
              onClick={() => onOpenAuth(isPlayerLoggedIn ? 'profile' : 'login')}
              className={`${isPlayerLoggedIn ? 'hidden md:inline-flex' : 'inline-flex'} iois-btn !min-h-[34px] !px-3 ${
                isPlayerLoggedIn
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isPlayerLoggedIn ? (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Account</span>
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </>
              )}
            </button>

            {/* Universal Menu Trigger (Logged-in members only) */}
            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setMenuOpen(!isMenuOpen);
                }}
                aria-expanded={isMenuOpen}
                aria-label="Open Platform Menu"
                className={`iois-btn !min-h-[34px] !px-2.5 sm:!px-3 ${
                  isMenuOpen
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                }`}
              >
                {isMenuOpen ? <X className="w-4 h-4 shrink-0" /> : <Menu className="w-4 h-4 shrink-0" />}
                <span className="hidden sm:inline">{isMenuOpen ? 'Close' : 'Menu'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Crisp Single-Line Module Tabs (Logged-in Desktop lg+ ONLY; Hidden before login) */}
        {isPlayerLoggedIn && (
          <nav
            aria-label="Primary Navigation"
            className={`hidden lg:flex items-center justify-center gap-1 overflow-x-auto scrollbar-none py-1.5 border-t ${
              isSkyHeader ? 'border-white/10' : 'border-slate-200/70 dark:border-slate-800'
            }`}
          >
            {primaryHeaderLinks.map((link) => {
              const Icon = link.icon;
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setMenuOpen(false);
                    setActiveTab(link.id);
                  }}
                  className={`iois-tab-btn !min-h-[30px] !px-2.5 !py-1 !text-[11px] sm:!text-xs ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : isSkyHeader
                      ? 'text-slate-200 hover:text-white hover:bg-white/10'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{link.label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Universal Tactile 3D Menu Drawer (Logged-in members only) */}
      {isPlayerLoggedIn && isMenuOpen && (
        <div className="border-t border-slate-200 dark:border-slate-800 bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl shadow-2xl max-h-[82vh] overflow-y-auto animate-in slide-in-from-top-2 duration-150">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 space-y-5">
            {/* Player Identity & Quick 3D System Strip */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-slate-900 text-emerald-400 font-extrabold text-sm flex items-center justify-center shrink-0 border border-slate-700">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-slate-900 dark:text-white truncate">
                    <span className="truncate">{user.name}</span>
                    {user.username ? (
                      <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                        @{user.username}
                      </span>
                    ) : null}
                    {(user.membershipTier === 'VIP' || user.membershipTier === 'PREMIUM') && (
                      <span
                        className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded inline-flex items-center gap-0.5 ${
                          user.membershipTier === 'PREMIUM'
                            ? 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 border border-cyan-500/40'
                            : 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        <Crown className="w-2.5 h-2.5" />
                        {user.membershipTier}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                    {user.shortUserId} · Room {user.fixedRoomId} · {user.fixedGamingId}
                  </div>
                </div>
              </div>

              {/* 3D System Controls: Theme, Sound, Language, Auth */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="btn-3d btn-3d-light px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Light Mode' : 'Night Mode'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  aria-pressed={soundEnabled}
                  className={`btn-3d px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    soundEnabled
                      ? 'btn-3d-emerald bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'btn-3d-light bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{soundEnabled ? 'SFX On' : 'Muted'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestSound}
                  className="btn-3d btn-3d-light px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{testSoundHint || 'Test Chime'}</span>
                </button>

                <select
                  aria-label="Select Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="btn-3d btn-3d-light px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold cursor-pointer"
                >
                  <option value="hinglish">Hinglish</option>
                  <option value="hi">हिन्दी (Hindi)</option>
                  <option value="en">English (US)</option>
                  <option value="es">Español</option>
                  <option value="ar">العربية</option>
                </select>

                {isPlayerLoggedIn ? (
                  <>
                    <button
                      type="button"
                      onClick={() => closeAndRun(() => onOpenAuth('profile'))}
                      className="btn-3d btn-3d-emerald px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>My Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => closeAndRun(onLogoutPlayer)}
                      className="btn-3d btn-3d-rose px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Logout</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => closeAndRun(() => onOpenAuth('login'))}
                    className="btn-3d btn-3d-emerald px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                )}
              </div>
            </div>

            {/* Section 1: Play & Party 3D Menu Buttons */}
            <div className="space-y-2.5">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Gaming &amp; 3D Stage
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {gamingMenuTiles.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`${item.btnClass} rounded-2xl px-4 py-3.5 text-left flex flex-col justify-between gap-2 min-h-[84px] ${
                        item.active
                          ? 'ring-2 ring-emerald-400 ring-offset-2 dark:ring-offset-slate-900'
                          : ''
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{item.label}</div>
                        <div className="text-[11px] opacity-85 truncate">{item.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Social, Shop & Workspace 3D Menu Buttons */}
            {socialAndToolsTiles.length > 0 && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Social, Shop &amp; Cloud Tools
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {socialAndToolsTiles.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={item.onClick}
                        className={`${item.btnClass} rounded-2xl px-4 py-3.5 text-left flex flex-col justify-between gap-2 min-h-[84px] ${
                          item.active
                            ? 'ring-2 ring-emerald-400 ring-offset-2 dark:ring-offset-slate-900'
                            : ''
                        }`}
                      >
                        <Icon className="w-5 h-5 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold truncate">{item.label}</div>
                          <div className="text-[11px] opacity-85 truncate">{item.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 3: Account, Vault & Studio 3D Menu Buttons */}
            <div className="space-y-2.5 pb-1">
              <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Account, Cloud Vault &amp; Studio
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {accountAndStudioTiles.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className={`${item.btnClass} rounded-2xl px-4 py-3.5 text-left flex flex-col justify-between gap-2 min-h-[84px] ${
                        item.active
                          ? 'ring-2 ring-emerald-400 ring-offset-2 dark:ring-offset-slate-900'
                          : ''
                      }`}
                    >
                      <Icon className="w-5 h-5 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{item.label}</div>
                        <div className="text-[11px] opacity-85 truncate">{item.subtitle}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
