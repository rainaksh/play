import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Calendar, CheckCircle2, Coins, Crown, Flame, Gift, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../utils/sound';
import {
  getTodayKey,
  getYesterdayKey,
  loadStreakState,
  mergeStreakState,
  saveStreakState,
  type StoredStreakState,
} from '../utils/streakStorage';

interface StreakDayReward {
  day: number;
  coins: number;
  xp: number;
  label: string;
  bonusTag?: string;
}

const STREAK_REWARDS: StreakDayReward[] = [
  { day: 1, coins: 20, xp: 20, label: 'Day 1' },
  { day: 2, coins: 30, xp: 30, label: 'Day 2' },
  { day: 3, coins: 50, xp: 50, label: 'Day 3', bonusTag: 'Mini Boost' },
  { day: 4, coins: 65, xp: 70, label: 'Day 4' },
  { day: 5, coins: 85, xp: 90, label: 'Day 5', bonusTag: 'XP Surge' },
  { day: 6, coins: 110, xp: 120, label: 'Day 6' },
  { day: 7, coins: 200, xp: 220, label: 'Day 7', bonusTag: 'MEGA CHEST' },
];

interface DailyStreakModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  isPlayerLoggedIn: boolean;
  onRequireLogin: () => void;
  onClaimReward: (payload: { day: number; coins: number; xp: number }) => void;
  serverState?: StoredStreakState | null;
  onSyncState?: (next: StoredStreakState) => void;
}

