import { loadStreakState } from './streakStorage';
import { loadReferralState } from './referralStorage';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  coins: number;
  xp: number;
  target: number;
  category: 'arena' | 'wealth' | 'social' | 'loyalty';
  getProgress: (ctx: AchievementContext) => number;
}

export interface AchievementContext {
  gamesPlayed: number;
  gamesWon: number;
  bestWinStreak: number;
  coinsBalance: number;
  level: number;
  charmPoints: number;
  streakTotalDays: number;
  referralActivityCount: number;
}

const CLAIMED_KEY_PREFIX = 'rgn_achievements_claimed_v1_';

export const ACHIEVEMENTS_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_match',
    title: 'Arena Rookie',
    description: 'Play your first match in the Gaming Arena',
    coins: 25,
    xp: 30,
    target: 1,
    category: 'arena',
    getProgress: (c) => c.gamesPlayed,
  },
  {
    id: 'first_win',
    title: 'First Victory',
    description: 'Win your very first Arena match',
    coins: 40,
    xp: 50,
    target: 1,
    category: 'arena',
    getProgress: (c) => c.gamesWon,
  },
  {
    id: 'hot_streak',
    title: 'Unstoppable 3x',
    description: 'Reach a 3-game win streak',
    coins: 75,
    xp: 80,
    target: 3,
    category: 'arena',
    getProgress: (c) => c.bestWinStreak,
  },
  {
    id: 'arena_regular',
    title: 'Arena Veteran',
    description: 'Complete 10 total matches',
    coins: 100,
    xp: 120,
    target: 10,
    category: 'arena',
    getProgress: (c) => c.gamesPlayed,
  },
  {
    id: 'gold_collector',
    title: 'Gold Hoarder',
    description: 'Hold 1,000 or more Gold Coins',
    coins: 50,
    xp: 60,
    target: 1000,
    category: 'wealth',
    getProgress: (c) => c.coinsBalance,
  },
  {
    id: 'rising_star',
    title: 'Rising Star',
    description: 'Level up your player profile to Level 5',
    coins: 120,
    xp: 150,
    target: 5,
    category: 'loyalty',
    getProgress: (c) => c.level,
  },
  {
    id: 'charm_icon',
    title: 'Charm Icon',
    description: 'Earn 100+ Charm points from gifts & play',
    coins: 80,
    xp: 90,
    target: 100,
    category: 'social',
    getProgress: (c) => c.charmPoints,
  },
  {
    id: 'loyal_gamer',
    title: 'Streak Faithful',
    description: 'Claim 3 daily login streak rewards',
    coins: 90,
    xp: 100,
    target: 3,
    category: 'loyalty',
    getProgress: (c) => c.streakTotalDays,
  },
  {
    id: 'network_builder',
    title: 'Viral Builder',
    description: 'Share an invite link or apply a friend code',
    coins: 60,
    xp: 75,
    target: 1,
    category: 'social',
    getProgress: (c) => c.referralActivityCount,
  },
  {
    id: 'champion_legend',
    title: 'RGN Legend',
    description: 'Win 20 matches across any Arena game',
    coins: 250,
    xp: 300,
    target: 20,
    category: 'arena',
    getProgress: (c) => c.gamesWon,
  },
];

export function loadClaimedAchievementIds(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`${CLAIMED_KEY_PREFIX}${userId || 'guest'}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveClaimedAchievementIds(userId: string, ids: string[]): void {
  try {
    localStorage.setItem(`${CLAIMED_KEY_PREFIX}${userId || 'guest'}`, JSON.stringify(ids));
  } catch {
    // Ignore quota errors
  }
}

export function mergeClaimedAchievementIds(
  localIds: string[],
  remoteIds?: string[] | null
): string[] {
  if (!Array.isArray(remoteIds) || remoteIds.length === 0) return localIds;
  return Array.from(new Set([...localIds, ...remoteIds.filter((x) => typeof x === 'string')]));
}

export function buildAchievementContext(params: {
  userId: string;
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak?: number;
  coinsBalance: number;
  level: number;
  charmPoints: number;
}): AchievementContext {
  const streak = loadStreakState(params.userId);
  const referral = loadReferralState(params.userId);
  return {
    gamesPlayed: params.gamesPlayed || 0,
    gamesWon: params.gamesWon || 0,
    bestWinStreak: Math.max(params.winStreak || 0, params.bestWinStreak || 0),
    coinsBalance: params.coinsBalance || 0,
    level: params.level || 1,
    charmPoints: params.charmPoints || 0,
    streakTotalDays: streak.totalClaimedDays,
    referralActivityCount: referral.invitesSharedCount + (referral.appliedCode ? 1 : 0),
  };
}

export function countClaimableAchievements(ctx: AchievementContext, userId: string): number {
  const claimed = new Set(loadClaimedAchievementIds(userId));
  return ACHIEVEMENTS_CATALOG.filter((a) => !claimed.has(a.id) && a.getProgress(ctx) >= a.target)
    .length;
}
