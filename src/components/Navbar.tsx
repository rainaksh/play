import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Coins,
  Crown,
  Gamepad2,
  Home,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Monitor,
  Moon,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
  Swords,
  User,
  UserCheck,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { SiteConfig, SupportedLanguage, UserProfile } from '../types';
import { translations } from '../utils/i18n';
import { soundEngine } from '../utils/sound';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import type { ArenaGameTab } from './GamingArena';
import type { AuthModalTab } from './AuthModal';
import { BrandLogo } from './BrandLogo';
import { resolvePlayerAvatar } from '../services/storage';
import { HiddenServerStatusButton } from './ServerWakeupBanner';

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
  canShowControlButton?: boolean;
  onOpenControlGate?: () => void;
  onOpenGoldShop?: () => void;
  onNavigateArenaSubTab?: (subTab: ArenaGameTab) => void;
  menuOpen?: boolean;
  onMenuOpenChange?: (open: boolean) => void;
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
  canShowControlButton = false,
  onOpenControlGate,
  onOpenGoldShop,
  onNavigateArenaSubTab,
  menuOpen: controlledMenuOpen,
  onMenuOpenChange,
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
    setTestSoundHint(soundEnabled ? 'Chime played' : 'Preview (SFX muted)');
    if (testHintTimerRef.current) clearTimeout(testHintTimerRef.current);
    testHintTimerRef.current = setTimeout(() => {
      setTestSoundHint(null);
    }, 2200);
  };

  const closeAndRun = (fn: () => void) => {
    soundEngine.playClick();
    setMenuOpen(false);
    fn();
  };

  const menuTiles: MenuTileItem[] = [
    {
      id: 'home',
      label: t.navHome,
      subtitle: 'Welcome & Games Lobby',
      icon: Home,
      btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-amber-400',
      active: activeTab === 'home',
      onClick: () => closeAndRun(() => setActiveTab('home')),
    },
    ...(siteConfig.voice3dEnabled
      ? [
          {
            id: 'voice3d',
            label: 'Voice Room',
            subtitle: '9-Mic Party Stage',
            icon: Mic,
            btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-cyan-400',
            active: activeTab === 'voice3d',
            onClick: () => closeAndRun(() => setActiveTab('voice3d')),
          },
        ]
      : []),
    ...(siteConfig.arenaGamingEnabled
      ? [
          {
            id: 'arena',
            label: 'Arena',
            subtitle: 'Connect-4 · Ludo · Quiz',
            icon: Gamepad2,
            btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-emerald-400',
            active: activeTab === 'arena',
            onClick: () => closeAndRun(() => setActiveTab('arena')),
          },
          {
            id: 'custom_rooms',
            label: 'Custom Rooms',
            subtitle: 'FF · BGMI · Scrims',
            icon: Swords,
            btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-amber-400',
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
    {
      id: 'remotedesk',
      label: 'Rainaksh Desk',
      subtitle: 'Screen Share & Control',
      icon: Monitor,
      btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-rose-400',
      active: activeTab === 'remotedesk',
      onClick: () => closeAndRun(() => setActiveTab('remotedesk')),
    },
    ...(onOpenWallpaperStudio
      ? [
          {
            id: 'live_wallpaper',
            label: 'Live Theme',
            subtitle: hasLiveWallpaper ? 'Active · Customize' : 'Set Wallpaper',
            icon: Sparkles,
            btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-cyan-400',
            onClick: () => closeAndRun(onOpenWallpaperStudio),
          },
        ]
      : []),
    {
      id: 'security_vault',
      label: 'Profile & IDs',
      subtitle: 'User ID & Password',
      icon: KeyRound,
      btnClass: 'rgn-sub-card text-slate-900 dark:text-white hover:border-amber-400',
      onClick: () =>
        closeAndRun(() =>
          onOpenAuth(isPlayerLoggedIn ? 'credentials' : 'login')
        ),
    },
    ...(isPlayerLoggedIn && (isAdminAuthorized || canShowControlButton)
      ? [
          {
            id: 'admin_console',
            label: 'Control Panel',
            subtitle: isAdminAuthorized ? 'Unlocked · Open' : 'Key Required',
            icon: ShieldCheck,
            btnClass:
              'bg-gradient-to-br from-amber-300 via-amber-400 to-amber-500 text-slate-950 border border-amber-200 shadow-[0_6px_18px_-4px_rgba(250,204,21,0.45)]',
            active: activeTab === 'admin',
            onClick: () =>
              closeAndRun(() => {
                if (onOpenControlGate) onOpenControlGate();
                else if (isAdminAuthorized) setActiveTab('admin');
              }),
          },
        ]
      : []),
  ];

  const menuLabel = language === 'hi' || language === 'hinglish' ? 'मेनू' : 'Menu';
  const isDarkChrome = darkMode;

  return (
    <header
      ref={headerRef}
      className={`sticky top-0 isolate z-40 shrink-0 w-full transition-colors overflow-x-clip ${
        isDarkChrome ? 'rgn-hdr-bar text-white' : 'rgn-hdr-bar text-slate-900'
      }`}
    >
      {/* ROW 1: Premium Brand Header Bar (RainAksh [GAMING NETWORK] + Utility Buttons + Gold Menu) */}
      <div className="max-w-7xl mx-auto px-2 min-[380px]:px-2.5 sm:px-5 lg:px-8">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-h-[58px] py-2">
          {/* Left: RGN Logo + RainAksh [GAMING NETWORK] */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setActiveTab('home');
            }}
            className="flex-1 min-w-0 overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-xl px-0.5 py-0.5 transition-opacity hover:opacity-95"
            aria-label="RAINAKSH GAMING NETWORK Home"
          >
            <BrandLogo
              brandName={t.brandName}
              size="sm"
              variant={isDarkChrome ? 'dark' : 'light'}
              spinMode="subtle"
            />
          </button>

          {/* Right: Premium Circular Theme Toggle · Coins Pill · Bell · Avatar · Luxury Gold Menu */}
          <div className="flex items-center gap-1 min-[380px]:gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleDarkMode}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Theme"
              className={`w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                isDarkChrome
                  ? 'rgn-hdr-icon text-amber-300'
                  : 'bg-slate-100 hover:bg-slate-200 border border-amber-500/40 text-amber-600 shadow-xs'
              }`}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <HiddenServerStatusButton isDarkChrome={isDarkChrome} />

            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  if (onOpenGoldShop) onOpenGoldShop();
                  else setActiveTab('arena');
                }}
                title="Open Gold Shop & Balance"
                className={`hidden md:inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full text-xs font-mono font-extrabold tabular-nums whitespace-nowrap shrink-0 transition-all ${
                  isDarkChrome
                    ? 'rgn-hdr-coins text-amber-200 hover:brightness-110'
                    : 'bg-amber-50 hover:bg-amber-100 border border-amber-400 text-amber-900 shadow-xs'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                  <Coins className="w-2.5 h-2.5" />
                </span>
                <span>{coinsBalance.toLocaleString()}</span>
              </button>
            )}

            {isPlayerLoggedIn && (
              <button
                type="button"
                onClick={onOpenNotifications}
                aria-label="Notifications"
                className={`hidden sm:flex relative w-9 h-9 rounded-full items-center justify-center shrink-0 transition-all ${
                  isDarkChrome
                    ? 'rgn-hdr-icon text-cyan-200'
                    : 'bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 shadow-xs'
                }`}
              >
                <Bell className="w-4 h-4" />
                {unreadNotifsCount > 0 && (
                  <span
                    className={`pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full ring-2 ${
                      isDarkChrome ? 'ring-[#0e1628]' : 'ring-white'
                    }`}
                  />
                )}
              </button>
            )}

            {isPlayerLoggedIn && (
              <button
                type="button"
                data-gift-target-uid={user.id}
                onClick={onOpenProfileEditor}
                title={`${user.name} (${user.shortUserId})`}
                className={`hidden sm:flex w-9 h-9 rounded-full overflow-hidden shrink-0 border-2 border-amber-400 bg-slate-950 shadow-[0_0_12px_rgba(250,204,21,0.3)] ${getAvatarFrameClass(
                  user.avatarFrame
                )}`}
              >
                <img
                  src={!avatarFailed ? resolvePlayerAvatar(user.avatarUrl) : resolvePlayerAvatar(null)}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="sync"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover object-center"
                />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMenuOpen(!isMenuOpen);
              }}
              aria-expanded={isMenuOpen}
              aria-label="Open Menu"
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-black whitespace-nowrap shrink-0 transition-all ${
                isMenuOpen
                  ? 'bg-gradient-to-b from-rose-500 to-rose-600 border border-rose-300 text-white shadow-[0_4px_14px_-3px_rgba(244,63,94,0.5)]'
                  : 'rgn-hdr-menu'
              }`}
            >
              {isMenuOpen ? (
                <X className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              ) : (
                <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              )}
              <span>{isMenuOpen ? 'Close' : menuLabel}</span>
            </button>
          </div>
        </div>

        {/* ROW 2: Premium Action Strip — ZERO Control Button on Public Page or for Unauthorized Users */}
        <div
          className={`grid ${
            isPlayerLoggedIn ? 'grid-cols-3' : 'grid-cols-2'
          } gap-1.5 min-[380px]:gap-2 pb-2.5 pt-0.5`}
        >
          {/* Left Button: ONLY shown when logged in (Control for RAINAKSH/authorized users, RGN Desk for normal players) */}
          {isPlayerLoggedIn && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setMenuOpen(false);
                if (canShowControlButton || isAdminAuthorized) {
                  if (onOpenControlGate) onOpenControlGate();
                  else if (isAdminAuthorized) setActiveTab('admin');
                } else {
                  setActiveTab('remotedesk');
                }
              }}
              className="rgn-action-dark min-w-0 overflow-hidden min-h-[42px] px-1.5 min-[390px]:px-2.5 sm:px-4 rounded-xl text-[10px] min-[390px]:text-[11px] sm:text-xs font-black tracking-wide inline-flex items-center justify-center gap-1 min-[390px]:gap-1.5 sm:gap-2 whitespace-nowrap transition-all"
            >
              {canShowControlButton || isAdminAuthorized ? (
                <span className="relative z-10 w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 text-slate-950 border border-white/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0">
                  {isAdminAuthorized ? (
                    <ShieldCheck className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
                  ) : (
                    <Lock className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
                  )}
                </span>
              ) : (
                <span className="relative z-10 w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-cyan-200 via-sky-400 to-blue-600 text-slate-950 border border-white/70 shadow-[0_1px_4px_rgba(0,0,0,0.45)] flex items-center justify-center shrink-0">
                  <Monitor className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
                </span>
              )}
              <span className="relative z-10 uppercase leading-none">
                {canShowControlButton || isAdminAuthorized ? 'Control' : 'RGN Desk'}
              </span>
            </button>
          )}

          {/* Primary Premium Button: Join Now (public) / Voice Room (logged in) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setMenuOpen(false);
              if (isPlayerLoggedIn) {
                setActiveTab(siteConfig.voice3dEnabled ? 'voice3d' : 'arena');
              } else {
                onOpenAuth('register');
              }
            }}
            className={`${
              isPlayerLoggedIn ? 'rgn-action-gradient' : 'rgn-join-premium'
            } min-w-0 overflow-hidden min-h-[42px] px-1.5 min-[390px]:px-2.5 sm:px-4 rounded-xl text-[10px] min-[390px]:text-[11px] sm:text-xs font-black tracking-wide inline-flex items-center justify-center gap-1 min-[390px]:gap-1.5 sm:gap-2 whitespace-nowrap transition-all`}
          >
            {isPlayerLoggedIn ? (
              <span className="relative z-10 w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-fuchsia-200 via-pink-400 to-rose-500 text-slate-950 border border-white/75 shadow-[0_1px_4px_rgba(0,0,0,0.4)] flex items-center justify-center shrink-0">
                <Mic className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
              </span>
            ) : (
              <span className="relative z-10 w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-amber-200 via-amber-400 to-orange-500 text-slate-950 border border-white/75 shadow-[0_1px_4px_rgba(0,0,0,0.4)] flex items-center justify-center shrink-0">
                <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-slate-950" />
              </span>
            )}
            <span className="relative z-10 uppercase leading-none">
              {isPlayerLoggedIn ? 'Voice Room' : 'Join Now'}
            </span>
          </button>

          {/* Sapphire-Cyan Luxury Button: Log In (public) / Account (logged in) */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setMenuOpen(false);
              onOpenAuth(isPlayerLoggedIn ? 'profile' : 'login');
            }}
            className="rgn-action-blue min-w-0 overflow-hidden min-h-[42px] px-1.5 min-[390px]:px-2.5 sm:px-4 rounded-xl text-[10px] min-[390px]:text-[11px] sm:text-xs font-black tracking-wide inline-flex items-center justify-center gap-1 min-[390px]:gap-1.5 sm:gap-2 whitespace-nowrap transition-all"
          >
            <span className="relative z-10 w-[18px] h-[18px] min-[390px]:w-5 min-[390px]:h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-white via-cyan-100 to-sky-300 text-[#042347] border border-white/85 shadow-[0_1px_4px_rgba(2,16,40,0.42)] flex items-center justify-center shrink-0">
              {isPlayerLoggedIn ? (
                <UserCheck className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
              ) : (
                <User className="w-2.5 h-2.5 min-[390px]:w-3 min-[390px]:h-3 sm:w-3.5 sm:h-3.5" />
              )}
            </span>
            <span className="relative z-10 uppercase leading-none">
              {isPlayerLoggedIn ? 'Account' : 'Log In'}
            </span>
          </button>
        </div>
      </div>

      {/* Unified Signature Menu Drawer (crisp high contrast in both Light & Dark themes) */}
      {isMenuOpen && (
        <div className="coin-flip-popup-card border-t border-amber-500/35 dark:border-amber-400/35 bg-white dark:bg-[#080d1a] text-slate-900 dark:text-white shadow-2xl max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 space-y-4 pb-6">
            {/* Identity + Quick Controls Strip */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-amber-400/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-950 flex items-center justify-center shrink-0 border-2 border-amber-400">
                  <img
                    src={resolvePlayerAvatar(user.avatarUrl)}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    loading="eager"
                    decoding="sync"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                    <span className="break-words">
                      {isPlayerLoggedIn ? user.name : 'RAINAKSH GAMING NETWORK'}
                    </span>
                    {isPlayerLoggedIn && (user.membershipTier === 'VIP' || user.membershipTier === 'PREMIUM') && (
                      <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-amber-300 border border-amber-400/50 dark:border-amber-400/40 inline-flex items-center gap-0.5 shrink-0">
                        <Crown className="w-2.5 h-2.5" />
                        {user.membershipTier}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-cyan-800 dark:text-cyan-300/90 break-words">
                    {isPlayerLoggedIn
                      ? `${user.shortUserId} · Coins: ${coinsBalance.toLocaleString()}`
                      : 'Login karein aur sabhi games unlock karein'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleDarkMode}
                  className="rgn-action-dark px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-amber-300" />}
                  <span>{darkMode ? 'Light' : 'Dark'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  className="rgn-action-dark px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-300" />}
                  <span>{soundEnabled ? 'SFX On' : 'Muted'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleTestSound}
                  className="rgn-action-dark px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 text-cyan-300" />
                  <span>{testSoundHint || 'Sound Test'}</span>
                </button>

                <select
                  aria-label="Select Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                  className="rgn-action-dark px-3 py-2 rounded-xl text-xs font-bold cursor-pointer bg-[#121b2f] text-white"
                >
                  <option className="bg-[#0f172a] text-white" value="hinglish">Hinglish</option>
                  <option className="bg-[#0f172a] text-white" value="hi">हिन्दी</option>
                  <option className="bg-[#0f172a] text-white" value="en">English</option>
                  <option className="bg-[#0f172a] text-white" value="es">Español</option>
                  <option className="bg-[#0f172a] text-white" value="ar">العربية</option>
                </select>

                {isPlayerLoggedIn ? (
                  <button
                    type="button"
                    onClick={() => closeAndRun(onLogoutPlayer)}
                    className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Logout</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => closeAndRun(() => onOpenAuth('login'))}
                    className="rgn-action-blue px-3.5 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Log In</span>
                  </button>
                )}
              </div>
            </div>

            {/* Consistent Grid of Navigation Options — zero half-cut labels across all screens */}
            <div className="grid grid-cols-2 min-[520px]:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {menuTiles.map((item) => {
                const Icon = item.icon;
                const isAdminBtn = item.id === 'admin_console';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (!isPlayerLoggedIn && item.id !== 'home') {
                        closeAndRun(() => onOpenAuth('login'));
                        return;
                      }
                      item.onClick();
                    }}
                    className={`${item.btnClass} rounded-2xl px-3 py-3 text-left flex flex-col justify-between gap-2 min-h-[78px] transition-colors ${
                      item.active ? 'ring-2 ring-amber-400' : ''
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        isAdminBtn ? 'text-slate-950' : 'text-amber-600 dark:text-amber-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-black leading-snug break-words">{item.label}</div>
                      <div
                        className={`text-[10px] leading-snug break-words ${
                          isAdminBtn
                            ? 'text-slate-900/85'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
