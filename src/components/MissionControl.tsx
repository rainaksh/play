import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Award,
  Check,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Heart,
  Mic,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { UserProfile } from '../types';
import { soundEngine } from '../utils/sound';

export type MissionCategory = 'arena' | 'voice' | 'prestige';
export type MissionMetricKey =
  | 'gamesWon'
  | 'gamesPlayed'
  | 'bestWinStreak'
  | 'xp'
  | 'charmPoints'
  | 'activeness';
export type MissionTierRank = 'Bronze' | 'Silver' | 'Gold';

export interface MissionTierSpec {
  id: string;
  tierIndex: 1 | 2 | 3;
  rank: MissionTierRank;
  objective: string;
  description: string;
  target: number;
  unitLabel: string;
  metric?: MissionMetricKey;
  coins: number;
  xp: number;
  charms: number;
  exclusiveTitle?: string;
  exclusiveFrameId?: string;
  exclusiveRewardLabel?: string;
}

export interface MissionTrackSpec {
  id: string;
  category: MissionCategory;
  title: string;
  subtitle: string;
  defaultMetric: MissionMetricKey;
  actionType: 'arena';
  actionTab?: 'tournaments' | 'connect4' | 'ludo' | 'tictactoe' | 'trivia' | 'reflex';
  actionLabel: string;
  tiers: MissionTierSpec[];
}

export interface MissionClaimPayload {
  missionId: string;
  trackId: string;
  trackTitle: string;
  tierTitle: string;
  rank: MissionTierRank;
  coins: number;
  xp: number;
  charms: number;
  exclusiveTitle?: string;
  exclusiveFrameId?: string;
  exclusiveRewardLabel?: string;
}

export function getMetricValueForUser(
  user: UserProfile,
  metric: MissionMetricKey
): number {
  switch (metric) {
    case 'gamesWon':
      return user.gamesWon || 0;
    case 'gamesPlayed':
      return user.gamesPlayed || 0;
    case 'bestWinStreak':
      return Math.max(user.bestWinStreak || 0, user.winStreak || 0);
    case 'xp':
      return user.xp || 0;
    case 'charmPoints':
      return user.charmPoints || 0;
    case 'activeness':
      return user.activeness || 0;
    default:
      return 0;
  }
}

