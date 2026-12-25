import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Coins,
  Gift,
  Lock,
  MessageCircle,
  Mic,
  Sparkles,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { FirestoreService } from '../services/firestoreService';
import { ServerUserRecord, UserProfile } from '../types';
import { soundEngine } from '../utils/sound';

interface FamilyGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  user?: UserProfile;
  coinsBalance?: number;
  onApplyServerUser?: (srvUser: ServerUserRecord) => void;
  onNotify?: (
    title: string,
    message: string,
    type?: 'reward' | 'security' | 'social'
  ) => void;
  onOpenAuth?: () => void;
  onOpenGiftSheet?: () => void;
  onOpenVoiceRoom?: () => void;
  onOpenArena?: () => void;
}

interface DailyTaskDef {
  id: string;
  label: string;
  subtitle: string;
  activeness: number;
  points: number;
  coins: number;
  action?: 'gift' | 'voice' | 'arena';
}

interface ChestDef {
  id: string;
  threshold: number;
  label: string;
  coins: number;
  points: number;
  tone: string;
}

const DAILY_TASKS: DailyTaskDef[] = [
  {
    id: 'checkin',
    label: 'Daily Family Check-in',
    subtitle: 'Tap Claim to mark attendance today',
    activeness: 20,
    points: 60,
    coins: 25,
  },
  {
    id: 'gift_task',
    label: 'Send a Family Gift',
    subtitle: 'Light up the Gift Wall or Stage',
    activeness: 30,
    points: 100,
    coins: 40,
    action: 'gift',
  },
  {
    id: 'voice_task',
    label: 'Visit Family Voice Room',
    subtitle: 'Drop in for live party vibes',
    activeness: 25,
    points: 80,
    coins: 30,
    action: 'voice',
  },
  {
    id: 'arena_task',
    label: 'Play 1 Arena Match',
    subtitle: 'Complete any mini-game round',
    activeness: 25,
    points: 90,
    coins: 35,
    action: 'arena',
  },
];

const DAILY_CHESTS: ChestDef[] = [
  { id: 'chest_20', threshold: 20, label: 'Bronze Chest', coins: 50, points: 40, tone: 'from-sky-400 to-blue-600' },
  { id: 'chest_60', threshold: 60, label: 'Silver Chest', coins: 120, points: 100, tone: 'from-amber-400 to-orange-500' },
  { id: 'chest_100', threshold: 100, label: 'Royal Chest', coins: 250, points: 200, tone: 'from-fuchsia-400 to-amber-400' },
];

const STORE_ITEMS = [
  { id: 'gold_120', name: '120 Gold', costPoints: 200, coins: 120 },
  { id: 'gold_300', name: '300 Gold', costPoints: 500, coins: 300 },
  { id: 'gold_600', name: '600 Gold', costPoints: 1000, coins: 600 },
];

const GASHAPON_PRIZES = [
  { label: 'RGN Star (+25 Gold · +15 Charm)', coins: 25, charm: 15, points: 50, activeness: 10 },
  { label: 'Fireworks Bonus (+40 Gold)', coins: 40, charm: 10, points: 60, activeness: 10 },
  { label: 'Noble Spark (+15 Gold · +25 Charm)', coins: 15, charm: 25, points: 70, activeness: 15 },
  { label: 'Lucky Jackpot (+80 Gold · +30 Charm)', coins: 80, charm: 30, points: 100, activeness: 15 },
];

