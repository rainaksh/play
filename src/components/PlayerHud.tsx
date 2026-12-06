import React from 'react';
import {
  Coins,
  Flame,
  Gamepad2,
  Home,
  LogIn,
  LogOut,
  Palette,
  Sparkles,
} from 'lucide-react';
import { SupportedLanguage, UserProfile } from '../types';
import { xpForNextLevel } from '../services/storage';
import { getAvatarFrameClass } from '../utils/avatarStudio';
import { translations } from '../utils/i18n';

interface PlayerHudProps {
  user: UserProfile;
  coinsBalance: number;
  equippedRingName: string | null;
  language: SupportedLanguage;
  xpMultiplier: number;
  isPlayerLoggedIn: boolean;
  onNavigateToTab: (tab: string) => void;
  onOpenAuth: () => void;
  onLogoutPlayer: () => void;
  onOpenWallpaperStudio?: () => void;
}

export const PlayerHud: React.FC<PlayerHudProps> = ({
  user,
  coinsBalance,
  language,
  xpMultiplier,
  isPlayerLoggedIn,
  onNavigateToTab,
  onOpenAuth,
  onLogoutPlayer,
  onOpenWallpaperStudio,
}) => {
  const t = translations[language];
  const { level, progressPct } = xpForNextLevel(user.xp);

  return (
    <section
      aria-label="Unified Screen Command Strip"
      className="iois-hero-bar shrink-0 px-3.5 sm:px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 max-w-full overflow-hidden"
    >
      {/* Left: Identity + Clean Unboxed Metadata */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src={user.avatarUrl}
          alt={user.name}
          referrerPolicy="no-referrer"
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover bg-slate-800 shrink-0 ${getAvatarFrameClass(
            user.avatarFrame
          )}`}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs sm:text-sm font-extrabold truncate text-white">
              {user.name}
            </span>
            <span className="text-[11px] font-mono tabular-nums text-emerald-300 font-bold shrink-0">
              Lv.{level} ({progressPct}%)
            </span>
            {xpMultiplier > 1 && (
              <span className="text-[11px] font-mono text-amber-300 font-bold shrink-0 hidden sm:inline">
                · {xpMultiplier}x XP
              </span>
            )}
          </div>

          <div className="text-[11px] font-mono tabular-nums text-slate-300 truncate">
            <span>{user.shortUserId}</span>
            {user.username && <span> · @{user.username}</span>}
            <span> · Room {user.fixedRoomId}</span>
            <span className="hidden md:inline"> · {coinsBalance.toLocaleString()} Coins · {user.charmPoints} Charms · {user.gamesWon} Wins</span>
          </div>
        </div>
      </div>

      {/* Right: Uniform Screen Action Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none max-w-full shrink-0">
        <button
          type="button"
          onClick={() => onNavigateToTab('home')}
          className="iois-btn bg-white/10 hover:bg-white/20 text-white border border-white/15"
        >
          <Home className="w-3.5 h-3.5 text-emerald-300" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('arena')}
          className="iois-btn bg-emerald-500 hover:bg-emerald-400 text-slate-950"
        >
          <Gamepad2 className="w-3.5 h-3.5" />
          <span>{t.navArena}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('voice3d')}
          className="iois-btn bg-white/10 hover:bg-white/20 text-white border border-white/15"
        >
          <Sparkles className="w-3.5 h-3.5 text-sky-300" />
          <span>{t.navVoice3d}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToTab('daily')}
          className="iois-btn bg-white/10 hover:bg-white/20 text-white border border-white/15"
        >
          <Flame className="w-3.5 h-3.5 text-amber-300" />
          <span>{t.navDaily}</span>
        </button>

        <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-mono font-bold tabular-nums shrink-0 md:hidden">
          <Coins className="w-3.5 h-3.5" />
          <span>{coinsBalance.toLocaleString()}</span>
        </span>

        {onOpenWallpaperStudio && (
          <button
            type="button"
            onClick={onOpenWallpaperStudio}
            className="iois-btn bg-amber-400 hover:bg-amber-300 text-slate-950"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Theme</span>
          </button>
        )}

        {isPlayerLoggedIn ? (
          <button
            type="button"
            onClick={onLogoutPlayer}
            className="iois-btn bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-400/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="iois-btn bg-white hover:bg-emerald-50 text-slate-900"
          >
            <LogIn className="w-3.5 h-3.5 text-emerald-600" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </section>
  );
};