export const MISSION_TRACKS: MissionTrackSpec[] = [
  {
    id: 'arena_champion',
    category: 'arena',
    title: 'Arena Champion',
    subtitle: 'Win multiplayer Connect-4, Ludo, Tic-Tac-Toe & Trivia matches',
    defaultMetric: 'gamesWon',
    actionType: 'arena',
    actionTab: 'connect4',
    actionLabel: 'Play Connect-4 Arena',
    tiers: [
      {
        id: 'arena_champion_t1',
        tierIndex: 1,
        rank: 'Bronze',
        objective: 'Win 3 Arena Matches',
        description: 'Claim 3 victories in any Arena multiplayer game mode.',
        target: 3,
        unitLabel: 'wins',
        coins: 250,
        xp: 180,
        charms: 35,
      },
      {
        id: 'arena_champion_t2',
        tierIndex: 2,
        rank: 'Silver',
        objective: 'Win 10 Arena Matches',
        description: 'Reach double-digit wins across Arena boards.',
        target: 10,
        unitLabel: 'wins',
        coins: 650,
        xp: 450,
        charms: 90,
        exclusiveTitle: 'Arena Strategist',
        exclusiveRewardLabel: 'Title: Arena Strategist',
      },
      {
        id: 'arena_champion_t3',
        tierIndex: 3,
        rank: 'Gold',
        objective: 'Win 25 Arena Matches',
        description: 'Establish elite dominance across the leaderboard.',
        target: 25,
        unitLabel: 'wins',
        coins: 1500,
        xp: 1100,
        charms: 220,
        exclusiveTitle: 'Grand Arena Tactician',
        exclusiveFrameId: 'frame_solar',
        exclusiveRewardLabel: 'Solar Gold Frame + Grand Tactician Title',
      },
    ],
  },
  {
    id: 'streak_mastery',
    category: 'arena',
    title: 'Unstoppable Streak',
    subtitle: 'Chain consecutive Arena wins without a loss',
    defaultMetric: 'bestWinStreak',
    actionType: 'arena',
    actionTab: 'ludo',
    actionLabel: 'Enter Ludo Rush',
    tiers: [
      {
        id: 'streak_mastery_t1',
        tierIndex: 1,
        rank: 'Bronze',
        objective: '2-Match Win Streak',
        description: 'Win 2 matches back-to-back in the Gaming Arena.',
        target: 2,
        unitLabel: 'streak',
        coins: 200,
        xp: 150,
        charms: 30,
      },
      {
        id: 'streak_mastery_t2',
        tierIndex: 2,
        rank: 'Silver',
        objective: '4-Match Win Streak',
        description: 'Maintain momentum through 4 straight Arena victories.',
        target: 4,
        unitLabel: 'streak',
        coins: 600,
        xp: 420,
        charms: 85,
        exclusiveTitle: 'Streak Hunter',
        exclusiveRewardLabel: 'Title: Streak Hunter',
      },
      {
        id: 'streak_mastery_t3',
        tierIndex: 3,
        rank: 'Gold',
        objective: '7-Match Win Streak',
        description: 'Achieve a legendary 7-game unbeaten run.',
        target: 7,
        unitLabel: 'streak',
        coins: 1400,
        xp: 1000,
        charms: 200,
        exclusiveTitle: 'Unbroken Champion',
        exclusiveRewardLabel: 'Title: Unbroken Champion',
      },
    ],
  },
  {
    id: 'reflex_contender',
    category: 'arena',
    title: 'Arena Contender',
    subtitle: 'Complete live scrims, Reflex Duels & Trivia rounds',
    defaultMetric: 'gamesPlayed',
    actionType: 'arena',
    actionTab: 'reflex',
    actionLabel: 'Launch Reflex Duel',
    tiers: [
      {
        id: 'reflex_contender_t1',
        tierIndex: 1,
        rank: 'Bronze',
        objective: 'Play 5 Matches',
        description: 'Complete 5 Arena matches or custom tournaments.',
        target: 5,
        unitLabel: 'matches',
        coins: 180,
        xp: 140,
        charms: 25,
      },
      {
        id: 'reflex_contender_t2',
        tierIndex: 2,
        rank: 'Silver',
        objective: 'Play 20 Matches',
        description: 'Stay active across Tic-Tac-Toe, Reflex, and Scrims.',
        target: 20,
        unitLabel: 'matches',
        coins: 550,
        xp: 400,
        charms: 75,
        exclusiveTitle: 'Combat Contender',
        exclusiveRewardLabel: 'Title: Combat Contender',
      },
      {
        id: 'reflex_contender_t3',
        tierIndex: 3,
        rank: 'Gold',
        objective: 'Play 50 Matches',
        description: 'Earn veteran status with 50 completed battles.',
        target: 50,
        unitLabel: 'matches',
        coins: 1200,
        xp: 900,
        charms: 180,
        exclusiveTitle: 'Arena Veteran',
        exclusiveRewardLabel: 'Title: Arena Veteran',
      },
    ],
  },
  {
    id: 'xp_ascension',
    category: 'prestige',
    title: 'XP & Prestige Ascension',
    subtitle: 'Climb seasonal experience ranks through gameplay',
    defaultMetric: 'xp',
    actionType: 'arena',
    actionTab: 'trivia',
    actionLabel: 'Play Live Trivia',
    tiers: [
      {
        id: 'xp_ascension_t1',
        tierIndex: 1,
        rank: 'Bronze',
        objective: 'Reach 500 Total XP',
        description: 'Accumulate 500 XP across any Arena game.',
        target: 500,
        unitLabel: 'XP',
        coins: 220,
        xp: 160,
        charms: 35,
      },
      {
        id: 'xp_ascension_t2',
        tierIndex: 2,
        rank: 'Silver',
        objective: 'Reach 2,000 Total XP',
        description: 'Push past 2,000 XP to unlock Silver Prestige status.',
        target: 2000,
        unitLabel: 'XP',
        coins: 650,
        xp: 450,
        charms: 95,
        exclusiveTitle: 'Prestige Challenger',
        exclusiveRewardLabel: 'Title: Prestige Challenger',
      },
      {
        id: 'xp_ascension_t3',
        tierIndex: 3,
        rank: 'Gold',
        objective: 'Reach 5,000 Total XP',
        description: 'Enter the upper echelon of Arena Champions.',
        target: 5000,
        unitLabel: 'XP',
        coins: 1600,
        xp: 1200,
        charms: 250,
        exclusiveTitle: 'Apex Sovereign',
        exclusiveFrameId: 'frame_crown',
        exclusiveRewardLabel: 'Crown Frame + Apex Sovereign Title',
      },
    ],
  },
];