const FAQS = [
  {
    q: '1. Family Activeness and Family Level',
    a: 'Complete daily family tasks, spin the free Gashapon, and visit voice rooms to raise Daily Activeness. Reaching 20 / 60 / 100 unlocks bonus chests every single day.',
  },
  {
    q: '2. What do Family Points do?',
    a: 'Family Points earned from tasks, chests, and daily spins can be redeemed inside the Family Store for real Gold Coin bundles saved straight to your wallet.',
  },
  {
    q: '3. When do daily tasks and chests reset?',
    a: 'Every day at 00:00 UTC a fresh daily state begins automatically. Claim all unlocked chests before midnight so you never miss free Gold!',
  },
];

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export const FamilyGuideModal: React.FC<FamilyGuideModalProps> = ({
  isOpen,
  onClose,
  user,
  coinsBalance = 0,
  onApplyServerUser,
  onNotify,
  onOpenAuth,
  onOpenGiftSheet,
  onOpenVoiceRoom,
  onOpenArena,
}) => {
  const dateKey = getTodayKey();
  const isCloudSignedIn = Boolean(auth.currentUser?.emailVerified && user?.id && auth.currentUser.uid === user.id);

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [activeness, setActiveness] = useState(0);
  const [spinsUsed, setSpinsUsed] = useState(0);
  const [familyPoints, setFamilyPoints] = useState(0);
  const [completedTasks, setCompletedTasks] = useState<string[]>([]);
  const [claimedChests, setClaimedChests] = useState<string[]>([]);
  const [gashaponMsg, setGashaponMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (!isCloudSignedIn || !user?.id) {
      setActiveness(0);
      setSpinsUsed(0);
      setFamilyPoints(0);
      setCompletedTasks([]);
      setClaimedChests([]);
      setGashaponMsg(null);
      return;
    }
    let alive = true;
    setLoading(true);
    FirestoreService.getFamilyDailyState(user.id, dateKey)
      .then((st) => {
        if (!alive) return;
        setActiveness(st.activeness);
        setSpinsUsed(st.spinsUsed);
        setFamilyPoints(st.familyPoints);
        setCompletedTasks(st.completedTasks);
        setClaimedChests(st.claimedChests);
        if (st.lastPrize) setGashaponMsg(`Last Win Today: ${st.lastPrize}`);
      })
      .catch(() => {
        if (alive) setErrorMsg('Unable to load today’s Family Club progress.');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [isOpen, isCloudSignedIn, user?.id, dateKey]);

  if (!isOpen) return null;

  const pushUserUpdate = (res: {
    coinsBalanceAfter?: number;
    charmPointsAfter?: number;
    activenessAfter?: number;
  }) => {
    if (!user || !onApplyServerUser) return;
    if (res.coinsBalanceAfter === undefined && res.charmPointsAfter === undefined) return;
    onApplyServerUser({
      uid: user.id,
      shortUserId: user.shortUserId,
      fixedRoomId: user.fixedRoomId || '0001',
      fixedGamingId: user.fixedGamingId || 'GM0001',
      username: user.username,
      name: user.name,
      email: user.email || '',
      avatarUrl: user.avatarUrl,
      avatarFrame: user.avatarFrame,
      equippedSkin: user.equippedSkin,
      freeFireUid: user.freeFireUid,
      pubgBgmiId: user.pubgBgmiId,
      wePlayId: user.wePlayId,
      payoutUpiId: user.payoutUpiId,
      role: user.role === 'admin' ? 'admin' : 'user',
      tier: user.tier,
      membershipTier: user.membershipTier,
      kycStatus: user.kycStatus,
      approvalStatus: user.approvalStatus || 'approved',
      coinsBalance: res.coinsBalanceAfter ?? coinsBalance,
      xp: user.xp,
      level: user.level,
      charmPoints: res.charmPointsAfter ?? user.charmPoints,
      activeness: res.activenessAfter ?? activeness,
      gamesPlayed: user.gamesPlayed || 0,
      gamesWon: user.gamesWon || 0,
      winStreak: user.winStreak || 0,
      joinedDate: user.joinedDate,
      lastActiveAt: new Date().toISOString(),
      lastModuleUsed: 'Family Club',
      totalActionsCount: 1,
      privacyPrefs: user.privacyPrefs || {
        showCity: true,
        showBio: true,
        showRoomId: true,
        showGamingStats: true,
      },
    });
  };

  const fireConfetti = () => {
    try {
      confetti({ particleCount: 45, spread: 65, origin: { y: 0.65 } });
    } catch {
      // ignore
    }
  };

  const requireCloudLogin = (): boolean => {
    if (isCloudSignedIn && user?.id) return true;
    setErrorMsg('Please sign in with Google first to save rewards & unlock daily spins.');
    onOpenAuth?.();
    return false;
  };

  const handleSpinGashapon = async () => {
    if (spinning || busyId) return;
    if (!requireCloudLogin() || !user) return;
    if (spinsUsed >= 1) {
      setGashaponMsg('Free daily spin already claimed today! Come back tomorrow.');
      return;
    }
    setErrorMsg(null);
    setSpinning(true);
    setBusyId('spin');
    soundEngine.playClick();
    const picked = GASHAPON_PRIZES[Math.floor(Math.random() * GASHAPON_PRIZES.length)];
    await new Promise((r) => setTimeout(r, 850));

    const nextActiveness = Math.min(100, activeness + picked.activeness);
    const nextPoints = familyPoints + picked.points;
    const nextSpins = spinsUsed + 1;
    try {
      const res = await FirestoreService.saveFamilyStateWithReward({
        uid: user.id,
        dateKey,
        nextState: {
          activeness: nextActiveness,
          spinsUsed: nextSpins,
          familyPoints: nextPoints,
          completedTasks,
          claimedChests,
          lastPrize: picked.label,
        },
        coinsDelta: picked.coins,
        charmDelta: picked.charm,
        xpDelta: 25,
        summary: `Family Gashapon Spin won ${picked.label}`,
      });
      setActiveness(nextActiveness);
      setFamilyPoints(nextPoints);
      setSpinsUsed(nextSpins);
      setGashaponMsg(`Daily Twist Won: ${picked.label}`);
      pushUserUpdate(res);
      soundEngine.playCashSound();
      fireConfetti();
      onNotify?.('Family Spin Reward!', picked.label, 'reward');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save spin reward.');
    } finally {
      setSpinning(false);
      setBusyId(null);
    }
  };

  const handleClaimTask = async (task: DailyTaskDef) => {
    if (busyId || completedTasks.includes(task.id)) return;
    if (!requireCloudLogin() || !user) return;
    setErrorMsg(null);
    setBusyId(task.id);
    const nextTasks = [...completedTasks, task.id];
    const nextActiveness = Math.min(100, activeness + task.activeness);
    const nextPoints = familyPoints + task.points;
    try {
      const res = await FirestoreService.saveFamilyStateWithReward({
        uid: user.id,
        dateKey,
        nextState: {
          activeness: nextActiveness,
          spinsUsed,
          familyPoints: nextPoints,
          completedTasks: nextTasks,
          claimedChests,
          lastPrize: gashaponMsg || undefined,
        },
        coinsDelta: task.coins,
        charmDelta: 5,
        xpDelta: 20,
        summary: `Completed Family Task: ${task.label} (+${task.coins} Gold, +${task.points} pts)`,
      });
      setCompletedTasks(nextTasks);
      setActiveness(nextActiveness);
      setFamilyPoints(nextPoints);
      pushUserUpdate(res);
      soundEngine.playChime();
      onNotify?.('Task Reward Claimed!', `+${task.coins} Gold · +${task.points} Family pts`, 'reward');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not claim task reward.');
    } finally {
      setBusyId(null);
    }
  };

  const handleClaimChest = async (chest: ChestDef) => {
    if (busyId || claimedChests.includes(chest.id) || activeness < chest.threshold) return;
    if (!requireCloudLogin() || !user) return;
    setErrorMsg(null);
    setBusyId(chest.id);
    const nextChests = [...claimedChests, chest.id];
    const nextPoints = familyPoints + chest.points;
    try {
      const res = await FirestoreService.saveFamilyStateWithReward({
        uid: user.id,
        dateKey,
        nextState: {
          activeness,
          spinsUsed,
          familyPoints: nextPoints,
          completedTasks,
          claimedChests: nextChests,
          lastPrize: gashaponMsg || undefined,
        },
        coinsDelta: chest.coins,
        charmDelta: 15,
        xpDelta: 40,
        summary: `Opened ${chest.label} (+${chest.coins} Gold, +${chest.points} pts)`,
      });
      setClaimedChests(nextChests);
      setFamilyPoints(nextPoints);
      pushUserUpdate(res);
      soundEngine.playCashSound();
      fireConfetti();
      onNotify?.(`${chest.label} Opened!`, `+${chest.coins} Gold & +${chest.points} Family pts added!`, 'reward');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open chest.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRedeemStore = async (item: (typeof STORE_ITEMS)[number]) => {
    if (busyId) return;
    if (!requireCloudLogin() || !user) return;
    if (familyPoints < item.costPoints) {
      setErrorMsg(`Need ${item.costPoints} Family pts to redeem ${item.name} (You have ${familyPoints} pts).`);
      return;
    }
    setErrorMsg(null);
    setBusyId(item.id);
    const nextPoints = familyPoints - item.costPoints;
    try {
      const res = await FirestoreService.saveFamilyStateWithReward({
        uid: user.id,
        dateKey,
        nextState: {
          activeness,
          spinsUsed,
          familyPoints: nextPoints,
          completedTasks,
          claimedChests,
          lastPrize: gashaponMsg || undefined,
        },
        coinsDelta: item.coins,
        summary: `Family Store redeemed ${item.name} for ${item.costPoints} pts`,
      });
      setFamilyPoints(nextPoints);
      pushUserUpdate(res);
      soundEngine.playCashSound();
      fireConfetti();
      onNotify?.('Family Store Redeemed!', `+${item.coins} Gold added to your wallet.`, 'reward');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Store redemption failed.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-gradient-to-b from-[#3b2f8c] via-[#4c38a8] to-[#2e236c] text-white overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Family Club"
    >
      {/* Top Bar */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center justify-between gap-3 bg-[#352980]/95 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-black leading-tight">Family Club</h2>
            <p className="text-[10px] text-amber-200 font-bold">Daily Tasks · Chests · Free Spin</p>
          </div>
        </div>
        <div className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-xs font-black text-amber-200 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{familyPoints} pts</span>
        </div>
      </div>

      <div className="max-w-lg mx-auto px-4 pb-10 pt-4 space-y-5">
        {/* Hero Banner */}
        <div className="rounded-3xl bg-gradient-to-br from-amber-300 via-sky-300 to-indigo-400 p-5 text-center text-slate-950 shadow-xl relative overflow-hidden">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/85 text-xs font-black mb-2">
            <Users className="w-3.5 h-3.5 text-indigo-600" />
            <span>RGN Family Club · {dateKey}</span>
          </div>
          <h3 className="text-2xl font-black tracking-tight text-white drop-shadow-sm">
            Earn Daily Gold &amp; Rewards
          </h3>
          <p className="text-xs font-bold text-indigo-950/90 mt-1">
            Spin once free every day, complete tasks &amp; unlock all 3 chests!
          </p>
        </div>

        {/* Cloud Sign-In Empty State Prompt */}
        {!isCloudSignedIn && (
          <div className="rounded-2xl bg-slate-950/60 border border-amber-300/40 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-black text-amber-200">Sign in to save daily rewards</div>
              <p className="text-[11px] text-white/80">
                Use &quot;Continue with Google&quot; so your Family Points, chests &amp; Gold stay saved forever free.
              </p>
            </div>
            {onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs shrink-0 hover:bg-amber-300"
              >
                Sign In
              </button>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl bg-rose-500/20 border border-rose-400/50 px-3.5 py-2.5 text-xs font-bold text-rose-100">
            {errorMsg}
          </div>
        )}

        {loading && (
          <div className="text-center text-xs text-white/75 py-2">Loading today&apos;s progress...</div>
        )}

        {/* SECTION: DAILY GASHAPON SPIN */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-amber-200">✦ Free Daily Gashapon ✦</h4>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
              {spinsUsed}/1 Used
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-[#272059] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              <span>RGN Star (+25g)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#272059] flex items-center gap-2">
              <Trophy className="w-4 h-4 text-yellow-300 shrink-0" />
              <span>Noble Spark (+15g)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#272059] flex items-center gap-2">
              <Gift className="w-4 h-4 text-pink-300 shrink-0" />
              <span>Fireworks (+40g)</span>
            </div>
            <div className="p-2.5 rounded-xl bg-[#272059] flex items-center gap-2">
              <Coins className="w-4 h-4 text-emerald-300 shrink-0" />
              <span>Jackpot (+80g)</span>
            </div>
          </div>
          {gashaponMsg && (
            <div className="p-2.5 rounded-xl bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 text-center">
              {gashaponMsg}
            </div>
          )}
          <button
            type="button"
            disabled={spinning || busyId !== null || spinsUsed >= 1}
            onClick={() => void handleSpinGashapon()}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-teal-500 disabled:opacity-55 text-slate-950 font-black text-xs shadow hover:brightness-105 transition"
          >
            {spinning
              ? 'Spinning Capsule...'
              : spinsUsed >= 1
                ? 'Claimed Today — Come Back Tomorrow'
                : 'Spin Free Daily Twist'}
          </button>
        </section>

        {/* SECTION: ACTIVENESS & 3-TIER CHESTS */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-black">
            <span className="text-amber-200">✦ Family Chests ✦</span>
            <span className="font-mono text-white">{activeness}/100 Activeness</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-950/50 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-400 via-amber-300 to-emerald-400 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, activeness)}%` }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            {DAILY_CHESTS.map((c) => {
              const claimed = claimedChests.includes(c.id);
              const unlocked = activeness >= c.threshold && !claimed;
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={!unlocked || busyId !== null}
                  onClick={() => void handleClaimChest(c)}
                  className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border transition ${
                    claimed
                      ? 'bg-emerald-500/20 border-emerald-400/50 opacity-85'
                      : unlocked
                        ? 'bg-amber-400/20 border-amber-300 shadow-lg hover:scale-[1.03]'
                        : 'bg-[#272059] border-white/10 opacity-75'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${c.tone} flex items-center justify-center shadow`}
                  >
                    {claimed ? (
                      <CheckCircle2 className="w-5 h-5 text-white" />
                    ) : unlocked ? (
                      <Gift className="w-5 h-5 text-white animate-bounce" />
                    ) : (
                      <Lock className="w-4 h-4 text-white/80" />
                    )}
                  </div>
                  <span className="text-[10px] font-bold leading-tight">{c.label}</span>
                  <span className="text-[10px] font-mono text-amber-300">+{c.coins}g</span>
                  <span className="text-[9px] font-bold text-white/75">
                    {claimed ? 'Claimed' : unlocked ? 'Tap Claim!' : `${c.threshold} Act.`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* SECTION: INTERACTIVE DAILY FAMILY TASKS */}
        <section className="rounded-2xl bg-white text-slate-900 p-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black">◆ Daily Family Tasks</h4>
            <span className="text-[10px] font-bold text-slate-500">Reset 00:00 UTC</span>
          </div>
          <div className="space-y-2.5">
            {DAILY_TASKS.map((task) => {
              const done = completedTasks.includes(task.id);
              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-2 bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{task.label}</div>
                    <div className="text-[10px] text-slate-500">{task.subtitle}</div>
                    <div className="text-[10px] font-bold text-indigo-600 mt-0.5">
                      +{task.activeness} Act. · +{task.points} pts · +{task.coins}g
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!done && task.action && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          if (task.action === 'gift') onOpenGiftSheet?.();
                          else if (task.action === 'voice') onOpenVoiceRoom?.();
                          else if (task.action === 'arena') onOpenArena?.();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-[10px] font-black text-slate-700"
                      >
                        Go
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={done || busyId !== null}
                      onClick={() => void handleClaimTask(task)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black ${
                        done
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-sky-500 hover:bg-sky-400 text-white'
                      }`}
                    >
                      {done ? 'Done' : busyId === task.id ? '...' : 'Claim'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* SECTION: INTERACTIVE FAMILY STORE */}
        <section className="rounded-2xl bg-white text-slate-900 p-4 space-y-3 shadow-lg">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-black">◆ Family Points Store</h4>
            <span className="text-[11px] font-black text-amber-600">{familyPoints} pts available</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
            {STORE_ITEMS.map((s) => {
              const canRedeem = familyPoints >= s.costPoints;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!canRedeem || busyId !== null}
                  onClick={() => void handleRedeemStore(s)}
                  className={`rounded-xl border p-2.5 transition ${
                    canRedeem
                      ? 'bg-amber-50 border-amber-400 hover:bg-amber-100'
                      : 'bg-slate-50 border-slate-200 opacity-65'
                  }`}
                >
                  <Coins className="w-5 h-5 text-amber-500 mx-auto mb-1" />
                  <div className="font-extrabold">{s.name}</div>
                  <div className="text-[10px] text-slate-500">{s.costPoints} pts</div>
                  <div className="text-[9px] font-black mt-1 text-indigo-600">
                    {canRedeem ? 'Redeem' : 'Need pts'}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* SECTION: FAMILY GAMEPLAY LINKS */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-2.5">
          <h4 className="text-center text-sm font-black text-amber-200">✦ Family Gameplay ✦</h4>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenVoiceRoom?.();
            }}
            className="w-full rounded-2xl bg-[#272059] hover:bg-[#322970] p-3 flex items-center gap-3 text-left transition"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-500/30 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4 text-rose-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Family Voice Room</div>
              <div className="text-[11px] text-white/75">Join live seats &amp; send flying gifts</div>
            </div>
          </button>
          <div className="rounded-2xl bg-gradient-to-r from-rose-600/80 to-indigo-700/80 p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/25 flex items-center justify-center shrink-0">
              <Swords className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Family War &amp; Squad Chat</div>
              <div className="text-[11px] text-white/85">Climb leaderboards with daily team tasks</div>
            </div>
          </div>
          <div className="rounded-2xl bg-[#272059] p-3 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/30 flex items-center justify-center shrink-0">
              <MessageCircle className="w-4 h-4 text-sky-300" />
            </div>
            <div>
              <div className="text-xs font-extrabold">Gift Wall Milestones</div>
              <div className="text-[11px] text-white/75">Every gift adds Charm &amp; Family Activeness</div>
            </div>
          </div>
        </section>

        {/* SECTION: FAQ */}
        <section className="rounded-3xl bg-white/10 border border-white/15 p-4 space-y-2">
          <h4 className="text-center text-sm font-black text-amber-200 mb-2">✦ FAQ ✦</h4>
          {FAQS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div key={item.q} className="rounded-xl bg-[#272059] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left text-xs font-bold"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
                  />
                </button>
                {expanded && (
                  <div className="px-3.5 pb-3 text-[11px] text-white/80 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
};