export const DailyStreakModal: React.FC<DailyStreakModalProps> = ({
  isOpen,
  onClose,
  userId,
  isPlayerLoggedIn,
  onRequireLogin,
  onClaimReward,
  serverState,
  onSyncState,
}) => {
  const [streakState, setStreakState] = useState<StoredStreakState>(() =>
    mergeStreakState(loadStreakState(userId), serverState)
  );
  const [justClaimedDay, setJustClaimedDay] = useState<number | null>(null);

  const todayKey = getTodayKey();
  const yesterdayKey = getYesterdayKey();

  const status = useMemo(() => {
    const claimedToday = streakState.lastClaimDate === todayKey;
    const isConsecutive = streakState.lastClaimDate === yesterdayKey;
    let nextDay = 1;
    if (claimedToday) {
      nextDay = streakState.currentDay || 1;
    } else if (isConsecutive) {
      nextDay = streakState.currentDay >= 7 ? 1 : streakState.currentDay + 1;
    } else {
      nextDay = 1;
    }
    const activeCompletedDays = claimedToday
      ? streakState.currentDay
      : isConsecutive
      ? streakState.currentDay % 7
      : 0;
    return { claimedToday, nextDay, activeCompletedDays };
  }, [streakState, todayKey, yesterdayKey]);

  if (!isOpen) return null;

  const rewardForToday = STREAK_REWARDS[Math.max(0, Math.min(6, status.nextDay - 1))];

  const handleClaim = () => {
    if (!isPlayerLoggedIn) {
      onClose();
      onRequireLogin();
      return;
    }
    if (status.claimedToday) return;

    const nextState: StoredStreakState = {
      currentDay: status.nextDay,
      lastClaimDate: todayKey,
      totalClaimedDays: streakState.totalClaimedDays + 1,
    };
    saveStreakState(userId, nextState);
    setStreakState(nextState);
    setJustClaimedDay(status.nextDay);
    onSyncState?.(nextState);
    onClaimReward({
      day: rewardForToday.day,
      coins: rewardForToday.coins,
      xp: rewardForToday.xp,
    });
    soundEngine.playLevelUp();
    try {
      confetti({
        particleCount: status.nextDay === 7 ? 90 : 45,
        spread: 70,
        origin: { y: 0.55 },
      });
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
      <div className="coin-flip-popup-card w-full max-w-lg rounded-3xl overflow-hidden border border-amber-400/50 bg-[#0c1425] text-white shadow-2xl my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5 text-white fill-white/80" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black leading-tight">
                7-Day Login Streak
              </h3>
              <p className="text-[11px] font-semibold text-amber-50/90">
                Daily check-in karein &amp; Day 7 MEGA Chest jeetein!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Daily Streak Calendar"
            className="w-8 h-8 rounded-full bg-black/20 hover:bg-black/35 flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Streak Stats Strip */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="text-[10px] font-bold uppercase text-slate-400">Current</div>
              <div className="text-lg font-black font-mono text-amber-400">
                {status.activeCompletedDays}/7
              </div>
            </div>
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="text-[10px] font-bold uppercase text-slate-400">Total Days</div>
              <div className="text-lg font-black font-mono text-emerald-400">
                {streakState.totalClaimedDays}
              </div>
            </div>
            <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800">
              <div className="text-[10px] font-bold uppercase text-slate-400">Today</div>
              <div className="text-xs font-black text-sky-300 mt-1 flex items-center justify-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{status.claimedToday ? 'Claimed' : 'Ready!'}</span>
              </div>
            </div>
          </div>

          {/* 7-Day Reward Grid */}
          <div className="grid grid-cols-4 sm:grid-cols-4 gap-2.5">
            {STREAK_REWARDS.map((item) => {
              const isCompleted = item.day <= status.activeCompletedDays;
              const isToday = !status.claimedToday && item.day === status.nextDay;
              const isDay7 = item.day === 7;
              return (
                <div
                  key={item.day}
                  className={`relative rounded-2xl p-2.5 border text-center transition-all flex flex-col items-center justify-between gap-1.5 ${
                    isDay7 ? 'col-span-2 sm:col-span-2 flex-row px-4 text-left' : ''
                  } ${
                    isCompleted
                      ? 'bg-emerald-950/60 border-emerald-400/60 text-emerald-100'
                      : isToday
                      ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_20px_-4px_rgba(250,204,21,0.55)] ring-1 ring-amber-300/60'
                      : 'bg-slate-900/75 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className={isDay7 ? 'space-y-0.5' : 'space-y-0.5'}>
                    <div className="text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 text-slate-300">
                      {isDay7 && <Crown className="w-3.5 h-3.5 text-amber-300" />}
                      <span>{item.label}</span>
                    </div>
                    {item.bonusTag && (
                      <div className="text-[9px] font-extrabold text-amber-300 uppercase">
                        {item.bonusTag}
                      </div>
                    )}
                  </div>

                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isCompleted
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : isToday
                        ? 'bg-amber-400/30 text-amber-300'
                        : 'bg-slate-800 text-amber-400'
                    }`}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : isDay7 ? (
                      <Gift className="w-5 h-5" />
                    ) : (
                      <Coins className="w-4 h-4" />
                    )}
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-xs font-black font-mono text-amber-300">
                      +{item.coins}
                    </div>
                    <div className="text-[10px] font-bold text-sky-300">
                      +{item.xp} XP
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {justClaimedDay && (
            <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-200 text-xs font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>
                Day {justClaimedDay} reward claimed! +{rewardForToday.coins} Gold Coins &amp; +{rewardForToday.xp} XP added.
              </span>
            </div>
          )}

          {/* Claim Button */}
          <button
            type="button"
            disabled={status.claimedToday}
            onClick={handleClaim}
            className={`w-full min-h-[48px] rounded-2xl text-sm font-black tracking-wide transition-all flex items-center justify-center gap-2 ${
              status.claimedToday
                ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
                : 'rgn-join-premium'
            }`}
          >
            <span className="relative z-10 inline-flex items-center gap-2">
              {status.claimedToday ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Aaj Ka Reward Claimed — Kal Wapas Aayein!</span>
                </>
              ) : (
                <>
                  <Gift className="w-4 h-4" />
                  <span>
                    {isPlayerLoggedIn
                      ? `Claim Day ${status.nextDay} (+${rewardForToday.coins} Coins)`
                      : 'Sign In to Claim Daily Streak Bonus'}
                  </span>
                </>
              )}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