export function countClaimableMissions(user: UserProfile): number {
  const claimedSet = new Set(user.claimedMissionIds || []);
  let count = 0;
  for (const track of MISSION_TRACKS) {
    for (const tier of track.tiers) {
      if (claimedSet.has(tier.id)) continue;
      const metric = tier.metric || track.defaultMetric;
      if (getMetricValueForUser(user, metric) >= tier.target) {
        count += 1;
      }
    }
  }
  return count;
}

function formatDurationClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatProgressReading(
  current: number,
  target: number,
  unitLabel: MissionTierSpec['unitLabel']
): string {
  const capped = Math.min(current, target);
  if (unitLabel === 'seconds') {
    return `${formatDurationClock(capped)} / ${formatDurationClock(target)}`;
  }
  return `${capped.toLocaleString()} / ${target.toLocaleString()} ${unitLabel}`;
}

interface MissionControlProps {
  user: UserProfile;
  onClaimMission: (payload: MissionClaimPayload) => void;
  onNavigateToArenaTab: (
    tab: 'tournaments' | 'connect4' | 'ludo' | 'tictactoe' | 'trivia' | 'reflex'
  ) => void;
  onNavigateToVoice3D?: () => void;
}

type MissionFilter = 'all' | 'arena' | 'claimable';

