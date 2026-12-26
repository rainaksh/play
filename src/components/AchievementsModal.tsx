import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  Award,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Lock,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS_CATALOG,
  buildAchievementContext,
  loadClaimedAchievementIds,
  mergeClaimedAchievementIds,
  saveClaimedAchievementIds,
  type AchievementDefinition,
} from '../utils/achievementsStorage';
import { soundEngine } from '../utils/sound';

interface AchievementsModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak?: number;
  coinsBalance: number;
  level: number;
  charmPoints: number;
  isPlayerLoggedIn: boolean;
  onRequireLogin: () => void;
  onClaimReward: (payload: { id: string; title: string; coins: number; xp: number }) => void;
  serverClaimedIds?: string[] | null;
  onSyncClaimedIds?: (nextIds: string[]) => void;
}

const CATEGORY_META: Record<
  AchievementDefinition['category'],
  { label: string; icon: React.ComponentType<{ className?: string }>; tone: string }
> = {
  arena: { label: 'Arena', icon: Trophy, tone: 'text-amber-300 bg-amber-500/15 border-amber-400/30' },
  wealth: { label: 'Wealth', icon: Coins, tone: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30' },
  social: { label: 'Social', icon: Users, tone: 'text-pink-300 bg-pink-500/15 border-pink-400/30' },
  loyalty: { label: 'Loyalty', icon: Flame, tone: 'text-cyan-300 bg-cyan-500/15 border-cyan-400/30' },
};

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  isOpen,
  onClose,
  userId,
  gamesPlayed,
  gamesWon,
  winStreak,
  bestWinStreak,
  coinsBalance,
  level,
  charmPoints,
  isPlayerLoggedIn,
  onRequireLogin,
  onClaimReward,
  serverClaimedIds,
  onSyncClaimedIds,
}) => {
  const [claimedIds, setClaimedIds] = useState<string[]>(() =>
    mergeClaimedAchievementIds(loadClaimedAchievementIds(userId), serverClaimedIds)
  );
  const [filterCat, setFilterCat] = useState<'all' | AchievementDefinition['category']>('all');

  const ctx = useMemo(
    () =>
      buildAchievementContext({
        userId,
        gamesPlayed,
        gamesWon,
        winStreak,
        bestWinStreak,
        coinsBalance,
        level,
        charmPoints,
      }),
    [userId, gamesPlayed, gamesWon, winStreak, bestWinStreak, coinsBalance, level, charmPoints]
  );

  if (!isOpen) return null;

  const unlockedCount = ACHIEVEMENTS_CATALOG.filter((a) => a.getProgress(ctx) >= a.target).length;
  const claimableCount = ACHIEVEMENTS_CATALOG.filter(
    (a) => !claimedIds.includes(a.id) && a.getProgress(ctx) >= a.target
  ).length;

  const visibleItems =
    filterCat === 'all'
      ? ACHIEVEMENTS_CATALOG
      : ACHIEVEMENTS_CATALOG.filter((a) => a.category === filterCat);

  const handleClaim = (badge: AchievementDefinition) => {
    if (!isPlayerLoggedIn) {
      onClose();
      onRequireLogin();
      return;
    }
    if (claimedIds.includes(badge.id)) return;
    if (badge.getProgress(ctx) < badge.target) return;

    const next = [...claimedIds, badge.id];
    setClaimedIds(next);
    saveClaimedAchievementIds(userId, next);
    onSyncClaimedIds?.(next);
    onClaimReward({
      id: badge.id,
      title: badge.title,
      coins: badge.coins,
      xp: badge.xp,
    });
    soundEngine.playLevelUp();
    try {
      confetti({ particleCount: 60, spread: 70, origin: { y: 0.55 } });
    } catch {
      // Ignore confetti error
    }
  };

  const modal = (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[85] flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto overscroll-contain"
    >
      <div className="coin-flip-popup-card w-full max-w-2xl rounded-3xl overflow-hidden border border-violet-400/40 bg-[#0b1324] text-white shadow-2xl my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold leading-tight truncate">
                Achievement Badges
              </h2>
              <p className="text-[11px] text-violet-100 font-medium truncate">
                {unlockedCount}/{ACHIEVEMENTS_CATALOG.length} unlocked ·{' '}
                {claimableCount > 0 ? `${claimableCount} ready to claim!` : 'Keep playing to unlock more'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Achievements"
            className="w-8 h-8 rounded-full bg-black/25 hover:bg-black/40 flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* Category Filters */}
        <div className="px-4 sm:px-5 pt-3 pb-2 flex flex-wrap gap-1.5 border-b border-white/10">
          {(
            [
              { id: 'all', label: `All (${ACHIEVEMENTS_CATALOG.length})` },
              { id: 'arena', label: 'Arena' },
              { id: 'wealth', label: 'Wealth' },
              { id: 'social', label: 'Social' },
              { id: 'loyalty', label: 'Loyalty' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterCat(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                filterCat === tab.id
                  ? 'bg-violet-500 text-white'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Badges Grid */}
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[68dvh] overflow-y-auto">
          {visibleItems.map((badge) => {
            const progress = badge.getProgress(ctx);
            const pct = Math.min(100, Math.round((progress / badge.target) * 100));
            const unlocked = progress >= badge.target;
            const claimed = claimedIds.includes(badge.id);
            const meta = CATEGORY_META[badge.category];
            const IconComp = meta.icon;

            return (
              <div
                key={badge.id}
                className={`rounded-2xl p-3.5 border flex flex-col justify-between gap-2.5 transition-all ${
                  claimed
                    ? 'bg-emerald-950/30 border-emerald-500/35'
                    : unlocked
                    ? 'bg-amber-950/25 border-amber-400/60 shadow-[0_0_20px_-8px_rgba(251,191,36,0.5)]'
                    : 'bg-slate-900/80 border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
                        claimed
                          ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                          : unlocked
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                          : 'bg-slate-800 border-white/10 text-slate-400'
                      }`}
                    >
                      {badge.id === 'champion_legend' ? (
                        <Crown className="w-4 h-4" />
                      ) : unlocked ? (
                        <IconComp className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white truncate flex items-center gap-1.5">
                        <span>{badge.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 leading-snug mt-0.5">
                        {badge.description}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-slate-400">
                      {Math.min(progress, badge.target).toLocaleString()} / {badge.target.toLocaleString()}
                    </span>
                    <span className="text-amber-300 font-bold">
                      +{badge.coins}c · +{badge.xp}XP
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        claimed ? 'bg-emerald-400' : unlocked ? 'bg-amber-400' : 'bg-violet-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${meta.tone}`}
                  >
                    {meta.label}
                  </span>

                  {claimed ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-300">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      CLAIMED
                    </span>
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => handleClaim(badge)}
                      className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-extrabold inline-flex items-center gap-1 transition-colors"
                    >
                      <Sparkles className="w-3 h-3" />
                      Claim Reward
                    </button>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-500">{pct}% done</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
};
