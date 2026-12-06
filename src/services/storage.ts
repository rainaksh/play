import defaultAvatarImg from '../assets/images/avatar_user_profile_1793639705543.webp';
import {
  PushNotification,
  SquadMember,
  UserProfile,
} from '../types';

function randomTwoDigits(min = 15, max = 99): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(min + (arr[0] % (max - min + 1))).padStart(2, '0');
  }
  return String(Date.now()).slice(-2);
}

function randomFourDigits(min = 1200, max = 9999): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return String(min + (arr[0] % (max - min + 1)));
  }
  return String(1000 + (Number(Date.now().toString().slice(-4)) % 8999));
}

function randomSessionId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
  }
  return `usr_${Date.now().toString(36)}_${randomFourDigits()}`;
}

export const DEFAULT_AVATAR_URL = defaultAvatarImg;

export function createFreshPlayerProfile(): UserProfile {
  const shortNum = randomFourDigits(15, 999);
  const roomDigits = randomFourDigits(1100, 9999);
  const gameDigits = randomFourDigits(8820, 9999);
  const shortUserId = `PLAYERRK${String(shortNum).padStart(2, '0')}`;
  const fixedRoomId = roomDigits;
  const fixedGamingId = `GM${gameDigits}`;
  return {
    id: randomSessionId(),
    shortUserId,
    fixedRoomId,
    fixedGamingId,
    name: `Player ${roomDigits.slice(-3)}`,
    email: `player${roomDigits.slice(-3)}@ioisplay.gg`,
    isEmailVerified: false,
    phone: 'Not linked',
    avatarUrl: DEFAULT_AVATAR_URL,
    avatarFrame: 'frame_none',
    role: 'user',
    tier: 'Bronze',
    joinedDate: new Date().toISOString().slice(0, 10),
    referralCode: shortUserId,
    isTwoFactorEnabled: false,
    kycStatus: 'unverified',
    streakDays: 1,
    xp: 0,
    level: 1,
    charmPoints: 0,
    activeness: 15,
    claimedActivenessChests: [],
    completedTaskIds: [],
    gamesPlayed: 0,
    gamesWon: 0,
    winStreak: 0,
    bestWinStreak: 0,
    voiceRoomSeconds: 0,
    claimedMissionIds: [],
    equippedTitle: 'ioisplay Challenger',
  };
}

let memoryUser: UserProfile | null = null;
let memorySquad: SquadMember[] = [];
let memoryNotifications: PushNotification[] = [];

export function computePlayerLevel(xp: number): number {
  return Math.max(1, Math.floor(xp / 500) + 1);
}

export function computePlayerTier(level: number): UserProfile['tier'] {
  if (level >= 15) return 'Platinum';
  if (level >= 8) return 'Gold';
  if (level >= 4) return 'Silver';
  return 'Bronze';
}

export function xpForNextLevel(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const level = computePlayerLevel(xp);
  const currentLevelBase = (level - 1) * 500;
  const currentLevelXp = Math.max(0, xp - currentLevelBase);
  const nextLevelXp = 500;
  const progressPct = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  return { level, currentLevelXp, nextLevelXp, progressPct };
}

export const StorageService = {
  getUser(): UserProfile {
    if (!memoryUser) {
      memoryUser = createFreshPlayerProfile();
    }
    return memoryUser;
  },

  saveUser(user: UserProfile): void {
    memoryUser = user;
  },

  getSquad(): SquadMember[] {
    return memorySquad;
  },

  saveSquad(squad: SquadMember[]): void {
    memorySquad = squad;
  },

  getNotifications(): PushNotification[] {
    return memoryNotifications;
  },

  saveNotifications(notifications: PushNotification[]): void {
    memoryNotifications = notifications;
  },

  exportDatabase(): string {
    const data = {
      user: this.getUser(),
      squad: this.getSquad(),
      notifications: this.getNotifications(),
      exportedAt: new Date().toISOString(),
    };
    return JSON.stringify(data, null, 2);
  },

  resetToDefaults(): void {
    memoryUser = createFreshPlayerProfile();
    memorySquad = [];
    memoryNotifications = [];
  },
};