export const MissionControl: React.FC<MissionControlProps> = ({
  user,
  onClaimMission,
  onNavigateToArenaTab,
}) => {
  const [filter, setFilter] = useState<MissionFilter>('all');
  const [selectedTierByTrack, setSelectedTierByTrack] = useState<Record<string, string>>({});
  const [recentClaim, setRecentClaim] = useState<{
    trackId: string;
    missionId: string;
    tierIndex: number;
    coins: number;
    xp: number;
    charms: number;
    exclusiveRewardLabel?: string;
  } | null>(null);
  const claimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const celebrationTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const celebrationCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiInstanceRef = useRef<ReturnType<typeof confetti.create> | null>(null);

  useEffect(() => {
    const canvas = celebrationCanvasRef.current;
    if (!canvas) return;
    try {
      confettiInstanceRef.current = confetti.create(canvas, {
        resize: true,
        useWorker: false,
      });
    } catch {
      confettiInstanceRef.current = null;
    }

    return () => {
      if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
      celebrationTimersRef.current.forEach((t) => clearTimeout(t));
      celebrationTimersRef.current = [];
      try {
        confettiInstanceRef.current?.reset();
      } catch {
        // ignore reset cleanup errors
      }
      confettiInstanceRef.current = null;
    };
  }, []);

  const claimedSet = useMemo(
    () => new Set(user.claimedMissionIds || []),
    [user.claimedMissionIds]
  );

  const summary = useMemo(() => {
    const totalTiers = MISSION_TRACKS.reduce((sum, tr) => sum + tr.tiers.length, 0);
    let claimedCount = 0;
    let claimableCount = 0;

    for (const track of MISSION_TRACKS) {
      for (const tier of track.tiers) {
        if (claimedSet.has(tier.id)) {
          claimedCount += 1;
        } else {
          const val = getMetricValueForUser(user, tier.metric || track.defaultMetric);
          if (val >= tier.target) {
            claimableCount += 1;
          }
        }
      }
    }

    const masteryPct = totalTiers > 0 ? Math.round((claimedCount / totalTiers) * 100) : 0;
    return { totalTiers, claimedCount, claimableCount, masteryPct };
  }, [claimedSet, user]);

  const bestStreak = Math.max(user.bestWinStreak || 0, user.winStreak || 0);

  const filteredTracks = useMemo(() => {
    return MISSION_TRACKS.filter((track) => {
      if (filter === 'arena') return track.category === 'arena' || track.category === 'prestige';
      if (filter === 'claimable') {
        return track.tiers.some((tier) => {
          if (claimedSet.has(tier.id)) return false;
          const val = getMetricValueForUser(user, tier.metric || track.defaultMetric);
          return val >= tier.target;
        });
      }
      return true;
    });
  }, [claimedSet, filter, user]);

  const triggerTierCelebration = (
    tier: MissionTierSpec,
    evt?: React.MouseEvent<HTMLButtonElement>
  ) => {
    const paletteByRank: Record<MissionTierRank, string[]> = {
      Bronze: ['#F59E0B', '#D97706', '#10B981', '#FDE68A'],
      Silver: ['#38BDF8', '#E2E8F0', '#10B981', '#FBBF24'],
      Gold: ['#FBBF24', '#F59E0B', '#34D399', '#FEF08A', '#FFFFFF'],
    };
    const colors = paletteByRank[tier.rank];

    let originX = 0.5;
    let originY = 0.62;
    const canvasRect = celebrationCanvasRef.current?.getBoundingClientRect();
    if (evt && canvasRect && canvasRect.width > 0 && canvasRect.height > 0) {
      const btnRect = evt.currentTarget.getBoundingClientRect();
      originX = Math.min(
        0.92,
        Math.max(0.08, (btnRect.left + btnRect.width / 2 - canvasRect.left) / canvasRect.width)
      );
      originY = Math.min(
        0.92,
        Math.max(0.12, (btnRect.top + btnRect.height / 2 - canvasRect.top) / canvasRect.height)
      );
    }

    const fire = confettiInstanceRef.current || confetti;
    try {
      void fire({
        particleCount: tier.tierIndex === 3 ? 85 : tier.tierIndex === 2 ? 60 : 42,
        spread: tier.tierIndex === 3 ? 86 : 68,
        startVelocity: tier.tierIndex === 3 ? 38 : 30,
        scalar: tier.tierIndex === 3 ? 1.05 : 0.9,
        ticks: 160,
        origin: { x: originX, y: originY },
        colors,
        shapes: ['circle', 'square', 'star'],
        disableForReducedMotion: true,
      });

      if (tier.tierIndex >= 2) {
        const waveTimer = setTimeout(() => {
          try {
            void fire({
              particleCount: tier.tierIndex === 3 ? 55 : 32,
              angle: 60,
              spread: 55,
              startVelocity: 32,
              origin: { x: Math.max(0.08, originX - 0.14), y: originY },
              colors,
              shapes: ['star', 'circle'],
              disableForReducedMotion: true,
            });
            void fire({
              particleCount: tier.tierIndex === 3 ? 55 : 32,
              angle: 120,
              spread: 55,
              startVelocity: 32,
              origin: { x: Math.min(0.92, originX + 0.14), y: originY },
              colors,
              shapes: ['star', 'circle'],
              disableForReducedMotion: true,
            });
          } catch {
            // ignore particle canvas cleanup race
          }
        }, 160);
        celebrationTimersRef.current.push(waveTimer);
      }
    } catch {
      // ignore canvas errors
    }
  };

  const handleClaim = (
    track: MissionTrackSpec,
    tier: MissionTierSpec,
    evt?: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (claimedSet.has(tier.id)) return;
    const val = getMetricValueForUser(user, tier.metric || track.defaultMetric);
    if (val < tier.target) return;

    soundEngine.playMilestoneAchieved();
    triggerTierCelebration(tier, evt);

    if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
    setRecentClaim({
      trackId: track.id,
      missionId: tier.id,
      tierIndex: tier.tierIndex,
      coins: tier.coins,
      xp: tier.xp,
      charms: tier.charms,
      exclusiveRewardLabel: tier.exclusiveRewardLabel,
    });
    claimTimerRef.current = setTimeout(() => {
      setRecentClaim(null);
    }, 2600);

    onClaimMission({
      missionId: tier.id,
      trackId: track.id,
      trackTitle: track.title,
      tierTitle: `Tier ${tier.tierIndex} (${tier.rank})`,
      rank: tier.rank,
      coins: tier.coins,
      xp: tier.xp,
      charms: tier.charms,
      exclusiveTitle: tier.exclusiveTitle,
      exclusiveFrameId: tier.exclusiveFrameId,
      exclusiveRewardLabel: tier.exclusiveRewardLabel,
    });
  };

  return (
    <div className="animate-mission-enter motion-reduce:animate-none relative overflow-hidden iois-card p-5 space-y-5">
      {/* Dedicated Scoped Particle Celebration Canvas */}
      <canvas
        ref={celebrationCanvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
      />
      {/* Header & Live Telemetry Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
              Mission Control
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {summary.claimedCount} of {summary.totalTiers} tiers claimed ·{' '}
              {summary.claimableCount} ready to claim · Best streak {bestStreak}
            </p>
          </div>
        </div>

        <div className="min-w-[180px] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
            <span>Career Mastery</span>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
              {summary.masteryPct}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${summary.masteryPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="iois-tab-strip-light scrollbar-none max-w-full">
          {[
            { id: 'all', label: 'All Tracks' },
            { id: 'arena', label: 'Arena Combat' },
            {
              id: 'claimable',
              label:
                summary.claimableCount > 0
                  ? `Ready to Claim (${summary.claimableCount})`
                  : 'Ready to Claim',
            },
          ].map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id as MissionFilter)}
                className={`iois-tab-btn ${
                  active
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {user.equippedTitle && (
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Active Title: {user.equippedTitle}</span>
          </div>
        )}
      </div>

      {/* Tiered Mission Tracks Grid */}
      {filteredTracks.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          <Trophy className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            No claimable mission rewards waiting right now. Jump into an Arena match to advance your tiers!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredTracks.map((track, idx) => {
            const defaultTier =
              track.tiers.find((t) => !claimedSet.has(t.id)) ||
              track.tiers[track.tiers.length - 1];
            const selectedId = selectedTierByTrack[track.id];
            const activeTier =
              track.tiers.find((t) => t.id === selectedId) || defaultTier;

            const metricKey = activeTier.metric || track.defaultMetric;
            const currentVal = getMetricValueForUser(user, metricKey);
            const isClaimed = claimedSet.has(activeTier.id);
            const isEligible = currentVal >= activeTier.target;
            const isJustClaimed = recentClaim?.trackId === track.id;
            const progressPct = Math.min(
              100,
              Math.round((currentVal / Math.max(1, activeTier.target)) * 100)
            );
            const TrackIcon =
              track.category === 'voice'
                ? Mic
                : track.category === 'prestige'
                ? Award
                : track.id === 'streak_mastery'
                ? Flame
                : Gamepad2;

            return (
              <div
                key={track.id}
                style={{ animationDelay: `${idx * 65}ms` }}
                className={`animate-mission-enter motion-reduce:animate-none relative rounded-xl border p-4 flex flex-col justify-between gap-4 transition-all duration-300 motion-reduce:transition-none ${
                  isJustClaimed
                    ? 'border-emerald-400 dark:border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-400/40'
                    : isEligible && !isClaimed
                    ? 'border-amber-300 dark:border-amber-600/80 bg-amber-50/40 dark:bg-amber-950/20 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60'
                }`}
              >
                <div className="space-y-3">
                  {/* Track Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-300 ${
                          isJustClaimed
                            ? 'bg-emerald-600 text-white scale-105'
                            : isEligible && !isClaimed
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-900 dark:bg-slate-800 text-emerald-400'
                        }`}
                      >
                        {isEligible && !isClaimed && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-0 rounded-lg bg-amber-400/50 animate-ping motion-reduce:animate-none"
                          />
                        )}
                        <TrackIcon className="relative w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {track.title}
                          </h4>
                          {isEligible && !isClaimed && (
                            <Sparkles
                              aria-hidden="true"
                              className="w-3.5 h-3.5 text-amber-500 animate-sparkle-float motion-reduce:animate-none shrink-0"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                          {track.subtitle}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Completion Reward Celebration Banner */}
                  {isJustClaimed && recentClaim && (
                    <div className="animate-reward-pop motion-reduce:animate-none rounded-lg bg-emerald-600 text-white px-3 py-2 flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 animate-sparkle-float motion-reduce:animate-none shrink-0" />
                        <span>Tier {recentClaim.tierIndex} Cleared!</span>
                      </span>
                      <span className="font-mono tabular-nums text-[11px]">
                        +{recentClaim.coins}c · +{recentClaim.xp} XP · +{recentClaim.charms}★
                      </span>
                    </div>
                  )}

                  {/* 3-Tier Step Switcher */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {track.tiers.map((tier) => {
                      const tierClaimed = claimedSet.has(tier.id);
                      const tierVal = getMetricValueForUser(
                        user,
                        tier.metric || track.defaultMetric
                      );
                      const tierReady = !tierClaimed && tierVal >= tier.target;
                      const isSelected = activeTier.id === tier.id;
                      const tierWasJustClaimed = recentClaim?.missionId === tier.id;

                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() =>
                            setSelectedTierByTrack((prev) => ({
                              ...prev,
                              [track.id]: tier.id,
                            }))
                          }
                          className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition-all duration-200 flex items-center justify-center gap-1 whitespace-nowrap ${
                            tierWasJustClaimed
                              ? 'animate-reward-pop motion-reduce:animate-none bg-emerald-600 text-white border-emerald-500'
                              : isSelected
                              ? 'bg-slate-900 dark:bg-emerald-600 text-white border-slate-900 dark:border-emerald-500'
                              : tierClaimed
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : tierReady
                              ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 animate-pulse motion-reduce:animate-none'
                              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                          }`}
                        >
                          {tierClaimed && <Check className="w-3 h-3 shrink-0" />}
                          {tierReady && !isSelected && (
                            <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                          )}
                          <span>
                            T{tier.tierIndex} · {tier.rank}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Tier Objective & Live Progress */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {activeTier.objective}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                        {formatProgressReading(
                          currentVal,
                          activeTier.target,
                          activeTier.unitLabel
                        )}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {activeTier.description}
                    </p>

                    <div className="h-2 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ease-out motion-reduce:transition-none ${
                          isClaimed
                            ? 'bg-emerald-500'
                            : isEligible
                            ? 'bg-amber-500 animate-pulse motion-reduce:animate-none'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Reward Summary & Primary Action */}
                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5 text-amber-500" />+{activeTier.coins} Coins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5 text-emerald-500" />+{activeTier.xp} XP
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3.5 h-3.5 text-rose-500" />+{activeTier.charms} Charms
                    </span>
                  </div>

                  {activeTier.exclusiveRewardLabel && (
                    <div
                      className={`text-[11px] font-bold text-amber-700 dark:text-amber-300 flex items-center gap-1.5 ${
                        isEligible && !isClaimed
                          ? 'animate-pulse motion-reduce:animate-none'
                          : ''
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 shrink-0 animate-sparkle-float motion-reduce:animate-none" />
                      <span>{activeTier.exclusiveRewardLabel}</span>
                    </div>
                  )}

                  {isClaimed ? (
                    <div className="animate-reward-pop motion-reduce:animate-none w-full py-2 px-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>Tier {activeTier.tierIndex} Reward Claimed</span>
                    </div>
                  ) : isEligible ? (
                    <button
                      type="button"
                      onClick={(e) => handleClaim(track, activeTier, e)}
                      className="relative overflow-hidden w-full py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 text-xs font-extrabold transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap touch-btn shadow-sm"
                    >
                      <Trophy className="w-3.5 h-3.5 animate-bounce motion-reduce:animate-none" />
                      <span>Claim Tier {activeTier.tierIndex} Reward</span>
                      <Sparkles className="w-3.5 h-3.5 animate-sparkle-float motion-reduce:animate-none" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateToArenaTab(track.actionTab || 'tournaments');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 active:scale-[0.98] text-white text-xs font-bold transition-all duration-150 flex items-center justify-center gap-1.5 whitespace-nowrap touch-btn"
                    >
                      <TrackIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{track.actionLabel}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
