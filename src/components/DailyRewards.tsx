import React, { useState, useRef, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertCircle,
  CheckCircle,
  Coins,
  Flame,
  Gift,
  Heart,
  ListChecks,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { SupportedLanguage, UserProfile } from '../types';
import { translations } from '../utils/i18n';
import { LiveApi } from '../lib/realtimeClient';
import { soundEngine } from '../utils/sound';

export interface DailyGamingTask {
  id: string;
  title: string;
  description: string;
  activenessGain: number;
  coins: number;
  xp: number;
  charmPoints: number;
}

const DAILY_GAMING_TASKS: DailyGamingTask[] = [
  {
    id: 'task_daily_checkin',
    title: 'Daily Arena Sign-In',
    description: 'Check in with your PLAYERRK ID for today’s login activity.',
    activenessGain: 20,
    coins: 40,
    xp: 40,
    charmPoints: 10,
  },
  {
    id: 'task_voice_party',
    title: '3D Voice Room Hangout',
    description: 'Step into your Fixed Digit Room or join a live party stage.',
    activenessGain: 20,
    coins: 60,
    xp: 50,
    charmPoints: 15,
  },
  {
    id: 'task_arena_match',
    title: 'Party Arena Match',
    description: 'Play Connect-4, Ludo Sprint, Trivia, or Reflex duel.',
    activenessGain: 25,
    coins: 80,
    xp: 80,
    charmPoints: 20,
  },
  {
    id: 'task_social_moment',
    title: 'Share Moment or Gift',
    description: 'Post a highlight in Moments or send a virtual stage gift.',
    activenessGain: 20,
    coins: 50,
    xp: 45,
    charmPoints: 20,
  },
  {
    id: 'task_squad_invite',
    title: 'Squad / Guild Co-Op',
    description: 'Team up with a guildmate or share your dual invite link.',
    activenessGain: 25,
    coins: 100,
    xp: 90,
    charmPoints: 25,
  },
];

const ACTIVENESS_CHESTS = [
  { threshold: 25, label: 'Bronze Chest', coins: 60, xp: 40, charms: 15 },
  { threshold: 50, label: 'Silver Chest', coins: 120, xp: 80, charms: 30 },
  { threshold: 75, label: 'Gold Chest', coins: 200, xp: 140, charms: 50 },
  { threshold: 100, label: 'Royal Chest', coins: 350, xp: 240, charms: 90 },
];

interface DailyRewardsProps {
  user: UserProfile;
  language: SupportedLanguage;
  onClaimReward: (
    reward: { coins: number; xp: number; charms: number },
    isStreak: boolean,
    spinProof?: { spinId: string }
  ) => void;
  onCompleteTask?: (task: DailyGamingTask) => void;
  onClaimActivenessChest?: (
    threshold: number,
    reward: { coins: number; xp: number; charms: number }
  ) => void;
}

const STREAK_SCHEDULE = [
  { day: 1, coins: 75, xp: 50, charms: 10 },
  { day: 2, coins: 125, xp: 80, charms: 15 },
  { day: 3, coins: 175, xp: 110, charms: 20 },
  { day: 4, coins: 250, xp: 150, charms: 30 },
  { day: 5, coins: 350, xp: 200, charms: 40 },
  { day: 6, coins: 450, xp: 260, charms: 50 },
  { day: 7, coins: 600, xp: 350, charms: 60 },
];

// Matches server.ts WHEEL_PRIZES order 1:1
const WHEEL_SLICES = [
  { label: '100 🪙', coins: 100, color: '#10B981' },
  { label: '200 🪙', coins: 200, color: '#0F172A' },
  { label: '75 🪙', coins: 75, color: '#059669' },
  { label: '350 🪙', coins: 350, color: '#2563EB' },
  { label: '150 🪙', coins: 150, color: '#D97706' },
  { label: '250 🪙', coins: 250, color: '#7C3AED' },
  { label: '500 🪙', coins: 500, color: '#E11D48' },
  { label: '125 🪙', coins: 125, color: '#0284C7' },
];

export const DailyRewards: React.FC<DailyRewardsProps> = ({
  user,
  language,
  onClaimReward,
  onCompleteTask,
  onClaimActivenessChest,
}) => {
  const t = translations[language];
  const [streakClaimed, setStreakClaimed] = useState(false);
  const [isSpinning, setIsSpinning] = useState(false);
  const [spinClaimed, setSpinClaimed] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [spinStatus, setSpinStatus] = useState<string | null>(null);
  const [spinError, setSpinError] = useState<string | null>(null);
  const [taskFeedback, setTaskFeedback] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activeness = Math.min(100, Math.max(0, user.activeness ?? 15));
  const completedTaskIds = user.completedTaskIds || [];
  const claimedChests = user.claimedActivenessChests || [];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const numSlices = WHEEL_SLICES.length;
    const sliceAngle = (2 * Math.PI) / numSlices;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = centerX - 12;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    WHEEL_SLICES.forEach((slice, i) => {
      const startAngle = i * sliceAngle;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = slice.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(startAngle + sliceAngle / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px Plus Jakarta Sans, sans-serif';
      ctx.fillText(slice.label, radius - 18, 5);
      ctx.restore();
    });

    ctx.beginPath();
    ctx.arc(centerX, centerY, 24, 0, 2 * Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 8, 0, 2 * Math.PI);
    ctx.fillStyle = '#10B981';
    ctx.fill();
  }, []);

  const currentDayReward = STREAK_SCHEDULE[Math.max(0, Math.min(6, user.streakDays - 1))];

  const handleClaimStreak = () => {
    if (streakClaimed) return;
    setStreakClaimed(true);
    if (user.streakDays >= 7) {
      soundEngine.playMilestoneAchieved();
    } else {
      soundEngine.playCashSound();
    }
    try {
      confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
    } catch {
      // silent
    }
    onClaimReward(
      {
        coins: currentDayReward.coins,
        xp: currentDayReward.xp,
        charms: currentDayReward.charms,
      },
      true
    );
  };

  const handleSpinWheel = async () => {
    if (isSpinning || spinClaimed) return;
    setSpinError(null);
    setSpinStatus(null);
    setIsSpinning(true);

    try {
      const result = await LiveApi.spinWheelServer({
        userId: user.id,
        userName: user.name,
      });

      const winningIndex = result.prizeIndex;
      const sliceAngleDegrees = 360 / WHEEL_SLICES.length;
      const targetAngle = 360 * 5 + (360 - winningIndex * sliceAngleDegrees - sliceAngleDegrees / 2);
      setRotation(targetAngle);

      setTimeout(() => {
        setIsSpinning(false);
        setSpinClaimed(true);
        setSpinStatus(
          `Server Verified Spin #${result.spinId}: +${result.rewardCoins} Coins · +${result.rewardXp} XP · +${result.rewardCharms} Charms`
        );
        soundEngine.playCashSound();
        try {
          confetti({ particleCount: 75, spread: 80, origin: { y: 0.6 } });
        } catch {
          // silent
        }
        onClaimReward(
          {
            coins: result.rewardCoins,
            xp: result.rewardXp,
            charms: result.rewardCharms,
          },
          false,
          { spinId: result.spinId }
        );
      }, 4100);
    } catch (err) {
      setIsSpinning(false);
      const msg = err instanceof Error ? err.message : 'Unable to reach spin server.';
      setSpinError(msg);
      if (msg.toLowerCase().includes('24 hours')) {
        setSpinClaimed(true);
      }
    }
  };

  return (
    <div className="space-y-5 overflow-x-hidden">
      {/* Unified Page Hero Header */}
      <div className="iois-hero-bar">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-white truncate">
                Daily Spin Wheel, 7-Day Streak &amp; Activeness Chests
              </h2>
              <p className="text-xs text-slate-300 mt-0.5 break-words">
                Complete gaming tasks to reach 100 Activeness, keep your login streak alive, and spin the server-verified prize wheel.
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-slate-800/90 border border-violet-500/40 text-xs font-mono font-extrabold text-violet-300 self-start sm:self-auto shrink-0 tabular-nums">
            Activeness: {activeness} / 100
          </div>
        </div>
      </div>

      {/* Daily Gaming Tasks & 0-100 Activeness Chests */}
      <div className="iois-card p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 flex items-center justify-center shrink-0">
              <ListChecks className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                Gaming Tasks &amp; Daily Activeness Chests
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete daily tasks to unlock all 4 milestone chests.
              </p>
            </div>
          </div>
        </div>

        {/* 0-100 Activeness Progress + 4 Claimable Chests */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
          <div className="h-3 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-violet-500 to-amber-500 transition-all duration-500"
              style={{ width: `${activeness}%` }}
            />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {ACTIVENESS_CHESTS.map((chest) => {
              const reached = activeness >= chest.threshold;
              const claimed = claimedChests.includes(chest.threshold);
              return (
                <button
                  key={chest.threshold}
                  type="button"
                  disabled={!reached || claimed}
                  onClick={() => {
                    if (!reached || claimed) return;
                    if (onClaimActivenessChest) {
                      onClaimActivenessChest(chest.threshold, {
                        coins: chest.coins,
                        xp: chest.xp,
                        charms: chest.charms,
                      });
                    } else {
                      onClaimReward(
                        { coins: chest.coins, xp: chest.xp, charms: chest.charms },
                        false
                      );
                    }
                    soundEngine.playMilestoneAchieved();
                    try {
                      confetti({ particleCount: 55, spread: 60, origin: { y: 0.65 } });
                    } catch {
                      // silent
                    }
                    setTaskFeedback(
                      `Opened ${chest.label} (${chest.threshold} Activeness): +${chest.coins} Coins, +${chest.xp} XP, +${chest.charms} Charms!`
                    );
                  }}
                  className={`p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2 ${
                    claimed
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                      : reached
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/50 shadow-xs cursor-pointer'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 opacity-70 cursor-not-allowed'
                  }`}
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      <Gift className="w-3.5 h-3.5 text-amber-500" />
                      <span>{chest.label}</span>
                    </div>
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {chest.threshold} Act · +{chest.coins}🪙 +{chest.xp}XP
                    </div>
                  </div>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-700 text-white shrink-0">
                    {claimed ? 'Opened' : reached ? 'Claim' : `${chest.threshold}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {taskFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{taskFeedback}</span>
          </div>
        )}

        {/* Interactive Gaming Task Rows */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {DAILY_GAMING_TASKS.map((task) => {
            const done = completedTaskIds.includes(task.id);
            return (
              <div
                key={task.id}
                className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                  done
                    ? 'bg-emerald-50/40 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                    : 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    {done && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    <span className="truncate">{task.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{task.description}</p>
                  <div className="flex flex-wrap gap-2 mt-1.5 text-[10px] font-mono font-bold">
                    <span className="text-violet-700 dark:text-violet-300">+{task.activenessGain} Activeness</span>
                    <span className="text-amber-700 dark:text-amber-300">+{task.coins} Coins</span>
                    <span className="text-emerald-700 dark:text-emerald-300">+{task.xp} XP</span>
                    <span className="text-rose-600 dark:text-rose-300">+{task.charmPoints} ♥</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={done}
                  onClick={() => {
                    if (done) return;
                    if (onCompleteTask) {
                      onCompleteTask(task);
                    } else {
                      onClaimReward(
                        { coins: task.coins, xp: task.xp, charms: task.charmPoints },
                        false
                      );
                    }
                    soundEngine.playTaskComplete();
                    setTaskFeedback(
                      `Completed "${task.title}"! +${task.activenessGain} Activeness, +${task.coins} Coins & +${task.xp} XP.`
                    );
                  }}
                  className={`iois-btn shrink-0 ${
                    done
                      ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 cursor-default'
                      : 'bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 text-white'
                  }`}
                >
                  {done ? 'Done' : 'Claim Task'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* 7-Day Gaming Streak Section */}
      <div className="iois-card p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold shrink-0">
              <Flame className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                7-Day Player Login Streak
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Check in daily to level up faster with stacked Game Coins, XP, and Charm Points.
              </p>
            </div>
          </div>

          <button
            onClick={handleClaimStreak}
            disabled={streakClaimed}
            className="iois-btn self-start sm:self-auto shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white disabled:bg-slate-100 dark:disabled:bg-slate-800 disabled:text-slate-400"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {streakClaimed
                ? 'Claimed for Today'
                : `Claim Day ${user.streakDays} (+${currentDayReward.coins} Coins · +${currentDayReward.xp} XP)`}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          {STREAK_SCHEDULE.map((item) => {
            const isCompleted = item.day < user.streakDays;
            const isCurrent = item.day === user.streakDays;
            return (
              <div
                key={item.day}
                className={`rounded-xl p-3.5 border transition-all flex flex-col justify-between min-h-[112px] ${
                  isCurrent
                    ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
                    : isCompleted
                    ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-400'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Day {item.day}</span>
                  {isCompleted && <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />}
                  {isCurrent && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
                </div>

                <div className="my-2 space-y-0.5">
                  <div className="text-xs font-extrabold font-mono text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <Coins className="w-3 h-3" /> +{item.coins}
                  </div>
                  <div className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                    <Zap className="w-3 h-3" /> +{item.xp} XP
                  </div>
                  <div className="text-[11px] font-mono font-semibold text-rose-600 dark:text-rose-300 flex items-center gap-1">
                    <Heart className="w-3 h-3" /> +{item.charms}
                  </div>
                  {item.day === 7 && (
                    <span className="text-[10px] text-amber-700 dark:text-amber-300 font-bold uppercase tracking-wider block pt-0.5">
                      Mega Chest
                    </span>
                  )}
                </div>

                <div className="text-[10px] text-slate-400">
                  {isCompleted ? 'Unlocked' : isCurrent ? 'Active Today' : 'Upcoming'}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Server-Authoritative Cryptographic Lucky Spin Wheel */}
      <div className="iois-card p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 items-center">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider mb-1">
            <Trophy className="w-4 h-4" />
            <span>Server Cryptographic Fortune Wheel</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white mb-2">
            Spin &amp; Win Game Coins, XP &amp; Charms
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
            {t.navDaily}: Every spin result is picked securely on our game server with cryptographic RNG and credits Coins, Level XP, and Charm Points immediately.
          </p>

          <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Zero client randomness — 100% server-verified gaming prize draw</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>Jackpot slice: +500 Game Coins, +300 XP &amp; +100 Charms</span>
            </div>
          </div>

          {spinError && (
            <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{spinError}</span>
            </div>
          )}

          {spinStatus && (
            <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs font-semibold">
              {spinStatus}
            </div>
          )}

          <div className="mt-6">
            <button
              onClick={handleSpinWheel}
              disabled={isSpinning || spinClaimed}
              className="iois-btn w-full sm:w-auto px-6 py-2.5 bg-slate-900 dark:bg-emerald-600 hover:bg-emerald-600 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {isSpinning
                  ? 'Authorizing Server Spin...'
                  : spinClaimed
                  ? 'Spin Claimed (24h Cooldown)'
                  : 'Spin Server-Verified Wheel'}
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center relative py-2">
          <div className="w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[20px] border-t-rose-600 absolute top-1 z-20 drop-shadow-md" />
          <div
            className="transition-all"
            style={{
              transform: `rotate(${rotation}deg)`,
              transitionDuration: isSpinning ? '4000ms' : '0ms',
              transitionTimingFunction: 'cubic-bezier(0.15, 0.95, 0.25, 1)',
            }}
          >
            <canvas
              ref={canvasRef}
              width={280}
              height={280}
              className="rounded-full shadow-lg w-[220px] h-[220px] sm:w-[270px] sm:h-[270px] max-w-full aspect-square"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
