import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';
import { WebSocketServer, WebSocket } from 'ws';
import {
  applySecurityHeaders,
  createApiCorsMiddleware,
  createRateLimiter,
  createScopedBridgeCorsMiddleware,
  isSafeHttpOrMediaUrl,
} from './server/security';
import {
  OFFICIAL_UPI_ID,
  OFFICIAL_PAYEE_NAME,
  ServerPaymentPlan,
  PAYMENT_PLANS_CATALOG,
  SHOP_SKU_CATALOG,
  buildUpiDeepLink,
} from './server/paymentsCatalog';
import { registerExternalBridgeRoutes } from './server/externalBridgeRoutes';
import { createAsyncStateSaver } from './server/statePersistence';
import { registerSocialRoutes } from './server/routes/socialRoutes';
import {
  registerIoisPortalRoutes,
  sendTelegramNotification,
  type HomeSliderPhotoRecord,
  type ContactMessageRecord,
} from './server/routes/ioisPortalRoutes';
import { registerKbcRoutes } from './server/routes/kbcRoutes';

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.join(DATA_DIR, 'platform_state.json');

const CACHED_FIREBASE_APPLET_CONFIG = (() => {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
        apiKey?: string;
        projectId?: string;
        firestoreDatabaseId?: string;
      };
    }
  } catch {
    // Non-fatal if missing
  }
  return {} as { apiKey?: string; projectId?: string; firestoreDatabaseId?: string };
})();

export interface SiteConfig {
  announcementBanner: string;
  maintenanceMode: boolean;
  xpMultiplier: number;
  dailyWheelEnabled: boolean;
  voice3dEnabled: boolean;
  arenaGamingEnabled: boolean;
  squadEnabled: boolean;
  shopEnabled: boolean;
  mapsEnabled: boolean;
  workspaceEnabled: boolean;
  socialEnabled: boolean;
  homeSliderPhotos?: HomeSliderPhotoRecord[];
  contactWhatsapp?: string;
  contactTelegramHandle?: string;
  contactTelegramUrl?: string;
  contactEmail?: string;
  contactAddress?: string;
  superAdminName?: string;
  superAdminTitle?: string;
  superAdminAvatarUrl?: string;
  superAdminBio?: string;
  superAdminCity?: string;
}

export interface ServerPrivacyPrefs {
  showCity: boolean;
  showBio: boolean;
  showRoomId: boolean;
  showGamingStats: boolean;
}

export interface ServerUserRecord {
  uid: string;
  shortUserId: string;
  fixedRoomId: string;
  fixedGamingId: string;
  username?: string;
  name: string;
  email: string;
  avatarUrl?: string;
  avatarFrame?: string;
  avatarConfig?: Record<string, unknown>;
  equippedSkin?: string;
  bio?: string;
  city?: string;
  coverGradient?: string;
  freeFireUid?: string;
  pubgBgmiId?: string;
  wePlayId?: string;
  role: 'user' | 'admin';
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
  kycStatus: 'unverified' | 'pending' | 'verified';
  coinsBalance: number;
  xp: number;
  level: number;
  charmPoints: number;
  activeness?: number;
  claimedActivenessChests?: number[];
  completedTaskIds?: string[];
  familyId?: string;
  gamesPlayed: number;
  gamesWon: number;
  winStreak: number;
  bestWinStreak?: number;
  voiceRoomSeconds?: number;
  claimedMissionIds?: string[];
  dailyStreakState?: {
    currentDay: number;
    lastClaimDate: string;
    totalClaimedDays: number;
  };
  referralState?: {
    appliedCode: string;
    appliedAt: string;
    invitesSharedCount: number;
    claimedMilestoneIds: string[];
  };
  claimedAchievementIds?: string[];
  equippedTitle?: string;
  equippedBadge?: string;
  gender?: string;
  birthday?: string;
  referredBy?: string;
  enrolledByUid?: string;
  mustChangePassword?: boolean;
  tokenVersion?: number;
  controlTokenVersion?: number;
  canAccessControl?: boolean;
  hasControlPassword?: boolean;
  isMasterOwner?: boolean;
  privacyPrefs?: ServerPrivacyPrefs;
  joinedDate: string;
  lastActiveAt: string;
  lastModuleUsed: string;
  totalActionsCount: number;
  lastWheelSpinAt?: string;
  hasPassword?: boolean;
  hasRecoveryKey?: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string;
  reviewedAt?: string;
  ownedRingIds?: string[];
  equippedRingId?: string | null;
  ownedFrameIds?: string[];
  ownedSkinIds?: string[];
  customPlaylistTracks?: Array<{
    id: string;
    title: string;
    artist: string;
    sourceType: 'synth' | 'online' | 'uploaded';
    url?: string;
    artworkUrl?: string;
    bpm: number;
    durationLabel: string;
    synthPreset?: 'lofi' | 'party' | 'chill' | 'bhangra';
  }>;
  giftWall?: ServerGiftWallSummary;
  clientPrefs?: ServerClientPreferences;
  membershipTier?: 'FREE' | 'VIP' | 'PREMIUM';
  membershipActivatedAt?: string;
  payoutUpiId?: string;
  firstRechargeClaimed?: boolean;
}

export { OFFICIAL_UPI_ID, OFFICIAL_PAYEE_NAME, PAYMENT_PLANS_CATALOG };
export type { ServerPaymentPlan };

export interface ServerPaymentOrder {
  orderId: string;
  uid: string;
  shortUserId: string;
  playerName: string;
  playerEmail: string;
  planId: string;
  planTitle: string;
  category: 'platform_join' | 'coins_pack' | 'vip_membership' | 'premium_membership';
  amountInr: number;
  upiId: string;
  payeeName: string;
  upiUri: string;
  status: 'pending_payment' | 'utr_submitted' | 'approved' | 'rejected';
  utrNumber?: string;
  payerUpiApp?: string;
  payerNote?: string;
  rejectionReason?: string;
  adminNote?: string;
  createdAt: string;
  utrSubmittedAt?: string;
  verifiedAt?: string;
  fulfilledRewardsSummary?: string;
}

export interface ServerClientPreferences {
  darkMode?: boolean;
  soundEnabled?: boolean;
  language?: 'en' | 'hi' | 'hinglish' | 'es' | 'ar';
  alertPrefs?: {
    tournaments: boolean;
    guildAndChat: boolean;
    rewardsAndStreaks: boolean;
  };
  wallpapers?: Array<Record<string, unknown>>;
  activeWallpaperId?: string;
  pageWallpapers?: Record<string, string>;
  workspaceNotes?: Array<Record<string, unknown>>;
  typingHistoryMap?: Record<string, { wpm: number; accuracy: number; sessions: number }>;
  pendingRegistration?: Record<string, unknown> | null;
}

export interface ServerGiftWallSummary {
  sentCount: number;
  receivedCount: number;
  totalCoinsGifted: number;
  totalCharmsFromGifts: number;
  giftsReceivedCounts: Record<string, number>;
  giftsSentCounts: Record<string, number>;
}

export interface ServerUserVault {
  uid: string;
  shortUserId: string;
  username?: string;
  name: string;
  activityHistory: UserActivityLog[];
  nameHistory: Array<{
    id: string;
    previousName?: string;
    newName: string;
    previousUsername?: string;
    newUsername?: string;
    changedBy: 'user' | 'admin' | 'system';
    timestamp: string;
  }>;
  coinsHistory: Array<{
    id: string;
    kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
    amountCoins: number;
    balanceAfter: number;
    source: string;
    details: string;
    itemId?: string;
    timestamp: string;
  }>;
  coinsClaimHistory: Array<{
    id: string;
    kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
    amountCoins: number;
    balanceAfter: number;
    source: string;
    details: string;
    itemId?: string;
    timestamp: string;
  }>;
  coinsBuyHistory: Array<{
    id: string;
    kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
    amountCoins: number;
    balanceAfter: number;
    source: string;
    details: string;
    itemId?: string;
    timestamp: string;
  }>;
  taskHistory: Array<{
    id: string;
    taskId: string;
    taskTitle: string;
    rewardCoins: number;
    rewardXp: number;
    activenessGain: number;
    timestamp: string;
  }>;
  giftHistory: Array<{
    id: string;
    direction: 'sent' | 'received';
    giftId: string;
    giftName: string;
    giftIcon: string;
    counterpartUid?: string;
    counterpartName: string;
    costCoins: number;
    refundedCoins: number;
    charmBoost: number;
    comboCount?: number;
    note?: string;
    timestamp: string;
  }>;
  charmHistory: Array<{
    id: string;
    amount: number;
    totalAfter: number;
    source: string;
    timestamp: string;
  }>;
  giftWall: ServerGiftWallSummary;
  updatedAt: string;
}

export interface UserActivityLog {
  id: string;
  userId: string;
  shortUserId: string;
  username?: string;
  userName: string;
  module: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface ArenaLeaderboardEntry {
  userId: string;
  shortUserId: string;
  username?: string;
  userName: string;
  score: number;
  gamesPlayed: number;
  gamesWon?: number;
  level?: number;
  charmPoints?: number;
  bestReactionMs?: number;
  lastPlayedAt: string;
}

interface MultiplayerPlayerSlot {
  userId: string;
  shortUserId: string;
  userName: string;
  slotIndex: number;
  color: string;
  isBot?: boolean;
}

interface Connect4GameState {
  roomId: string;
  gameType: 'connect4';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  board: number[][];
  turnSlot: number;
  winnerSlot: number | null;
  winningCells?: [number, number][];
  lastMove?: { row: number; col: number; slot: number };
  updatedAt: string;
}

interface LudoGameState {
  roomId: string;
  gameType: 'ludo';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  positions: number[];
  turnSlot: number;
  lastRoll: number | null;
  lastEvent: string;
  winnerSlot: number | null;
  updatedAt: string;
}

interface TicTacToeGameState {
  roomId: string;
  gameType: 'tictactoe';
  status: 'waiting' | 'playing' | 'finished';
  players: MultiplayerPlayerSlot[];
  board: number[]; // 9 cells: 0 = empty, 1 = X (slot 0), 2 = O (slot 1)
  turnSlot: number;
  winnerSlot: number | null; // 0, 1, or -1 for draw
  winningLine?: number[];
  lastMoveIndex?: number | null;
  updatedAt: string;
}

type MultiplayerGameRoomState = Connect4GameState | LudoGameState | TicTacToeGameState;

interface ServerNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'reward' | 'game' | 'social' | 'security' | 'campaign';
}

interface ServerMomentPost {
  id: string;
  authorId: string;
  authorShortId?: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  mood: string;
  imageUrl?: string;
  likedByIds: string[];
  comments: {
    id: string;
    authorName: string;
    text: string;
    createdAt: string;
  }[];
  createdAt: string;
}

interface ServerStoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  caption: string;
  bgGradient: string;
  imageUrl?: string;
  createdAt: string;
  expiresAt: string;
}

interface ServerDirectChatMessage {
  id: string;
  fromUid: string;
  toUid: string;
  senderName: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

interface ServerGlobalChatMessage {
  id: string;
  userId: string;
  shortUserId?: string;
  username?: string;
  senderName: string;
  senderAvatar: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

interface ServerGuildFamilyRecord {
  id: string;
  name: string;
  tag: string;
  emblem: string;
  motto: string;
  ownerUid: string;
  memberUids: string[];
  level: number;
  activenessScore: number;
  createdAt: string;
}

interface ServerCustomTournament {
  id: string;
  game: 'free_fire' | 'bgmi_pubg' | 'weplay_party';
  title: string;
  mode: 'Solo' | 'Duo' | 'Squad';
  mapName: string;
  entryCoins: number;
  prizeCoins: number;
  maxSlots: number;
  joinedPlayers: {
    userId: string;
    shortUserId: string;
    name: string;
    gameUid: string;
  }[];
  startsAt: string;
  revealAt: string;
  roomId: string;
  roomPassword: string;
  hostUid: string;
  hostName: string;
  status: 'open' | 'live' | 'completed';
  createdAt: string;
}

interface ServerSquadChatMessage {
  id: string;
  userId: string;
  shortUserId?: string;
  sender: string;
  gameTag: string;
  text: string;
  timestamp: string;
}

interface RecoveryRequestRecord {
  id: string;
  uid?: string;
  matchedShortUserId?: string;
  submittedEmail: string;
  submittedName: string;
  submittedCity?: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

interface RecoveryResetCodeEntry {
  hash: { salt: string; hash: string };
  expiresAt: number;
  requestId: string;
}

interface PersistedState {
  adminPasswordHash: { salt: string; hash: string } | null;
  adminSessionSecret: string;
  playerSessionSecret: string;
  siteConfig: SiteConfig;
  users: Record<string, ServerUserRecord>;
  userPasswords: Record<string, { salt: string; hash: string }>;
  userControlPasswords: Record<string, { salt: string; hash: string }>;
  userRecoveryHashes: Record<string, { salt: string; hash: string }>;
  recoveryRequests: RecoveryRequestRecord[];
  recoveryResetCodes: Record<string, RecoveryResetCodeEntry>;
  nextPlayerSeq?: number;
  shortIdIndex: Record<string, string>;
  fixedRoomIndex: Record<string, string>;
  fixedGamingIndex: Record<string, string>;
  usernameIndex: Record<string, string>;
  activityLogs: UserActivityLog[];
  arenaLeaderboard: Record<string, ArenaLeaderboardEntry>;
  usedSketchFingerprints: string[];
  usedSketchWords: string[];
  notifications: Record<string, ServerNotification[]>;
  friendships: Record<string, string[]>;
  friendRequests: Record<string, string[]>;
  friendTags: Record<string, Record<string, string>>;
  guilds: Record<string, ServerGuildFamilyRecord>;
  guildChat: Record<string, ServerGlobalChatMessage[]>;
  globalChat: ServerGlobalChatMessage[];
  moments: ServerMomentPost[];
  stories: ServerStoryItem[];
  directMessages: ServerDirectChatMessage[];
  tournaments: ServerCustomTournament[];
  squadChat: ServerSquadChatMessage[];
  userVaults: Record<string, ServerUserVault>;
  adminSheetLink?: { spreadsheetId: string; spreadsheetUrl: string } | null;
  deviceClientPrefs: Record<string, ServerClientPreferences>;
  paymentOrders: Record<string, ServerPaymentOrder>;
  contactMessages: ContactMessageRecord[];
}

const DEFAULT_SITE_CONFIG: SiteConfig = {
  announcementBanner: '',
  maintenanceMode: false,
  xpMultiplier: 1.5,
  dailyWheelEnabled: true,
  voice3dEnabled: true,
  arenaGamingEnabled: true,
  squadEnabled: true,
  shopEnabled: true,
  mapsEnabled: true,
  workspaceEnabled: true,
  socialEnabled: true,
  homeSliderPhotos: [],
  contactWhatsapp: '+91 8877490845',
  contactTelegramHandle: '@RAINAKSHGAMING',
  contactTelegramUrl: 'https://t.me/IOISINDIA',
  contactEmail: 'accaiwork@gmail.com',
  contactAddress: 'RAINAKSH GAMING NETWORK (RGN) Hub, India',
  superAdminName: 'Vikas Kumar',
  superAdminTitle: 'Founder & Master Owner · RAINAKSH GAMING NETWORK (RGN)',
  superAdminAvatarUrl: '',
  superAdminBio:
    'Founder & Master Owner at RAINAKSH GAMING NETWORK (RGN) — live multiplayer gaming arena, voice rooms, tournaments, and verified player community.',
  superAdminCity: 'India',
};

function computeLevelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1);
}

function computeTierFromLevel(level: number): 'Bronze' | 'Silver' | 'Gold' | 'Platinum' {
  if (level >= 15) return 'Platinum';
  if (level >= 8) return 'Gold';
  if (level >= 4) return 'Silver';
  return 'Bronze';
}

function loadState(): PersistedState {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const rawUsers = parsed.users || {};
      const users: Record<string, ServerUserRecord> = {};
      const userPasswords = { ...(parsed.userPasswords || {}) };
      const userControlPasswords = { ...(parsed.userControlPasswords || {}) };
      const notifications = { ...(parsed.notifications || {}) };
      const friendships = { ...(parsed.friendships || {}) };
      const friendRequests = { ...(parsed.friendRequests || {}) };
      const friendTags = { ...(parsed.friendTags || {}) };
      const shortIdIndex: Record<string, string> = {};
      const fixedRoomIndex: Record<string, string> = {};
      const fixedGamingIndex: Record<string, string> = {};
      const usernameIndex: Record<string, string> = {};
      let nextRoomSeq = 1001;
      let nextShortSeq = 1;
      let purgedDemoRecords = false;

      // Strip all legacy demo users (usr_demo_* or isSeededDemo)
      for (const [uid, rec] of Object.entries(rawUsers)) {
        const legacyFlag = (rec as ServerUserRecord & { isSeededDemo?: boolean }).isSeededDemo;
        if (/^usr_demo_/i.test(uid) || legacyFlag || uid === 'usr_88291') {
          delete userPasswords[uid];
          delete userControlPasswords[uid];
          delete notifications[uid];
          delete friendships[uid];
          delete friendRequests[uid];
          delete friendTags[uid];
          purgedDemoRecords = true;
          continue;
        }
        delete (rec as ServerUserRecord & { isSeededDemo?: boolean }).isSeededDemo;
        users[uid] = rec;
      }

      for (const rec of Object.values(users)) {
        rec.xp = Number.isFinite(Number(rec.xp)) ? Number(rec.xp) : 0;
        rec.level = computeLevelFromXp(rec.xp);
        rec.charmPoints = Number.isFinite(Number(rec.charmPoints)) ? Number(rec.charmPoints) : 0;
        rec.activeness = Number.isFinite(Number(rec.activeness)) ? Number(rec.activeness) : 15;
        rec.avatarFrame = rec.avatarFrame || 'frame_none';
        rec.gamesPlayed = Number.isFinite(Number(rec.gamesPlayed)) ? Number(rec.gamesPlayed) : 0;
        rec.gamesWon = Number.isFinite(Number(rec.gamesWon)) ? Number(rec.gamesWon) : 0;
        rec.winStreak = Number.isFinite(Number(rec.winStreak)) ? Number(rec.winStreak) : 0;
        rec.approvalStatus =
          rec.approvalStatus === 'approved' || rec.approvalStatus === 'rejected'
            ? rec.approvalStatus
            : rec.role === 'admin'
            ? 'approved'
            : 'pending';
        rec.ownedRingIds = Array.isArray(rec.ownedRingIds) ? rec.ownedRingIds : [];
        rec.ownedFrameIds = Array.isArray(rec.ownedFrameIds)
          ? rec.ownedFrameIds
          : ['frame_none'];
        rec.ownedSkinIds = Array.isArray(rec.ownedSkinIds) ? rec.ownedSkinIds : [];
        rec.membershipTier =
          rec.membershipTier === 'VIP' || rec.membershipTier === 'PREMIUM'
            ? rec.membershipTier
            : 'FREE';
        rec.giftWall = rec.giftWall || {
          sentCount: 0,
          receivedCount: 0,
          totalCoinsGifted: 0,
          totalCharmsFromGifts: 0,
          giftsReceivedCounts: {},
          giftsSentCounts: {},
        };

        const isLegacyShortId =
          !rec.shortUserId || /^PLAYERRK[0-9]{2,6}$/.test(rec.shortUserId);
        const isRgnShortId = Boolean(rec.shortUserId && /^RGN[0-9]{2,6}[A-Z]{2}$/.test(rec.shortUserId));
        if (
          rec.uid !== 'admin_rainaksh' &&
          rec.shortUserId !== 'RAINAKSH' &&
          (isLegacyShortId || !isRgnShortId)
        ) {
          const initials = extractNameInitials(rec.name);
          let seqNum = nextShortSeq;
          while (
            Object.keys(shortIdIndex).some((k) => {
              const m = /^RGN([0-9]{2,6})[A-Z]{2}$/.exec(k);
              return m && Number(m[1]) === seqNum;
            })
          ) {
            seqNum++;
          }
          const nextId = `RGN${String(seqNum).padStart(2, '0')}${initials}`;
          rec.shortUserId = nextId;
          nextShortSeq = seqNum + 1;
          purgedDemoRecords = true;
        } else if (isRgnShortId && rec.shortUserId) {
          const m = /^RGN([0-9]{2,6})[A-Z]{2}$/.exec(rec.shortUserId);
          if (m) {
            nextShortSeq = Math.max(nextShortSeq, Number(m[1]) + 1);
          }
        }
        // Adjust untouched legacy starter 1500 coins balance for new accounts with 0 activity/purchases
        const rawVault = parsed.userVaults?.[rec.uid];
        const hasPurchases =
          Boolean(rec.firstRechargeClaimed) ||
          Boolean(rawVault && Array.isArray(rawVault.coinsBuyHistory) && rawVault.coinsBuyHistory.length > 0);
        if (
          rec.uid !== 'admin_rainaksh' &&
          rec.coinsBalance === 1500 &&
          (rec.gamesPlayed || 0) === 0 &&
          (rec.xp || 0) === 0 &&
          !hasPurchases
        ) {
          rec.coinsBalance = 50;
          if (rawVault && Array.isArray(rawVault.coinsHistory)) {
            for (const entry of rawVault.coinsHistory) {
              if (entry.source === 'Account Registration' && entry.amountCoins === 1500) {
                entry.amountCoins = 50;
                entry.balanceAfter = 50;
              }
            }
          }
          purgedDemoRecords = true;
        }
        if (!rec.fixedRoomId || !/^[0-9]{4,8}$/.test(rec.fixedRoomId)) {
          const digitsOnly = String(rec.fixedRoomId || '').replace(/\D/g, '');
          if (digitsOnly.length >= 4 && !fixedRoomIndex[digitsOnly]) {
            rec.fixedRoomId = digitsOnly;
          } else {
            while (fixedRoomIndex[String(nextRoomSeq)]) {
              nextRoomSeq++;
            }
            rec.fixedRoomId = String(nextRoomSeq);
            nextRoomSeq++;
          }
        }
        if (!rec.fixedGamingId || !/^GM[0-9]{4,6}$/.test(rec.fixedGamingId)) {
          rec.fixedGamingId = `GM${String(nextRoomSeq + 7800)}`;
        }
        if (rec.email.endsWith('@pulseplay.gg')) {
          rec.email = rec.email.replace('@pulseplay.gg', '@ioisplay.gg');
        }

        shortIdIndex[rec.shortUserId] = rec.uid;
        fixedRoomIndex[rec.fixedRoomId] = rec.uid;
        fixedGamingIndex[rec.fixedGamingId] = rec.uid;
        if (rec.username) usernameIndex[rec.username.toLowerCase()] = rec.uid;
      }

      const arenaLeaderboard: Record<string, ArenaLeaderboardEntry> = {};
      for (const [lbUid, lb] of Object.entries(parsed.arenaLeaderboard || {})) {
        const u = users[lb.userId];
        if (u) {
          lb.shortUserId = u.shortUserId;
          lb.username = u.username;
          arenaLeaderboard[lbUid] = lb;
        }
      }

      const guilds: Record<string, ServerGuildFamilyRecord> = {};
      for (const [gId, g] of Object.entries(parsed.guilds || {})) {
        if (/^usr_demo_/i.test(g.ownerUid) && !users[g.ownerUid]) {
          purgedDemoRecords = true;
          continue;
        }
        g.memberUids = (g.memberUids || []).filter((id) => Boolean(users[id]));
        if (g.memberUids.length > 0 || users[g.ownerUid]) {
          guilds[gId] = g;
        }
      }

      const globalChat = (Array.isArray(parsed.globalChat) ? parsed.globalChat : []).filter(
        (m) => !/^usr_demo_/i.test(m.userId)
      );

      const loaded: PersistedState = {
        adminPasswordHash: parsed.adminPasswordHash ?? null,
        adminSessionSecret:
          (process.env.ADMIN_SESSION_SECRET || '').trim() ||
          parsed.adminSessionSecret ||
          crypto.randomBytes(32).toString('hex'),
        playerSessionSecret:
          (process.env.PLAYER_SESSION_SECRET || '').trim() ||
          parsed.playerSessionSecret ||
          crypto.randomBytes(32).toString('hex'),
        siteConfig: { ...DEFAULT_SITE_CONFIG, ...(parsed.siteConfig || {}) },
        users,
        userPasswords,
        userControlPasswords,
        userRecoveryHashes:
          parsed.userRecoveryHashes && typeof parsed.userRecoveryHashes === 'object'
            ? parsed.userRecoveryHashes
            : {},
        recoveryRequests: Array.isArray(parsed.recoveryRequests) ? parsed.recoveryRequests : [],
        recoveryResetCodes:
          parsed.recoveryResetCodes && typeof parsed.recoveryResetCodes === 'object'
            ? parsed.recoveryResetCodes
            : {},
        nextPlayerSeq: Math.max(
          Number.isFinite(Number(parsed.nextPlayerSeq)) ? Number(parsed.nextPlayerSeq) : 1,
          nextShortSeq
        ),
        shortIdIndex,
        fixedRoomIndex,
        fixedGamingIndex,
        usernameIndex,
        activityLogs: Array.isArray(parsed.activityLogs)
          ? parsed.activityLogs.filter((l) => !/^usr_demo_/i.test(l.userId))
          : [],
        arenaLeaderboard,
        usedSketchFingerprints: Array.isArray(parsed.usedSketchFingerprints)
          ? parsed.usedSketchFingerprints
          : [],
        usedSketchWords: Array.isArray(parsed.usedSketchWords) ? parsed.usedSketchWords : [],
        notifications,
        friendships,
        friendRequests,
        friendTags,
        guilds,
        guildChat: parsed.guildChat || {},
        globalChat,
        moments: Array.isArray(parsed.moments)
          ? parsed.moments.filter((m) => !/^usr_demo_/i.test(m.authorId))
          : [],
        stories: Array.isArray(parsed.stories)
          ? parsed.stories.filter((s) => !/^usr_demo_/i.test(s.authorId))
          : [],
        directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages : [],
        tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
        squadChat: Array.isArray(parsed.squadChat) ? parsed.squadChat : [],
        userVaults:
          parsed.userVaults && typeof parsed.userVaults === 'object' ? parsed.userVaults : {},
        adminSheetLink: parsed.adminSheetLink ?? null,
        deviceClientPrefs:
          parsed.deviceClientPrefs && typeof parsed.deviceClientPrefs === 'object'
            ? parsed.deviceClientPrefs
            : {},
        paymentOrders:
          parsed.paymentOrders && typeof parsed.paymentOrders === 'object'
            ? parsed.paymentOrders
            : {},
        contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
      };
      if (
        purgedDemoRecords ||
        !parsed.adminSessionSecret ||
        !parsed.playerSessionSecret
      ) {
        saveState(loaded);
      }
      return loaded;
    } catch {
      // Fallback to fresh initialized state
    }
  }

  const initial: PersistedState = {
    adminPasswordHash: null,
    adminSessionSecret:
      (process.env.ADMIN_SESSION_SECRET || '').trim() ||
      crypto.randomBytes(32).toString('hex'),
    playerSessionSecret:
      (process.env.PLAYER_SESSION_SECRET || '').trim() ||
      crypto.randomBytes(32).toString('hex'),
    siteConfig: { ...DEFAULT_SITE_CONFIG },
    users: {},
    userPasswords: {},
    userControlPasswords: {},
    userRecoveryHashes: {},
    recoveryRequests: [],
    recoveryResetCodes: {},
    nextPlayerSeq: 1,
    shortIdIndex: {},
    fixedRoomIndex: {},
    fixedGamingIndex: {},
    usernameIndex: {},
    activityLogs: [],
    arenaLeaderboard: {},
    usedSketchFingerprints: [],
    usedSketchWords: [],
    notifications: {},
    friendships: {},
    friendRequests: {},
    friendTags: {},
    guilds: {},
    guildChat: {},
    globalChat: [],
    moments: [],
    stories: [],
    directMessages: [],
    tournaments: [],
    squadChat: [],
    userVaults: {},
    adminSheetLink: null,
    deviceClientPrefs: {},
    paymentOrders: {},
    contactMessages: [],
  };
  saveState(initial);
  return initial;
}

const statePersistence = createAsyncStateSaver<PersistedState>(DATA_DIR, STATE_FILE);

function saveState(next: PersistedState): void {
  statePersistence.scheduleSave(next);
}

function saveStateImmediate(next: PersistedState): void {
  statePersistence.scheduleImmediate(next);
}

const state = loadState();
if (statePersistence.hasPendingWrites()) {
  statePersistence.flushSync(state);
}

for (const sig of ['SIGINT', 'SIGTERM', 'beforeExit'] as const) {
  process.on(sig, () => {
    statePersistence.flushSync(state);
  });
}

function makeSvgAvatar(initials: string, bgHex: string, accentHex: string): string {
  const safeInit = initials.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || 'PP';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgHex}"/><stop offset="100%" stop-color="${accentHex}"/></linearGradient></defs><rect width="120" height="120" rx="28" fill="url(#g)"/><circle cx="60" cy="46" r="22" fill="rgba(255,255,255,0.22)"/><text x="60" y="71" text-anchor="middle" font-family="system-ui,sans-serif" font-size="38" font-weight="800" fill="#ffffff">${safeInit}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// All player accounts, guilds, and chat records are created live via real registration and API endpoints.

const DEFAULT_PRIVACY_PREFS: ServerPrivacyPrefs = {
  showCity: false,
  showBio: false,
  showRoomId: false,
  showGamingStats: false,
};

const RESERVED_HANDLES = new Set([
  'admin',
  'rainaksh',
  'ioisplay',
  'support',
  'system',
  'root',
  'moderator',
  'staff',
  'official',
  'help',
  'security',
  'api',
  'guest',
  'owner',
  'superuser',
  'superadmin',
]);

function normalizePrivacyPrefs(raw?: Partial<ServerPrivacyPrefs> | null): ServerPrivacyPrefs {
  return {
    showCity: Boolean(raw?.showCity),
    showBio: Boolean(raw?.showBio),
    showRoomId: Boolean(raw?.showRoomId),
    showGamingStats: Boolean(raw?.showGamingStats),
  };
}

function resolveServerAvatar(url?: string | null): string {
  if (!url || !url.trim()) return './assets/rgn-logo.jpg';
  const trimmed = url.trim();
  if (trimmed.startsWith('data:image/svg+xml')) return './assets/rgn-logo.jpg';
  return trimmed;
}

function toPublicUserRecord(rec: ServerUserRecord): ServerUserRecord {
  const safeCopy = { ...rec } as ServerUserRecord & Record<string, unknown>;
  delete safeCopy.password;
  delete safeCopy.passwordHash;
  delete safeCopy.passwordSalt;
  delete safeCopy.controlPassword;
  delete safeCopy.controlPasswordHash;
  delete safeCopy.controlPasswordSalt;
  delete safeCopy.pinHash;
  delete safeCopy.pinSalt;
  delete safeCopy.salt;
  delete safeCopy.hash;
  const isOwner = rec.uid === 'admin_rainaksh';
  return {
    ...safeCopy,
    avatarUrl: resolveServerAvatar(rec.avatarUrl),
    privacyPrefs: normalizePrivacyPrefs(rec.privacyPrefs),
    mustChangePassword: Boolean(rec.mustChangePassword),
    tokenVersion: rec.tokenVersion ?? 1,
    controlTokenVersion: rec.controlTokenVersion ?? 1,
    hasPassword: Boolean(state.userPasswords[rec.uid]),
    hasRecoveryKey: Boolean(state.userRecoveryHashes[rec.uid]),
    canAccessControl: isOwner || Boolean(rec.canAccessControl),
    hasControlPassword: Boolean(state.userControlPasswords[rec.uid]),
    isMasterOwner: isOwner,
  };
}

function isCodeGloballyTaken(rawCode: string, excludeUid?: string): boolean {
  const clean = rawCode.trim();
  if (!clean) return false;
  const upper = clean.toUpperCase();
  const lower = clean.toLowerCase();
  if (RESERVED_HANDLES.has(lower) && !(lower === 'rainaksh' && excludeUid === 'admin_rainaksh')) {
    return true;
  }
  for (const u of Object.values(state.users)) {
    if (excludeUid && u.uid === excludeUid) continue;
    if (
      u.shortUserId.toUpperCase() === upper ||
      u.fixedRoomId.toUpperCase() === upper ||
      u.fixedGamingId.toUpperCase() === upper ||
      (u.username && u.username.toLowerCase() === lower)
    ) {
      return true;
    }
  }
  return false;
}

function extractNameInitials(fullName?: string): string {
  const words = String(fullName || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Za-z]/g, '').toUpperCase())
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[words.length - 1].charAt(0)}`;
  }
  if (words.length === 1) {
    if (words[0].length >= 2) return words[0].slice(0, 2);
    return `${words[0]}X`;
  }
  return 'PL';
}

function getNextRgnSequence(): number {
  let maxSeq = 0;
  for (const u of Object.values(state.users)) {
    if (!u || u.uid === 'admin_rainaksh' || u.shortUserId === 'RAINAKSH') continue;
    const m = /^RGN([0-9]{2,6})[A-Z]{2}$/.exec(String(u.shortUserId || '').toUpperCase());
    if (m) {
      maxSeq = Math.max(maxSeq, Number(m[1]));
    }
  }
  const storedNext = Number.isFinite(Number(state.nextPlayerSeq)) ? Number(state.nextPlayerSeq) : 1;
  return Math.max(1, storedNext, maxSeq + 1);
}

function generateUniqueShortId(fullName?: string): string {
  const initials = extractNameInitials(fullName);
  let seq = getNextRgnSequence();
  for (let i = 0; i < 500; i++) {
    const candidate = `RGN${String(seq).padStart(2, '0')}${initials}`;
    const seqUsed = Object.keys(state.shortIdIndex).some((k) => {
      const m = /^RGN([0-9]{2,6})[A-Z]{2}$/.exec(k);
      return m && Number(m[1]) === seq;
    });
    if (!seqUsed && !state.shortIdIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      state.nextPlayerSeq = seq + 1;
      return candidate;
    }
    seq++;
  }
  const fallbackSeq = Math.max(seq, Date.now() % 100000);
  state.nextPlayerSeq = fallbackSeq + 1;
  return `RGN${String(fallbackSeq).padStart(2, '0')}${initials}`;
}

function generatePersonalRecoveryKey(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < 12; i++) {
    raw += alphabet[bytes[i] % alphabet.length];
  }
  return `RGN-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function normalizeRecoveryInput(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function generateUniqueFixedRoomId(): string {
  const startNum = 1001;
  for (let n = startNum; n < startNum + 800; n++) {
    const candidate = String(n);
    if (!state.fixedRoomIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      return candidate;
    }
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = String(crypto.randomInt(2000, 99999));
    if (!state.fixedRoomIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      return candidate;
    }
  }
  return String(Date.now()).slice(-5);
}

function generateUniqueFixedGamingId(): string {
  const startNum = 8801;
  for (let n = startNum; n < startNum + 800; n++) {
    const candidate = `GM${n}`;
    if (!state.fixedGamingIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      return candidate;
    }
  }
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = `GM${crypto.randomInt(2000, 9999)}`;
    if (!state.fixedGamingIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      return candidate;
    }
  }
  return `GM${Date.now().toString().slice(-4)}`;
}

function isValidUsername(raw: string): boolean {
  return /^[a-z0-9]{3,20}$/.test(raw) && !RESERVED_HANDLES.has(raw.toLowerCase());
}

function isValidShortId(raw: string): boolean {
  return /^(RGN[0-9]{2,6}[A-Z]{2}|PLAYERRK[0-9]{2,6}|RAINAKSH)$/.test(raw);
}

function generateAutoUsername(seed: string): string {
  const base =
    seed
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 12) || 'player';
  const safeBase = base.length >= 3 && !RESERVED_HANDLES.has(base) ? base : `plyr${base}`;
  if (!state.usernameIndex[safeBase] && !isCodeGloballyTaken(safeBase)) {
    return safeBase;
  }
  for (let i = 1; i < 999; i++) {
    const candidate = `${safeBase.slice(0, 15)}${i}`;
    if (!state.usernameIndex[candidate] && !isCodeGloballyTaken(candidate)) {
      return candidate;
    }
  }
  return `plyr${Date.now().toString().slice(-6)}`;
}

function ensureUserVault(uid: string): ServerUserVault {
  const rec = state.users[uid];
  let vault = state.userVaults[uid];
  if (!vault) {
    const emptyWall: ServerGiftWallSummary = rec?.giftWall || {
      sentCount: 0,
      receivedCount: 0,
      totalCoinsGifted: 0,
      totalCharmsFromGifts: 0,
      giftsReceivedCounts: {},
      giftsSentCounts: {},
    };
    vault = {
      uid,
      shortUserId: rec?.shortUserId || 'RGN00PL',
      username: rec?.username,
      name: rec?.name || 'Player',
      activityHistory: state.activityLogs.filter((l) => l.userId === uid),
      nameHistory: rec
        ? [
            {
              id: `nm_${crypto.randomBytes(4).toString('hex')}`,
              newName: rec.name,
              newUsername: rec.username,
              changedBy: 'system',
              timestamp: rec.joinedDate || new Date().toISOString(),
            },
          ]
        : [],
      coinsHistory: [],
      coinsClaimHistory: [],
      coinsBuyHistory: [],
      taskHistory: [],
      giftHistory: [],
      charmHistory: [],
      giftWall: emptyWall,
      updatedAt: new Date().toISOString(),
    };
    state.userVaults[uid] = vault;
  } else if (rec) {
    vault.shortUserId = rec.shortUserId;
    vault.username = rec.username;
    vault.name = rec.name;
    if (!vault.giftWall) {
      vault.giftWall = {
        sentCount: 0,
        receivedCount: 0,
        totalCoinsGifted: 0,
        totalCharmsFromGifts: 0,
        giftsReceivedCounts: {},
        giftsSentCounts: {},
      };
    }
  }
  return vault;
}

function recordNameChange(
  uid: string,
  prevName: string | undefined,
  newName: string,
  prevUsername: string | undefined,
  newUsername: string | undefined,
  changedBy: 'user' | 'admin' | 'system'
) {
  if (prevName === newName && prevUsername === newUsername) return;
  const vault = ensureUserVault(uid);
  vault.nameHistory.unshift({
    id: `nm_${crypto.randomBytes(5).toString('hex')}`,
    previousName: prevName,
    newName,
    previousUsername: prevUsername,
    newUsername,
    changedBy,
    timestamp: new Date().toISOString(),
  });
  vault.updatedAt = new Date().toISOString();
}

function recordCoinsLedger(
  uid: string,
  entry: {
    kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
    amountCoins: number;
    balanceAfter: number;
    source: string;
    details: string;
    itemId?: string;
  }
) {
  const vault = ensureUserVault(uid);
  const full = {
    ...entry,
    id: `coin_${crypto.randomBytes(5).toString('hex')}`,
    timestamp: new Date().toISOString(),
  };
  vault.coinsHistory.unshift(full);
  if (entry.kind === 'claim' || entry.kind === 'combo_refund' || entry.kind === 'credit') {
    vault.coinsClaimHistory.unshift(full);
  }
  if (entry.kind === 'buy') {
    vault.coinsBuyHistory.unshift(full);
  }
  vault.updatedAt = full.timestamp;
}

function recordCharmLedger(uid: string, amount: number, totalAfter: number, source: string) {
  if (!amount) return;
  const vault = ensureUserVault(uid);
  const now = new Date().toISOString();
  vault.charmHistory.unshift({
    id: `chm_${crypto.randomBytes(5).toString('hex')}`,
    amount,
    totalAfter,
    source,
    timestamp: now,
  });
  vault.updatedAt = now;
}

function appendActivity(entry: Omit<UserActivityLog, 'id' | 'timestamp'>): UserActivityLog {
  const log: UserActivityLog = {
    ...entry,
    id: `act_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
  };
  state.activityLogs.unshift(log);
  if (state.activityLogs.length > 2000) {
    state.activityLogs = state.activityLogs.slice(0, 2000);
  }
  const userRec = state.users[entry.userId];
  if (userRec) {
    userRec.lastActiveAt = log.timestamp;
    userRec.lastModuleUsed = entry.module;
    userRec.totalActionsCount = (userRec.totalActionsCount || 0) + 1;
    const vault = ensureUserVault(entry.userId);
    vault.activityHistory.unshift(log);
    vault.updatedAt = log.timestamp;
  }
  saveState(state);
  return log;
}

function hashPasscodeScrypt(passcode: string, salt?: string): { salt: string; hash: string } {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, usedSalt, 64).toString('hex');
  return { salt: usedSalt, hash: derived };
}

function verifyScryptHash(input: string, stored: { salt: string; hash: string }): boolean {
  const candidate = hashPasscodeScrypt(input, stored.salt);
  const a = Buffer.from(candidate.hash, 'hex');
  const b = Buffer.from(stored.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function hashPasscodeScryptAsync(
  passcode: string,
  salt?: string
): Promise<{ salt: string; hash: string }> {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  return new Promise((resolve, reject) => {
    crypto.scrypt(passcode, usedSalt, 64, (err, derived) => {
      if (err) {
        reject(err);
        return;
      }
      resolve({ salt: usedSalt, hash: derived.toString('hex') });
    });
  });
}

async function verifyScryptHashAsync(
  input: string,
  stored: { salt: string; hash: string }
): Promise<boolean> {
  const candidate = await hashPasscodeScryptAsync(input, stored.salt);
  const a = Buffer.from(candidate.hash, 'hex');
  const b = Buffer.from(stored.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function verifyPasscodeTimingSafe(input: string): boolean {
  const envPasscode = (process.env.ADMIN_CONTROL_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    const a = crypto.createHash('sha256').update(input).digest();
    const b = crypto.createHash('sha256').update(envPasscode).digest();
    return crypto.timingSafeEqual(a, b);
  }
  if (!state.adminPasswordHash) return false;
  return verifyScryptHash(input, state.adminPasswordHash);
}

function issueAdminToken(subject: string): { token: string; expiresAt: number } {
  const isOwner = subject === 'admin_rainaksh';
  const ttlMs = isOwner ? 365 * 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000;
  const expiresAt = Date.now() + ttlMs;
  const cver = state.users[subject]?.controlTokenVersion ?? 1;
  const payload = Buffer.from(
    JSON.stringify({ sub: subject, role: 'admin', owner: isOwner, cver, exp: expiresAt })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', state.adminSessionSecret)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function ensurePrimaryAdminAccount(): void {
  const adminUid = 'admin_rainaksh';
  const existing = state.users[adminUid];
  const fixedRoomId =
    existing?.fixedRoomId && /^[0-9]{4,8}$/.test(existing.fixedRoomId)
      ? existing.fixedRoomId
      : '9001';
  const fixedGamingId =
    existing?.fixedGamingId && /^GM[0-9]{4,6}$/.test(existing.fixedGamingId)
      ? existing.fixedGamingId
      : 'GM9001';

  const adminRecord: ServerUserRecord = existing
    ? {
        ...existing,
        uid: adminUid,
        shortUserId: 'RAINAKSH',
        fixedRoomId,
        fixedGamingId,
        username: 'rainaksh',
        role: 'admin',
        approvalStatus: 'approved',
        kycStatus: 'verified',
        tier: existing.tier || 'Platinum',
        membershipTier: 'PREMIUM',
        privacyPrefs: normalizePrivacyPrefs(existing.privacyPrefs),
        tokenVersion: existing.tokenVersion ?? 1,
        mustChangePassword: false,
      }
    : {
        uid: adminUid,
        shortUserId: 'RAINAKSH',
        fixedRoomId,
        fixedGamingId,
        username: 'rainaksh',
        name: 'Admin RAINAKSH',
        email: 'rainaksh@ioisplay.gg',
        avatarUrl: './assets/rgn-logo.jpg',
        avatarFrame: 'frame_gold',
        activeness: 100,
        claimedActivenessChests: [],
        completedTaskIds: [],
        ownedRingIds: [],
        ownedFrameIds: ['frame_none', 'frame_gold'],
        ownedSkinIds: [],
        approvalStatus: 'approved',
        bio: 'Verified Platform Administrator & Gaming Lead',
        city: 'India',
        coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
        privacyPrefs: { ...DEFAULT_PRIVACY_PREFS },
        tokenVersion: 1,
        mustChangePassword: false,
        role: 'admin',
        tier: 'Platinum',
        membershipTier: 'PREMIUM',
        kycStatus: 'verified',
        coinsBalance: 15000,
        xp: 1200,
        level: 5,
        charmPoints: 500,
        gamesPlayed: 0,
        gamesWon: 0,
        winStreak: 0,
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActiveAt: new Date().toISOString(),
        lastModuleUsed: 'admin_control',
        totalActionsCount: 1,
      };

  state.users[adminUid] = adminRecord;
  state.shortIdIndex['RAINAKSH'] = adminUid;
  state.usernameIndex['rainaksh'] = adminUid;
  state.fixedRoomIndex[fixedRoomId] = adminUid;
  state.fixedGamingIndex[fixedGamingId] = adminUid;

  const envAdminPassword = (process.env.ADMIN_LOGIN_PASSWORD || '').trim();
  if (envAdminPassword) {
    state.userPasswords[adminUid] = hashPasscodeScrypt(envAdminPassword);
  } else if (!state.userPasswords[adminUid]) {
    state.userPasswords[adminUid] = hashPasscodeScrypt('829832');
  }

  ensureUserVault(adminUid);
  saveState(state);
  statePersistence.flushSync(state);
}

ensurePrimaryAdminAccount();

// O(1) in-memory email index so registration & availability checks stay instant at scale
const emailIndex = new Map<string, string>();
for (const u of Object.values(state.users)) {
  if (u?.email) {
    emailIndex.set(u.email.toLowerCase(), u.uid);
  }
}

function setEmailIndex(uid: string, nextEmail: string, prevEmail?: string): void {
  if (prevEmail) {
    const prevKey = prevEmail.toLowerCase();
    if (emailIndex.get(prevKey) === uid) {
      emailIndex.delete(prevKey);
    }
  }
  if (nextEmail) {
    emailIndex.set(nextEmail.toLowerCase(), uid);
  }
}

function verifyAdminSession(
  authHeader?: string
): { uid: string; isMasterOwner: boolean } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', state.adminSessionSecret)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      owner?: boolean;
      cver?: number;
      exp?: number;
    };
    if (parsed.role !== 'admin' || typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    const sub = String(parsed.sub || '');
    if (!sub) return null;
    if (sub === 'admin_rainaksh') {
      return { uid: sub, isMasterOwner: true };
    }
    const rec = state.users[sub];
    if (!rec || !rec.canAccessControl || !state.userControlPasswords[sub]) {
      return null;
    }
    const expectedCver = rec.controlTokenVersion ?? 1;
    if ((parsed.cver ?? 1) !== expectedCver) {
      return null;
    }
    return { uid: sub, isMasterOwner: false };
  } catch {
    return null;
  }
}

function verifyAdminToken(authHeader?: string): boolean {
  return Boolean(verifyAdminSession(authHeader));
}

function issuePlayerToken(uid: string, tokenVersion?: number): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + 365 * 24 * 60 * 60 * 1000;
  const ver = tokenVersion ?? state.users[uid]?.tokenVersion ?? 1;
  const payload = Buffer.from(
    JSON.stringify({ sub: uid, role: 'player', ver, exp: expiresAt })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', state.playerSessionSecret)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

function verifyPlayerToken(authHeader?: string): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', state.playerSessionSecret)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: string;
      role?: string;
      ver?: number;
      exp?: number;
    };
    if (
      parsed.role === 'player' &&
      typeof parsed.sub === 'string' &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    ) {
      const rec = state.users[parsed.sub];
      if (rec) {
        const currentVer = rec.tokenVersion ?? 1;
        const tokenVer = typeof parsed.ver === 'number' ? parsed.ver : 1;
        if (tokenVer !== currentVer) return null;
      }
      return parsed.sub;
    }
    return null;
  } catch {
    return null;
  }
}

const PLAYER_COOKIE_NAME = 'ioisplay_player_session';
const DEVICE_COOKIE_NAME = 'ioisplay_device_id';

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function appendCookieHeader(res: express.Response, cookieLine: string) {
  const existing = res.getHeader('Set-Cookie');
  if (!existing) {
    res.setHeader('Set-Cookie', cookieLine);
  } else if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, cookieLine]);
  } else {
    res.setHeader('Set-Cookie', [String(existing), cookieLine]);
  }
}

function buildCookieString(
  name: string,
  value: string,
  maxAgeSec: number,
  req: express.Request
): string {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  const forwardedSsl = String(req.headers['x-forwarded-ssl'] || '').toLowerCase();
  const originHeader = String(req.headers.origin || req.headers.referer || '').toLowerCase();
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const isLocalPlainHttp =
    !req.secure &&
    forwardedProto.length === 0 &&
    !originHeader.startsWith('https://') &&
    (hostHeader.startsWith('localhost') || hostHeader.startsWith('127.0.0.1'));
  const isHttps =
    !isLocalPlainHttp &&
    (req.secure ||
      req.protocol === 'https' ||
      forwardedProto.includes('https') ||
      forwardedSsl === 'on' ||
      originHeader.startsWith('https://'));
  const sameSite = isHttps ? 'SameSite=None; Secure; Partitioned' : 'SameSite=Lax';
  return `${name}=${encodeURIComponent(value)}; HttpOnly; Path=/; Max-Age=${maxAgeSec}; ${sameSite}`;
}

function setPlayerSessionCookie(res: express.Response, req: express.Request, token: string) {
  appendCookieHeader(res, buildCookieString(PLAYER_COOKIE_NAME, token, 365 * 24 * 60 * 60, req));
}

function clearPlayerSessionCookie(res: express.Response, req: express.Request) {
  appendCookieHeader(res, buildCookieString(PLAYER_COOKIE_NAME, '', 0, req));
}

function ensureDeviceIdCookie(req: express.Request, res: express.Response): string {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[DEVICE_COOKIE_NAME];
  if (existing && /^[a-f0-9]{16,64}$/.test(existing)) {
    return existing;
  }
  const fresh = crypto.randomBytes(16).toString('hex');
  appendCookieHeader(res, buildCookieString(DEVICE_COOKIE_NAME, fresh, 365 * 24 * 60 * 60, req));
  return fresh;
}

function extractPlayerUid(req: express.Request): string | null {
  const headerAuth = req.headers.authorization;
  if (headerAuth) {
    const uid = verifyPlayerToken(headerAuth);
    if (uid) return uid;
  }
  const bodyToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  if (bodyToken) {
    const uid = verifyPlayerToken(`Bearer ${bodyToken}`);
    if (uid) return uid;
  }
  const cookieToken = parseCookies(req.headers.cookie)[PLAYER_COOKIE_NAME];
  if (cookieToken) {
    return verifyPlayerToken(`Bearer ${cookieToken}`);
  }
  return null;
}

function sanitizeClientPrefsPatch(raw: Record<string, unknown>): ServerClientPreferences {
  const patch: ServerClientPreferences = {};
  if (typeof raw.darkMode === 'boolean') {
    patch.darkMode = raw.darkMode;
  }
  if (typeof raw.soundEnabled === 'boolean') {
    patch.soundEnabled = raw.soundEnabled;
  }
  if (
    typeof raw.language === 'string' &&
    ['en', 'hi', 'hinglish', 'es', 'ar'].includes(raw.language)
  ) {
    patch.language = raw.language as ServerClientPreferences['language'];
  }
  if (raw.alertPrefs && typeof raw.alertPrefs === 'object') {
    const ap = raw.alertPrefs as Record<string, unknown>;
    patch.alertPrefs = {
      tournaments: ap.tournaments !== false,
      guildAndChat: ap.guildAndChat !== false,
      rewardsAndStreaks: ap.rewardsAndStreaks !== false,
    };
  }
  if (Array.isArray(raw.wallpapers)) {
    patch.wallpapers = raw.wallpapers
      .slice(0, 24)
      .filter((w) => w && typeof w === 'object')
      .map((w) => {
        const item = { ...(w as Record<string, unknown>) };
        if (typeof item.imageUrl === 'string' && item.imageUrl && !isSafeHttpOrMediaUrl(item.imageUrl, { allowRelativeAsset: true })) {
          delete item.imageUrl;
        }
        if (typeof item.videoUrl === 'string' && item.videoUrl && !isSafeHttpOrMediaUrl(item.videoUrl)) {
          delete item.videoUrl;
        }
        return item;
      });
  }
  if (typeof raw.activeWallpaperId === 'string' && raw.activeWallpaperId.trim()) {
    patch.activeWallpaperId = raw.activeWallpaperId.trim().slice(0, 80);
  }
  if (raw.pageWallpapers && typeof raw.pageWallpapers === 'object') {
    const allowedScreens = new Set([
      'home',
      'arena',
      'voice3d',
      'social',
      'shop',
      'squad',
      'daily',
      'maps',
      'workspace',
      'admin',
    ]);
    const nextMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw.pageWallpapers as Record<string, unknown>).slice(0, 20)) {
      if (allowedScreens.has(k) && typeof v === 'string' && v.trim()) {
        nextMap[k] = v.trim().slice(0, 80);
      }
    }
    patch.pageWallpapers = nextMap;
  }
  if (Array.isArray(raw.workspaceNotes)) {
    patch.workspaceNotes = raw.workspaceNotes.slice(0, 50).filter((n) => n && typeof n === 'object') as Array<Record<string, unknown>>;
  }
  if (raw.typingHistoryMap && typeof raw.typingHistoryMap === 'object') {
    const sanitizedMap: Record<string, { wpm: number; accuracy: number; sessions: number }> = {};
    for (const [k, v] of Object.entries(raw.typingHistoryMap as Record<string, unknown>).slice(0, 120)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      sanitizedMap[k] = {
        wpm: Math.max(0, Math.min(300, Math.round(Number(entry.wpm) || 0))),
        accuracy: Math.max(0, Math.min(100, Math.round(Number(entry.accuracy) || 0))),
        sessions: Math.max(0, Math.min(500, Math.round(Number(entry.sessions) || 0))),
      };
    }
    patch.typingHistoryMap = sanitizedMap;
  }
  return patch;
}

function getMergedClientPrefs(deviceId: string, uid: string | null): ServerClientPreferences {
  const devicePrefs = state.deviceClientPrefs[deviceId] || {};
  const userPrefs = uid && state.users[uid]?.clientPrefs ? state.users[uid].clientPrefs! : {};
  return {
    darkMode: userPrefs.darkMode ?? devicePrefs.darkMode ?? false,
    soundEnabled: userPrefs.soundEnabled ?? devicePrefs.soundEnabled ?? true,
    language: userPrefs.language ?? devicePrefs.language ?? 'hinglish',
    alertPrefs: userPrefs.alertPrefs ?? devicePrefs.alertPrefs ?? {
      tournaments: true,
      guildAndChat: true,
      rewardsAndStreaks: true,
    },
    wallpapers: userPrefs.wallpapers ?? devicePrefs.wallpapers,
    activeWallpaperId: userPrefs.activeWallpaperId ?? devicePrefs.activeWallpaperId,
    pageWallpapers: userPrefs.pageWallpapers ?? devicePrefs.pageWallpapers,
    workspaceNotes: userPrefs.workspaceNotes ?? devicePrefs.workspaceNotes,
    typingHistoryMap: userPrefs.typingHistoryMap ?? devicePrefs.typingHistoryMap,
    pendingRegistration: devicePrefs.pendingRegistration ?? null,
  };
}

function decodeHtmlEntitiesSafe(raw: string): string {
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&ndash;/g, '-')
    .replace(/&mdash;/g, '—')
    .replace(/&eacute;/g, 'é');
}

const WHEEL_PRIZES = [
  { coins: 100, xp: 60, charms: 15 },
  { coins: 200, xp: 120, charms: 30 },
  { coins: 75, xp: 45, charms: 10 },
  { coins: 350, xp: 200, charms: 60 },
  { coins: 150, xp: 90, charms: 25 },
  { coins: 250, xp: 150, charms: 45 },
  { coins: 500, xp: 300, charms: 100 },
  { coins: 125, xp: 75, charms: 20 },
];

const CURATED_TRIVIA_FALLBACK = [
  {
    id: 'triv_1',
    category: 'Multiplayer Gaming',
    difficulty: 'easy',
    question: 'Which protocol enables real-time two-way multiplayer state synchronization in web games?',
    correctAnswer: 'WebSocket',
    options: ['WebSocket', 'SMTP', 'FTP', 'POP3'],
  },
  {
    id: 'triv_2',
    category: '3D Graphics',
    difficulty: 'medium',
    question: 'Which rendering API powers hardware-accelerated 3D avatars and stage particles in modern browsers?',
    correctAnswer: 'WebGL',
    options: ['WebGL', 'SOAP', 'CSV', 'SSH'],
  },
  {
    id: 'triv_3',
    category: 'Science & Space',
    difficulty: 'medium',
    question: 'What is the approximate escape velocity needed to leave Earth orbit?',
    correctAnswer: '11.2 km/s',
    options: ['11.2 km/s', '3.4 km/s', '42.0 km/s', '1.6 km/s'],
  },
  {
    id: 'triv_4',
    category: 'Esports & Strategy',
    difficulty: 'easy',
    question: 'In a standard Connect-4 duel grid, how many columns wide is the board?',
    correctAnswer: '7 columns',
    options: ['7 columns', '5 columns', '10 columns', '12 columns'],
  },
];

// Connect-4 4-in-a-row checker
function checkConnect4Win(board: number[][], piece: number): [number, number][] | null {
  const rows = 6;
  const cols = 7;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c <= cols - 4; c++) {
      if (
        board[r][c] === piece &&
        board[r][c + 1] === piece &&
        board[r][c + 2] === piece &&
        board[r][c + 3] === piece
      ) {
        return [
          [r, c],
          [r, c + 1],
          [r, c + 2],
          [r, c + 3],
        ];
      }
    }
  }
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r <= rows - 4; r++) {
      if (
        board[r][c] === piece &&
        board[r + 1][c] === piece &&
        board[r + 2][c] === piece &&
        board[r + 3][c] === piece
      ) {
        return [
          [r, c],
          [r + 1, c],
          [r + 2, c],
          [r + 3, c],
        ];
      }
    }
  }
  for (let r = 0; r <= rows - 4; r++) {
    for (let c = 0; c <= cols - 4; c++) {
      if (
        board[r][c] === piece &&
        board[r + 1][c + 1] === piece &&
        board[r + 2][c + 2] === piece &&
        board[r + 3][c + 3] === piece
      ) {
        return [
          [r, c],
          [r + 1, c + 1],
          [r + 2, c + 2],
          [r + 3, c + 3],
        ];
      }
    }
  }
  for (let r = 3; r < rows; r++) {
    for (let c = 0; c <= cols - 4; c++) {
      if (
        board[r][c] === piece &&
        board[r - 1][c + 1] === piece &&
        board[r - 2][c + 2] === piece &&
        board[r - 3][c + 3] === piece
      ) {
        return [
          [r, c],
          [r - 1, c + 1],
          [r - 2, c + 2],
          [r - 3, c + 3],
        ];
      }
    }
  }
  return null;
}

const LUDO_SAFE_TILES = new Set([0, 6, 12, 18, 24, 30]);
const LUDO_COLORS = ['#10b981', '#e11d48', '#2563eb', '#f59e0b'];

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(applySecurityHeaders);
  app.use(express.json({ limit: '4mb' }));

  const DEFAULT_SERVER_AVATAR_SVG = './assets/rgn-logo.jpg';

  // Scoped CORS exclusively for public external registration bridge endpoints (e.g. rainaksh.github.io)
  const EXTERNAL_REG_PATHS = new Set([
    '/api/external/register',
    '/api/external/health',
    '/api/users/register',
    '/api/auth/register',
  ]);
  app.use(createScopedBridgeCorsMiddleware(EXTERNAL_REG_PATHS));
  app.use('/api', createApiCorsMiddleware());

  // Enforce Origin / Host / X-Requested-With check on cookie-authenticated mutations
  app.use('/api', (req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return next();
    }
    const authHeader = String(req.headers.authorization || '');
    const cookieToken = parseCookies(req.headers.cookie)[PLAYER_COOKIE_NAME];
    if (!cookieToken || authHeader.startsWith('Bearer ')) {
      return next();
    }
    if (req.headers['x-requested-with']) {
      return next();
    }
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (rawOrigin) {
      try {
        const originHost = new URL(rawOrigin).host.toLowerCase();
        if (forwardedHost && originHost === forwardedHost) {
          return next();
        }
      } catch {
        // Fall through to rejection
      }
      return res.status(403).json({ error: 'Cross-site request blocked.' });
    }
    return next();
  });

  // Async gzip compression for /api JSON responses >= 1KB
  app.use('/api', (req, res, next) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(acceptEncoding)) {
      return next();
    }
    const origJson = res.json.bind(res);
    res.json = ((body?: unknown) => {
      try {
        const jsonStr = JSON.stringify(body);
        if (!jsonStr || jsonStr.length < 1024 || res.headersSent) {
          return origJson(body);
        }
        zlib.gzip(jsonStr, { level: 5 }, (err, compressed) => {
          if (err || res.headersSent) {
            return origJson(body);
          }
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Content-Length', String(compressed.length));
          res.end(compressed);
        });
        return res;
      } catch {
        return origJson(body);
      }
    }) as express.Response['json'];
    next();
  });

  app.use(['/api/auth', '/api/admin'], (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  const dummyPasswordHash = hashPasscodeScrypt(crypto.randomBytes(24).toString('hex'));

  const authRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 25,
    keyPrefix: 'auth',
    message: 'Too many authentication attempts. Please wait a minute before retrying.',
  });
  const bridgeRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 20,
    keyPrefix: 'bridge',
    message: 'External bridge rate limit reached. Please try again shortly.',
  });
  const paymentRateLimiter = createRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    keyPrefix: 'payments',
    message: 'Too many payment checkout requests. Please wait a moment.',
  });

  const CURATED_SKETCH_POOL = [
    'Sunset', 'Rocket', 'Dragon', 'Crown', 'Guitar', 'Castle', 'Spaceship', 'Lighthouse',
    'Phoenix', 'Compass', 'Butterfly', 'Volcano', 'Telescope', 'Diamond', 'Waterfall', 'Lantern',
    'Rainbow', 'Trophy', 'Anchor', 'Pyramid', 'Microscope', 'Snowman', 'Balloon', 'Waterfall',
  ];
  const onlineUidSet = new Set<string>();
  const onlineSocketCounts = new Map<string, number>();
  let latestBroadcastWs: ((message: { type: string; payload: unknown }) => void) | null = null;

  function pushUserNotification(
    uid: string,
    notif: Omit<ServerNotification, 'id' | 'timestamp' | 'read'>
  ): ServerNotification {
    const entry: ServerNotification = {
      id: `notif_${crypto.randomBytes(6).toString('hex')}`,
      title: notif.title.slice(0, 120),
      message: notif.message.slice(0, 400),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      read: false,
      type: notif.type,
    };
    const list = state.notifications[uid] || [];
    state.notifications[uid] = [entry, ...list].slice(0, 60);
    saveState(state);
    latestBroadcastWs?.({
      type: 'notifications:update',
      payload: { uid, notifications: state.notifications[uid] },
    });
    return entry;
  }

  function buildDirectoryForUser(viewerUid: string, searchFilter?: string) {
    const viewerFriends = new Set(state.friendships[viewerUid] || []);
    const incomingSet = new Set(state.friendRequests[viewerUid] || []);
    const q = (searchFilter || '').trim().toLowerCase().replace(/^@/, '');

    return Object.values(state.users)
      .filter((u) => {
        if (u.uid === viewerUid) return false;
        if (u.uid === 'usr_88291' && u.email === 'priya.sharma@pulseplay.gg') return false;
        if (!q) return true;
        return (
          u.name.toLowerCase().includes(q) ||
          u.shortUserId.toLowerCase().includes(q) ||
          (u.username || '').toLowerCase().includes(q) ||
          (u.city || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt))
      .slice(0, 60)
      .map((u) => {
        const targetIncoming = new Set(state.friendRequests[u.uid] || []);
        let relationship: 'friend' | 'incoming_request' | 'outgoing_request' | 'suggested' = 'suggested';
        if (viewerFriends.has(u.uid)) relationship = 'friend';
        else if (incomingSet.has(u.uid)) relationship = 'incoming_request';
        else if (targetIncoming.has(viewerUid)) relationship = 'outgoing_request';

        const otherFriends = state.friendships[u.uid] || [];
        const mutualFriends = otherFriends.filter((id) => viewerFriends.has(id)).length;
        const isOnline =
          onlineUidSet.has(u.uid) || Date.now() - new Date(u.lastActiveAt).getTime() < 5 * 60 * 1000;
        const relTag = state.friendTags[viewerUid]?.[u.uid];

        return {
          id: u.uid,
          shortUserId: u.shortUserId,
          username: u.username,
          name: u.name,
          avatarUrl:
            u.avatarUrl || DEFAULT_SERVER_AVATAR_SVG,
          avatarFrame: u.avatarFrame || 'frame_none',
          bio: u.bio || `${u.tier} ioisplay Player · Lvl ${u.level}`,
          status: isOnline ? ('online' as const) : ('offline' as const),
          relationship,
          relationshipTag: relTag,
          mutualFriends,
          level: u.level,
          charmPoints: u.charmPoints,
        };
      });
  }

  function resolveReferrerUidFromCode(rawCode?: unknown, excludeUid?: string): string | undefined {
    if (typeof rawCode !== 'string' || !rawCode.trim()) return undefined;
    const clean = rawCode.trim().replace(/^@/, '');
    const upper = clean.toUpperCase();
    const lower = clean.toLowerCase();
    const match =
      (isValidShortId(upper) ? state.shortIdIndex[upper] : undefined) ||
      (isValidUsername(lower) ? state.usernameIndex[lower] : undefined);
    if (!match || (excludeUid && match === excludeUid)) return undefined;
    return match;
  }

  // 0. Live API & Database Health Check
  app.get('/api/health', (_req, res) => {
    return res.json({
      ok: true,
      platform: 'ioisplay',
      uptimeSeconds: Math.floor(process.uptime()),
      registeredUsers: Object.keys(state.users).length,
      onlineUsers: onlineUidSet.size,
      activeGuilds: Object.keys(state.guilds).length,
      globalMessages: state.globalChat.length,
      firebaseProjectId: CACHED_FIREBASE_APPLET_CONFIG.projectId || '',
      firestoreDatabaseId: CACHED_FIREBASE_APPLET_CONFIG.firestoreDatabaseId || '',
      timestamp: new Date().toISOString(),
    });
  });

  // 1. Public Site Config Status (never exposes admin setup or secrets)
  app.get('/api/site-config', (_req, res) => {
    res.json({
      siteConfig: state.siteConfig,
      adminConfigured: true,
      requiresBootstrap: false,
    });
  });

  // 2. Register / Sync Player with guaranteed unique symbol-free PLAYERRKxx, pure-digit Room ID, GMxxxx + Welcome Notification
  app.post('/api/users/register', (req, res) => {
    const {
      uid,
      name,
      email,
      avatarUrl,
      bio,
      city,
      kycStatus,
      coinsBalance,
      xp,
      charmPoints,
      referredByCode,
      requestedShortId,
      username,
      isGuest,
    } = req.body || {};

    if (!uid || typeof uid !== 'string') {
      return res.status(400).json({ error: 'Valid uid is required.' });
    }

    const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    let existing = state.users[cleanUid];

    // Ephemeral guest sessions should never overwrite or pollute the permanent cloud User Details sheet
    if (!existing && isGuest === true) {
      const guestShortId =
        typeof requestedShortId === 'string' && isValidShortId(requestedShortId)
          ? requestedShortId
          : 'RGN00GU';
      return res.json({
        user: {
          uid: cleanUid,
          shortUserId: guestShortId,
          fixedRoomId: '1001',
          fixedGamingId: 'GM8801',
          name: String(name || 'Guest Player').slice(0, 100),
          email: String(email || 'guest@ioisplay.gg').slice(0, 120),
          role: 'user',
          tier: 'Bronze',
          kycStatus: 'unverified',
          coinsBalance: Number.isFinite(Number(coinsBalance)) ? Number(coinsBalance) : 50,
          xp: 0,
          level: 1,
          charmPoints: 0,
          activeness: 15,
          gamesPlayed: 0,
          gamesWon: 0,
          winStreak: 0,
          approvalStatus: 'pending',
          joinedDate: new Date().toISOString().slice(0, 10),
          lastActiveAt: new Date().toISOString(),
          lastModuleUsed: 'arena',
          totalActionsCount: 0,
        },
        isNewUser: false,
        isGuest: true,
        welcomeNotification: null,
      });
    }

    let isNewUser = false;
    let welcomeNotification: ServerNotification | null = null;

    const resolvedReferrerUid = resolveReferrerUidFromCode(referredByCode, cleanUid);

    if (!existing) {
      isNewUser = true;
      let shortUserId =
        typeof requestedShortId === 'string' &&
        isValidShortId(requestedShortId) &&
        !state.shortIdIndex[requestedShortId]
          ? requestedShortId
          : generateUniqueShortId(String(name || 'Player'));

      if (state.shortIdIndex[shortUserId] && state.shortIdIndex[shortUserId] !== cleanUid) {
        shortUserId = generateUniqueShortId(String(name || 'Player'));
      }
      const fixedRoomId = generateUniqueFixedRoomId();
      const fixedGamingId = generateUniqueFixedGamingId();

      let cleanUsername: string | undefined;
      if (typeof username === 'string' && isValidUsername(username.toLowerCase())) {
        const lower = username.toLowerCase();
        if (!state.usernameIndex[lower] && !isCodeGloballyTaken(lower, cleanUid)) {
          cleanUsername = lower;
          state.usernameIndex[lower] = cleanUid;
        }
      }
      if (!cleanUsername) {
        cleanUsername = generateAutoUsername(String(name || 'player'));
        state.usernameIndex[cleanUsername] = cleanUid;
      }

      const initXp = Number.isFinite(Number(xp)) ? Math.max(0, Number(xp)) : 0;
      const initLevel = computeLevelFromXp(initXp);
      const initCoins = Number.isFinite(Number(coinsBalance))
        ? Math.max(0, Math.floor(Number(coinsBalance)))
        : 50;
      existing = {
        uid: cleanUid,
        shortUserId,
        fixedRoomId,
        fixedGamingId,
        username: cleanUsername,
        name: String(name || 'Player').slice(0, 100),
        email: String(email || 'player@ioisplay.gg').slice(0, 120),
        avatarUrl:
          typeof avatarUrl === 'string' &&
          avatarUrl.length <= 200000 &&
          isSafeHttpOrMediaUrl(avatarUrl, { allowRelativeAsset: true })
            ? avatarUrl
            : undefined,
        avatarFrame: 'frame_none',
        activeness: 15,
        claimedActivenessChests: [],
        completedTaskIds: [],
        ownedRingIds: [],
        ownedFrameIds: ['frame_none'],
        ownedSkinIds: [],
        approvalStatus: 'pending',
        giftWall: {
          sentCount: 0,
          receivedCount: 0,
          totalCoinsGifted: 0,
          totalCharmsFromGifts: 0,
          giftsReceivedCounts: {},
          giftsSentCounts: {},
        },
        bio: typeof bio === 'string' ? bio.slice(0, 200) : undefined,
        city: typeof city === 'string' ? city.slice(0, 80) : undefined,
        role: 'user',
        tier: computeTierFromLevel(initLevel),
        kycStatus: kycStatus || 'unverified',
        coinsBalance: initCoins,
        xp: initXp,
        level: initLevel,
        charmPoints: Number.isFinite(Number(charmPoints)) ? Math.max(0, Number(charmPoints)) : 0,
        gamesPlayed: 0,
        gamesWon: 0,
        winStreak: 0,
        referredBy: resolvedReferrerUid,
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActiveAt: new Date().toISOString(),
        lastModuleUsed: 'arena',
        totalActionsCount: 1,
      };
      state.users[cleanUid] = existing;
      state.shortIdIndex[shortUserId] = cleanUid;
      state.fixedRoomIndex[fixedRoomId] = cleanUid;
      state.fixedGamingIndex[fixedGamingId] = cleanUid;
      ensureUserVault(cleanUid);
      recordCoinsLedger(cleanUid, {
        kind: 'credit',
        amountCoins: initCoins,
        balanceAfter: initCoins,
        source: 'Welcome Bonus',
        details: `Initial registration starter bonus for ${shortUserId}`,
      });

      welcomeNotification = pushUserNotification(cleanUid, {
        title: `Welcome to ioisplay Party, ${existing.name}!`,
        message: `Fixed ID ${shortUserId} · Room ${fixedRoomId} · Gaming ID ${fixedGamingId} are active!`,
        type: 'social',
      });

      appendActivity({
        userId: cleanUid,
        shortUserId,
        username: cleanUsername,
        userName: existing.name,
        module: 'identity',
        action: 'Player Registered',
        details: `Assigned Fixed ID ${shortUserId}, Room ${fixedRoomId}, Gaming ID ${fixedGamingId}`,
      });
      latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
    } else {
      // Existing account: NEVER overwrite coins, xp, or approval status; throttle idle state saves to 30s
      const nowMs = Date.now();
      const prevMs = existing.lastActiveAt ? Date.parse(existing.lastActiveAt) : 0;
      if (!Number.isFinite(prevMs) || nowMs - prevMs >= 30_000) {
        existing.lastActiveAt = new Date(nowMs).toISOString();
        saveState(state);
      }
    }

    return res.json({
      user: toPublicUserRecord(existing),
      isNewUser,
      welcomeNotification,
    });
  });

  // 2a. Full Registration, Login, Logout, Firebase Auth Bridge & Profile Endpoints
  app.post('/api/auth/firebase-session', async (req, res) => {
    const { idToken, shortUserId: requestedShortId, referredByCode } = req.body || {};
    if (typeof idToken !== 'string' || idToken.length < 20) {
      return res.status(400).json({ error: 'Valid Firebase ID token is required.' });
    }
    try {
      const cfg = CACHED_FIREBASE_APPLET_CONFIG;
      if (!cfg.apiKey) {
        return res.status(500).json({ error: 'Firebase client configuration missing on server.' });
      }
      const verifyRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      const verifyData = (await verifyRes.json()) as {
        users?: Array<{
          localId: string;
          email?: string;
          displayName?: string;
          photoUrl?: string;
          emailVerified?: boolean;
        }>;
        error?: { message?: string };
      };
      const fbAccount = verifyData.users?.[0];
      if (!verifyRes.ok || !fbAccount?.localId) {
        return res.status(401).json({
          error: verifyData.error?.message || 'Unable to verify Firebase Auth session token.',
        });
      }

      const cleanUid = fbAccount.localId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
      const email = String(fbAccount.email || 'player@ioisplay.gg').toLowerCase().slice(0, 120);
      const displayName = String(fbAccount.displayName || email.split('@')[0] || 'Player').slice(0, 100);
      let userRec = state.users[cleanUid];

      if (!userRec) {
        let shortUserId =
          typeof requestedShortId === 'string' &&
          isValidShortId(requestedShortId) &&
          !state.shortIdIndex[requestedShortId]
            ? requestedShortId
            : generateUniqueShortId(displayName);
        if (state.shortIdIndex[shortUserId] && state.shortIdIndex[shortUserId] !== cleanUid) {
          shortUserId = generateUniqueShortId(displayName);
        }
        const fixedRoomId = generateUniqueFixedRoomId();
        const fixedGamingId = generateUniqueFixedGamingId();
        const resolvedReferrerUid = resolveReferrerUidFromCode(referredByCode, cleanUid);
        const autoUsername = generateAutoUsername(displayName);
        userRec = {
          uid: cleanUid,
          shortUserId,
          fixedRoomId,
          fixedGamingId,
          username: autoUsername,
          name: displayName,
          email,
          avatarUrl: fbAccount.photoUrl || DEFAULT_SERVER_AVATAR_SVG,
          avatarFrame: 'frame_none',
          activeness: 20,
          claimedActivenessChests: [],
          completedTaskIds: [],
          bio: 'ioisplay Verified Google Player',
          city: 'India',
          coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
          privacyPrefs: { ...DEFAULT_PRIVACY_PREFS },
          tokenVersion: 1,
          mustChangePassword: false,
          role: 'user',
          tier: 'Bronze',
          kycStatus: fbAccount.emailVerified ? 'verified' : 'unverified',
          coinsBalance: 50,
          xp: 0,
          level: 1,
          charmPoints: 0,
          gamesPlayed: 0,
          gamesWon: 0,
          winStreak: 0,
          referredBy: resolvedReferrerUid,
          joinedDate: new Date().toISOString().slice(0, 10),
          lastActiveAt: new Date().toISOString(),
          lastModuleUsed: 'auth',
          totalActionsCount: 1,
        };
        state.users[cleanUid] = userRec;
        state.shortIdIndex[shortUserId] = cleanUid;
        state.fixedRoomIndex[fixedRoomId] = cleanUid;
        state.fixedGamingIndex[fixedGamingId] = cleanUid;
        state.usernameIndex[autoUsername] = cleanUid;
        setEmailIndex(cleanUid, email);
        appendActivity({
          userId: cleanUid,
          shortUserId,
          username: autoUsername,
          userName: userRec.name,
          module: 'auth',
          action: 'Firebase Google Connected',
          details: `Verified Google session (${email}) -> ${shortUserId} · Room ${fixedRoomId}`,
        });
        latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
      } else {
        const prevEmail = userRec.email;
        userRec.email = email;
        setEmailIndex(cleanUid, email, prevEmail);
        if (!userRec.name && displayName) userRec.name = displayName;
        if (fbAccount.emailVerified) userRec.kycStatus = 'verified';
        userRec.lastActiveAt = new Date().toISOString();
        saveState(state);
      }

      const deviceId = ensureDeviceIdCookie(req, res);
      const session = issuePlayerToken(cleanUid, userRec.tokenVersion);
      setPlayerSessionCookie(res, req, session.token);
      saveStateImmediate(state);
      return res.json({
        ok: true,
        user: toPublicUserRecord(userRec),
        token: session.token,
        expiresAt: session.expiresAt,
        ...(userRec.uid === 'admin_rainaksh' ? { adminToken: issueAdminToken(userRec.uid).token } : {}),
        clientPrefs: getMergedClientPrefs(deviceId, cleanUid),
      });
    } catch {
      return res.status(502).json({ error: 'Firebase verification service unavailable.' });
    }
  });

  app.get('/api/auth/check-availability', (req, res) => {
    const rawUsername = typeof req.query.username === 'string' ? req.query.username.trim().toLowerCase().replace(/^@/, '') : '';
    const rawEmail = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

    let usernameAvailable = true;
    let usernameReason: string | null = null;
    if (rawUsername) {
      if (RESERVED_HANDLES.has(rawUsername)) {
        usernameAvailable = false;
        usernameReason = 'This handle is reserved by the platform.';
      } else if (!/^[a-z0-9]{3,20}$/.test(rawUsername)) {
        usernameAvailable = false;
        usernameReason = 'Use 3-20 lowercase letters or numbers (no symbols).';
      } else if (state.usernameIndex[rawUsername] || isCodeGloballyTaken(rawUsername)) {
        usernameAvailable = false;
        usernameReason = `@${rawUsername} is already taken by another player.`;
      }
    }

    let emailAvailable = true;
    let emailReason: string | null = null;
    if (rawEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        emailAvailable = false;
        emailReason = 'Enter a valid email address.';
      } else if (emailIndex.has(rawEmail)) {
        emailAvailable = false;
        emailReason = 'This email is already registered.';
      }
    }

    return res.json({
      usernameAvailable,
      usernameReason,
      emailAvailable,
      emailReason,
    });
  });

  app.post('/api/auth/register', authRateLimiter, async (req, res) => {
    try {
    const {
      name,
      username,
      email,
      password,
      city,
      bio,
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      referredByCode,
      payoutUpiId,
    } = req.body || {};

    const cleanName = String(name || '').trim().slice(0, 100);
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    const cleanUsername = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Display name must be at least 2 characters.' });
    }
    if (!isValidUsername(cleanUsername)) {
      return res.status(400).json({
        error: 'Username must be 3-20 lowercase alphanumeric characters (no symbols).',
      });
    }
    if (state.usernameIndex[cleanUsername] || isCodeGloballyTaken(cleanUsername)) {
      return res.status(409).json({ error: `Username @${cleanUsername} or matching ID is already taken.` });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (emailIndex.has(cleanEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }

    const passwordHash = await hashPasscodeScryptAsync(rawPassword);

    // Re-check uniqueness after async hash to prevent concurrent duplicate registration race
    if (state.usernameIndex[cleanUsername] || isCodeGloballyTaken(cleanUsername)) {
      return res.status(409).json({ error: `Username @${cleanUsername} or matching ID is already taken.` });
    }
    if (emailIndex.has(cleanEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const uid = `usr_${crypto.randomBytes(7).toString('hex')}`;
    const shortUserId = generateUniqueShortId(cleanName);
    const fixedRoomId = generateUniqueFixedRoomId();
    const fixedGamingId = generateUniqueFixedGamingId();
    const personalRecoveryKey = generatePersonalRecoveryKey();
    const recoveryHash = await hashPasscodeScryptAsync(normalizeRecoveryInput(personalRecoveryKey));

    const resolvedReferrerUid = resolveReferrerUidFromCode(referredByCode, uid);
    const sponsorUser = resolvedReferrerUid ? state.users[resolvedReferrerUid] : undefined;

    const newUser: ServerUserRecord = {
      uid,
      shortUserId,
      fixedRoomId,
      fixedGamingId,
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      avatarUrl: './assets/rgn-logo.jpg',
      avatarFrame: 'frame_none',
      activeness: 20,
      claimedActivenessChests: [],
      completedTaskIds: [],
      bio: typeof bio === 'string' && bio.trim() ? bio.trim().slice(0, 200) : 'RAINAKSH GAMING NETWORK Player',
      city: typeof city === 'string' && city.trim() ? city.trim().slice(0, 80) : 'India',
      coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
      freeFireUid: typeof freeFireUid === 'string' ? freeFireUid.trim().slice(0, 32) : undefined,
      pubgBgmiId: typeof pubgBgmiId === 'string' ? pubgBgmiId.trim().slice(0, 32) : undefined,
      wePlayId: typeof wePlayId === 'string' ? wePlayId.trim().slice(0, 32) : undefined,
      ownedRingIds: [],
      ownedFrameIds: ['frame_none'],
      ownedSkinIds: [],
      approvalStatus: 'pending',
      giftWall: {
        sentCount: 0,
        receivedCount: 0,
        totalCoinsGifted: 0,
        totalCharmsFromGifts: 0,
        giftsReceivedCounts: {},
        giftsSentCounts: {},
      },
      privacyPrefs: { ...DEFAULT_PRIVACY_PREFS },
      tokenVersion: 1,
      mustChangePassword: false,
      role: 'user',
      tier: 'Bronze',
      kycStatus: 'verified',
      coinsBalance: 50,
      xp: 0,
      level: 1,
      charmPoints: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      winStreak: 0,
      referredBy: resolvedReferrerUid,
      payoutUpiId:
        typeof payoutUpiId === 'string' && payoutUpiId.trim()
          ? payoutUpiId.trim().slice(0, 80)
          : undefined,
      joinedDate: new Date().toISOString().slice(0, 10),
      lastActiveAt: new Date().toISOString(),
      lastModuleUsed: 'auth',
      totalActionsCount: 1,
    };

    const deviceId = ensureDeviceIdCookie(req, res);
    const seedPrefs = sanitizeClientPrefsPatch((state.deviceClientPrefs[deviceId] || {}) as Record<string, unknown>);
    if (Object.keys(seedPrefs).length > 0) {
      newUser.clientPrefs = seedPrefs;
    }

    state.users[uid] = newUser;
    state.userPasswords[uid] = passwordHash;
    state.userRecoveryHashes[uid] = recoveryHash;
    state.shortIdIndex[shortUserId] = uid;
    state.fixedRoomIndex[fixedRoomId] = uid;
    state.fixedGamingIndex[fixedGamingId] = uid;
    state.usernameIndex[cleanUsername] = uid;
    setEmailIndex(uid, cleanEmail);
    ensureUserVault(uid);
    recordCoinsLedger(uid, {
      kind: 'credit',
      amountCoins: 50,
      balanceAfter: 50,
      source: 'Account Registration',
      details: `Welcome starter balance for @${cleanUsername} (${shortUserId})`,
    });

    const welcomeNotification = pushUserNotification(uid, {
      title: `Welcome ${newUser.name}!`,
      message: `Fixed ID: ${shortUserId} · Fixed Room: ${fixedRoomId} · Fixed Gaming ID: ${fixedGamingId} · Starter Balance: 50 Gold Coins`,
      type: 'social',
    });

    if (sponsorUser) {
      pushUserNotification(sponsorUser.uid, {
        title: 'New Sponsored Member Joined!',
        message: `${newUser.name} (${shortUserId} · @${cleanUsername}) joined using your Sponsor ID ${sponsorUser.shortUserId}.`,
        type: 'social',
      });
    }

    appendActivity({
      userId: uid,
      shortUserId,
      username: cleanUsername,
      userName: newUser.name,
      module: 'auth',
      action: 'Account Registered',
      details: `Registered @${cleanUsername} with Fixed ID ${shortUserId}, Room ${fixedRoomId}, Gaming ID ${fixedGamingId}${sponsorUser ? `, Sponsor ${sponsorUser.shortUserId}` : ''}, Starter Coins 50`,
    });
    latestBroadcastWs?.({ type: 'players:update', payload: { uid } });

    const session = issuePlayerToken(uid, newUser.tokenVersion);
    if (state.deviceClientPrefs[deviceId]?.pendingRegistration) {
      state.deviceClientPrefs[deviceId].pendingRegistration = null;
    }
    saveStateImmediate(state);
    setPlayerSessionCookie(res, req, session.token);
    void sendTelegramNotification(
      `🆕 RGN New Registration\nName: ${newUser.name}\nUser ID: ${shortUserId} (@${cleanUsername})\nEmail: ${cleanEmail}\nPayout UPI: ${newUser.payoutUpiId || 'Not entered'}\nSponsor: ${sponsorUser ? `${sponsorUser.shortUserId} (${sponsorUser.name})` : referredByCode || 'Direct'}`
    );
    return res.json({
      user: toPublicUserRecord(newUser),
      token: session.token,
      expiresAt: session.expiresAt,
      recoveryKey: personalRecoveryKey,
      welcomeNotification,
      clientPrefs: getMergedClientPrefs(deviceId, uid),
    });
    } catch (err) {
      console.error('[auth/register] Unexpected error:', err);
      return res.status(500).json({ error: 'Unable to create account right now. Please try again.' });
    }
  });

  // Sponsor-Initiated Member Enrollment (logged-in member enrolls a downline user with mandatory first-login password reset)
  app.post('/api/sponsor/enroll-member', authRateLimiter, async (req, res) => {
    try {
    const sponsorUid = extractPlayerUid(req);
    if (!sponsorUid || !state.users[sponsorUid]) {
      return res.status(401).json({ error: 'Please sign in first to enroll a new member under your Sponsor ID.' });
    }
    const sponsor = state.users[sponsorUid];
    const { name, username, email, initialPassword, city } = req.body || {};
    const cleanName = String(name || '').trim().slice(0, 100);
    const cleanUsername = String(username || '').trim().toLowerCase().replace(/^@/, '');
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    const rawPass = String(initialPassword || '');

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Member display name must be at least 2 characters.' });
    }
    if (RESERVED_HANDLES.has(cleanUsername) || !/^[a-z0-9]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be 3-20 unique lowercase letters or numbers (non-reserved).' });
    }
    if (state.usernameIndex[cleanUsername] || isCodeGloballyTaken(cleanUsername)) {
      return res.status(409).json({ error: `Username @${cleanUsername} or matching ID is already taken.` });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid email address is required for the new member.' });
    }
    if (emailIndex.has(cleanEmail)) {
      return res.status(409).json({ error: 'That email address is already registered to another account.' });
    }
    if (rawPass.length < 6) {
      return res.status(400).json({ error: 'Temporary initial password must be at least 6 characters.' });
    }
    const memberPassHash = await hashPasscodeScryptAsync(rawPass);
    if (state.usernameIndex[cleanUsername] || isCodeGloballyTaken(cleanUsername)) {
      return res.status(409).json({ error: `Username @${cleanUsername} or matching ID is already taken.` });
    }
    if (emailIndex.has(cleanEmail)) {
      return res.status(409).json({ error: 'That email address is already registered to another account.' });
    }

    const uid = `usr_${crypto.randomBytes(7).toString('hex')}`;
    const shortUserId = generateUniqueShortId(cleanName);
    const fixedRoomId = generateUniqueFixedRoomId();
    const fixedGamingId = generateUniqueFixedGamingId();
    const initials = cleanName
      .split(' ')
      .filter(Boolean)
      .map((p) => p.charAt(0))
      .join('');

    const newMember: ServerUserRecord = {
      uid,
      shortUserId,
      fixedRoomId,
      fixedGamingId,
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      avatarUrl: './assets/rgn-logo.jpg',
      avatarFrame: 'frame_none',
      activeness: 20,
      claimedActivenessChests: [],
      completedTaskIds: [],
      bio: `Enrolled under @${sponsor.username || sponsor.shortUserId}`,
      city: typeof city === 'string' && city.trim() ? city.trim().slice(0, 80) : 'India',
      coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
      privacyPrefs: { ...DEFAULT_PRIVACY_PREFS },
      mustChangePassword: true,
      tokenVersion: 1,
      referredBy: sponsor.uid,
      enrolledByUid: sponsor.uid,
      ownedRingIds: [],
      ownedFrameIds: ['frame_none'],
      ownedSkinIds: [],
      approvalStatus: 'pending',
      giftWall: {
        sentCount: 0,
        receivedCount: 0,
        totalCoinsGifted: 0,
        totalCharmsFromGifts: 0,
        giftsReceivedCounts: {},
        giftsSentCounts: {},
      },
      role: 'user',
      tier: 'Bronze',
      kycStatus: 'pending',
      coinsBalance: 50,
      xp: 0,
      level: 1,
      charmPoints: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      winStreak: 0,
      joinedDate: new Date().toISOString().slice(0, 10),
      lastActiveAt: new Date().toISOString(),
      lastModuleUsed: 'sponsor_enroll',
      totalActionsCount: 1,
    };

    state.users[uid] = newMember;
    state.userPasswords[uid] = memberPassHash;
    state.shortIdIndex[shortUserId] = uid;
    state.fixedRoomIndex[fixedRoomId] = uid;
    state.fixedGamingIndex[fixedGamingId] = uid;
    state.usernameIndex[cleanUsername] = uid;
    setEmailIndex(uid, cleanEmail);
    ensureUserVault(uid);
    recordCoinsLedger(uid, {
      kind: 'credit',
      amountCoins: 50,
      balanceAfter: 50,
      source: 'Sponsor Downline Enrollment',
      details: `Enrolled by ${sponsor.shortUserId} (@${sponsor.username || sponsor.shortUserId})`,
    });

    pushUserNotification(uid, {
      title: 'Welcome! First-Login Security Notice',
      message: `Enrolled under Sponsor ${sponsor.shortUserId}. Please change your password immediately on first sign-in.`,
      type: 'security',
    });
    pushUserNotification(sponsor.uid, {
      title: 'New Downline Member Joined!',
      message: `${newMember.name} (@${cleanUsername} · ${shortUserId}) is registered under your Sponsor ID.`,
      type: 'social',
    });

    appendActivity({
      userId: sponsor.uid,
      shortUserId: sponsor.shortUserId,
      username: sponsor.username,
      userName: sponsor.name,
      module: 'sponsor_enroll',
      action: 'Enrolled New Member',
      details: `Provisioned ${shortUserId} (@${cleanUsername}) under Sponsor ${sponsor.shortUserId} (first-login password change enforced)`,
    });
    saveState(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid } });

    return res.json({
      ok: true,
      member: toPublicUserRecord(newMember),
    });
    } catch (err) {
      console.error('[sponsor/enroll-member] Unexpected error:', err);
      return res.status(500).json({ error: 'Unable to enroll member right now. Please try again.' });
    }
  });

  // 2a-bis. Restore Authenticated Cloud Session cleanly via HttpOnly Cookie or Bearer Token
  app.post('/api/auth/restore', (req, res) => {
    const deviceId = ensureDeviceIdCookie(req, res);
    const softCheck = Boolean(req.body?.softCheck);
    const hadCookieToken = Boolean(parseCookies(req.headers.cookie)[PLAYER_COOKIE_NAME]);
    const hadBearerToken = Boolean(
      (req.headers.authorization || '').startsWith('Bearer ') ||
        (typeof req.body?.token === 'string' && req.body.token.trim())
    );
    const hadAnyToken = hadCookieToken || hadBearerToken;
    const verifiedUid = extractPlayerUid(req);
    if (!verifiedUid || !state.users[verifiedUid]) {
      if (hadAnyToken && hadCookieToken && !softCheck) {
        clearPlayerSessionCookie(res, req);
      }
      const clientPrefs = getMergedClientPrefs(deviceId, null);
      if (softCheck) {
        return res.json({
          ok: false,
          authenticated: false,
          invalidToken: hadAnyToken,
          pendingRegistration: clientPrefs.pendingRegistration || null,
          clientPrefs,
        });
      }
      return res.status(401).json({
        error: 'Session expired or invalid. Please sign in again.',
        invalidToken: true,
        pendingRegistration: clientPrefs.pendingRegistration || null,
      });
    }
    const rec = state.users[verifiedUid];
    const nowMs = Date.now();
    const prevMs = rec.lastActiveAt ? Date.parse(rec.lastActiveAt) : 0;
    if (!Number.isFinite(prevMs) || nowMs - prevMs >= 30_000) {
      rec.lastActiveAt = new Date(nowMs).toISOString();
      saveState(state);
    }
    const refreshed = issuePlayerToken(verifiedUid, rec.tokenVersion);
    setPlayerSessionCookie(res, req, refreshed.token);
    const clientPrefs = getMergedClientPrefs(deviceId, verifiedUid);
    return res.json({
      ok: true,
      authenticated: true,
      user: toPublicUserRecord(rec),
      token: refreshed.token,
      expiresAt: refreshed.expiresAt,
      ...(rec.uid === 'admin_rainaksh' ? { adminToken: issueAdminToken(rec.uid).token } : {}),
      pendingRegistration: clientPrefs.pendingRegistration || null,
      clientPrefs,
    });
  });

  // 2a-ter. Zero-LocalStorage Cloud Client Preferences & Incomplete Registration Drafts
  app.get('/api/client-state', (req, res) => {
    const deviceId = ensureDeviceIdCookie(req, res);
    const verifiedUid = extractPlayerUid(req);
    const clientPrefs = getMergedClientPrefs(deviceId, verifiedUid);
    return res.json({
      ok: true,
      authenticated: Boolean(verifiedUid && state.users[verifiedUid]),
      clientPrefs,
      pendingRegistration: clientPrefs.pendingRegistration || null,
    });
  });

  app.patch('/api/client-state', (req, res) => {
    const deviceId = ensureDeviceIdCookie(req, res);
    const verifiedUid = extractPlayerUid(req);
    const body = (req.body || {}) as Record<string, unknown>;
    const patch = sanitizeClientPrefsPatch(body);

    const prevDevice = state.deviceClientPrefs[deviceId] || {};
    state.deviceClientPrefs[deviceId] = {
      ...prevDevice,
      ...patch,
    };

    if (verifiedUid && state.users[verifiedUid]) {
      const rec = state.users[verifiedUid];
      rec.clientPrefs = {
        ...(rec.clientPrefs || {}),
        ...patch,
      };
    }
    saveState(state);
    const merged = getMergedClientPrefs(deviceId, verifiedUid);
    return res.json({ ok: true, clientPrefs: merged });
  });

  app.post('/api/auth/pending-registration', (req, res) => {
    const deviceId = ensureDeviceIdCookie(req, res);
    const raw = (req.body || {}) as Record<string, unknown>;
    const draft = {
      name: String(raw.name || '').trim().slice(0, 100),
      username: String(raw.username || '').trim().toLowerCase().slice(0, 30),
      email: String(raw.email || '').trim().toLowerCase().slice(0, 120),
      city: typeof raw.city === 'string' ? raw.city.trim().slice(0, 80) : undefined,
      bio: typeof raw.bio === 'string' ? raw.bio.trim().slice(0, 200) : undefined,
      freeFireUid: typeof raw.freeFireUid === 'string' ? raw.freeFireUid.trim().slice(0, 32) : undefined,
      pubgBgmiId: typeof raw.pubgBgmiId === 'string' ? raw.pubgBgmiId.trim().slice(0, 32) : undefined,
      wePlayId: typeof raw.wePlayId === 'string' ? raw.wePlayId.trim().slice(0, 32) : undefined,
      referredByCode: typeof raw.referredByCode === 'string' ? raw.referredByCode.trim().slice(0, 32) : undefined,
      syncFailed: Boolean(raw.syncFailed),
      lastError: typeof raw.lastError === 'string' ? raw.lastError.slice(0, 260) : undefined,
      savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date().toISOString(),
      attempts: Number.isFinite(Number(raw.attempts)) ? Math.max(1, Number(raw.attempts)) : 1,
    };
    const prevDevice = state.deviceClientPrefs[deviceId] || {};
    state.deviceClientPrefs[deviceId] = {
      ...prevDevice,
      pendingRegistration: draft,
    };
    saveState(state);
    return res.json({ ok: true, pendingRegistration: draft });
  });

  app.delete('/api/auth/pending-registration', (req, res) => {
    const deviceId = ensureDeviceIdCookie(req, res);
    if (state.deviceClientPrefs[deviceId]) {
      state.deviceClientPrefs[deviceId].pendingRegistration = null;
      saveState(state);
    }
    return res.json({ ok: true });
  });

  app.post('/api/auth/login', authRateLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const rawId = String(body.userId ?? body.identifier ?? '').trim().replace(/^@/, '');
      const rawPass = typeof body.password === 'string' ? body.password : '';

      if (!rawId || !rawPass) {
        return res.status(400).json({ error: 'Enter both your User ID and password.' });
      }

      // Strict User ID + Password login only (no email or @username login bypass)
      const upper = rawId.toUpperCase();
      const targetUid = /^[A-Z0-9_-]{3,24}$/.test(upper) ? state.shortIdIndex[upper] : undefined;
      const userRec = targetUid ? state.users[targetUid] : undefined;
      const storedHash = targetUid ? state.userPasswords[targetUid] : undefined;

      if (!targetUid || !userRec || !storedHash) {
        // Equalize verification time so Inspect/Network timing cannot reveal valid User IDs
        await verifyScryptHashAsync(rawPass, dummyPasswordHash);
        return res.status(401).json({ error: 'Invalid User ID or password.' });
      }

      const validPassword = await verifyScryptHashAsync(rawPass, storedHash);
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid User ID or password.' });
      }

      userRec.lastActiveAt = new Date().toISOString();
      appendActivity({
        userId: userRec.uid,
        shortUserId: userRec.shortUserId,
        username: userRec.username,
        userName: userRec.name,
        module: 'auth',
        action: 'Player Signed In',
        details: `Logged into Fixed ID ${userRec.shortUserId} · Room ${userRec.fixedRoomId} · Gaming ID ${userRec.fixedGamingId}`,
      });

      const deviceId = ensureDeviceIdCookie(req, res);
      const session = issuePlayerToken(userRec.uid, userRec.tokenVersion);
      setPlayerSessionCookie(res, req, session.token);
      saveStateImmediate(state);
      return res.json({
        user: toPublicUserRecord(userRec),
        token: session.token,
        expiresAt: session.expiresAt,
        ...(userRec.uid === 'admin_rainaksh' ? { adminToken: issueAdminToken(userRec.uid).token } : {}),
        clientPrefs: getMergedClientPrefs(deviceId, userRec.uid),
      });
    } catch (err) {
      console.error('[auth/login] Unexpected error:', err);
      return res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
    }
  });

  // 2b. Zero-Leak Self-Service Account Recovery (Forgot User ID / Reset Password / Owner Ticket)
  app.post('/api/auth/me/recovery-key', async (req, res) => {
    try {
      const uid = extractPlayerUid(req);
      if (!uid || !state.users[uid]) {
        return res.status(401).json({ error: 'Please sign in first to generate a recovery key.' });
      }
      const nextKey = generatePersonalRecoveryKey();
      state.userRecoveryHashes[uid] = await hashPasscodeScryptAsync(normalizeRecoveryInput(nextKey));
      saveStateImmediate(state);
      const rec = state.users[uid];
      appendActivity({
        userId: rec.uid,
        shortUserId: rec.shortUserId,
        username: rec.username,
        userName: rec.name,
        module: 'auth',
        action: 'Recovery Key Rotated',
        details: `Generated a new personal emergency recovery key for ${rec.shortUserId}`,
      });
      return res.json({
        ok: true,
        recoveryKey: nextKey,
        hasRecoveryKey: true,
      });
    } catch (err) {
      console.error('[auth/me/recovery-key] Error:', err);
      return res.status(500).json({ error: 'Unable to generate recovery key right now.' });
    }
  });

  app.post('/api/auth/recovery/find-id', authRateLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
      const recoveryKey = normalizeRecoveryInput(body.recoveryKey);
      const password = typeof body.password === 'string' ? body.password : '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || (!recoveryKey && !password)) {
        return res.status(400).json({
          error: 'Enter your registered email plus either your Personal Recovery Key or your password.',
        });
      }

      const targetUid = emailIndex.get(cleanEmail);
      const rec = targetUid ? state.users[targetUid] : undefined;
      if (!targetUid || !rec) {
        await verifyScryptHashAsync(recoveryKey || password || 'invalid', dummyPasswordHash);
        return res.status(401).json({ error: 'Account details could not be verified.' });
      }

      let verified = false;
      if (recoveryKey && state.userRecoveryHashes[targetUid]) {
        verified = await verifyScryptHashAsync(recoveryKey, state.userRecoveryHashes[targetUid]);
      } else if (password && state.userPasswords[targetUid]) {
        verified = await verifyScryptHashAsync(password, state.userPasswords[targetUid]);
      } else {
        await verifyScryptHashAsync(recoveryKey || password || 'invalid', dummyPasswordHash);
      }

      if (!verified) {
        return res.status(401).json({ error: 'Account details could not be verified.' });
      }

      return res.json({
        ok: true,
        shortUserId: rec.shortUserId,
        fixedRoomId: rec.fixedRoomId,
        fixedGamingId: rec.fixedGamingId,
        username: rec.username || null,
      });
    } catch (err) {
      console.error('[auth/recovery/find-id] Error:', err);
      return res.status(500).json({ error: 'Unable to verify account right now.' });
    }
  });

  app.post('/api/auth/recovery/reset-password', authRateLimiter, async (req, res) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
      const recoveryKey = normalizeRecoveryInput(body.recoveryKey);
      const resetCode = normalizeRecoveryInput(body.resetCode);
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || (!recoveryKey && !resetCode)) {
        return res.status(400).json({
          error: 'Enter your registered email and either your Recovery Key or Admin Reset Code.',
        });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }

      const targetUid = emailIndex.get(cleanEmail);
      const rec = targetUid ? state.users[targetUid] : undefined;
      // Master Owner account cannot be reset via public recovery endpoints
      if (!targetUid || !rec || targetUid === 'admin_rainaksh') {
        await verifyScryptHashAsync(recoveryKey || resetCode || 'invalid', dummyPasswordHash);
        return res.status(401).json({ error: 'Verification failed. Invalid or expired recovery code.' });
      }

      let verifiedBy: 'recovery_key' | 'admin_reset_code' | null = null;
      if (recoveryKey && state.userRecoveryHashes[targetUid]) {
        const okKey = await verifyScryptHashAsync(recoveryKey, state.userRecoveryHashes[targetUid]);
        if (okKey) verifiedBy = 'recovery_key';
      } else if (resetCode && state.recoveryResetCodes[targetUid]) {
        const entry = state.recoveryResetCodes[targetUid];
        if (entry.expiresAt > Date.now()) {
          const okCode = await verifyScryptHashAsync(resetCode, entry.hash);
          if (okCode) verifiedBy = 'admin_reset_code';
        } else {
          delete state.recoveryResetCodes[targetUid];
          await verifyScryptHashAsync(resetCode, dummyPasswordHash);
        }
      } else {
        await verifyScryptHashAsync(recoveryKey || resetCode || 'invalid', dummyPasswordHash);
      }

      if (!verifiedBy) {
        return res.status(401).json({ error: 'Verification failed. Invalid or expired recovery code.' });
      }

      state.userPasswords[targetUid] = await hashPasscodeScryptAsync(newPassword);
      rec.mustChangePassword = false;
      rec.tokenVersion = (rec.tokenVersion || 1) + 1;
      rec.lastActiveAt = new Date().toISOString();
      if (verifiedBy === 'admin_reset_code') {
        delete state.recoveryResetCodes[targetUid];
      }
      saveStateImmediate(state);

      pushUserNotification(targetUid, {
        title: 'Password Reset Successful',
        message: 'Your account password was reset securely. All older sessions were signed out.',
        type: 'security',
      });
      appendActivity({
        userId: rec.uid,
        shortUserId: rec.shortUserId,
        username: rec.username,
        userName: rec.name,
        module: 'auth',
        action: 'Password Recovered',
        details: `Verified via ${verifiedBy === 'recovery_key' ? 'Personal Recovery Key' : 'One-Time Admin Reset Code'} & rotated session tokens`,
      });

      return res.json({
        ok: true,
        shortUserId: rec.shortUserId,
        fixedRoomId: rec.fixedRoomId,
        fixedGamingId: rec.fixedGamingId,
        message: 'Password updated! Sign in with your User ID and new password.',
      });
    } catch (err) {
      console.error('[auth/recovery/reset-password] Error:', err);
      return res.status(500).json({ error: 'Unable to reset password right now.' });
    }
  });

  app.post('/api/auth/recovery/request', authRateLimiter, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const cleanName = String(body.name || '').trim().slice(0, 100);
    const cleanCity = String(body.city || '').trim().slice(0, 80);
    const cleanNote = String(body.note || '').trim().slice(0, 300);

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanName.length < 2) {
      return res.status(400).json({ error: 'Enter your registered email and full name.' });
    }

    const matchedUid = emailIndex.get(cleanEmail);
    const safeUid = matchedUid && matchedUid !== 'admin_rainaksh' ? matchedUid : undefined;
    const rec = safeUid ? state.users[safeUid] : undefined;

    const alreadyPending = state.recoveryRequests.some(
      (r) => r.status === 'pending' && r.submittedEmail === cleanEmail
    );
    if (!alreadyPending) {
      const ticket: RecoveryRequestRecord = {
        id: `rec_${crypto.randomBytes(5).toString('hex')}`,
        uid: safeUid,
        matchedShortUserId: rec?.shortUserId,
        submittedEmail: cleanEmail,
        submittedName: cleanName,
        submittedCity: cleanCity || undefined,
        note: cleanNote || undefined,
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      state.recoveryRequests.unshift(ticket);
      if (state.recoveryRequests.length > 200) {
        state.recoveryRequests = state.recoveryRequests.slice(0, 200);
      }
      saveStateImmediate(state);
      latestBroadcastWs?.({ type: 'recovery:update', payload: {} });
      void sendTelegramNotification(
        `🔐 RGN Recovery Request\nName: ${cleanName}\nEmail: ${cleanEmail}\nCity: ${cleanCity || 'N/A'}\nVerify privately in Master Admin Panel.`
      );
    }

    // Always return identical generic message so no attacker can enumerate registered accounts
    return res.json({
      ok: true,
      message:
        'If a matching account exists, your request has been queued for secure identity verification by the Admin Owner.',
    });
  });

  app.get('/api/admin/recovery-requests', (req, res) => {
    const adminSession = verifyAdminSession(req.headers.authorization);
    if (!adminSession || !adminSession.isMasterOwner) {
      return res.status(403).json({ error: 'Master Owner RAINAKSH authorization required.' });
    }
    return res.json({ requests: state.recoveryRequests.slice(0, 100) });
  });

  app.post('/api/admin/recovery-requests/:id/approve', async (req, res) => {
    try {
      const adminSession = verifyAdminSession(req.headers.authorization);
      if (!adminSession || !adminSession.isMasterOwner) {
        return res.status(403).json({ error: 'Master Owner RAINAKSH authorization required.' });
      }
      const ticketId = String(req.params.id || '').trim();
      const ticket = state.recoveryRequests.find((r) => r.id === ticketId);
      if (!ticket || !ticket.uid || !state.users[ticket.uid] || ticket.uid === 'admin_rainaksh') {
        return res.status(404).json({ error: 'No matching player account found for this request.' });
      }
      const oneTimeCode = generatePersonalRecoveryKey();
      const expiresAt = Date.now() + 15 * 60 * 1000;
      state.recoveryResetCodes[ticket.uid] = {
        hash: await hashPasscodeScryptAsync(normalizeRecoveryInput(oneTimeCode)),
        expiresAt,
        requestId: ticket.id,
      };
      ticket.status = 'approved';
      ticket.resolvedAt = new Date().toISOString();
      ticket.resolvedBy = 'RAINAKSH';
      saveStateImmediate(state);
      latestBroadcastWs?.({ type: 'recovery:update', payload: {} });

      const userRec = state.users[ticket.uid];
      appendActivity({
        userId: userRec.uid,
        shortUserId: userRec.shortUserId,
        username: userRec.username,
        userName: userRec.name,
        module: 'admin_control',
        action: 'One-Time Reset Code Issued',
        details: `Master Owner issued 15-min single-use recovery code for ${userRec.shortUserId}`,
      });

      return res.json({
        ok: true,
        resetCode: oneTimeCode,
        expiresAt,
        shortUserId: userRec.shortUserId,
        request: ticket,
      });
    } catch (err) {
      console.error('[admin/recovery-requests/approve] Error:', err);
      return res.status(500).json({ error: 'Unable to issue reset code.' });
    }
  });

  app.post('/api/admin/recovery-requests/:id/reject', (req, res) => {
    const adminSession = verifyAdminSession(req.headers.authorization);
    if (!adminSession || !adminSession.isMasterOwner) {
      return res.status(403).json({ error: 'Master Owner RAINAKSH authorization required.' });
    }
    const ticketId = String(req.params.id || '').trim();
    const ticket = state.recoveryRequests.find((r) => r.id === ticketId);
    if (!ticket) {
      return res.status(404).json({ error: 'Recovery request not found.' });
    }
    ticket.status = 'rejected';
    ticket.resolvedAt = new Date().toISOString();
    ticket.resolvedBy = 'RAINAKSH';
    if (ticket.uid && state.recoveryResetCodes[ticket.uid]?.requestId === ticket.id) {
      delete state.recoveryResetCodes[ticket.uid];
    }
    saveStateImmediate(state);
    return res.json({ ok: true, request: ticket });
  });

  app.post('/api/auth/logout', (req, res) => {
    const uid = extractPlayerUid(req);
    clearPlayerSessionCookie(res, req);
    if (uid && state.users[uid]) {
      const rec = state.users[uid];
      appendActivity({
        userId: rec.uid,
        shortUserId: rec.shortUserId,
        username: rec.username,
        userName: rec.name,
        module: 'auth',
        action: 'Player Logged Out',
        details: `Signed out cleanly from ${rec.shortUserId}`,
      });
    }
    return res.json({ ok: true });
  });

  app.patch('/api/auth/me/profile', (req, res) => {
    const uid = extractPlayerUid(req);
    if (!uid || !state.users[uid]) {
      return res.status(401).json({ error: 'Please sign in first to update your profile.' });
    }
    const rec = state.users[uid];
    const {
      name,
      avatarUrl,
      avatarFrame,
      avatarConfig,
      equippedSkin,
      bio,
      city,
      coverGradient,
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      payoutUpiId,
      gender,
      birthday,
      equippedTitle,
      equippedBadge,
    } = req.body || {};

    const prevName = rec.name;
    if (typeof name === 'string' && name.trim()) rec.name = name.trim().slice(0, 100);
    if (
      typeof avatarUrl === 'string' &&
      avatarUrl.length <= 200000 &&
      isSafeHttpOrMediaUrl(avatarUrl, { allowRelativeAsset: true })
    ) {
      rec.avatarUrl = avatarUrl;
    }
    if (typeof avatarFrame === 'string') rec.avatarFrame = avatarFrame.slice(0, 40);
    if (avatarConfig && typeof avatarConfig === 'object') rec.avatarConfig = avatarConfig;
    if (typeof equippedSkin === 'string') rec.equippedSkin = equippedSkin.slice(0, 40);
    if (typeof bio === 'string') rec.bio = bio.slice(0, 220);
    if (typeof city === 'string') rec.city = city.slice(0, 80);
    if (typeof coverGradient === 'string') rec.coverGradient = coverGradient.slice(0, 120);
    if (typeof freeFireUid === 'string') rec.freeFireUid = freeFireUid.trim().slice(0, 32);
    if (typeof pubgBgmiId === 'string') rec.pubgBgmiId = pubgBgmiId.trim().slice(0, 32);
    if (typeof wePlayId === 'string') rec.wePlayId = wePlayId.trim().slice(0, 32);
    if (typeof payoutUpiId === 'string') rec.payoutUpiId = payoutUpiId.trim().slice(0, 80);
    if (typeof gender === 'string') {
      const cleanGender = gender.trim().slice(0, 24);
      rec.gender = cleanGender || undefined;
    }
    if (typeof birthday === 'string') {
      const cleanBday = birthday.trim().slice(0, 16);
      if (!cleanBday || /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(cleanBday)) {
        rec.birthday = cleanBday ? cleanBday.replace(/\//g, '-') : undefined;
      }
    }
    if (typeof equippedTitle === 'string') {
      const cleanTitle = equippedTitle.trim().slice(0, 48);
      rec.equippedTitle = cleanTitle === 'None' || !cleanTitle ? undefined : cleanTitle;
    }
    if (typeof equippedBadge === 'string') {
      const cleanBadge = equippedBadge.trim().slice(0, 48);
      rec.equippedBadge = cleanBadge === 'None' || !cleanBadge ? undefined : cleanBadge;
    }

    recordNameChange(rec.uid, prevName, rec.name, rec.username, rec.username, 'user');
    rec.lastActiveAt = new Date().toISOString();
    appendActivity({
      userId: rec.uid,
      shortUserId: rec.shortUserId,
      username: rec.username,
      userName: rec.name,
      module: 'profile',
      action: 'Updated Own Profile',
      details: `Profile synced for ${rec.shortUserId}`,
    });
    saveState(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid } });
    return res.json({ user: toPublicUserRecord(rec) });
  });

  // 2e-bis. Official UPI QR Payment System (8877490845@spicepay · Vikas Kumar · IOIS PLAY)
  app.get('/api/payments/plans', (_req, res) => {
    return res.json({
      upiId: OFFICIAL_UPI_ID,
      payeeName: OFFICIAL_PAYEE_NAME,
      currency: 'INR',
      plans: Object.values(PAYMENT_PLANS_CATALOG),
    });
  });

  app.post('/api/payments/orders', paymentRateLimiter, (req, res) => {
    const rawUid = String(req.body?.uid || '').trim();
    const rawPlanId = String(req.body?.planId || '').trim();
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && rawUid && rawUid !== sessionUid) {
      return res.status(403).json({
        error: 'Session ownership mismatch while creating payment order.',
      });
    }
    const cleanUid = (sessionUid || rawUid).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (!cleanUid || !state.users[cleanUid]) {
      return res.status(401).json({
        error: 'Please sign in or register an account before creating a UPI payment order.',
      });
    }
    const plan = PAYMENT_PLANS_CATALOG[rawPlanId];
    if (!plan) {
      return res.status(400).json({ error: 'Invalid or unknown payment plan ID.' });
    }

    const userRec = state.users[cleanUid];
    const orderId = `IOIS${Date.now().toString(36).toUpperCase()}${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;
    const upiUri = buildUpiDeepLink(orderId, plan.amountInr, plan.title);
    const nowIso = new Date().toISOString();

    const order: ServerPaymentOrder = {
      orderId,
      uid: cleanUid,
      shortUserId: userRec.shortUserId,
      playerName: userRec.name,
      playerEmail: userRec.email,
      planId: plan.id,
      planTitle: plan.title,
      category: plan.category,
      amountInr: plan.amountInr,
      upiId: OFFICIAL_UPI_ID,
      payeeName: OFFICIAL_PAYEE_NAME,
      upiUri,
      status: 'pending_payment',
      createdAt: nowIso,
    };

    state.paymentOrders[orderId] = order;
    saveState(state);
    appendActivity({
      userId: cleanUid,
      shortUserId: userRec.shortUserId,
      username: userRec.username,
      userName: userRec.name,
      module: 'payments',
      action: 'Created UPI QR Order',
      details: `${orderId} · ${plan.title} · ₹${plan.amountInr} (${OFFICIAL_UPI_ID})`,
    });
    latestBroadcastWs?.({
      type: 'payments:update',
      payload: { orderId, uid: cleanUid, status: order.status },
    });
    void sendTelegramNotification(
      `💳 New IOIS UPI Payment Order\nOrder: ${orderId}\nPlan: ${plan.title} (₹${plan.amountInr})\nUser: ${userRec.name} (${userRec.shortUserId})\nPayout UPI: ${userRec.payoutUpiId || 'Not set'}`
    );

    return res.status(201).json({ order, plan });
  });

  app.post('/api/payments/orders/:orderId/submit-utr', paymentRateLimiter, (req, res) => {
    const orderId = String(req.params.orderId || '').trim();
    const order = state.paymentOrders[orderId];
    if (!order) {
      return res.status(404).json({ error: 'Payment order not found.' });
    }
    const sessionUid = extractPlayerUid(req);
    const rawUid = String(req.body?.uid || '').trim();
    if (sessionUid && rawUid && rawUid !== sessionUid) {
      return res.status(403).json({ error: 'Session ownership mismatch.' });
    }
    const cleanUid = (sessionUid || rawUid).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (!cleanUid || order.uid !== cleanUid) {
      return res.status(403).json({ error: 'You can only submit UTR for your own payment order.' });
    }
    if (order.status === 'approved') {
      return res.status(400).json({ error: 'This payment order is already verified and credited.' });
    }

    const normalizedUtr = String(req.body?.utrNumber || '')
      .trim()
      .replace(/[\s-]+/g, '')
      .toUpperCase();
    if (!/^[A-Z0-9]{10,24}$/.test(normalizedUtr)) {
      return res.status(400).json({
        error: 'Enter a valid 10-24 character UPI UTR / Transaction Reference ID (usually 12 digits).',
      });
    }

    const duplicate = Object.values(state.paymentOrders).find(
      (existing) =>
        existing.orderId !== order.orderId &&
        existing.status !== 'rejected' &&
        (existing.utrNumber || '').toUpperCase() === normalizedUtr
    );
    if (duplicate) {
      return res.status(409).json({
        error: `UTR ${normalizedUtr} is already linked to order ${duplicate.orderId}. Duplicate UTR submissions are blocked.`,
      });
    }

    const payerUpiApp = String(req.body?.payerUpiApp || 'UPI App').trim().slice(0, 40);
    const payerNote = String(req.body?.payerNote || '').trim().slice(0, 200);
    const nowIso = new Date().toISOString();

    order.utrNumber = normalizedUtr;
    order.payerUpiApp = payerUpiApp || 'UPI App';
    order.payerNote = payerNote || undefined;
    order.rejectionReason = undefined;
    order.status = 'utr_submitted';
    order.utrSubmittedAt = nowIso;

    saveState(state);
    const userRec = state.users[order.uid];
    if (userRec) {
      pushUserNotification(order.uid, {
        title: `UTR Submitted (${order.orderId})`,
        message: `₹${order.amountInr} for ${order.planTitle} (UTR ${normalizedUtr}) sent to Admin verification queue.`,
        type: 'security',
      });
      appendActivity({
        userId: order.uid,
        shortUserId: userRec.shortUserId,
        username: userRec.username,
        userName: userRec.name,
        module: 'payments',
        action: 'Submitted UPI UTR',
        details: `${order.orderId} · UTR ${normalizedUtr} · ₹${order.amountInr} via ${order.payerUpiApp}`,
      });
    }
    latestBroadcastWs?.({
      type: 'payments:update',
      payload: { orderId: order.orderId, uid: order.uid, status: order.status },
    });

    return res.json({ order });
  });

  app.get('/api/payments/my-orders', (req, res) => {
    const sessionUid = extractPlayerUid(req);
    const queryUid = String(req.query?.uid || '').trim();
    if (sessionUid && queryUid && queryUid !== sessionUid) {
      return res.status(403).json({ error: 'Cannot view payment orders of another player.' });
    }
    const cleanUid = (sessionUid || queryUid).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    if (!cleanUid) {
      return res.json({
        upiId: OFFICIAL_UPI_ID,
        payeeName: OFFICIAL_PAYEE_NAME,
        orders: [],
      });
    }
    const orders = Object.values(state.paymentOrders)
      .filter((o) => o.uid === cleanUid)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return res.json({
      upiId: OFFICIAL_UPI_ID,
      payeeName: OFFICIAL_PAYEE_NAME,
      orders,
    });
  });

  app.get('/api/admin/payments', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const orders = Object.values(state.paymentOrders).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    const pendingVerification = orders.filter((o) => o.status === 'utr_submitted').length;
    const approvedOrders = orders.filter((o) => o.status === 'approved');
    const rejectedCount = orders.filter((o) => o.status === 'rejected').length;
    const totalApprovedInr = approvedOrders.reduce((acc, o) => acc + Number(o.amountInr || 0), 0);
    return res.json({
      upiId: OFFICIAL_UPI_ID,
      payeeName: OFFICIAL_PAYEE_NAME,
      summary: {
        totalOrders: orders.length,
        pendingVerification,
        approvedCount: approvedOrders.length,
        rejectedCount,
        totalApprovedInr,
      },
      orders,
    });
  });

  app.post('/api/admin/payments/:orderId/verify', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const orderId = String(req.params.orderId || '').trim();
    const order = state.paymentOrders[orderId];
    if (!order) {
      return res.status(404).json({ error: 'Payment order not found.' });
    }
    if (order.status === 'approved') {
      return res.status(400).json({ error: 'Payment order already approved & fulfilled.' });
    }

    const decision = String(req.body?.decision || '').trim();
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ error: 'Decision must be "approved" or "rejected".' });
    }

    const userRec = state.users[order.uid];
    if (!userRec) {
      return res.status(404).json({ error: 'Player account for this order no longer exists.' });
    }

    const nowIso = new Date().toISOString();
    const adminNote = String(req.body?.adminNote || '').trim().slice(0, 240);

    if (decision === 'rejected') {
      const reason = String(req.body?.rejectionReason || '').trim().slice(0, 300);
      if (reason.length < 3) {
        return res.status(400).json({ error: 'Please provide a rejection reason (min 3 chars).' });
      }
      order.status = 'rejected';
      order.rejectionReason = reason;
      order.adminNote = adminNote || undefined;
      order.verifiedAt = nowIso;
      saveState(state);

      pushUserNotification(order.uid, {
        title: `Payment Rejected (${order.orderId})`,
        message: `${order.planTitle} (₹${order.amountInr}): ${reason}. Re-check UTR and submit again.`,
        type: 'security',
      });
      appendActivity({
        userId: order.uid,
        shortUserId: userRec.shortUserId,
        username: userRec.username,
        userName: userRec.name,
        module: 'admin_payments',
        action: 'Rejected UPI Payment',
        details: `${order.orderId} · UTR ${order.utrNumber || 'none'} · Reason: ${reason}`,
      });
      latestBroadcastWs?.({
        type: 'payments:update',
        payload: { orderId: order.orderId, uid: order.uid, status: order.status },
      });
      return res.json({ order, user: toPublicUserRecord(userRec) });
    }

    // Authoritative server-side SKU fulfillment
    const plan = PAYMENT_PLANS_CATALOG[order.planId];
    if (!plan) {
      return res.status(500).json({ error: 'Catalog SKU missing for this order.' });
    }

    const rewardsParts: string[] = [];

    if (plan.coinsGrant > 0) {
      userRec.coinsBalance += plan.coinsGrant;
      recordCoinsLedger(userRec.uid, {
        kind: 'buy',
        amountCoins: plan.coinsGrant,
        balanceAfter: userRec.coinsBalance,
        source: `UPI Verified: ${plan.title}`,
        details: `Order ${order.orderId} · ₹${plan.amountInr} (${order.utrNumber || 'Admin Verified'})`,
        itemId: plan.id,
      });
      rewardsParts.push(`+${plan.coinsGrant.toLocaleString()} Coins`);
    }

    if (plan.charmBonus > 0) {
      userRec.charmPoints += plan.charmBonus;
      recordCharmLedger(
        userRec.uid,
        plan.charmBonus,
        userRec.charmPoints,
        `UPI Order ${order.orderId}: ${plan.title}`
      );
      rewardsParts.push(`+${plan.charmBonus} Charms`);
    }

    if (plan.xpBonus > 0) {
      userRec.xp += plan.xpBonus;
      userRec.level = computeLevelFromXp(userRec.xp);
      userRec.tier = computeTierFromLevel(userRec.level);
      rewardsParts.push(`+${plan.xpBonus} XP`);
    }

    if (plan.activenessBonus > 0) {
      userRec.activeness = Math.min(100, (userRec.activeness || 15) + plan.activenessBonus);
    }

    if (plan.membershipTierGrant) {
      const currentRank =
        userRec.membershipTier === 'PREMIUM'
          ? 2
          : userRec.membershipTier === 'VIP'
          ? 1
          : 0;
      const nextRank =
        plan.membershipTierGrant === 'PREMIUM'
          ? 2
          : plan.membershipTierGrant === 'VIP'
          ? 1
          : 0;
      if (nextRank >= currentRank) {
        userRec.membershipTier = plan.membershipTierGrant;
        userRec.membershipActivatedAt = nowIso;
      }
      if (plan.titleBadgeGrant) {
        userRec.equippedTitle = plan.titleBadgeGrant;
      }
      rewardsParts.push(`${plan.membershipTierGrant} Membership Activated`);
    }

    if (plan.frameIdGrant) {
      userRec.ownedFrameIds = Array.from(
        new Set([...(userRec.ownedFrameIds || ['frame_none']), plan.frameIdGrant])
      );
      userRec.avatarFrame = plan.frameIdGrant;
      rewardsParts.push('Avatar Frame Unlocked');
    }

    if (plan.skinIdGrant) {
      userRec.ownedSkinIds = Array.from(
        new Set([...(userRec.ownedSkinIds || []), plan.skinIdGrant])
      );
      userRec.equippedSkin = plan.skinIdGrant;
      rewardsParts.push('VIP Skin Unlocked');
    }

    if (plan.approvesPlatformJoin) {
      userRec.approvalStatus = 'approved';
      userRec.rejectionReason = undefined;
      userRec.kycStatus = 'verified';
      userRec.reviewedAt = nowIso;
      if (plan.titleBadgeGrant && !userRec.equippedTitle) {
        userRec.equippedTitle = plan.titleBadgeGrant;
      }
      rewardsParts.push('Platform Join Approved');
    }

    // Automatic First Recharge Benefits (600+ Gold on first verified recharge)
    if (plan.coinsGrant >= 600 && !userRec.firstRechargeClaimed) {
      userRec.firstRechargeClaimed = true;
      userRec.coinsBalance += 600;
      userRec.charmPoints += 300;
      userRec.ownedFrameIds = Array.from(
        new Set([...(userRec.ownedFrameIds || ['frame_none']), 'frame_emerald'])
      );
      recordCoinsLedger(userRec.uid, {
        kind: 'credit',
        amountCoins: 600,
        balanceAfter: userRec.coinsBalance,
        source: 'First Recharge Benefits Bonus',
        details: `Order ${order.orderId} · +600 Bonus Gold + Visitor Logbook 30d + Love U x5 + IOIS Chat Bubbles 1d`,
        itemId: 'first_recharge_bonus',
      });
      recordCharmLedger(
        userRec.uid,
        300,
        userRec.charmPoints,
        `First Recharge Benefits (${order.orderId})`
      );
      rewardsParts.push(
        'First Recharge Bonus (+600 Gold + Visitor Logbook 30d + Love U x5 + IOIS Chat Bubbles 1d)'
      );
    }

    userRec.lastActiveAt = nowIso;
    order.status = 'approved';
    order.rejectionReason = undefined;
    order.adminNote = adminNote || undefined;
    order.verifiedAt = nowIso;
    order.fulfilledRewardsSummary = rewardsParts.join(' · ');

    saveState(state);
    statePersistence.flushSync(state);

    pushUserNotification(order.uid, {
      title: `Payment Verified · ${plan.title}`,
      message: `₹${order.amountInr} confirmed (${order.orderId}). Credited: ${order.fulfilledRewardsSummary}. New Balance: ${userRec.coinsBalance.toLocaleString()} Gold.`,
      type: 'reward',
    });

    appendActivity({
      userId: order.uid,
      shortUserId: userRec.shortUserId,
      username: userRec.username,
      userName: userRec.name,
      module: 'admin_payments',
      action: 'Approved UPI Payment & Credited',
      details: `${order.orderId} · UTR ${order.utrNumber || 'Verified'} · ₹${order.amountInr} -> ${order.fulfilledRewardsSummary}`,
    });

    latestBroadcastWs?.({
      type: 'payments:update',
      payload: {
        orderId: order.orderId,
        uid: order.uid,
        status: order.status,
        fulfilledRewardsSummary: order.fulfilledRewardsSummary,
        coinsBalance: userRec.coinsBalance,
      },
    });
    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: userRec.uid,
        coinsBalance: userRec.coinsBalance,
        xp: userRec.xp,
        level: userRec.level,
        charmPoints: userRec.charmPoints,
        approvalStatus: userRec.approvalStatus,
        membershipTier: userRec.membershipTier,
        firstRechargeClaimed: Boolean(userRec.firstRechargeClaimed),
      },
    });

    return res.json({ order, user: toPublicUserRecord(userRec) });
  });

  // 2e-ter. Admin Direct Coin Transfer / Selling Desk by User ID
  app.post('/api/admin/coins/transfer', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const rawTarget = String(req.body?.targetIdentifier || '').trim();
    const action: 'credit' | 'deduct' = req.body?.action === 'deduct' ? 'deduct' : 'credit';
    const rawAmount = Math.round(Number(req.body?.amountCoins || 0));
    const inrReceived = Math.max(0, Math.round(Number(req.body?.inrReceived || 0)));
    const note = String(req.body?.note || '').trim().slice(0, 200);
    const grantFirstRechargeBonus = Boolean(req.body?.grantFirstRechargeBonus);

    if (!rawTarget) {
      return res.status(400).json({ error: 'Target Player ID, @username, or UID is required.' });
    }
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 1000000) {
      return res.status(400).json({ error: 'Enter a valid Gold Coin amount (1 to 1,000,000).' });
    }

    const needle = rawTarget.replace(/^@/, '').toLowerCase();
    const upperNeedle = rawTarget.toUpperCase();
    const resolvedUid =
      state.users[rawTarget]?.uid ||
      state.shortIdIndex[upperNeedle] ||
      state.usernameIndex[needle] ||
      state.fixedGamingIndex[upperNeedle] ||
      state.fixedRoomIndex[rawTarget] ||
      Object.values(state.users).find(
        (u) =>
          u.shortUserId.toUpperCase() === upperNeedle ||
          (u.username || '').toLowerCase() === needle ||
          u.email.toLowerCase() === needle ||
          u.fixedGamingId.toUpperCase() === upperNeedle
      )?.uid;

    if (!resolvedUid || !state.users[resolvedUid]) {
      return res.status(404).json({ error: `No player found matching "${rawTarget}".` });
    }

    const userRec = state.users[resolvedUid];
    const nowIso = new Date().toISOString();
    const transferId = `TRF${Date.now().toString(36).toUpperCase()}${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    let appliedCoins = 0;
    let bonusCoins = 0;

    if (action === 'deduct') {
      appliedCoins = Math.min(userRec.coinsBalance, rawAmount);
      userRec.coinsBalance = Math.max(0, userRec.coinsBalance - appliedCoins);
      recordCoinsLedger(userRec.uid, {
        kind: 'spend',
        amountCoins: -appliedCoins,
        balanceAfter: userRec.coinsBalance,
        source: 'Admin Coin Adjustment',
        details: `${transferId} · Deducted ${appliedCoins.toLocaleString()} Gold${note ? ` · ${note}` : ''}`,
      });
      pushUserNotification(userRec.uid, {
        title: `Coin Balance Updated (-${appliedCoins.toLocaleString()} Gold)`,
        message: `${appliedCoins.toLocaleString()} Gold Coins adjusted by Admin (${transferId}).${note ? ` Note: ${note}` : ''} Balance: ${userRec.coinsBalance.toLocaleString()} Gold.`,
        type: 'security',
      });
    } else {
      appliedCoins = rawAmount;
      userRec.coinsBalance += appliedCoins;
      recordCoinsLedger(userRec.uid, {
        kind: 'buy',
        amountCoins: appliedCoins,
        balanceAfter: userRec.coinsBalance,
        source: inrReceived > 0 ? `Admin Direct Coin Sale (₹${inrReceived})` : 'Admin Direct Coin Transfer',
        details: `${transferId} · Credited +${appliedCoins.toLocaleString()} Gold${inrReceived > 0 ? ` · ₹${inrReceived} Paid` : ''}${note ? ` · ${note}` : ''}`,
        itemId: transferId,
      });

      if (grantFirstRechargeBonus && appliedCoins >= 600 && !userRec.firstRechargeClaimed) {
        userRec.firstRechargeClaimed = true;
        bonusCoins = 600;
        userRec.coinsBalance += 600;
        userRec.charmPoints += 300;
        userRec.ownedFrameIds = Array.from(
          new Set([...(userRec.ownedFrameIds || ['frame_none']), 'frame_emerald'])
        );
        recordCoinsLedger(userRec.uid, {
          kind: 'credit',
          amountCoins: 600,
          balanceAfter: userRec.coinsBalance,
          source: 'First Recharge Benefits Bonus',
          details: `${transferId} · +600 Bonus Gold + Visitor Logbook 30d + Love U x5 + IOIS Chat Bubbles 1d`,
          itemId: 'first_recharge_bonus',
        });
        recordCharmLedger(
          userRec.uid,
          300,
          userRec.charmPoints,
          `First Recharge Benefits (${transferId})`
        );
      }

      pushUserNotification(userRec.uid, {
        title: `Coins Received (+${(appliedCoins + bonusCoins).toLocaleString()} Gold)`,
        message: `Admin transferred +${appliedCoins.toLocaleString()} Gold${bonusCoins > 0 ? ` (+${bonusCoins} First Recharge Bonus)` : ''}${inrReceived > 0 ? ` for ₹${inrReceived}` : ''} (${transferId}). Balance: ${userRec.coinsBalance.toLocaleString()} Gold.`,
        type: 'reward',
      });
    }

    userRec.lastActiveAt = nowIso;
    saveState(state);

    appendActivity({
      userId: userRec.uid,
      shortUserId: userRec.shortUserId,
      username: userRec.username,
      userName: userRec.name,
      module: 'admin_coins_desk',
      action: action === 'deduct' ? 'Admin Deducted Coins' : 'Admin Sold / Transferred Coins',
      details: `${transferId} · ${userRec.shortUserId} (${action === 'deduct' ? '-' : '+'}${appliedCoins}${bonusCoins > 0 ? `+${bonusCoins} bonus` : ''} Gold${inrReceived > 0 ? `, ₹${inrReceived}` : ''}) -> Bal ${userRec.coinsBalance}`,
    });

    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: userRec.uid,
        coinsBalance: userRec.coinsBalance,
        xp: userRec.xp,
        level: userRec.level,
        charmPoints: userRec.charmPoints,
        approvalStatus: userRec.approvalStatus,
        membershipTier: userRec.membershipTier,
        firstRechargeClaimed: Boolean(userRec.firstRechargeClaimed),
      },
    });
    latestBroadcastWs?.({
      type: 'payments:update',
      payload: {
        orderId: transferId,
        uid: userRec.uid,
        status: 'approved',
        coinsBalance: userRec.coinsBalance,
      },
    });

    return res.json({
      ok: true,
      user: toPublicUserRecord(userRec),
      creditedCoins: appliedCoins,
      bonusCoins,
      action,
      transferId,
    });
  });

  app.post('/api/auth/me/password', async (req, res) => {
    try {
      const uid = extractPlayerUid(req);
      if (!uid || !state.users[uid]) {
        return res.status(401).json({ error: 'Please sign in first to change your password.' });
      }
      const rec = state.users[uid];
      const { currentPassword, newPassword } = req.body || {};
      if (typeof newPassword !== 'string' || newPassword.length < 6) {
        return res.status(400).json({ error: 'New password must be at least 6 characters.' });
      }
      const existingHash = state.userPasswords[uid];
      if (existingHash) {
        if (typeof currentPassword !== 'string' || !(await verifyScryptHashAsync(currentPassword, existingHash))) {
          return res.status(401).json({ error: 'Current password is incorrect.' });
        }
        if (rec.mustChangePassword && (await verifyScryptHashAsync(newPassword, existingHash))) {
          return res.status(400).json({
            error: 'Please choose a new password different from the sponsor temporary password.',
          });
        }
      }
      state.userPasswords[uid] = await hashPasscodeScryptAsync(newPassword);
      rec.mustChangePassword = false;
      rec.tokenVersion = (rec.tokenVersion || 1) + 1;
      rec.lastActiveAt = new Date().toISOString();
      saveStateImmediate(state);

      const refreshed = issuePlayerToken(rec.uid, rec.tokenVersion);
      setPlayerSessionCookie(res, req, refreshed.token);

      appendActivity({
        userId: rec.uid,
        shortUserId: rec.shortUserId,
        username: rec.username,
        userName: rec.name,
        module: 'auth',
        action: 'Password Changed',
        details: `Updated password & rotated session tokens for ${rec.shortUserId}`,
      });
      return res.json({
        ok: true,
        user: toPublicUserRecord(rec),
        token: refreshed.token,
        expiresAt: refreshed.expiresAt,
        ...(rec.uid === 'admin_rainaksh' ? { adminToken: issueAdminToken(rec.uid).token } : {}),
      });
    } catch (err) {
      console.error('[auth/me/password] Unexpected error:', err);
      return res.status(500).json({ error: 'Unable to update password right now. Please try again.' });
    }
  });

  app.patch('/api/auth/me/privacy', (req, res) => {
    const uid = extractPlayerUid(req);
    if (!uid || !state.users[uid]) {
      return res.status(401).json({ error: 'Please sign in first to update your privacy settings.' });
    }
    const rec = state.users[uid];
    const prev = normalizePrivacyPrefs(rec.privacyPrefs);
    const body = (req.body || {}) as Record<string, unknown>;
    rec.privacyPrefs = {
      showCity: typeof body.showCity === 'boolean' ? body.showCity : prev.showCity,
      showBio: typeof body.showBio === 'boolean' ? body.showBio : prev.showBio,
      showRoomId: typeof body.showRoomId === 'boolean' ? body.showRoomId : prev.showRoomId,
      showGamingStats:
        typeof body.showGamingStats === 'boolean' ? body.showGamingStats : prev.showGamingStats,
    };
    rec.lastActiveAt = new Date().toISOString();
    saveState(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid } });
    return res.json({
      ok: true,
      user: toPublicUserRecord(rec),
      privacyPrefs: rec.privacyPrefs,
    });
  });

  // 2b. Update Player Profile (Avatar, Frame, Avatar Studio Config, Name, Bio, City)
  app.patch('/api/users/:uid/profile', (req, res) => {
    const cleanUid = String(req.params.uid || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid && !verifyAdminToken(req.headers.authorization)) {
      return res.status(403).json({ error: 'You can only update your own profile.' });
    }
    const rec = state.users[cleanUid];
    if (!rec) return res.status(404).json({ error: 'Player not found.' });

    const {
      name,
      avatarUrl,
      avatarFrame,
      avatarConfig,
      equippedSkin,
      bio,
      city,
      coverGradient,
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      gender,
      birthday,
      equippedTitle,
      equippedBadge,
    } = req.body || {};
    const prevName = rec.name;
    if (typeof name === 'string' && name.trim()) {
      rec.name = name.trim().slice(0, 100);
    }
    recordNameChange(rec.uid, prevName, rec.name, rec.username, rec.username, 'user');
    if (
      typeof avatarUrl === 'string' &&
      avatarUrl.length <= 200000 &&
      isSafeHttpOrMediaUrl(avatarUrl, { allowRelativeAsset: true })
    ) {
      rec.avatarUrl = avatarUrl;
    }
    if (typeof avatarFrame === 'string') {
      rec.avatarFrame = avatarFrame.slice(0, 40);
    }
    if (avatarConfig && typeof avatarConfig === 'object') {
      rec.avatarConfig = avatarConfig;
    }
    if (typeof equippedSkin === 'string') {
      rec.equippedSkin = equippedSkin.slice(0, 40);
    }
    if (typeof bio === 'string') {
      rec.bio = bio.slice(0, 220);
    }
    if (typeof city === 'string') {
      rec.city = city.slice(0, 80);
    }
    if (typeof coverGradient === 'string') {
      rec.coverGradient = coverGradient.slice(0, 120);
    }
    if (typeof freeFireUid === 'string') {
      rec.freeFireUid = freeFireUid.trim().slice(0, 32);
    }
    if (typeof pubgBgmiId === 'string') {
      rec.pubgBgmiId = pubgBgmiId.trim().slice(0, 32);
    }
    if (typeof wePlayId === 'string') {
      rec.wePlayId = wePlayId.trim().slice(0, 32);
    }
    if (typeof gender === 'string') {
      const cleanGender = gender.trim().slice(0, 24);
      rec.gender = cleanGender || undefined;
    }
    if (typeof birthday === 'string') {
      const cleanBday = birthday.trim().slice(0, 16);
      if (!cleanBday || /^\d{4}[-/]\d{2}[-/]\d{2}$/.test(cleanBday)) {
        rec.birthday = cleanBday ? cleanBday.replace(/\//g, '-') : undefined;
      }
    }
    if (typeof equippedTitle === 'string') {
      const cleanTitle = equippedTitle.trim().slice(0, 48);
      rec.equippedTitle = cleanTitle === 'None' || !cleanTitle ? undefined : cleanTitle;
    }
    if (typeof equippedBadge === 'string') {
      const cleanBadge = equippedBadge.trim().slice(0, 48);
      rec.equippedBadge = cleanBadge === 'None' || !cleanBadge ? undefined : cleanBadge;
    }
    rec.lastActiveAt = new Date().toISOString();
    saveState(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
    return res.json({ user: toPublicUserRecord(rec) });
  });

  // 2c. Sync Activeness / Tasks / Coins Buy / Store Equipments (records immutable ledgers)
  app.post('/api/users/:uid/progression', (req, res) => {
    const cleanUid = String(req.params.uid || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid && !verifyAdminToken(req.headers.authorization)) {
      return res.status(403).json({ error: 'You can only sync progression for your own account.' });
    }
    const rec = state.users[cleanUid];
    if (!rec) return res.status(404).json({ error: 'Player not found.' });
    const {
      coinsBalance,
      xp,
      charmPoints,
      activeness,
      claimedActivenessChests,
      completedTaskIds,
      avatarFrame,
      equippedSkin,
      bestWinStreak,
      voiceRoomSeconds,
      claimedMissionIds,
      dailyStreakState,
      referralState,
      claimedAchievementIds,
      equippedTitle,
      ownedRingIds,
      equippedRingId,
      ownedFrameIds,
      ownedSkinIds,
      taskMeta,
      claimReason,
    } = req.body || {};

    const prevCoins = rec.coinsBalance;
    const prevTasks = new Set(rec.completedTaskIds || []);
    const vault = ensureUserVault(cleanUid);

    if (typeof coinsBalance === 'number' && Number.isFinite(coinsBalance) && coinsBalance >= 0) {
      rec.coinsBalance = Math.min(10_000_000, Math.floor(coinsBalance));
      const diff = rec.coinsBalance - prevCoins;
      if (diff > 0) {
        recordCoinsLedger(cleanUid, {
          kind: 'claim',
          amountCoins: diff,
          balanceAfter: rec.coinsBalance,
          source: String(claimReason || 'Mission / Task Claim'),
          details: `Claimed +${diff} coins (${String(claimReason || 'Progression Sync')})`,
        });
      }
    }
    if (typeof xp === 'number' && Number.isFinite(xp) && xp >= 0) {
      rec.xp = Math.floor(xp);
      rec.level = computeLevelFromXp(rec.xp);
      rec.tier = computeTierFromLevel(rec.level);
    }
    if (typeof charmPoints === 'number' && Number.isFinite(charmPoints) && charmPoints >= 0) {
      const nextCharms = Math.floor(charmPoints);
      if (nextCharms > rec.charmPoints) {
        recordCharmLedger(cleanUid, nextCharms - rec.charmPoints, nextCharms, String(claimReason || 'Progression Reward'));
      }
      rec.charmPoints = nextCharms;
    }
    if (typeof activeness === 'number' && Number.isFinite(activeness)) {
      rec.activeness = Math.max(0, Math.min(100, Math.floor(activeness)));
    }
    if (Array.isArray(claimedActivenessChests)) {
      rec.claimedActivenessChests = claimedActivenessChests.map(Number).filter(Number.isFinite);
    }
    if (Array.isArray(completedTaskIds)) {
      const nextTasks = completedTaskIds.map(String).slice(0, 60);
      for (const tid of nextTasks) {
        if (!prevTasks.has(tid)) {
          vault.taskHistory.unshift({
            id: `tsk_${crypto.randomBytes(5).toString('hex')}`,
            taskId: tid,
            taskTitle: String(taskMeta?.title || tid).slice(0, 120),
            rewardCoins: Math.max(0, Number(taskMeta?.rewardCoins || Math.max(0, rec.coinsBalance - prevCoins))),
            rewardXp: Math.max(0, Number(taskMeta?.rewardXp || 0)),
            activenessGain: Math.max(0, Number(taskMeta?.activenessGain || 15)),
            timestamp: new Date().toISOString(),
          });
        }
      }
      rec.completedTaskIds = nextTasks;
    }
    if (typeof avatarFrame === 'string') rec.avatarFrame = avatarFrame.slice(0, 40);
    if (typeof equippedSkin === 'string') rec.equippedSkin = equippedSkin.slice(0, 40);
    if (Array.isArray(ownedRingIds)) rec.ownedRingIds = Array.from(new Set(ownedRingIds.map(String))).slice(0, 50);
    if (typeof equippedRingId === 'string' || equippedRingId === null) rec.equippedRingId = equippedRingId;
    if (Array.isArray(ownedFrameIds)) rec.ownedFrameIds = Array.from(new Set(ownedFrameIds.map(String))).slice(0, 50);
    if (Array.isArray(ownedSkinIds)) rec.ownedSkinIds = Array.from(new Set(ownedSkinIds.map(String))).slice(0, 50);
    if (typeof bestWinStreak === 'number' && Number.isFinite(bestWinStreak) && bestWinStreak >= 0) {
      rec.bestWinStreak = Math.max(rec.bestWinStreak || 0, Math.floor(bestWinStreak));
    }
    if (typeof voiceRoomSeconds === 'number' && Number.isFinite(voiceRoomSeconds) && voiceRoomSeconds >= 0) {
      rec.voiceRoomSeconds = Math.max(rec.voiceRoomSeconds || 0, Math.floor(voiceRoomSeconds));
    }
    if (Array.isArray(claimedMissionIds)) {
      rec.claimedMissionIds = Array.from(
        new Set(claimedMissionIds.map((v) => String(v).slice(0, 40)))
      ).slice(0, 60);
    }
    if (dailyStreakState && typeof dailyStreakState === 'object') {
      const ds = dailyStreakState as Record<string, unknown>;
      const prevDs = rec.dailyStreakState || {
        currentDay: 0,
        lastClaimDate: '',
        totalClaimedDays: 0,
      };
      const rawDate = typeof ds.lastClaimDate === 'string' ? ds.lastClaimDate.trim() : '';
      const validDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : '';
      const incomingDay = Math.max(0, Math.min(7, Math.floor(Number(ds.currentDay) || 0)));
      const incomingTotal = Math.max(0, Math.floor(Number(ds.totalClaimedDays) || 0));
      const nextDate =
        validDate && (!prevDs.lastClaimDate || validDate >= prevDs.lastClaimDate)
          ? validDate
          : prevDs.lastClaimDate;
      const nextDay =
        validDate && (!prevDs.lastClaimDate || validDate >= prevDs.lastClaimDate)
          ? incomingDay
          : prevDs.currentDay;
      rec.dailyStreakState = {
        currentDay: nextDay,
        lastClaimDate: nextDate,
        totalClaimedDays: Math.max(prevDs.totalClaimedDays || 0, incomingTotal),
      };
    }
    if (referralState && typeof referralState === 'object') {
      const rf = referralState as Record<string, unknown>;
      const prevRf = rec.referralState || {
        appliedCode: rec.referredBy || '',
        appliedAt: '',
        invitesSharedCount: 0,
        claimedMilestoneIds: [],
      };
      const rawCode =
        typeof rf.appliedCode === 'string'
          ? rf.appliedCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
          : '';
      const ownCode = String(rec.shortUserId || '').trim().toUpperCase();
      const canApplyCode = Boolean(
        !prevRf.appliedCode && rawCode.length >= 3 && rawCode !== ownCode
      );
      const nextAppliedCode = canApplyCode ? rawCode : prevRf.appliedCode;
      const nextAppliedAt = canApplyCode
        ? typeof rf.appliedAt === 'string' && rf.appliedAt
          ? rf.appliedAt.slice(0, 40)
          : new Date().toISOString()
        : prevRf.appliedAt;
      const incomingShares = Math.max(0, Math.floor(Number(rf.invitesSharedCount) || 0));
      const incomingMilestones = Array.isArray(rf.claimedMilestoneIds)
        ? rf.claimedMilestoneIds.map((v) => String(v).slice(0, 40))
        : [];
      rec.referralState = {
        appliedCode: nextAppliedCode,
        appliedAt: nextAppliedAt,
        invitesSharedCount: Math.max(prevRf.invitesSharedCount || 0, incomingShares),
        claimedMilestoneIds: Array.from(
          new Set([...(prevRf.claimedMilestoneIds || []), ...incomingMilestones])
        ).slice(0, 30),
      };
      if (canApplyCode && !rec.referredBy) {
        rec.referredBy = nextAppliedCode;
      }
    }
    if (Array.isArray(claimedAchievementIds)) {
      const incomingIds = claimedAchievementIds.map((v) => String(v).slice(0, 40));
      rec.claimedAchievementIds = Array.from(
        new Set([...(rec.claimedAchievementIds || []), ...incomingIds])
      ).slice(0, 60);
    }
    if (typeof equippedTitle === 'string' && equippedTitle.trim()) {
      rec.equippedTitle = equippedTitle.trim().slice(0, 48);
    }

    rec.lastActiveAt = new Date().toISOString();
    saveState(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
    return res.json({ user: toPublicUserRecord(rec) });
  });

  // 2d. Save Player Song Playlist to Cloud (Persists Online URLs & Cloud-Safe Audio Uploads)
  app.post('/api/users/:uid/playlist', (req, res) => {
    const cleanUid = String(req.params.uid || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid) {
      return res.status(403).json({ error: 'You can only update your own music playlist.' });
    }
    const rec = state.users[cleanUid];
    if (!rec) return res.status(404).json({ error: 'Player not found.' });
    const tracks = Array.isArray(req.body?.tracks) ? req.body.tracks : [];
    const sanitized = tracks
      .slice(0, 25)
      .filter((t: Record<string, unknown>) => t && typeof t.title === 'string')
      .map((t: Record<string, unknown>) => ({
        id: String(t.id || `trk_${crypto.randomBytes(4).toString('hex')}`).slice(0, 80),
        title: String(t.title || 'Untitled Track').slice(0, 100),
        artist: String(t.artist || 'Creator').slice(0, 80),
        sourceType: (t.sourceType === 'uploaded' || t.sourceType === 'online' ? t.sourceType : 'synth') as 'synth' | 'online' | 'uploaded',
        url:
          typeof t.url === 'string' &&
          t.url.length <= 2400000 &&
          isSafeHttpOrMediaUrl(t.url, { allowDataAudio: true })
            ? t.url
            : undefined,
        artworkUrl:
          typeof t.artworkUrl === 'string' &&
          t.artworkUrl.length <= 1000 &&
          isSafeHttpOrMediaUrl(t.artworkUrl, { allowRelativeAsset: true })
            ? t.artworkUrl
            : undefined,
        bpm: Number.isFinite(Number(t.bpm)) ? Math.max(50, Math.min(240, Number(t.bpm))) : 120,
        durationLabel: String(t.durationLabel || '0:30').slice(0, 32),
        synthPreset: (t.synthPreset === 'party' || t.synthPreset === 'chill' || t.synthPreset === 'bhangra' ? t.synthPreset : undefined) as 'lofi' | 'party' | 'chill' | 'bhangra' | undefined,
      }));
    rec.customPlaylistTracks = sanitized;
    rec.lastActiveAt = new Date().toISOString();
    appendActivity({
      userId: cleanUid,
      shortUserId: rec.shortUserId,
      username: rec.username,
      userName: rec.name,
      module: 'music_playlist',
      action: 'Synced Playlist to Cloud',
      details: `Saved ${sanitized.length} playlist tracks permanently`,
    });
    return res.json({ tracks: rec.customPlaylistTracks });
  });

  // 2e. Authoritative Shop Purchase (Rings, Tokens/Coins Packs, Frames, Skins, Powerups)
  app.post('/api/shop/purchase', (req, res) => {
    const {
      uid,
      itemId,
      itemType,
      equipNow = true,
    } = req.body || {};

    if (!uid || typeof uid !== 'string' || !itemId || !itemType) {
      return res.status(400).json({ error: 'uid, itemId, and itemType are required.' });
    }
    const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid) {
      return res.status(403).json({ error: 'You can only make shop purchases for your own account.' });
    }
    const rec = state.users[cleanUid];
    if (!rec) return res.status(404).json({ error: 'Player account not found. Please sign in.' });

    if (itemType === 'coins_pack') {
      return res.status(402).json({
        error: 'Coins packs require verified UPI payment through IOIS PLAY Official Checkout.',
      });
    }

    const sku = SHOP_SKU_CATALOG[String(itemId)];
    if (!sku) {
      return res.status(400).json({ error: 'Unknown or invalid shop SKU ID.' });
    }

    const authoritativeType = sku.itemType;
    const authoritativeName = sku.name;
    const authoritativeFrameId = sku.frameId;
    const cleanPrice = sku.priceCoins;
    const cleanCharms = sku.charmBonus || 0;
    const cleanXp = sku.xpBonus || 0;
    const cleanAct = sku.activenessBonus || 0;

    if (authoritativeType === 'ring') {
      const owned = new Set(rec.ownedRingIds || []);
      if (owned.has(sku.id)) {
        rec.equippedRingId = sku.id;
        saveState(state);
        latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
        return res.json({ user: toPublicUserRecord(rec), alreadyOwned: true });
      }
    }
    if (authoritativeType === 'frame' && authoritativeFrameId) {
      const owned = new Set(rec.ownedFrameIds || ['frame_none']);
      if (owned.has(authoritativeFrameId)) {
        rec.avatarFrame = authoritativeFrameId;
        saveState(state);
        latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
        return res.json({ user: toPublicUserRecord(rec), alreadyOwned: true });
      }
    }
    if (authoritativeType === 'skin') {
      const owned = new Set(rec.ownedSkinIds || []);
      if (owned.has(sku.id)) {
        rec.equippedSkin = sku.id;
        saveState(state);
        latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
        return res.json({ user: toPublicUserRecord(rec), alreadyOwned: true });
      }
    }

    if (rec.coinsBalance < cleanPrice) {
      return res.status(400).json({ error: `Not enough coins (need ${cleanPrice}, balance ${rec.coinsBalance}).` });
    }

    rec.coinsBalance -= cleanPrice;
    recordCoinsLedger(cleanUid, {
      kind: 'buy',
      amountCoins: -cleanPrice,
      balanceAfter: rec.coinsBalance,
      source: authoritativeName,
      details: `Purchased ${authoritativeName} for ${cleanPrice} coins`,
      itemId: sku.id,
    });

    if (cleanCharms > 0) {
      rec.charmPoints += cleanCharms;
      recordCharmLedger(cleanUid, cleanCharms, rec.charmPoints, `Shop: ${authoritativeName}`);
    }
    if (cleanXp > 0) {
      rec.xp += cleanXp;
      rec.level = computeLevelFromXp(rec.xp);
      rec.tier = computeTierFromLevel(rec.level);
    }
    if (cleanAct > 0) {
      rec.activeness = Math.min(100, (rec.activeness || 0) + cleanAct);
    }

    if (authoritativeType === 'ring') {
      rec.ownedRingIds = Array.from(new Set([...(rec.ownedRingIds || []), sku.id]));
      if (equipNow) rec.equippedRingId = sku.id;
    } else if (authoritativeType === 'frame' && authoritativeFrameId) {
      rec.ownedFrameIds = Array.from(new Set([...(rec.ownedFrameIds || ['frame_none']), authoritativeFrameId]));
      if (equipNow) rec.avatarFrame = authoritativeFrameId;
    } else if (authoritativeType === 'skin') {
      rec.ownedSkinIds = Array.from(new Set([...(rec.ownedSkinIds || []), sku.id]));
      if (equipNow) rec.equippedSkin = sku.id;
    }

    rec.lastActiveAt = new Date().toISOString();
    appendActivity({
      userId: cleanUid,
      shortUserId: rec.shortUserId,
      username: rec.username,
      userName: rec.name,
      module: 'shop',
      action: `Bought ${authoritativeType.toUpperCase()}`,
      details: `${authoritativeName} (-${cleanPrice} coins)`,
    });
    latestBroadcastWs?.({ type: 'players:update', payload: { uid: cleanUid } });
    return res.json({ user: toPublicUserRecord(rec) });
  });

  // 2f. Authoritative Real-Calculation Gift Send (50% Receiver Return + Combo Sender Cashback + Live Flirting Broadcast)
  const SERVER_GIFT_CATALOG: Record<
    string,
    {
      id: string;
      name: string;
      icon: string;
      costCoins: number;
      charmBoost: number;
      category: 'flirt' | 'romantic' | 'party' | 'luxury';
      flirtLine: string;
    }
  > = {
    // GIFT tab
    rose: { id: 'rose', name: 'Roses', icon: '🌹', costCoins: 5, charmBoost: 1, category: 'romantic', flirtLine: 'Ek gulab mere sabse pyare insaan ke liye 🌹' },
    pills: { id: 'pills', name: 'Pills', icon: '💊', costCoins: 10, charmBoost: 2, category: 'flirt', flirtLine: 'Aaj ki mood boost dose sirf tumhare liye 💊' },
    poop: { id: 'poop', name: 'Poop', icon: '💩', costCoins: 10, charmBoost: 2, category: 'party', flirtLine: 'Funny prank alert! Don’t get mad 😂' },
    wink_kiss: { id: 'wink_kiss', name: 'A Kiss', icon: '😘', costCoins: 20, charmBoost: 4, category: 'flirt', flirtLine: 'Aankhon hi aankhon me dil chura liya tumne 😘' },
    flying_watch: { id: 'flying_watch', name: 'Flying watch', icon: '⏱️', costCoins: 30, charmBoost: 6, category: 'party', flirtLine: 'Waqt tham jaata hai jab tum saath hote ho ⏱️' },
    mic_glow: { id: 'mic_glow', name: 'Golden Mic', icon: '🎤', costCoins: 30, charmBoost: 6, category: 'party', flirtLine: 'Tumhari aawaz dil ko sukoon deti hai 🎤' },
    ice_cream: { id: 'ice_cream', name: 'Ice Cream', icon: '🍦', costCoins: 50, charmBoost: 10, category: 'flirt', flirtLine: 'Meethi si smile ke liye sweet treat 🍦' },
    perfume: { id: 'perfume', name: 'Crystal Gem', icon: '💎', costCoins: 60, charmBoost: 12, category: 'luxury', flirtLine: 'Tumhari vibe sabse alag aur classy hai 💎' },
    finger_heart: { id: 'finger_heart', name: 'Finger Heart', icon: '🫰', costCoins: 90, charmBoost: 18, category: 'flirt', flirtLine: 'Chhota sa heart, badi si feeling 🫰' },
    beer: { id: 'beer', name: 'Beer', icon: '🍺', costCoins: 120, charmBoost: 24, category: 'party', flirtLine: 'Cheers to the best night ever 🍺' },
    samosa: { id: 'samosa', name: 'Samosa', icon: '🥟', costCoins: 120, charmBoost: 24, category: 'party', flirtLine: 'Garama garam samosa aur chai vibe 🥟' },
    moon_pillow: { id: 'moon_pillow', name: 'Moon Pillow', icon: '🌙', costCoins: 120, charmBoost: 24, category: 'romantic', flirtLine: 'Sweet dreams mere chaand jaise friend ko 🌙' },
    big_white: { id: 'big_white', name: 'Big White', icon: '🤍', costCoins: 150, charmBoost: 30, category: 'flirt', flirtLine: 'Warm squishy hug sirf tumhare liye 🤍' },
    ice_cola: { id: 'ice_cola', name: 'Ice Cola', icon: '🥤', costCoins: 150, charmBoost: 30, category: 'party', flirtLine: 'Chilled vibes aur sweet company 🥤' },
    crown: { id: 'crown', name: 'Party Crown', icon: '👑', costCoins: 150, charmBoost: 30, category: 'luxury', flirtLine: 'Aaj ki raat sirf tumhare naam, Royalty 👑' },
    love_letter: { id: 'love_letter', name: 'Love Letter', icon: '💌', costCoins: 200, charmBoost: 40, category: 'romantic', flirtLine: 'Chupke se ek pyara sa message bheja hai 💌' },
    sailing_ship: { id: 'sailing_ship', name: 'Sailing Ship', icon: '⛵', costCoins: 200, charmBoost: 40, category: 'party', flirtLine: 'Naye safar pe saath chalein ⛵' },
    birthday_cake: { id: 'birthday_cake', name: 'Birthday Cake', icon: '🎂', costCoins: 300, charmBoost: 60, category: 'party', flirtLine: 'Har din celebration ban jaaye jab tum ho 🎂' },
    magic_lamp: { id: 'magic_lamp', name: 'Magic Lamp', icon: '🪔', costCoins: 300, charmBoost: 60, category: 'luxury', flirtLine: 'Ek wish maang lo, aaj poori ho jayegi 🪔' },
    ring_box: { id: 'ring_box', name: 'Velvet Ring', icon: '💍', costCoins: 300, charmBoost: 60, category: 'romantic', flirtLine: 'Promise karo hamesha saath rahoge? 💍' },
    supercar: { id: 'supercar', name: 'Sports Car', icon: '🏎️', costCoins: 500, charmBoost: 100, category: 'party', flirtLine: 'Long drive pe chalein kya aaj shaam? 🏎️' },
    heart_burst: { id: 'heart_burst', name: 'Heart', icon: '💖', costCoins: 520, charmBoost: 104, category: 'romantic', flirtLine: 'Dhadkan tez ho gayi jab tum saamne aaye 💖' },
    wounding_rose: { id: 'wounding_rose', name: 'Wounding Rose', icon: '🥀', costCoins: 600, charmBoost: 120, category: 'romantic', flirtLine: 'Gehri mohabbat ki nishani 🥀' },
    flame_wolf: { id: 'flame_wolf', name: 'Flame Wolf', icon: '🐺', costCoins: 999, charmBoost: 200, category: 'luxury', flirtLine: 'Fierce alpha energy in the room 🐺' },
    rose_gun: { id: 'rose_gun', name: 'Rose Gun', icon: '💐', costCoins: 1200, charmBoost: 240, category: 'flirt', flirtLine: 'Seedha dil pe nishana lagaya tumne 💐' },
    yacht: { id: 'yacht', name: 'Private Yacht', icon: '🛥️', costCoins: 1200, charmBoost: 240, category: 'luxury', flirtLine: 'Sitaron ke neeche royal date sirf humari 🛥️' },
    love_lock: { id: 'love_lock', name: 'Love Lock', icon: '🔒', costCoins: 5200, charmBoost: 1040, category: 'romantic', flirtLine: 'Forever bond locked with love 🔒' },
    rose_aura: { id: 'rose_aura', name: 'Rose Aura', icon: '💝', costCoins: 5200, charmBoost: 1040, category: 'romantic', flirtLine: 'Har taraf sirf tumhari khushboo 💝' },
    rainbow_ferrari: { id: 'rainbow_ferrari', name: 'Rainbow Ferrari', icon: '🌈', costCoins: 9999, charmBoost: 2000, category: 'luxury', flirtLine: 'Grand entrance in a rainbow hypercar 🌈' },
    lion_soul: { id: 'lion_soul', name: 'Lion Soul Summon', icon: '🦁', costCoins: 18888, charmBoost: 3777, category: 'luxury', flirtLine: 'Legend of the entire RGN realm 🦁' },
    sakura_kiss: { id: 'sakura_kiss', name: 'Sakura Kiss', icon: '🌸', costCoins: 19999, charmBoost: 4000, category: 'romantic', flirtLine: 'Blossom petals falling just for you 🌸' },
    // SPECIAL tab
    gang_badge: { id: 'gang_badge', name: 'Gang Badge', icon: '🦅', costCoins: 520, charmBoost: 104, category: 'party', flirtLine: 'Pure squad loyalty & respect 🦅' },
    love_bouquet: { id: 'love_bouquet', name: 'Love Bouquet', icon: '💐', costCoins: 520, charmBoost: 104, category: 'romantic', flirtLine: 'Glowing pastel bouquet for you 💐' },
    time_capsule: { id: 'time_capsule', name: 'Time Capsule', icon: '⏳', costCoins: 600, charmBoost: 120, category: 'romantic', flirtLine: 'Is pal ko hamesha yaad rakhna ⏳' },
    cards_of_fate: { id: 'cards_of_fate', name: 'Cards of Fate', icon: '🃏', costCoins: 888, charmBoost: 178, category: 'luxury', flirtLine: 'Kismat ne hum dono ko milwaya 🃏' },
    lucky_lotus: { id: 'lucky_lotus', name: 'Lucky Lotus', icon: '🪷', costCoins: 1000, charmBoost: 200, category: 'romantic', flirtLine: 'Har khushi aur shanti tumhare saath 🪷' },
    star_box: { id: 'star_box', name: 'Star Box', icon: '🎁', costCoins: 1500, charmBoost: 300, category: 'party', flirtLine: 'Surprise box full of shining stars 🎁' },
    dream_palace: { id: 'dream_palace', name: 'Dream Palace', icon: '🏰', costCoins: 5200, charmBoost: 1040, category: 'luxury', flirtLine: 'Sirf tumhare liye ek khwaabon ka mahal 🏰' },
    golden_castle: { id: 'golden_castle', name: 'Golden Castle', icon: '🏯', costCoins: 8888, charmBoost: 1777, category: 'luxury', flirtLine: 'Royal kingdom ruled by you 🏯' },
    private_plane: { id: 'private_plane', name: 'Private Plane', icon: '✈️', costCoins: 9999, charmBoost: 2000, category: 'luxury', flirtLine: 'First-class sky tour ready for takeoff ✈️' },
    filthy_rich: { id: 'filthy_rich', name: 'Filthy Rich', icon: '💸', costCoins: 29999, charmBoost: 6000, category: 'luxury', flirtLine: 'Server-wide legend status unlocked 💸' },
    // VIP tab
    vip_vr: { id: 'vip_vr', name: 'VR', icon: '🥽', costCoins: 150, charmBoost: 30, category: 'party', flirtLine: 'Next-gen VIP metaverse vibe 🥽' },
    vip_monster_ball: { id: 'vip_monster_ball', name: 'Monster Ball', icon: '🔮', costCoins: 520, charmBoost: 104, category: 'party', flirtLine: 'Gotta catch the spotlight with you 🔮' },
    vip_lamp: { id: 'vip_lamp', name: 'Lamp', icon: '✨', costCoins: 2000, charmBoost: 400, category: 'luxury', flirtLine: 'VIP golden wish granted instantly ✨' },
    vip_music_box: { id: 'vip_music_box', name: 'Music Box', icon: '🎶', costCoins: 5200, charmBoost: 1040, category: 'romantic', flirtLine: 'Dil ki dhun sirf tumhare liye 🎶' },
    vip_motorcycle: { id: 'vip_motorcycle', name: 'Motorcycle', icon: '🏍️', costCoins: 8888, charmBoost: 1777, category: 'luxury', flirtLine: 'Full throttle luxury ride 🏍️' },
    vip_card: { id: 'vip_card', name: 'VIP Card', icon: '💳', costCoins: 1000, charmBoost: 200, category: 'luxury', flirtLine: 'Gift of pure VIP royalty 💳' },
    // PACKAGE tab
    chocolate: { id: 'chocolate', name: 'Chocolate', icon: '🍫', costCoins: 20, charmBoost: 4, category: 'flirt', flirtLine: 'Sweet chocolate for my favourite person 🍫' },
    cheer: { id: 'cheer', name: 'Cheer', icon: '📣', costCoins: 15, charmBoost: 3, category: 'party', flirtLine: 'Full support aur cheers tumhare liye 📣' },
    lucky_box: { id: 'lucky_box', name: 'Lucky Box', icon: '📦', costCoins: 50, charmBoost: 10, category: 'party', flirtLine: 'Open karo apna lucky surprise 📦' },
    mojito: { id: 'mojito', name: 'Mojito', icon: '🍸', costCoins: 40, charmBoost: 8, category: 'party', flirtLine: 'Fresh mint vibes aur chilling mood 🍸' },
    // Backward-compatible legacy aliases
    gift_rose: { id: 'rose', name: 'Roses', icon: '🌹', costCoins: 5, charmBoost: 1, category: 'romantic', flirtLine: 'Ek gulab mere sabse pyare insaan ke liye 🌹' },
    gift_heart: { id: 'heart_burst', name: 'Heart', icon: '💖', costCoins: 520, charmBoost: 104, category: 'romantic', flirtLine: 'Dhadkan tez ho gayi jab tum saamne aaye 💖' },
    gift_crown: { id: 'crown', name: 'Party Crown', icon: '👑', costCoins: 150, charmBoost: 30, category: 'luxury', flirtLine: 'Aaj ki raat sirf tumhare naam, Royalty 👑' },
    gift_rocket: { id: 'supercar', name: 'Sports Car', icon: '🏎️', costCoins: 500, charmBoost: 100, category: 'party', flirtLine: 'Long drive pe chalein kya aaj shaam? 🏎️' },
    gift_ring_box: { id: 'ring_box', name: 'Velvet Ring', icon: '💍', costCoins: 300, charmBoost: 60, category: 'romantic', flirtLine: 'Promise karo hamesha saath rahoge? 💍' },
    gift_mic: { id: 'mic_glow', name: 'Golden Mic', icon: '🎤', costCoins: 30, charmBoost: 6, category: 'party', flirtLine: 'Tumhari aawaz dil ko sukoon deti hai 🎤' },
  };

  const giftComboStreaks = new Map<
    string,
    { giftId: string; toUid: string; count: number; lastAt: number }
  >();

  app.post('/api/gifts/send', (req, res) => {
    const {
      fromUid,
      toUid,
      toName,
      giftId,
      comboCount = 1,
      flirtLine,
      isPrivate = false,
      roomId,
    } = req.body || {};

    if (!fromUid || !giftId) {
      return res.status(400).json({ error: 'fromUid and giftId are required.' });
    }
    const cleanFrom = String(fromUid).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (!sessionUid) {
      return res.status(401).json({ error: 'Please sign in to send gifts.' });
    }
    if (sessionUid !== cleanFrom) {
      return res.status(403).json({ error: 'You can only send gifts from your own signed-in account.' });
    }
    const sender = state.users[cleanFrom];
    if (!sender) return res.status(404).json({ error: 'Sender player account not found.' });

    const giftSpec = SERVER_GIFT_CATALOG[String(giftId).trim()];
    if (!giftSpec) {
      return res.status(400).json({ error: 'Selected gift is unavailable.' });
    }

    const cleanCombo = Math.max(1, Math.min(99, Math.floor(Number(comboCount) || 1)));
    const grossCost = giftSpec.costCoins * cleanCombo;
    const charmGain = giftSpec.charmBoost * cleanCombo;

    if (sender.coinsBalance < grossCost) {
      return res.status(400).json({
        error: `Need ${grossCost} Gold Coins to send ${giftSpec.name} ×${cleanCombo} (Your balance: ${sender.coinsBalance}).`,
      });
    }

    // Resolve recipient securely
    const cleanTo =
      typeof toUid === 'string' && toUid.trim()
        ? toUid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120)
        : '';
    const recip = cleanTo && state.users[cleanTo] ? state.users[cleanTo] : undefined;
    const isSelfGift = !recip || cleanTo === cleanFrom;
    const resolvedToName = recip
      ? recip.name
      : String(toName || 'Party Stage').trim().slice(0, 60) || 'Party Stage';

    // Server-authoritative rapid Combo Streak (tap-to-send within 6.5s window earns 5%/8%/10% cashback!)
    const nowMs = Date.now();
    const prevStreak = giftComboStreaks.get(cleanFrom);
    const sameTargetAndGift =
      prevStreak &&
      prevStreak.giftId === giftSpec.id &&
      prevStreak.toUid === (recip?.uid || '') &&
      nowMs - prevStreak.lastAt <= 6500;
    const effectiveStreak = sameTargetAndGift
      ? Math.min(999, prevStreak.count + cleanCombo)
      : cleanCombo;
    giftComboStreaks.set(cleanFrom, {
      giftId: giftSpec.id,
      toUid: recip?.uid || '',
      count: effectiveStreak,
      lastAt: nowMs,
    });

    // Real Coins Plus / Minus Calculation (Server-Authoritative & Balanced)
    const senderCashbackPct =
      effectiveStreak >= 10 ? 10 : effectiveStreak >= 5 ? 8 : effectiveStreak >= 2 ? 5 : 0;
    const senderCashback =
      senderCashbackPct > 0 ? Math.floor((grossCost * senderCashbackPct) / 100) : 0;
    const senderNetDeduct = grossCost - senderCashback;

    const receiverReturnPct = isSelfGift ? 0 : 50;
    const receiverCoins = isSelfGift ? 0 : Math.floor((grossCost * receiverReturnPct) / 100);
    const platformFee = Math.max(0, grossCost - senderCashback - receiverCoins);

    const safeFlirtLine =
      typeof flirtLine === 'string' && flirtLine.trim().length >= 2
        ? flirtLine.trim().slice(0, 100)
        : giftSpec.flirtLine;

    // 1. Atomic Sender Update
    const senderPrevBalance = sender.coinsBalance;
    const balanceAfterSpend = senderPrevBalance - grossCost;
    sender.coinsBalance = balanceAfterSpend + senderCashback;
    sender.charmPoints += charmGain;
    sender.giftWall = sender.giftWall || {
      sentCount: 0,
      receivedCount: 0,
      totalCoinsGifted: 0,
      totalCharmsFromGifts: 0,
      giftsReceivedCounts: {},
      giftsSentCounts: {},
    };
    sender.giftWall.sentCount += cleanCombo;
    sender.giftWall.totalCoinsGifted += senderNetDeduct;
    sender.giftWall.totalCharmsFromGifts += charmGain;
    sender.giftWall.giftsSentCounts[giftSpec.id] =
      (sender.giftWall.giftsSentCounts[giftSpec.id] || 0) + cleanCombo;

    const senderVault = ensureUserVault(cleanFrom);
    senderVault.giftWall = sender.giftWall;
    const nowIso = new Date().toISOString();
    const comboMessage =
      senderCashback > 0
        ? `Combo ×${cleanCombo} Return! +${senderCashback} Coins (${senderCashbackPct}%) returned to you. Net paid: -${senderNetDeduct} Coins.`
        : `Sent ${giftSpec.name}! -${senderNetDeduct} Coins deducted.${receiverCoins > 0 ? ` ${resolvedToName} got +${receiverCoins} Coins!` : ''}`;

    senderVault.giftHistory.unshift({
      id: `gft_${crypto.randomBytes(5).toString('hex')}`,
      direction: 'sent',
      giftId: giftSpec.id,
      giftName: giftSpec.name,
      giftIcon: giftSpec.icon,
      counterpartUid: recip?.uid,
      counterpartName: resolvedToName,
      costCoins: grossCost,
      refundedCoins: senderCashback,
      charmBoost: charmGain,
      comboCount: cleanCombo,
      note: `${safeFlirtLine} · Net -${senderNetDeduct}c · Receiver +${receiverCoins}c`,
      timestamp: nowIso,
    });

    recordCoinsLedger(cleanFrom, {
      kind: 'spend',
      amountCoins: -grossCost,
      balanceAfter: balanceAfterSpend,
      source: `Gift Sent: ${giftSpec.name} ×${cleanCombo}`,
      details: `Sent ${giftSpec.icon} ${giftSpec.name} ×${cleanCombo} to ${resolvedToName} (${safeFlirtLine})`,
      itemId: giftSpec.id,
    });

    if (senderCashback > 0) {
      recordCoinsLedger(cleanFrom, {
        kind: 'combo_refund',
        amountCoins: senderCashback,
        balanceAfter: sender.coinsBalance,
        source: `Combo ×${cleanCombo} Cashback (${senderCashbackPct}%)`,
        details: `Returned +${senderCashback} real coins back to your wallet (Final minus: -${senderNetDeduct} coins)`,
        itemId: giftSpec.id,
      });
    }

    if (charmGain > 0) {
      recordCharmLedger(cleanFrom, charmGain, sender.charmPoints, `Sent Gift ${giftSpec.name} ×${cleanCombo}`);
    }

    pushUserNotification(cleanFrom, {
      title: `${giftSpec.icon} Sent ${giftSpec.name} ×${cleanCombo} to ${resolvedToName}`,
      message: `${safeFlirtLine} · Paid -${grossCost}c${senderCashback > 0 ? `, Cashback +${senderCashback}c (Net -${senderNetDeduct}c)` : ''}${receiverCoins > 0 ? ` · Receiver got +${receiverCoins}c` : ''} · +${charmGain} Charm.`,
      type: 'reward',
    });

    // 2. Atomic Receiver Credit (Real 50% Coin Return + Charm!)
    let receiverBalanceAfter: number | undefined;
    if (recip && !isSelfGift) {
      recip.coinsBalance += receiverCoins;
      receiverBalanceAfter = recip.coinsBalance;
      recip.charmPoints += charmGain;
      recip.giftWall = recip.giftWall || {
        sentCount: 0,
        receivedCount: 0,
        totalCoinsGifted: 0,
        totalCharmsFromGifts: 0,
        giftsReceivedCounts: {},
        giftsSentCounts: {},
      };
      recip.giftWall.receivedCount += cleanCombo;
      recip.giftWall.totalCharmsFromGifts += charmGain;
      recip.giftWall.giftsReceivedCounts[giftSpec.id] =
        (recip.giftWall.giftsReceivedCounts[giftSpec.id] || 0) + cleanCombo;

      const recipVault = ensureUserVault(recip.uid);
      recipVault.giftWall = recip.giftWall;
      const cleanIsPriv = Boolean(isPrivate);
      const displaySenderName = cleanIsPriv ? 'Anonymous' : sender.name;
      recipVault.giftHistory.unshift({
        id: `gft_${crypto.randomBytes(5).toString('hex')}`,
        direction: 'received',
        giftId: giftSpec.id,
        giftName: giftSpec.name,
        giftIcon: giftSpec.icon,
        counterpartUid: cleanIsPriv ? undefined : cleanFrom,
        counterpartName: displaySenderName,
        costCoins: grossCost,
        refundedCoins: receiverCoins,
        charmBoost: charmGain,
        comboCount: cleanCombo,
        note: `${cleanIsPriv ? '[PRIVATE] ' : ''}${safeFlirtLine} · Earned +${receiverCoins} real coins (50% return)`,
        timestamp: nowIso,
      });

      if (receiverCoins > 0) {
        recordCoinsLedger(recip.uid, {
          kind: 'credit',
          amountCoins: receiverCoins,
          balanceAfter: recip.coinsBalance,
          source: `Gift Received: ${giftSpec.name} ×${cleanCombo}`,
          details: `Received ${giftSpec.icon} ${giftSpec.name} from ${displaySenderName} (+${receiverCoins} real coins, ${receiverReturnPct}% return)`,
          itemId: giftSpec.id,
        });
      }

      if (charmGain > 0) {
        recordCharmLedger(recip.uid, charmGain, recip.charmPoints, `Received Gift from ${displaySenderName}`);
      }

      pushUserNotification(recip.uid, {
        title: `${giftSpec.icon} ${displaySenderName} sent ${giftSpec.name} ×${cleanCombo}!`,
        message: `"${safeFlirtLine}" · You received +${receiverCoins} Real Coins (${receiverReturnPct}% return) & +${charmGain} Charm! Balance: ${recip.coinsBalance} Coins.`,
        type: 'reward',
      });
    }

    appendActivity({
      userId: cleanFrom,
      shortUserId: sender.shortUserId,
      username: sender.username,
      userName: sender.name,
      module: 'gifts',
      action: cleanCombo >= 2 ? `Sent Gift Combo ×${cleanCombo}` : 'Sent Virtual Gift',
      details: `${giftSpec.icon} ${giftSpec.name} ×${cleanCombo} → ${resolvedToName} (Gross -${grossCost}c, Sender Cashback +${senderCashback}c, Net -${senderNetDeduct}c, Receiver +${receiverCoins}c, Fee ${platformFee}c)`,
    });

    const cleanIsPrivate = Boolean(isPrivate);
    const liveGiftEvent = {
      id: `glv_${crypto.randomBytes(5).toString('hex')}`,
      roomId: typeof roomId === 'string' && roomId.trim() ? roomId.trim().toUpperCase().slice(0, 16) : undefined,
      fromUid: cleanIsPrivate ? 'private' : cleanFrom,
      fromName: cleanIsPrivate ? 'Anonymous' : sender.name,
      fromShortId: cleanIsPrivate ? undefined : sender.shortUserId,
      toUid: recip?.uid,
      toName: resolvedToName,
      toShortId: recip?.shortUserId,
      toAvatarUrl: recip ? resolveServerAvatar(recip.avatarUrl) : undefined,
      giftId: giftSpec.id,
      giftName: giftSpec.name,
      giftIcon: giftSpec.icon,
      category: giftSpec.category,
      quantity: cleanCombo,
      comboStreak: effectiveStreak,
      isPrivate: cleanIsPrivate,
      flirtLine: safeFlirtLine,
      grossCost,
      senderCashbackPct,
      senderCashback,
      senderNetDeduct,
      senderBalanceAfter: sender.coinsBalance,
      receiverReturnPct,
      receiverCoins,
      receiverBalanceAfter,
      platformFee,
      charmGain,
      timestamp: nowIso,
    };

    // If sent inside a Voice Room and NOT private, append authentic server-verified chat message
    if (liveGiftEvent.roomId && !cleanIsPrivate) {
      const bucket = getOrCreateVoiceRoom(liveGiftEvent.roomId);
      bucket.chatMessages.push({
        id: `chat_${crypto.randomBytes(5).toString('hex')}`,
        sender: sender.name,
        shortUserId: sender.shortUserId,
        text: `sent ${giftSpec.icon} ${giftSpec.name} ×${cleanCombo} to ${resolvedToName} — "${safeFlirtLine}" (Sender -${senderNetDeduct}c${senderCashback > 0 ? ` [+${senderCashback}c back]` : ''} · Receiver +${receiverCoins}c · +${charmGain} Charm)`,
        timestamp: nowIso,
        kind: 'gift',
      });
      if (bucket.chatMessages.length > 40) {
        bucket.chatMessages = bucket.chatMessages.slice(-40);
      }
      latestBroadcastWs?.({ type: 'room:gift_event', payload: { ...liveGiftEvent, comboCount: cleanCombo, costCoins: grossCost } });
      broadcastRoomSnapshot(bucket.roomId);
    }

    // Global live floating & flirting gift celebration broadcast
    latestBroadcastWs?.({ type: 'gift:live_effect', payload: liveGiftEvent });
    latestBroadcastWs?.({ type: 'stage:gift', payload: liveGiftEvent });

    // Real-time balance sync for BOTH sender AND receiver
    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: cleanFrom,
        coinsBalance: sender.coinsBalance,
        charmPoints: sender.charmPoints,
      },
    });
    if (recip && !isSelfGift) {
      latestBroadcastWs?.({
        type: 'players:update',
        payload: {
          uid: recip.uid,
          coinsBalance: recip.coinsBalance,
          charmPoints: recip.charmPoints,
        },
      });
    }

    statePersistence.flushSync(state);

    return res.json({
      user: toPublicUserRecord(sender),
      refundedCoins: senderCashback,
      receiverCoins,
      senderNetDeduct,
      grossCost,
      platformFee,
      charmGain,
      comboStreak: effectiveStreak,
      comboMessage,
      liveGiftEvent,
    });
  });

  // 2f-bis. Activate RGN VIP Membership with Gold Coins (Server-Authoritative)
  app.post('/api/vip/activate', (req, res) => {
    const sessionUid = extractPlayerUid(req);
    if (!sessionUid) {
      return res.status(401).json({ error: 'Please sign in to activate VIP.' });
    }
    const rec = state.users[sessionUid];
    if (!rec) {
      return res.status(404).json({ error: 'Player account not found.' });
    }
    const VIP_COST = 1000;
    if (rec.coinsBalance < VIP_COST) {
      return res.status(400).json({
        error: `Need ${VIP_COST} Gold Coins to activate VIP (Your balance: ${rec.coinsBalance}).`,
      });
    }
    rec.coinsBalance -= VIP_COST;
    rec.membershipTier = 'VIP';
    rec.equippedBadge = rec.equippedBadge || 'VIP';
    rec.charmPoints = (rec.charmPoints || 0) + 200;

    recordCoinsLedger(sessionUid, {
      kind: 'spend',
      amountCoins: -VIP_COST,
      balanceAfter: rec.coinsBalance,
      source: 'Activated RGN VIP',
      details: `Unlocked RGN VIP Badge, Frame & VIP Privileges (-${VIP_COST} Gold, +200 Charm)`,
    });
    recordCharmLedger(sessionUid, 200, rec.charmPoints, 'VIP Activation Bonus');
    pushUserNotification(sessionUid, {
      title: '👑 RGN VIP Activated!',
      message: 'VIP Badge, exclusive VIP gifts, and +200 bonus Charm are now unlocked on your profile!',
      type: 'reward',
    });
    appendActivity({
      userId: sessionUid,
      shortUserId: rec.shortUserId,
      username: rec.username,
      userName: rec.name,
      module: 'shop',
      action: 'Activated VIP',
      details: `Paid ${VIP_COST} Gold Coins → VIP Tier unlocked`,
    });
    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: sessionUid,
        coinsBalance: rec.coinsBalance,
        charmPoints: rec.charmPoints,
        membershipTier: rec.membershipTier,
      },
    });
    statePersistence.flushSync(state);
    return res.json({
      user: toPublicUserRecord(rec),
      vipLevel: 3,
      message: 'RGN VIP activated! VIP Badge, Frame, and VIP Gifts unlocked.',
    });
  });

  // 2g. Read Full Immutable User Cloud Vault (Ownership + Admin Authorized)
  app.get('/api/users/:uid/vault', (req, res) => {
    const cleanUid = String(req.params.uid || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const rec = state.users[cleanUid];
    if (!rec) return res.status(404).json({ error: 'Player vault not found.' });

    const isAdmin = verifyAdminToken(req.headers.authorization);
    const sessionUid = extractPlayerUid(req);
    if (!isAdmin) {
      if (sessionUid && sessionUid !== cleanUid) {
        return res.status(403).json({ error: 'Cannot inspect another player vault.' });
      }
      if (!sessionUid) {
        return res.status(401).json({ error: 'Please sign in to access your Cloud History Vault.' });
      }
    }

    const hadVault = Boolean(state.userVaults[cleanUid]);
    const vault = ensureUserVault(cleanUid);
    if (!hadVault) {
      saveState(state);
    }
    return res.json({
      vault,
      user: toPublicUserRecord(rec),
    });
  });

  // 3. Claim / Update Unique Symbol-Free Username (Global Cross-Field Collision Guard + Ownership)
  app.post('/api/users/username', (req, res) => {
    const { uid, username } = req.body || {};
    if (!uid || typeof uid !== 'string' || typeof username !== 'string') {
      return res.status(400).json({ error: 'uid and username are required.' });
    }
    const cleanUid = uid.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    const isAdmin = verifyAdminToken(req.headers.authorization);
    if (!isAdmin) {
      if (sessionUid && sessionUid !== cleanUid) {
        return res.status(403).json({ error: 'Session does not match target player.' });
      }
      if (!sessionUid && state.users[cleanUid]) {
        return res.status(401).json({ error: 'Please sign in to claim or change your username.' });
      }
    }
    const normalized = username.trim().toLowerCase();

    if (!isValidUsername(normalized)) {
      return res.status(400).json({
        error: 'Username must be 3-20 lowercase letters or numbers only (no symbols or spaces).',
      });
    }

    const ownerUid = state.usernameIndex[normalized];
    if ((ownerUid && ownerUid !== cleanUid) || isCodeGloballyTaken(normalized, cleanUid)) {
      return res.status(409).json({
        error: 'This username matches another player ID, room ID, gaming ID, or username. Choose another.',
      });
    }

    let userRec = state.users[cleanUid];
    if (!userRec) {
      const shortUserId = generateUniqueShortId(normalized);
      const fixedRoomId = generateUniqueFixedRoomId();
      const fixedGamingId = generateUniqueFixedGamingId();
      userRec = {
        uid: cleanUid,
        shortUserId,
        fixedRoomId,
        fixedGamingId,
        name: normalized,
        email: 'player@ioisplay.gg',
        avatarFrame: 'frame_none',
        activeness: 15,
        claimedActivenessChests: [],
        completedTaskIds: [],
        role: 'user',
        tier: 'Bronze',
        kycStatus: 'unverified',
        coinsBalance: 50,
        xp: 400,
        level: 3,
        charmPoints: 250,
        gamesPlayed: 0,
        gamesWon: 0,
        winStreak: 0,
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActiveAt: new Date().toISOString(),
        lastModuleUsed: 'squad',
        totalActionsCount: 0,
      };
      state.users[cleanUid] = userRec;
      state.shortIdIndex[shortUserId] = cleanUid;
      state.fixedRoomIndex[fixedRoomId] = cleanUid;
      state.fixedGamingIndex[fixedGamingId] = cleanUid;
    }

    if (userRec.username && state.usernameIndex[userRec.username] === cleanUid) {
      delete state.usernameIndex[userRec.username];
    }

    const prevUsername = userRec.username;
    userRec.username = normalized;
    state.usernameIndex[normalized] = cleanUid;
    recordNameChange(cleanUid, userRec.name, userRec.name, prevUsername, normalized, 'user');

    appendActivity({
      userId: cleanUid,
      shortUserId: userRec.shortUserId,
      username: normalized,
      userName: userRec.name,
      module: 'identity',
      action: 'Claimed Gamer Tag',
      details: `Set unique squad handle @${normalized} (paired with ${userRec.shortUserId})`,
    });

    return res.json({ user: toPublicUserRecord(userRec) });
  });

  // 4. Dual Squad Invite Resolver (works with BOTH PLAYERRKxx User/Sponsor ID and @username)
  app.get('/api/referrals/resolve/:code', (req, res) => {
    const raw = String(req.params.code || '').trim();
    if (!raw) return res.status(400).json({ error: 'Player identifier required.' });

    const upper = raw.toUpperCase();
    const lower = raw.toLowerCase().replace(/^@/, '');

    let targetUid: string | undefined;
    let matchedBy: 'shortUserId' | 'username' | null = null;

    if (isValidShortId(upper) && state.shortIdIndex[upper]) {
      targetUid = state.shortIdIndex[upper];
      matchedBy = 'shortUserId';
    } else if (isValidUsername(lower) && state.usernameIndex[lower]) {
      targetUid = state.usernameIndex[lower];
      matchedBy = 'username';
    }

    if (!targetUid || !state.users[targetUid]) {
      return res.status(404).json({
        found: false,
        error: 'No player found matching that User ID or Username.',
      });
    }

    const u = state.users[targetUid];
    const priv = normalizePrivacyPrefs(u.privacyPrefs);
    return res.json({
      found: true,
      matchedBy,
      referrer: {
        uid: u.uid,
        shortUserId: u.shortUserId,
        username: u.username || null,
        displayName: u.name,
        avatarUrl: u.avatarUrl || null,
        avatarFrame: u.avatarFrame || 'frame_none',
        membershipTier: u.membershipTier || 'FREE',
        verified: u.approvalStatus === 'approved',
        city: priv.showCity ? (u.city || 'India') : null,
        bio: priv.showBio ? (u.bio || '') : null,
        fixedRoomId: priv.showRoomId ? u.fixedRoomId : null,
        tier: priv.showGamingStats ? u.tier : null,
        level: priv.showGamingStats ? u.level : null,
        gamesWon: priv.showGamingStats ? u.gamesWon : null,
        privacy: priv,
      },
    });
  });

  // 5. Log Player Activity ("Kisne Kya Use Kiya")
  app.post('/api/activity', (req, res) => {
    const { userId, userName, shortUserId, username, module, action, details } = req.body || {};
    if (!userId || !module || !action) {
      return res.status(400).json({ error: 'userId, module, and action are required.' });
    }
    const cleanUid = String(userId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid) {
      return res.status(403).json({ error: 'Session does not match target player.' });
    }
    if (!sessionUid && state.users[cleanUid]) {
      return res.status(401).json({ error: 'Please sign in to record activity for this account.' });
    }
    const rec = state.users[cleanUid];
    const log = appendActivity({
      userId: cleanUid,
      shortUserId: rec?.shortUserId || String(shortUserId || 'RGN00PL'),
      username: rec?.username || (typeof username === 'string' ? username : undefined),
      userName: rec?.name || String(userName || 'Player').slice(0, 100),
      module: String(module).slice(0, 40),
      action: String(action).slice(0, 80),
      details: String(details || '').slice(0, 300),
    });
    return res.json({ ok: true, log });
  });

  // 6. Server-Authoritative Gaming Fortune Wheel (Coins + XP + Charms)
  app.post('/api/games/wheel-spin', (req, res) => {
    if (!state.siteConfig.dailyWheelEnabled) {
      return res.status(403).json({ error: 'Fortune wheel is currently paused by Admin.' });
    }
    const { userId, userName } = req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Valid userId required.' });
    }
    const cleanUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid) {
      return res.status(403).json({ error: 'Session does not match wheel player.' });
    }
    if (!sessionUid && state.users[cleanUid]) {
      return res.status(401).json({ error: 'Please sign in to spin the Fortune Wheel for this account.' });
    }
    const rec = state.users[cleanUid];

    if (rec?.lastWheelSpinAt) {
      const elapsed = Date.now() - new Date(rec.lastWheelSpinAt).getTime();
      const cooldownMs = 24 * 60 * 60 * 1000;
      if (elapsed < cooldownMs) {
        const nextAt = new Date(new Date(rec.lastWheelSpinAt).getTime() + cooldownMs).toISOString();
        return res.status(429).json({
          error: 'Daily spin already claimed in the last 24 hours.',
          nextSpinAvailableAt: nextAt,
        });
      }
    }

    const prizeIndex = crypto.randomInt(0, WHEEL_PRIZES.length);
    const prize = WHEEL_PRIZES[prizeIndex];
    const mult = Math.max(1, state.siteConfig.xpMultiplier || 1);
    const rewardCoins = prize.coins;
    const rewardXp = Math.round(prize.xp * mult);
    const rewardCharms = prize.charms;
    const spinId = `SPIN-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();

    if (rec) {
      rec.lastWheelSpinAt = nowIso;
      rec.coinsBalance += rewardCoins;
      rec.xp += rewardXp;
      rec.level = computeLevelFromXp(rec.xp);
      rec.tier = computeTierFromLevel(rec.level);
      rec.charmPoints += rewardCharms;
      recordCoinsLedger(cleanUid, {
        kind: 'claim',
        amountCoins: rewardCoins,
        balanceAfter: rec.coinsBalance,
        source: 'Daily Fortune Wheel',
        details: `Wheel spin ${spinId}: +${rewardCoins} Coins, +${rewardXp} XP, +${rewardCharms} Charms`,
      });
      recordCharmLedger(cleanUid, rewardCharms, rec.charmPoints, `Daily Wheel (${spinId})`);
    }

    appendActivity({
      userId: cleanUid,
      shortUserId: rec?.shortUserId || 'RGN00PL',
      username: rec?.username,
      userName: rec?.name || String(userName || 'Player'),
      module: 'daily_wheel',
      action: 'Gaming Fortune Spin',
      details: `Won +${rewardCoins} Coins, +${rewardXp} XP, +${rewardCharms} Charms (${spinId})`,
    });

    return res.json({
      prizeIndex,
      rewardCoins,
      rewardXp,
      rewardCharms,
      spinId,
      nextSpinAvailableAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
  });

  // 7. Server-Authoritative Gaming Progression Endpoint (Coins, XP, Level, Charms, Win Streak)
  app.post('/api/games/award', (req, res) => {
    const { userId, userName, coins = 0, xp = 0, charms = 0, won = false, matchPlayed = true, gameMode = 'Arena Match' } =
      req.body || {};
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ error: 'Valid userId required.' });
    }
    const cleanUid = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanUid) {
      return res.status(403).json({ error: 'Session does not match target player.' });
    }
    if (!sessionUid && state.users[cleanUid]) {
      return res.status(401).json({ error: 'Please sign in to credit arena rewards to this account.' });
    }
    const rec = state.users[cleanUid];
    const mult = Math.max(1, state.siteConfig.xpMultiplier || 1);
    const coinsDelta = Math.max(-10000, Math.min(25000, Math.round(Number(coins) || 0)));
    const addXp = Math.max(0, Math.min(2000, Math.round((Number(xp) || 0) * mult)));
    const addCharms = Math.max(0, Math.min(1000, Math.round(Number(charms) || 0)));
    let settledCoins = coinsDelta;

    if (rec) {
      if (coinsDelta >= 0) {
        rec.coinsBalance += coinsDelta;
        if (coinsDelta > 0) {
          recordCoinsLedger(cleanUid, {
            kind: 'credit',
            amountCoins: coinsDelta,
            balanceAfter: rec.coinsBalance,
            source: String(gameMode).slice(0, 60),
            details: `${won ? 'Victory! ' : ''}+${coinsDelta} Gold Coins won in ${String(gameMode).slice(0, 40)}`,
          });
        }
      } else {
        const deductAmount = Math.min(rec.coinsBalance, Math.abs(coinsDelta));
        settledCoins = -deductAmount;
        rec.coinsBalance = Math.max(0, rec.coinsBalance - deductAmount);
        if (deductAmount > 0) {
          recordCoinsLedger(cleanUid, {
            kind: 'spend',
            amountCoins: -deductAmount,
            balanceAfter: rec.coinsBalance,
            source: String(gameMode).slice(0, 60),
            details: `Match Loss (-${deductAmount} Gold Coins deducted in ${String(gameMode).slice(0, 40)})`,
          });
        }
      }

      rec.xp += addXp;
      rec.level = computeLevelFromXp(rec.xp);
      rec.tier = computeTierFromLevel(rec.level);
      rec.charmPoints += addCharms;
      if (addCharms > 0) {
        recordCharmLedger(cleanUid, addCharms, rec.charmPoints, String(gameMode).slice(0, 60));
      }
      if (matchPlayed) {
        rec.gamesPlayed += 1;
        if (won) {
          rec.gamesWon += 1;
          rec.winStreak += 1;
          rec.bestWinStreak = Math.max(rec.bestWinStreak || 0, rec.winStreak);
        } else {
          rec.winStreak = 0;
        }
      }
    }

    const lb = state.arenaLeaderboard[cleanUid] || {
      userId: cleanUid,
      shortUserId: rec?.shortUserId || 'RGN00PL',
      username: rec?.username,
      userName: rec?.name || String(userName || 'Player').slice(0, 40),
      score: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      level: rec?.level || 1,
      charmPoints: rec?.charmPoints || 0,
      lastPlayedAt: new Date().toISOString(),
    };
    lb.score = Math.max(0, lb.score + addXp + Math.max(0, settledCoins));
    if (matchPlayed) lb.gamesPlayed += 1;
    if (won) lb.gamesWon = (lb.gamesWon || 0) + 1;
    lb.level = rec?.level || lb.level;
    lb.charmPoints = rec?.charmPoints || lb.charmPoints;
    lb.lastPlayedAt = new Date().toISOString();
    state.arenaLeaderboard[cleanUid] = lb;

    appendActivity({
      userId: cleanUid,
      shortUserId: lb.shortUserId,
      username: lb.username,
      userName: lb.userName,
      module: 'gaming_arena',
      action: String(gameMode).slice(0, 60),
      details: `${won ? 'Victory! ' : settledCoins < 0 ? 'Match Loss · ' : ''}${settledCoins >= 0 ? `+${settledCoins}` : settledCoins} Gold Coins · +${addXp} XP · +${addCharms} Charms`,
    });

    if (rec) {
      saveState(state);
      latestBroadcastWs?.({
        type: 'players:update',
        payload: {
          uid: cleanUid,
          coinsBalance: rec.coinsBalance,
          xp: rec.xp,
          level: rec.level,
          charmPoints: rec.charmPoints,
        },
      });
    }

    return res.json({
      awarded: { coins: settledCoins, xp: addXp, charms: addCharms },
      user: rec ? toPublicUserRecord(rec) : null,
    });
  });

  // 8. Live Trivia API (OpenTDB with safe entity decoding + curated fallback)
  app.get('/api/games/trivia', async (_req, res) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const response = await fetch(
        'https://opentdb.com/api.php?amount=8&type=multiple',
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (response.ok) {
        const data = (await response.json()) as {
          response_code?: number;
          results?: Array<{
            category: string;
            difficulty: string;
            question: string;
            correct_answer: string;
            incorrect_answers: string[];
          }>;
        };
        if (data.response_code === 0 && Array.isArray(data.results) && data.results.length > 0) {
          const questions = data.results.map((q, idx) => {
            const correct = decodeHtmlEntitiesSafe(q.correct_answer);
            const allOptions = [
              correct,
              ...q.incorrect_answers.map((a) => decodeHtmlEntitiesSafe(a)),
            ];
            for (let i = allOptions.length - 1; i > 0; i--) {
              const j = crypto.randomInt(0, i + 1);
              [allOptions[i], allOptions[j]] = [allOptions[j], allOptions[i]];
            }
            return {
              id: `live_triv_${Date.now()}_${idx}`,
              category: decodeHtmlEntitiesSafe(q.category),
              difficulty: q.difficulty,
              question: decodeHtmlEntitiesSafe(q.question),
              correctAnswer: correct,
              options: allOptions,
            };
          });
          return res.json({ source: 'live_opentdb', questions });
        }
      }
    } catch {
      // Fallback gracefully
    }
    return res.json({ source: 'curated', questions: CURATED_TRIVIA_FALLBACK });
  });

  // 9. Live Non-Repeating Sketch Word API (Random Word / Datamuse API + Server History)
  app.get('/api/games/sketch/prompt', async (req, res) => {
    const excludeParam = String(req.query.exclude || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const blocked = new Set([
      ...excludeParam,
      ...state.usedSketchWords.map((w) => w.toLowerCase()),
    ]);

    let candidates: string[] = [];
    let source: 'live_word_api' | 'curated' = 'curated';

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const r = await fetch('https://random-word-api.herokuapp.com/word?number=10', {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (r.ok) {
        const list = (await r.json()) as string[];
        if (Array.isArray(list)) {
          candidates = list
            .map((w) => String(w).trim())
            .filter((w) => /^[a-zA-Z]{4,11}$/.test(w))
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
          if (candidates.length > 0) source = 'live_word_api';
        }
      }
    } catch {
      // Try Datamuse secondary live word API
    }

    if (candidates.length === 0) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const r = await fetch('https://api.datamuse.com/words?ml=object&max=30', {
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (r.ok) {
          const list = (await r.json()) as Array<{ word: string }>;
          if (Array.isArray(list)) {
            candidates = list
              .map((item) => String(item.word || '').trim())
              .filter((w) => /^[a-zA-Z]{4,11}$/.test(w))
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
            if (candidates.length > 0) source = 'live_word_api';
          }
        }
      } catch {
        // Fallback to curated pool
      }
    }

    const availableLive = candidates.filter((w) => !blocked.has(w.toLowerCase()));
    let chosenWord =
      availableLive.length > 0
        ? availableLive[crypto.randomInt(0, availableLive.length)]
        : '';

    if (!chosenWord) {
      const availableCurated = CURATED_SKETCH_POOL.filter((w) => !blocked.has(w.toLowerCase()));
      if (availableCurated.length > 0) {
        chosenWord = availableCurated[crypto.randomInt(0, availableCurated.length)];
      } else {
        state.usedSketchWords = [];
        chosenWord = CURATED_SKETCH_POOL[crypto.randomInt(0, CURATED_SKETCH_POOL.length)];
      }
      source = 'curated';
    }

    state.usedSketchWords.push(chosenWord);
    if (state.usedSketchWords.length > 150) {
      state.usedSketchWords = state.usedSketchWords.slice(-150);
    }
    saveState(state);

    return res.json({ word: chosenWord, source });
  });

  // 9b. Server-Side Sketch Drawing Deduplication
  app.post('/api/games/sketch/verify', (req, res) => {
    const { fingerprint, word, userId } = req.body || {};
    if (typeof fingerprint !== 'string' || fingerprint.length < 16) {
      return res.status(400).json({ error: 'Valid drawing fingerprint required.' });
    }
    if (state.usedSketchFingerprints.includes(fingerprint)) {
      return res.status(409).json({
        unique: false,
        error: 'Duplicate drawing detected on server! Ek hi drawing repeat nahi hona chahiye.',
      });
    }
    state.usedSketchFingerprints.push(fingerprint);
    if (state.usedSketchFingerprints.length > 500) {
      state.usedSketchFingerprints = state.usedSketchFingerprints.slice(-500);
    }
    if (userId && state.users[userId]) {
      appendActivity({
        userId,
        shortUserId: state.users[userId].shortUserId,
        username: state.users[userId].username,
        userName: state.users[userId].name,
        module: 'voice3d_sketch',
        action: 'Unique Drawing Verified',
        details: `Verified non-repeating artwork for "${String(word || 'Sketch').slice(0, 40)}"`,
      });
    } else {
      saveState(state);
    }
    return res.json({
      unique: true,
      totalVerified: state.usedSketchFingerprints.length,
    });
  });

  // 10. Live Gaming Arena Leaderboard
  app.get('/api/games/arena/leaderboard', (_req, res) => {
    const entries = Object.values(state.arenaLeaderboard)
      .sort((a, b) => b.score - a.score)
      .slice(0, 25);
    res.json({ leaderboard: entries });
  });

  // 10b. Live iTunes Online Music Search API Proxy
  app.get('/api/music/search', async (req, res) => {
    const query = String(req.query.q || 'trending party hits').trim().slice(0, 80);
    if (!query) {
      return res.status(400).json({ error: 'Search query required.' });
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const r = await fetch(
        `https://itunes.apple.com/search?media=music&entity=song&limit=12&term=${encodeURIComponent(query)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (!r.ok) {
        return res.json({ source: 'live_itunes', tracks: [] });
      }
      const data = (await r.json()) as {
        results?: Array<{
          trackId: number;
          trackName?: string;
          artistName?: string;
          previewUrl?: string;
          artworkUrl100?: string;
          trackTimeMillis?: number;
        }>;
      };
      const tracks = (data.results || [])
        .filter((item) => item.previewUrl && item.previewUrl.startsWith('https://'))
        .map((item) => {
          const secs = Math.min(30, Math.round((item.trackTimeMillis || 30000) / 1000));
          return {
            id: `itunes_${item.trackId}`,
            title: String(item.trackName || 'Live Track').slice(0, 80),
            artist: String(item.artistName || 'Artist').slice(0, 60),
            sourceType: 'online' as const,
            url: item.previewUrl,
            artworkUrl: item.artworkUrl100,
            bpm: 120,
            durationLabel: `0:${String(secs).padStart(2, '0')} Preview`,
          };
        });
      return res.json({ source: 'live_itunes', tracks });
    } catch {
      return res.json({ source: 'live_itunes', tracks: [] });
    }
  });

  // 10c–10h. Modular Social, Friends, Moments, Stories, DMs, Global Chat, Guilds, Notifications & Tournaments Routes
  registerSocialRoutes(app, {
    state,
    defaultAvatarSvg: DEFAULT_SERVER_AVATAR_SVG,
    saveState: () => saveState(state),
    extractPlayerUid,
    verifyAdminToken,
    buildDirectoryForUser,
    pushUserNotification,
    appendActivity,
    broadcastWs: (message) => latestBroadcastWs?.(message),
  });

  // 10i. Authoritative Live Multiplayer Game Rooms (Connect-4, Ludo Sprint & Tic-Tac-Toe) — shared REST + WebSocket engine
  const gameRooms = new Map<string, MultiplayerGameRoomState>();

  function getRoomSummaries() {
    return Array.from(gameRooms.values()).map((r) => ({
      roomId: r.roomId,
      gameType: r.gameType,
      status: r.status,
      playerCount: r.players.length,
      maxPlayers: r.gameType === 'ludo' ? 4 : 2,
      hostName: r.players[0]?.userName || 'Host',
    }));
  }

  function broadcastGameRoom(room: MultiplayerGameRoomState) {
    latestBroadcastWs?.({ type: 'game:state', payload: room });
    latestBroadcastWs?.({ type: 'game:list', payload: getRoomSummaries() });
  }

  function createEmptyConnect4Board(): number[][] {
    return Array.from({ length: 6 }, () => Array(7).fill(0));
  }

  function checkTicTacToeWin(board: number[], piece: number): number[] | null {
    const lines = [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
      [0, 3, 6],
      [1, 4, 7],
      [2, 5, 8],
      [0, 4, 8],
      [2, 4, 6],
    ];
    for (const line of lines) {
      if (board[line[0]] === piece && board[line[1]] === piece && board[line[2]] === piece) {
        return line;
      }
    }
    return null;
  }

  function awardMultiplayerWinner(slot: MultiplayerPlayerSlot | undefined, gameLabel: string) {
    if (!slot || slot.isBot) return;
    const rec = state.users[slot.userId];
    const mult = Math.max(1, state.siteConfig.xpMultiplier || 1);
    const coins = 80;
    const xp = Math.round(120 * mult);
    const charms = 25;
    if (rec) {
      rec.coinsBalance += coins;
      rec.xp += xp;
      rec.level = computeLevelFromXp(rec.xp);
      rec.tier = computeTierFromLevel(rec.level);
      rec.charmPoints += charms;
      rec.gamesPlayed += 1;
      rec.gamesWon += 1;
      rec.winStreak += 1;
      rec.bestWinStreak = Math.max(rec.bestWinStreak || 0, rec.winStreak);
    }
    const lb = state.arenaLeaderboard[slot.userId] || {
      userId: slot.userId,
      shortUserId: slot.shortUserId,
      userName: slot.userName,
      score: 0,
      gamesPlayed: 0,
      gamesWon: 0,
      level: rec?.level || 1,
      charmPoints: rec?.charmPoints || 0,
      lastPlayedAt: new Date().toISOString(),
    };
    lb.score += coins + xp;
    lb.gamesPlayed += 1;
    lb.gamesWon = (lb.gamesWon || 0) + 1;
    lb.level = rec?.level || lb.level;
    lb.charmPoints = rec?.charmPoints || lb.charmPoints;
    lb.lastPlayedAt = new Date().toISOString();
    state.arenaLeaderboard[slot.userId] = lb;
    appendActivity({
      userId: slot.userId,
      shortUserId: slot.shortUserId,
      username: rec?.username,
      userName: slot.userName,
      module: 'multiplayer_game',
      action: `${gameLabel} Victory`,
      details: `Won online match (+${coins} Coins, +${xp} XP, +${charms} Charms)`,
    });
  }

  function createGameRoomRecord(params: {
    actorUid: string;
    shortUserId?: string;
    userName?: string;
    gameType: 'connect4' | 'ludo' | 'tictactoe';
    withBot?: boolean;
    botCount?: number;
    roomId?: string;
  }): MultiplayerGameRoomState {
    const gameType = params.gameType;
    const withBot = Boolean(params.withBot);
    const botCount = Math.max(1, Math.min(3, Number(params.botCount) || (gameType === 'ludo' ? 3 : 1)));
    const prefix = gameType === 'connect4' ? 'C4' : gameType === 'ludo' ? 'LD' : 'TT';
    const roomId =
      typeof params.roomId === 'string' && /^[A-Z0-9]{4,8}$/.test(params.roomId.toUpperCase())
        ? params.roomId.toUpperCase()
        : `${prefix}${crypto.randomInt(1000, 9999)}`;

    const verifiedRec = state.users[params.actorUid];
    const hostSlot: MultiplayerPlayerSlot = {
      userId: params.actorUid,
      shortUserId: verifiedRec?.shortUserId || String(params.shortUserId || 'RGN00PL'),
      userName: verifiedRec?.name || String(params.userName || 'Player').slice(0, 32),
      slotIndex: 0,
      color: LUDO_COLORS[0],
    };

    const players: MultiplayerPlayerSlot[] = [hostSlot];
    if (withBot) {
      const count = gameType === 'ludo' ? botCount : 1;
      for (let i = 1; i <= count; i++) {
        players.push({
          userId: `bot_${roomId}_${i}`,
          shortUserId: `BOT00${i}`,
          userName: i === 1 ? 'CyberBot' : i === 2 ? 'NovaBot' : 'ApexBot',
          slotIndex: i,
          color: LUDO_COLORS[i % LUDO_COLORS.length],
          isBot: true,
        });
      }
    }

    let room: MultiplayerGameRoomState;
    if (gameType === 'connect4') {
      room = {
        roomId,
        gameType: 'connect4',
        status: players.length >= 2 ? 'playing' : 'waiting',
        players,
        board: createEmptyConnect4Board(),
        turnSlot: 0,
        winnerSlot: null,
        updatedAt: new Date().toISOString(),
      };
    } else if (gameType === 'tictactoe') {
      room = {
        roomId,
        gameType: 'tictactoe',
        status: players.length >= 2 ? 'playing' : 'waiting',
        players,
        board: Array(9).fill(0),
        turnSlot: 0,
        winnerSlot: null,
        lastMoveIndex: null,
        updatedAt: new Date().toISOString(),
      };
    } else {
      room = {
        roomId,
        gameType: 'ludo',
        status: players.length >= 2 ? 'playing' : 'waiting',
        players,
        positions: players.map(() => 0),
        turnSlot: 0,
        lastRoll: null,
        lastEvent: withBot
          ? '4-Player Ludo Sprint ready! Roll the dice.'
          : 'Waiting for 2–4 online players (or host can start anytime).',
        winnerSlot: null,
        updatedAt: new Date().toISOString(),
      };
    }
    gameRooms.set(roomId, room);
    return room;
  }

  function joinGameRoomRecord(
    room: MultiplayerGameRoomState,
    uid: string,
    shortUserId?: string,
    userName?: string
  ): { ok: true; room: MultiplayerGameRoomState } | { ok: false; error: string; status: number } {
    const verifiedRec = state.users[uid];
    const already = room.players.find((pl) => pl.userId === uid);
    if (!already) {
      const maxPlayers = room.gameType === 'ludo' ? 4 : 2;
      if (room.players.length >= maxPlayers) {
        return { ok: false, error: `Room ${room.roomId} is full.`, status: 409 };
      }
      const nextSlot = room.players.length;
      room.players.push({
        userId: uid,
        shortUserId: verifiedRec?.shortUserId || String(shortUserId || 'RGN00PL'),
        userName: verifiedRec?.name || String(userName || 'Challenger').slice(0, 32),
        slotIndex: nextSlot,
        color: LUDO_COLORS[nextSlot % LUDO_COLORS.length],
      });
      if (room.gameType === 'ludo') {
        room.positions.push(0);
        room.lastEvent = `${String(userName || verifiedRec?.name || 'Challenger')} joined the Ludo race!`;
      }
      if (room.players.length >= 2 && room.status === 'waiting') {
        room.status = 'playing';
      }
      room.updatedAt = new Date().toISOString();
    }
    return { ok: true, room };
  }

  function playConnect4MoveOnRoom(room: Connect4GameState, uid: string, col: number): boolean {
    if (room.status !== 'playing') return false;
    const currentPlayer = room.players[room.turnSlot];
    if (!currentPlayer || currentPlayer.userId !== uid) return false;
    if (!Number.isInteger(col) || col < 0 || col > 6) return false;

    const applyConnect4Move = (targetCol: number, slotIdx: number): boolean => {
      let landedRow = -1;
      for (let r = 5; r >= 0; r--) {
        if (room.board[r][targetCol] === 0) {
          room.board[r][targetCol] = slotIdx + 1;
          landedRow = r;
          break;
        }
      }
      if (landedRow === -1) return false;
      room.lastMove = { row: landedRow, col: targetCol, slot: slotIdx };
      const winCells = checkConnect4Win(room.board, slotIdx + 1);
      if (winCells) {
        room.status = 'finished';
        room.winnerSlot = slotIdx;
        room.winningCells = winCells;
        awardMultiplayerWinner(room.players[slotIdx], 'Connect-4 Duel');
      } else if (room.board[0].every((cell) => cell !== 0)) {
        room.status = 'finished';
        room.winnerSlot = -1;
      } else {
        room.turnSlot = (slotIdx + 1) % 2;
      }
      room.updatedAt = new Date().toISOString();
      return true;
    };

    if (!applyConnect4Move(col, room.turnSlot)) return false;

    if (room.status === 'playing' && room.players[room.turnSlot]?.isBot) {
      const validCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => room.board[0][c] === 0);
      if (validCols.length > 0) {
        let chosen = validCols[crypto.randomInt(0, validCols.length)];
        if (validCols.includes(3) && crypto.randomInt(0, 10) > 4) chosen = 3;
        applyConnect4Move(chosen, room.turnSlot);
      }
    }
    return true;
  }

  function playTicTacToeMoveOnRoom(room: TicTacToeGameState, uid: string, index: number): boolean {
    if (room.status !== 'playing') return false;
    const currentPlayer = room.players[room.turnSlot];
    if (!currentPlayer || currentPlayer.userId !== uid) return false;
    if (!Number.isInteger(index) || index < 0 || index > 8) return false;

    const applyTttMove = (cellIdx: number, slotIdx: number): boolean => {
      if (room.board[cellIdx] !== 0) return false;
      room.board[cellIdx] = slotIdx + 1;
      room.lastMoveIndex = cellIdx;
      const winLine = checkTicTacToeWin(room.board, slotIdx + 1);
      if (winLine) {
        room.status = 'finished';
        room.winnerSlot = slotIdx;
        room.winningLine = winLine;
        awardMultiplayerWinner(room.players[slotIdx], 'Tic-Tac-Toe Live');
      } else if (room.board.every((cell) => cell !== 0)) {
        room.status = 'finished';
        room.winnerSlot = -1;
      } else {
        room.turnSlot = (slotIdx + 1) % 2;
      }
      room.updatedAt = new Date().toISOString();
      return true;
    };

    if (!applyTttMove(index, room.turnSlot)) return false;

    if (room.status === 'playing' && room.players[room.turnSlot]?.isBot) {
      const openCells = room.board
        .map((v, i) => (v === 0 ? i : -1))
        .filter((i) => i !== -1);
      if (openCells.length > 0) {
        const botSlot = room.turnSlot;
        const botPiece = botSlot + 1;
        const humanPiece = botPiece === 1 ? 2 : 1;
        let chosen = -1;
        // Try winning move, then block, then center
        for (const c of openCells) {
          room.board[c] = botPiece;
          if (checkTicTacToeWin(room.board, botPiece)) chosen = c;
          room.board[c] = 0;
          if (chosen !== -1) break;
        }
        if (chosen === -1) {
          for (const c of openCells) {
            room.board[c] = humanPiece;
            if (checkTicTacToeWin(room.board, humanPiece)) chosen = c;
            room.board[c] = 0;
            if (chosen !== -1) break;
          }
        }
        if (chosen === -1 && room.board[4] === 0) chosen = 4;
        if (chosen === -1) chosen = openCells[crypto.randomInt(0, openCells.length)];
        applyTttMove(chosen, botSlot);
      }
    }
    return true;
  }

  function playLudoRollOnRoom(room: LudoGameState, uid: string): boolean {
    if (room.status !== 'playing') return false;
    const currentPlayer = room.players[room.turnSlot];
    if (!currentPlayer || currentPlayer.userId !== uid) return false;

    const executeRoll = (slotIdx: number) => {
      if (room.status !== 'playing') return;
      const roll = crypto.randomInt(1, 7);
      room.lastRoll = roll;
      const actor = room.players[slotIdx];
      const prevPos = room.positions[slotIdx] || 0;
      const nextPos = prevPos + roll;
      if (nextPos > 36) {
        room.lastEvent = `${actor.userName} rolled ${roll} (needs ${36 - prevPos} to finish!).`;
      } else {
        room.positions[slotIdx] = nextPos;
        let capturedName: string | null = null;
        if (nextPos < 36 && !LUDO_SAFE_TILES.has(nextPos)) {
          for (let j = 0; j < room.players.length; j++) {
            if (j !== slotIdx && room.positions[j] === nextPos) {
              room.positions[j] = 0;
              capturedName = room.players[j].userName;
            }
          }
        }
        if (nextPos === 36) {
          room.status = 'finished';
          room.winnerSlot = slotIdx;
          room.lastEvent = `${actor.userName} rolled ${roll} and crossed the Finish Home to WIN!`;
          awardMultiplayerWinner(actor, 'Ludo Sprint Party');
        } else if (capturedName) {
          room.lastEvent = `${actor.userName} rolled ${roll} and KICKED ${capturedName} back to Start!`;
        } else {
          room.lastEvent = `${actor.userName} rolled ${roll} → Tile ${nextPos}/36${
            roll === 6 ? ' (Bonus Turn!)' : ''
          }`;
        }
      }
      if (room.status === 'playing' && roll !== 6) {
        room.turnSlot = (slotIdx + 1) % room.players.length;
      }
      room.updatedAt = new Date().toISOString();
    };

    executeRoll(room.turnSlot);
    let safety = 0;
    while (
      room.status === 'playing' &&
      room.players[room.turnSlot]?.isBot &&
      safety < 8
    ) {
      executeRoll(room.turnSlot);
      safety++;
    }
    return true;
  }

  function resetGameRoomForRematch(room: MultiplayerGameRoomState) {
    if (room.gameType === 'connect4') {
      room.board = createEmptyConnect4Board();
      room.status = room.players.length >= 2 ? 'playing' : 'waiting';
      room.turnSlot = 0;
      room.winnerSlot = null;
      room.winningCells = undefined;
      room.lastMove = undefined;
    } else if (room.gameType === 'tictactoe') {
      room.board = Array(9).fill(0);
      room.status = room.players.length >= 2 ? 'playing' : 'waiting';
      room.turnSlot = 0;
      room.winnerSlot = null;
      room.winningLine = undefined;
      room.lastMoveIndex = null;
    } else {
      room.positions = room.players.map(() => 0);
      room.status = room.players.length >= 2 ? 'playing' : 'waiting';
      room.turnSlot = 0;
      room.lastRoll = null;
      room.winnerSlot = null;
      room.lastEvent = 'Rematch started! Roll the dice.';
    }
    room.updatedAt = new Date().toISOString();
  }

  app.get('/api/games/rooms', (_req, res) => {
    return res.json({ rooms: getRoomSummaries() });
  });

  app.get('/api/games/rooms/:roomId', (req, res) => {
    const roomId = String(req.params.roomId || '').trim().toUpperCase();
    const room = gameRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: `Room ${roomId} not found.` });
    }
    return res.json({ room });
  });

  app.post('/api/games/rooms', (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionUid = extractPlayerUid(req);
    const actorUid = String(sessionUid || body.userId || '').trim();
    if (!actorUid || (state.users[actorUid] && sessionUid !== actorUid)) {
      return res.status(401).json({ error: 'Authorized player identity required to create a room.' });
    }
    const rawType = String(body.gameType || 'tictactoe').toLowerCase();
    const gameType: 'connect4' | 'ludo' | 'tictactoe' =
      rawType === 'connect4' ? 'connect4' : rawType === 'ludo' ? 'ludo' : 'tictactoe';
    const room = createGameRoomRecord({
      actorUid,
      shortUserId: typeof body.shortUserId === 'string' ? body.shortUserId : undefined,
      userName: typeof body.userName === 'string' ? body.userName : undefined,
      gameType,
      withBot: Boolean(body.withBot),
      botCount: Number(body.botCount),
      roomId: typeof body.roomId === 'string' ? body.roomId : undefined,
    });
    broadcastGameRoom(room);
    return res.json({ ok: true, room, rooms: getRoomSummaries() });
  });

  app.post('/api/games/rooms/:roomId/join', (req, res) => {
    const roomId = String(req.params.roomId || '').trim().toUpperCase();
    const room = gameRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: `Room ${roomId} not found.` });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionUid = extractPlayerUid(req);
    const actorUid = String(sessionUid || body.userId || '').trim();
    if (!actorUid || (state.users[actorUid] && sessionUid !== actorUid)) {
      return res.status(401).json({ error: 'Authorized player identity required to join room.' });
    }
    const joined = joinGameRoomRecord(
      room,
      actorUid,
      typeof body.shortUserId === 'string' ? body.shortUserId : undefined,
      typeof body.userName === 'string' ? body.userName : undefined
    );
    if (!joined.ok) {
      return res.status(joined.status).json({ error: joined.error });
    }
    broadcastGameRoom(joined.room);
    return res.json({ ok: true, room: joined.room, rooms: getRoomSummaries() });
  });

  app.post('/api/games/rooms/:roomId/move', (req, res) => {
    const roomId = String(req.params.roomId || '').trim().toUpperCase();
    const room = gameRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: `Room ${roomId} not found.` });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionUid = extractPlayerUid(req);
    const actorUid = String(sessionUid || body.userId || '').trim();
    if (!actorUid || (state.users[actorUid] && sessionUid !== actorUid)) {
      return res.status(401).json({ error: 'Authorized player identity required for game move.' });
    }
    let moved = false;
    if (room.gameType === 'connect4') {
      moved = playConnect4MoveOnRoom(room, actorUid, Number(body.col));
    } else if (room.gameType === 'tictactoe') {
      moved = playTicTacToeMoveOnRoom(room, actorUid, Number(body.index));
    } else {
      moved = playLudoRollOnRoom(room, actorUid);
    }
    if (!moved) {
      return res.status(409).json({ error: 'Invalid move or not your turn.', room });
    }
    broadcastGameRoom(room);
    return res.json({ ok: true, room });
  });

  app.post('/api/games/rooms/:roomId/rematch', (req, res) => {
    const roomId = String(req.params.roomId || '').trim().toUpperCase();
    const room = gameRooms.get(roomId);
    if (!room) {
      return res.status(404).json({ error: `Room ${roomId} not found.` });
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const sessionUid = extractPlayerUid(req);
    const actorUid = String(sessionUid || body.userId || '').trim();
    if (actorUid && state.users[actorUid] && sessionUid !== actorUid) {
      return res.status(403).json({ error: 'Session does not match player identity.' });
    }
    if (actorUid && !room.players.some((p) => p.userId === actorUid)) {
      return res.status(403).json({ error: 'Only room participants can trigger a rematch.' });
    }
    resetGameRoomForRematch(room);
    broadcastGameRoom(room);
    return res.json({ ok: true, room });
  });

  // 11. Legacy Passcode Endpoints Disabled (Admin login works exclusively via verified RAINAKSH account)
  app.post('/api/admin/bootstrap', authRateLimiter, (_req, res) => {
    return res.status(403).json({
      error: 'Direct passcode access disabled. Sign in with authorized Admin credentials.',
    });
  });

  app.post('/api/admin/login', authRateLimiter, (_req, res) => {
    return res.status(403).json({
      error: 'Direct passcode access disabled. Sign in with authorized Admin credentials.',
    });
  });

  // 11b. Verify Per-User Control Password (strictly server-side hashed check, never exposed to client)
  app.post('/api/control/verify-key', authRateLimiter, async (req, res) => {
    try {
      const uid = extractPlayerUid(req);
      if (!uid || !state.users[uid]) {
        return res.status(401).json({ error: 'Please sign in first.' });
      }
      const rec = state.users[uid];
      if (uid === 'admin_rainaksh') {
        const issued = issueAdminToken(uid);
        return res.json({
          ok: true,
          adminToken: issued.token,
          expiresAt: issued.expiresAt,
          isMasterOwner: true,
          user: toPublicUserRecord(rec),
        });
      }
      const rawKey = typeof req.body?.controlPassword === 'string' ? req.body.controlPassword : '';
      const storedHash = state.userControlPasswords[uid];
      if (!rec.canAccessControl || !storedHash || !rawKey) {
        await verifyScryptHashAsync(rawKey || 'invalid', dummyPasswordHash);
        return res.status(403).json({ error: 'Invalid Control Key or access not granted.' });
      }
      if (!(await verifyScryptHashAsync(rawKey, storedHash))) {
        return res.status(403).json({ error: 'Invalid Control Key.' });
      }
      const issued = issueAdminToken(uid);
      appendActivity({
        userId: rec.uid,
        shortUserId: rec.shortUserId,
        username: rec.username,
        userName: rec.name,
        module: 'admin_control',
        action: 'Control Panel Unlocked',
        details: `${rec.shortUserId} unlocked delegated Control Panel with personal key`,
      });
      return res.json({
        ok: true,
        adminToken: issued.token,
        expiresAt: issued.expiresAt,
        isMasterOwner: false,
        user: toPublicUserRecord(rec),
      });
    } catch (err) {
      console.error('[control/verify-key] Unexpected error:', err);
      return res.status(500).json({ error: 'Unable to verify control key right now.' });
    }
  });

  // 12. Protected Admin Control Panel APIs
  app.get('/api/admin/dashboard', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const usersList = Object.values(state.users)
      .sort((a, b) => a.shortUserId.localeCompare(b.shortUserId))
      .map(toPublicUserRecord);
    const moduleUsage: Record<string, number> = {};
    for (const log of state.activityLogs) {
      moduleUsage[log.module] = (moduleUsage[log.module] || 0) + 1;
    }
    return res.json({
      siteConfig: state.siteConfig,
      users: usersList,
      activityLogs: state.activityLogs.slice(0, 250),
      moduleUsage,
      arenaLeaderboard: Object.values(state.arenaLeaderboard).sort((a, b) => b.score - a.score),
      adminSheetLink: state.adminSheetLink ?? null,
    });
  });

  // Master-Owner-Only Safe Backup Export (zero passwords, salts, hashes, or session secrets)
  app.get('/api/admin/backup-export', (req, res) => {
    const adminSession = verifyAdminSession(req.headers.authorization);
    if (!adminSession || !adminSession.isMasterOwner) {
      return res.status(403).json({ error: 'Master Owner RAINAKSH authorization required.' });
    }
    const usersList = Object.values(state.users)
      .sort((a, b) => a.shortUserId.localeCompare(b.shortUserId))
      .map(toPublicUserRecord);
    return res.json({
      platform: 'RAINAKSH GAMING NETWORK (RGN)',
      exportedAt: new Date().toISOString(),
      nextPlayerSeq: state.nextPlayerSeq || 1,
      counts: {
        users: usersList.length,
        paymentOrders: Object.keys(state.paymentOrders || {}).length,
        activityLogs: state.activityLogs.length,
        recoveryRequests: state.recoveryRequests.length,
      },
      siteConfig: state.siteConfig,
      users: usersList,
      paymentOrders: Object.values(state.paymentOrders || {}),
      activityLogs: state.activityLogs.slice(0, 500),
      recoveryRequests: state.recoveryRequests.slice(0, 200),
    });
  });

  app.post('/api/admin/sheet-link', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const spreadsheetId = String(req.body?.spreadsheetId || '').trim().slice(0, 160);
    const spreadsheetUrl = String(req.body?.spreadsheetUrl || '').trim().slice(0, 320);
    if (!spreadsheetId || !spreadsheetUrl) {
      return res.status(400).json({ error: 'spreadsheetId and spreadsheetUrl are required.' });
    }
    state.adminSheetLink = { spreadsheetId, spreadsheetUrl };
    saveState(state);
    return res.json({ ok: true, adminSheetLink: state.adminSheetLink });
  });

  app.put('/api/admin/site-config', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const patch = req.body || {};
    const next: SiteConfig = {
      ...state.siteConfig,
      announcementBanner:
        typeof patch.announcementBanner === 'string'
          ? patch.announcementBanner.slice(0, 240)
          : state.siteConfig.announcementBanner,
      maintenanceMode:
        typeof patch.maintenanceMode === 'boolean'
          ? patch.maintenanceMode
          : state.siteConfig.maintenanceMode,
      xpMultiplier:
        typeof patch.xpMultiplier === 'number' &&
        patch.xpMultiplier >= 1 &&
        patch.xpMultiplier <= 5
          ? patch.xpMultiplier
          : state.siteConfig.xpMultiplier,
      dailyWheelEnabled:
        typeof patch.dailyWheelEnabled === 'boolean'
          ? patch.dailyWheelEnabled
          : state.siteConfig.dailyWheelEnabled,
      voice3dEnabled:
        typeof patch.voice3dEnabled === 'boolean'
          ? patch.voice3dEnabled
          : state.siteConfig.voice3dEnabled,
      arenaGamingEnabled:
        typeof patch.arenaGamingEnabled === 'boolean'
          ? patch.arenaGamingEnabled
          : state.siteConfig.arenaGamingEnabled,
      squadEnabled:
        typeof patch.squadEnabled === 'boolean'
          ? patch.squadEnabled
          : state.siteConfig.squadEnabled,
      shopEnabled:
        typeof patch.shopEnabled === 'boolean'
          ? patch.shopEnabled
          : state.siteConfig.shopEnabled,
      mapsEnabled:
        typeof patch.mapsEnabled === 'boolean'
          ? patch.mapsEnabled
          : state.siteConfig.mapsEnabled,
      workspaceEnabled:
        typeof patch.workspaceEnabled === 'boolean'
          ? patch.workspaceEnabled
          : state.siteConfig.workspaceEnabled,
      socialEnabled:
        typeof patch.socialEnabled === 'boolean'
          ? patch.socialEnabled
          : state.siteConfig.socialEnabled,
      contactWhatsapp:
        typeof patch.contactWhatsapp === 'string'
          ? patch.contactWhatsapp.trim().slice(0, 40)
          : state.siteConfig.contactWhatsapp,
      contactTelegramHandle:
        typeof patch.contactTelegramHandle === 'string'
          ? patch.contactTelegramHandle.trim().slice(0, 60)
          : state.siteConfig.contactTelegramHandle,
      contactTelegramUrl:
        typeof patch.contactTelegramUrl === 'string'
          ? isSafeHttpOrMediaUrl(patch.contactTelegramUrl.trim(), { allowRelativeAsset: false })
            ? patch.contactTelegramUrl.trim().slice(0, 200)
            : state.siteConfig.contactTelegramUrl
          : state.siteConfig.contactTelegramUrl,
      contactEmail:
        typeof patch.contactEmail === 'string'
          ? patch.contactEmail.trim().slice(0, 120)
          : state.siteConfig.contactEmail,
      contactAddress:
        typeof patch.contactAddress === 'string'
          ? patch.contactAddress.trim().slice(0, 240)
          : state.siteConfig.contactAddress,
      superAdminName:
        typeof patch.superAdminName === 'string'
          ? patch.superAdminName.trim().slice(0, 80)
          : state.siteConfig.superAdminName,
      superAdminTitle:
        typeof patch.superAdminTitle === 'string'
          ? patch.superAdminTitle.trim().slice(0, 120)
          : state.siteConfig.superAdminTitle,
      superAdminAvatarUrl:
        typeof patch.superAdminAvatarUrl === 'string'
          ? !patch.superAdminAvatarUrl.trim()
            ? ''
            : patch.superAdminAvatarUrl.length <= 500000 &&
                isSafeHttpOrMediaUrl(patch.superAdminAvatarUrl.trim(), { allowRelativeAsset: true })
              ? patch.superAdminAvatarUrl.trim()
              : state.siteConfig.superAdminAvatarUrl
          : state.siteConfig.superAdminAvatarUrl,
      superAdminBio:
        typeof patch.superAdminBio === 'string'
          ? patch.superAdminBio.trim().slice(0, 320)
          : state.siteConfig.superAdminBio,
      superAdminCity:
        typeof patch.superAdminCity === 'string'
          ? patch.superAdminCity.trim().slice(0, 80)
          : state.siteConfig.superAdminCity,
    };

    state.siteConfig = next;
    saveState(state);
    broadcastWs({ type: 'site:config', payload: next });
    return res.json({ siteConfig: next });
  });

  app.post('/api/admin/users', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const {
      name,
      username,
      email,
      password,
      tier,
      kycStatus,
      role,
      coinsBalance,
      xp,
      charmPoints,
      city,
      bio,
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      payoutUpiId,
    } = req.body || {};

    const cleanName = String(name || '').trim().slice(0, 100);
    const cleanEmail = String(email || '').trim().toLowerCase().slice(0, 120);
    const cleanUsername = String(username || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Player name is required (min 2 chars).' });
    }
    if (!isValidUsername(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be 3-20 unique non-reserved lowercase alphanumeric chars.' });
    }
    if (state.usernameIndex[cleanUsername] || isCodeGloballyTaken(cleanUsername)) {
      return res.status(409).json({ error: `Username @${cleanUsername} or matching ID already exists.` });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (emailIndex.has(cleanEmail)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    if (rawPassword.length < 6) {
      return res.status(400).json({ error: 'Initial password must be at least 6 characters.' });
    }

    const uid = `usr_${crypto.randomBytes(7).toString('hex')}`;
    const shortUserId = generateUniqueShortId(cleanName);
    const fixedRoomId = generateUniqueFixedRoomId();
    const fixedGamingId = generateUniqueFixedGamingId();
    const initXp = Number.isFinite(Number(xp)) ? Math.max(0, Math.floor(Number(xp))) : 0;
    const initLevel = computeLevelFromXp(initXp);
    const initials = cleanName
      .split(' ')
      .map((p) => p.charAt(0))
      .join('');

    const rec: ServerUserRecord = {
      uid,
      shortUserId,
      fixedRoomId,
      fixedGamingId,
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      avatarUrl: './assets/rgn-logo.jpg',
      avatarFrame: 'frame_none',
      activeness: 15,
      claimedActivenessChests: [],
      completedTaskIds: [],
      bio: typeof bio === 'string' ? bio.slice(0, 220) : 'RAINAKSH GAMING NETWORK Player',
      city: typeof city === 'string' ? city.slice(0, 80) : 'India',
      coverGradient: 'from-slate-900 via-emerald-900 to-slate-900',
      freeFireUid: typeof freeFireUid === 'string' ? freeFireUid.trim().slice(0, 32) : undefined,
      pubgBgmiId: typeof pubgBgmiId === 'string' ? pubgBgmiId.trim().slice(0, 32) : undefined,
      wePlayId: typeof wePlayId === 'string' ? wePlayId.trim().slice(0, 32) : undefined,
      payoutUpiId: typeof payoutUpiId === 'string' ? payoutUpiId.trim().slice(0, 80) : undefined,
      role: role === 'admin' ? 'admin' : 'user',
      tier: ['Bronze', 'Silver', 'Gold', 'Platinum'].includes(tier)
        ? tier
        : computeTierFromLevel(initLevel),
      kycStatus: ['unverified', 'pending', 'verified'].includes(kycStatus)
        ? kycStatus
        : 'verified',
      coinsBalance: Number.isFinite(Number(coinsBalance))
        ? Math.max(0, Math.floor(Number(coinsBalance)))
        : 50,
      xp: initXp,
      level: initLevel,
      charmPoints: Number.isFinite(Number(charmPoints))
        ? Math.max(0, Math.floor(Number(charmPoints)))
        : 0,
      gamesPlayed: 0,
      gamesWon: 0,
      winStreak: 0,
      joinedDate: new Date().toISOString().slice(0, 10),
      lastActiveAt: new Date().toISOString(),
      lastModuleUsed: 'admin_control',
      totalActionsCount: 1,
    };

    state.users[uid] = rec;
    state.userPasswords[uid] = hashPasscodeScrypt(rawPassword);
    state.shortIdIndex[shortUserId] = uid;
    state.fixedRoomIndex[fixedRoomId] = uid;
    state.fixedGamingIndex[fixedGamingId] = uid;
    state.usernameIndex[cleanUsername] = uid;
    setEmailIndex(uid, cleanEmail);
    ensureUserVault(uid);

    appendActivity({
      userId: uid,
      shortUserId,
      username: cleanUsername,
      userName: rec.name,
      module: 'admin_control',
      action: 'Admin Created Player',
      details: `Provisioned ${shortUserId} · Room ${fixedRoomId} · Gaming ${fixedGamingId}`,
    });
    statePersistence.flushSync(state);
    latestBroadcastWs?.({ type: 'players:update', payload: { uid } });

    return res.json({ user: toPublicUserRecord(rec) });
  });

  app.patch('/api/admin/users/:uid', (req, res) => {
    const adminSession = verifyAdminSession(req.headers.authorization);
    if (!adminSession) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const targetUid = String(req.params.uid || '').trim();
    const userRec = state.users[targetUid];
    if (!userRec) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (targetUid === 'admin_rainaksh' && !adminSession.isMasterOwner) {
      return res.status(403).json({ error: 'Only Master Owner RAINAKSH can edit this account.' });
    }

    const {
      name,
      username,
      email,
      bio,
      city,
      avatarUrl,
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      tier,
      kycStatus,
      membershipTier,
      approvalStatus,
      rejectionReason,
      coinsBalance,
      xp,
      charmPoints,
      activeness,
      gamesPlayed,
      gamesWon,
      winStreak,
      equippedTitle,
      equippedBadge,
      privacyPrefs,
      role,
      newPassword,
      canAccessControl,
      controlPassword,
      clearControlPassword,
      payoutUpiId,
    } = req.body || {};

    if (
      !adminSession.isMasterOwner &&
      (role !== undefined ||
        canAccessControl !== undefined ||
        controlPassword !== undefined ||
        clearControlPassword !== undefined)
    ) {
      return res.status(403).json({
        error: 'Only Master Owner RAINAKSH can manage Control Panel permissions & passwords.',
      });
    }

    const prevName = userRec.name;
    const prevUsername = userRec.username;
    const prevTier = userRec.tier;
    if (typeof name === 'string' && name.trim()) {
      userRec.name = name.trim().slice(0, 100);
    }
    if (typeof username === 'string' && username.trim()) {
      const normalized = username.trim().toLowerCase();
      if (!isValidUsername(normalized)) {
        return res.status(400).json({ error: 'Username must be 3-20 lowercase alphanumeric characters.' });
      }
      const existingOwner = state.usernameIndex[normalized];
      if ((existingOwner && existingOwner !== targetUid) || isCodeGloballyTaken(normalized, targetUid)) {
        return res.status(409).json({ error: `Username @${normalized} or matching ID is already used by another player.` });
      }
      if (userRec.username && state.usernameIndex[userRec.username] === targetUid) {
        delete state.usernameIndex[userRec.username];
      }
      userRec.username = normalized;
      state.usernameIndex[normalized] = targetUid;
    }
    recordNameChange(targetUid, prevName, userRec.name, prevUsername, userRec.username, 'admin');
    if (typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      const nextEmail = email.trim().toLowerCase().slice(0, 120);
      setEmailIndex(targetUid, nextEmail, userRec.email);
      userRec.email = nextEmail;
    }
    if (typeof bio === 'string') {
      userRec.bio = bio.slice(0, 220);
    }
    if (typeof city === 'string') {
      userRec.city = city.slice(0, 80);
    }
    if (
      typeof avatarUrl === 'string' &&
      avatarUrl.trim() &&
      avatarUrl.length <= 200000 &&
      isSafeHttpOrMediaUrl(avatarUrl.trim(), { allowRelativeAsset: true })
    ) {
      userRec.avatarUrl = avatarUrl.trim();
    }
    if (typeof freeFireUid === 'string') {
      userRec.freeFireUid = freeFireUid.trim().slice(0, 32);
    }
    if (typeof pubgBgmiId === 'string') {
      userRec.pubgBgmiId = pubgBgmiId.trim().slice(0, 32);
    }
    if (typeof wePlayId === 'string') {
      userRec.wePlayId = wePlayId.trim().slice(0, 32);
    }
    if (typeof payoutUpiId === 'string') {
      userRec.payoutUpiId = payoutUpiId.trim().slice(0, 80);
    }
    if (typeof equippedTitle === 'string') {
      userRec.equippedTitle = equippedTitle.trim().slice(0, 40) || undefined;
    }
    if (typeof equippedBadge === 'string') {
      userRec.equippedBadge = equippedBadge.trim().slice(0, 40) || undefined;
    }
    if (['unverified', 'pending', 'verified'].includes(kycStatus)) {
      userRec.kycStatus = kycStatus;
    }
    if (['FREE', 'VIP', 'PREMIUM'].includes(membershipTier)) {
      const nextMem = membershipTier as 'FREE' | 'VIP' | 'PREMIUM';
      if (userRec.membershipTier !== nextMem) {
        userRec.membershipTier = nextMem;
        userRec.membershipActivatedAt = nextMem === 'FREE' ? undefined : new Date().toISOString();
      }
    }
    if (['pending', 'approved', 'rejected'].includes(approvalStatus) && targetUid !== 'admin_rainaksh') {
      userRec.approvalStatus = approvalStatus;
      userRec.reviewedAt = new Date().toISOString();
      if (approvalStatus === 'approved') {
        userRec.rejectionReason = undefined;
      } else if (approvalStatus === 'rejected' && typeof rejectionReason === 'string') {
        userRec.rejectionReason = rejectionReason.trim().slice(0, 300) || userRec.rejectionReason;
      }
    }
    if (adminSession.isMasterOwner && ['user', 'admin'].includes(role) && targetUid !== 'admin_rainaksh') {
      userRec.role = role;
    }
    if (typeof coinsBalance === 'number' && Number.isFinite(coinsBalance) && coinsBalance >= 0) {
      const nextCoins = Math.floor(coinsBalance);
      const diff = nextCoins - userRec.coinsBalance;
      userRec.coinsBalance = nextCoins;
      if (diff !== 0) {
        recordCoinsLedger(targetUid, {
          kind: diff > 0 ? 'credit' : 'spend',
          amountCoins: diff,
          balanceAfter: nextCoins,
          source: 'Admin Adjustment',
          details: `Admin updated coins balance (${diff > 0 ? '+' : ''}${diff})`,
        });
      }
    }
    if (typeof xp === 'number' && Number.isFinite(xp) && xp >= 0) {
      userRec.xp = Math.floor(xp);
      userRec.level = computeLevelFromXp(userRec.xp);
      userRec.tier = computeTierFromLevel(userRec.level);
    }
    if (['Bronze', 'Silver', 'Gold', 'Platinum'].includes(tier) && tier !== prevTier) {
      userRec.tier = tier;
    }
    if (typeof charmPoints === 'number' && Number.isFinite(charmPoints) && charmPoints >= 0) {
      const nextChm = Math.floor(charmPoints);
      if (nextChm !== userRec.charmPoints) {
        recordCharmLedger(targetUid, nextChm - userRec.charmPoints, nextChm, 'Admin Adjustment');
      }
      userRec.charmPoints = nextChm;
    }
    if (typeof activeness === 'number' && Number.isFinite(activeness)) {
      userRec.activeness = Math.max(0, Math.min(100, Math.floor(activeness)));
    }
    if (typeof gamesPlayed === 'number' && Number.isFinite(gamesPlayed) && gamesPlayed >= 0) {
      userRec.gamesPlayed = Math.floor(gamesPlayed);
    }
    if (typeof gamesWon === 'number' && Number.isFinite(gamesWon) && gamesWon >= 0) {
      userRec.gamesWon = Math.floor(gamesWon);
      if (userRec.gamesWon > userRec.gamesPlayed) {
        userRec.gamesPlayed = userRec.gamesWon;
      }
    }
    if (typeof winStreak === 'number' && Number.isFinite(winStreak) && winStreak >= 0) {
      userRec.winStreak = Math.floor(winStreak);
      userRec.bestWinStreak = Math.max(userRec.bestWinStreak || 0, userRec.winStreak);
    }
    if (privacyPrefs && typeof privacyPrefs === 'object') {
      const currentPriv = normalizePrivacyPrefs(userRec.privacyPrefs);
      const rawPriv = privacyPrefs as Partial<ServerPrivacyPrefs>;
      userRec.privacyPrefs = normalizePrivacyPrefs({
        showCity: typeof rawPriv.showCity === 'boolean' ? rawPriv.showCity : currentPriv.showCity,
        showBio: typeof rawPriv.showBio === 'boolean' ? rawPriv.showBio : currentPriv.showBio,
        showRoomId: typeof rawPriv.showRoomId === 'boolean' ? rawPriv.showRoomId : currentPriv.showRoomId,
        showGamingStats:
          typeof rawPriv.showGamingStats === 'boolean'
            ? rawPriv.showGamingStats
            : currentPriv.showGamingStats,
      });
    }

    let passwordUpdated = false;
    if (typeof newPassword === 'string' && newPassword.length > 0) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters.' });
      }
      state.userPasswords[targetUid] = hashPasscodeScrypt(newPassword);
      userRec.tokenVersion = (userRec.tokenVersion ?? 1) + 1;
      passwordUpdated = true;
    }

    let controlUpdated = false;
    if (adminSession.isMasterOwner && targetUid !== 'admin_rainaksh') {
      if (typeof canAccessControl === 'boolean') {
        userRec.canAccessControl = canAccessControl;
        if (!canAccessControl) {
          userRec.controlTokenVersion = (userRec.controlTokenVersion ?? 1) + 1;
        }
        controlUpdated = true;
      }
      if (clearControlPassword === true) {
        delete state.userControlPasswords[targetUid];
        userRec.controlTokenVersion = (userRec.controlTokenVersion ?? 1) + 1;
        controlUpdated = true;
      } else if (typeof controlPassword === 'string' && controlPassword.length > 0) {
        if (controlPassword.length < 4) {
          return res.status(400).json({ error: 'Control password must be at least 4 characters.' });
        }
        state.userControlPasswords[targetUid] = hashPasscodeScrypt(controlPassword);
        userRec.controlTokenVersion = (userRec.controlTokenVersion ?? 1) + 1;
        controlUpdated = true;
      }
    }

    const normalizedPriv = normalizePrivacyPrefs(userRec.privacyPrefs);
    appendActivity({
      userId: userRec.uid,
      shortUserId: userRec.shortUserId,
      username: userRec.username,
      userName: userRec.name,
      module: 'admin_control',
      action: passwordUpdated
        ? 'Admin Profile & Password Update'
        : controlUpdated
        ? 'Control Access Updated'
        : 'Admin Player Edit',
      details: `Updated ${userRec.shortUserId} (VIP=${userRec.membershipTier || 'FREE'}, Lvl ${userRec.level}, Charm=${userRec.charmPoints}, coins=${userRec.coinsBalance}${
        passwordUpdated ? ', password reset' : ''
      }${controlUpdated ? ', control access updated' : ''})`,
    });
    statePersistence.flushSync(state);
    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: targetUid,
        coinsBalance: userRec.coinsBalance,
        xp: userRec.xp,
        level: userRec.level,
        charmPoints: userRec.charmPoints,
        tier: userRec.tier,
        membershipTier: userRec.membershipTier || 'FREE',
        activeness: userRec.activeness || 0,
        gamesPlayed: userRec.gamesPlayed,
        gamesWon: userRec.gamesWon,
        winStreak: userRec.winStreak,
        approvalStatus: userRec.approvalStatus,
        rejectionReason: userRec.rejectionReason,
        privacyPrefs: normalizedPriv,
      },
    });

    return res.json({ user: toPublicUserRecord(userRec) });
  });

  // 12b. Admin Approve / Reject Moderation (Reject preserves user + records mandatory reason)
  app.post('/api/admin/users/:uid/moderation', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const targetUid = String(req.params.uid || '').trim();
    const userRec = state.users[targetUid];
    if (!userRec) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const { approvalStatus, rejectionReason } = req.body || {};
    if (!['pending', 'approved', 'rejected'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Invalid approvalStatus.' });
    }
    const cleanReason = String(rejectionReason || '').trim().slice(0, 300);
    if (approvalStatus === 'rejected' && cleanReason.length < 3) {
      return res.status(400).json({ error: 'Rejection reason (min 3 chars) is required so the member sees why.' });
    }

    userRec.approvalStatus = approvalStatus;
    userRec.rejectionReason = approvalStatus === 'rejected' ? cleanReason : undefined;
    userRec.reviewedAt = new Date().toISOString();

    pushUserNotification(targetUid, {
      title:
        approvalStatus === 'approved'
          ? 'Account Approved by Admin'
          : approvalStatus === 'rejected'
          ? 'Account Rejected by Admin'
          : 'Account Review Updated',
      message:
        approvalStatus === 'approved'
          ? `Your profile (${userRec.shortUserId}) is approved on User Details Sheet.`
          : approvalStatus === 'rejected'
          ? `Reason: ${cleanReason}`
          : 'Your account status is set to pending review.',
      type: 'security',
    });

    appendActivity({
      userId: userRec.uid,
      shortUserId: userRec.shortUserId,
      username: userRec.username,
      userName: userRec.name,
      module: 'admin_moderation',
      action: `Admin Marked ${approvalStatus.toUpperCase()}`,
      details: approvalStatus === 'rejected' ? `Reason: ${cleanReason}` : `Approved in User Details Sheet`,
    });
    statePersistence.flushSync(state);
    latestBroadcastWs?.({
      type: 'players:update',
      payload: {
        uid: targetUid,
        approvalStatus: userRec.approvalStatus,
        rejectionReason: userRec.rejectionReason,
      },
    });
    return res.json({ user: toPublicUserRecord(userRec) });
  });

  // 12c. Live "User Details" Cloud Sheet Endpoint
  app.get('/api/admin/user-details-sheet', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const headers = [
      'UID',
      'Fixed Player ID',
      'Fixed Room ID',
      'Fixed Gaming ID',
      'Name',
      'Username',
      'Email',
      'Approval Status',
      'Rejection Reason',
      'KYC Status',
      'Tier',
      'Level',
      'Coins Balance',
      'XP',
      'Charm Points',
      'Activeness',
      'Gifts Sent',
      'Gifts Received',
      'Owned Rings',
      'Owned Frames',
      'Owned Skins',
      'Free Fire UID',
      'BGMI / PUBG ID',
      'ioisplay / WePlay ID',
      'Total Actions',
      'Joined Date',
      'Last Active',
      'Reviewed At',
      'Membership Tier',
      'Payout UPI ID',
    ];
    const rows = Object.values(state.users)
      .sort((a, b) => a.shortUserId.localeCompare(b.shortUserId))
      .map((u) => {
        const wall = u.giftWall || { sentCount: 0, receivedCount: 0 };
        return {
          uid: u.uid,
          shortUserId: u.shortUserId,
          fixedRoomId: u.fixedRoomId,
          fixedGamingId: u.fixedGamingId,
          name: u.name,
          username: u.username ? `@${u.username}` : '',
          email: u.email,
          approvalStatus: u.approvalStatus || 'pending',
          rejectionReason: u.rejectionReason || '',
          kycStatus: u.kycStatus,
          tier: u.tier,
          level: u.level,
          coinsBalance: u.coinsBalance,
          xp: u.xp,
          charmPoints: u.charmPoints,
          activeness: u.activeness ?? 15,
          giftsSent: wall.sentCount || 0,
          giftsReceived: wall.receivedCount || 0,
          ownedRings: (u.ownedRingIds || []).join(', '),
          ownedFrames: (u.ownedFrameIds || []).join(', '),
          ownedSkins: (u.ownedSkinIds || []).join(', '),
          freeFireUid: u.freeFireUid || '',
          pubgBgmiId: u.pubgBgmiId || '',
          wePlayId: u.wePlayId || '',
          totalActionsCount: u.totalActionsCount || 0,
          joinedDate: u.joinedDate,
          lastActiveAt: u.lastActiveAt,
          reviewedAt: u.reviewedAt || '',
          membershipTier: u.membershipTier || 'FREE',
          payoutUpiId: u.payoutUpiId || '',
        };
      });

    return res.json({
      sheetTitle: 'User Details',
      generatedAt: new Date().toISOString(),
      headers,
      rows,
    });
  });

  // 12d. Admin Import Registrations (e.g. from Google Forms Responses -> User Details Sheet)
  app.post('/api/admin/import-registrations', (req, res) => {
    if (!verifyAdminToken(req.headers.authorization)) {
      return res.status(401).json({ error: 'Admin authorization required.' });
    }
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    let importedCount = 0;
    let skippedCount = 0;

    for (const raw of entries.slice(0, 100)) {
      const cleanEmail = String(raw?.email || '').trim().toLowerCase().slice(0, 120);
      const cleanName = String(raw?.name || raw?.fullName || 'Form Member').trim().slice(0, 100);
      if (!cleanName) continue;
      if (
        cleanEmail &&
        Object.values(state.users).some((u) => u.email.toLowerCase() === cleanEmail)
      ) {
        skippedCount++;
        continue;
      }
      const uid = `usr_form_${crypto.randomBytes(6).toString('hex')}`;
      const shortUserId = generateUniqueShortId(cleanName);
      const fixedRoomId = generateUniqueFixedRoomId();
      const fixedGamingId = generateUniqueFixedGamingId();
      const rawUser = String(raw?.username || cleanName.replace(/[^a-z0-9]/gi, '') || 'player')
        .toLowerCase()
        .slice(0, 14);
      const candidateUname = `${rawUser}${crypto.randomInt(10, 99)}`.slice(0, 20);
      const finalUsername =
        isValidUsername(candidateUname) && !state.usernameIndex[candidateUname]
          ? candidateUname
          : undefined;
      if (finalUsername) state.usernameIndex[finalUsername] = uid;

      const rec: ServerUserRecord = {
        uid,
        shortUserId,
        fixedRoomId,
        fixedGamingId,
        username: finalUsername,
        name: cleanName,
        email: cleanEmail || `${shortUserId.toLowerCase()}@ioisplay.gg`,
        avatarUrl: './assets/rgn-logo.jpg',
        avatarFrame: 'frame_none',
        activeness: 15,
        claimedActivenessChests: [],
        completedTaskIds: [],
        ownedRingIds: [],
        ownedFrameIds: ['frame_none'],
        ownedSkinIds: [],
        approvalStatus: 'pending',
        giftWall: {
          sentCount: 0,
          receivedCount: 0,
          totalCoinsGifted: 0,
          totalCharmsFromGifts: 0,
          giftsReceivedCounts: {},
          giftsSentCounts: {},
        },
        freeFireUid: typeof raw?.freeFireUid === 'string' ? raw.freeFireUid.slice(0, 32) : undefined,
        pubgBgmiId: typeof raw?.pubgBgmiId === 'string' ? raw.pubgBgmiId.slice(0, 32) : undefined,
        wePlayId: typeof raw?.wePlayId === 'string' ? raw.wePlayId.slice(0, 32) : undefined,
        role: 'user',
        tier: 'Bronze',
        kycStatus: 'pending',
        coinsBalance: 50,
        xp: 0,
        level: 1,
        charmPoints: 0,
        gamesPlayed: 0,
        gamesWon: 0,
        winStreak: 0,
        joinedDate: new Date().toISOString().slice(0, 10),
        lastActiveAt: new Date().toISOString(),
        lastModuleUsed: 'google_forms_import',
        totalActionsCount: 1,
      };
      state.users[uid] = rec;
      state.shortIdIndex[shortUserId] = uid;
      state.fixedRoomIndex[fixedRoomId] = uid;
      state.fixedGamingIndex[fixedGamingId] = uid;
      ensureUserVault(uid);
      importedCount++;
    }

    if (importedCount > 0) {
      saveState(state);
      latestBroadcastWs?.({ type: 'players:update', payload: { importedCount } });
    }
    return res.json({ importedCount, skippedCount });
  });

  // 12e. Public External Registration & Health Bridge (for rainaksh.github.io/games & live portals)
  registerExternalBridgeRoutes(app, {
    getUsersMap: () => state.users,
    getShortIdIndex: () => state.shortIdIndex,
    getFixedRoomIndex: () => state.fixedRoomIndex,
    getFixedGamingIndex: () => state.fixedGamingIndex,
    getUsernameIndex: () => state.usernameIndex,
    getUserPasswords: () => state.userPasswords,
    generateUniqueShortId,
    generateUniqueFixedRoomId,
    generateUniqueFixedGamingId,
    isValidUsername,
    isValidShortId,
    isCodeGloballyTaken,
    makeSvgAvatar,
    hashPasscodeScrypt,
    ensureUserVault,
    recordCoinsLedger,
    pushUserNotification,
    appendActivity,
    toPublicUserRecord,
    saveState: () => saveState(state),
    broadcastWs: (msg) => latestBroadcastWs?.(msg),
    rateLimiter: bridgeRateLimiter,
  });

  // 12f. Safe Google Forms Short-URL Resolver (strictly allowlisted to forms.gle & docs.google.com)
  app.post('/api/workspace/resolve-form-url', async (req, res) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl) {
      return res.status(400).json({ error: 'Please provide a Google Form URL.' });
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    } catch {
      return res.status(400).json({ error: 'Invalid URL format.' });
    }
    if (
      parsed.protocol !== 'https:' ||
      (parsed.hostname !== 'forms.gle' && parsed.hostname !== 'docs.google.com')
    ) {
      return res.status(400).json({
        error: 'Only official https://forms.gle/... or https://docs.google.com/forms/... URLs can be resolved.',
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    try {
      const response = await fetch(parsed.toString(), {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'ioisplay-workspace-resolver/1.0' },
      });
      const resolvedUrl = response.url || parsed.toString();
      let formIdMatch = resolvedUrl.match(/\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]{12,})/);
      if (!formIdMatch) {
        const html = await response.text().catch(() => '');
        const bodyMatch = html.match(/https:\/\/docs\.google\.com\/forms\/d\/(?:e\/)?([a-zA-Z0-9_-]{12,})/);
        if (bodyMatch) formIdMatch = bodyMatch;
      }
      const formId = formIdMatch?.[1] || null;
      return res.json({
        ok: Boolean(formId),
        resolvedUrl,
        formId,
        isPublishedResponseUrl: resolvedUrl.includes('/forms/d/e/'),
      });
    } catch {
      return res.status(502).json({
        error: 'Could not reach forms.gle from the server right now. Paste the full docs.google.com/forms/d/{FORM_ID}/edit ID directly.',
      });
    } finally {
      clearTimeout(timeout);
    }
  });

  // Explicitly forbid user deletion (Zero-deletion / Zero-loss invariant)
  app.delete('/api/admin/users/:uid', (_req, res) => {
    return res.status(403).json({
      error: 'Zero-deletion policy enforced: player accounts, rejected records, and vault logs cannot be deleted.',
    });
  });

  // 12g. 7-Photo Home Slider & Contact Us Portal Routes
  registerIoisPortalRoutes(app, {
    getSiteConfig: () => state.siteConfig,
    setSiteConfig: (next) => {
      state.siteConfig = next;
    },
    getContactMessages: () => state.contactMessages,
    setContactMessages: (next) => {
      state.contactMessages = next;
    },
    verifyAdminToken,
    saveState: () => saveState(state),
    broadcastWs: (msg) => latestBroadcastWs?.(msg),
    authRateLimiter,
  });

  // 12h. Kaun Banega IOIS Champion (Live KBC GK + Math Test) Routes
  registerKbcRoutes(app);

  // 12i. Voice Room Directory & Live Party Stage State
  type VoiceRoomCategory =
    | 'Party Chat'
    | 'KTV Music'
    | 'Gaming Squad'
    | 'PK & Gifts'
    | 'Draw & Guess';
  type VoiceRoomTheme = 'sky' | 'sunset' | 'emerald' | 'midnight';

  interface LiveRoomSeat {
    seatNumber: number;
    userId: string;
    shortUserId: string;
    username?: string;
    occupantName: string;
    avatarUrl?: string;
    avatarFrame?: string;
    micMuted: boolean;
    speaking?: boolean;
    isHost?: boolean;
    membershipTier?: 'FREE' | 'VIP' | 'PREMIUM';
    ringName?: string;
    level?: number;
    charmPoints?: number;
  }

  interface RoomChatMsg {
    id: string;
    sender: string;
    shortUserId?: string;
    text: string;
    timestamp: string;
    kind?: 'chat' | 'system' | 'gift';
  }

  interface VoiceRoomBucket {
    roomId: string;
    title: string;
    category: VoiceRoomCategory;
    announcement: string;
    hostUid: string;
    hostName: string;
    theme: VoiceRoomTheme;
    lockedSeats: number[];
    isOfficial?: boolean;
    seats: Record<number, LiveRoomSeat>;
    chatMessages: RoomChatMsg[];
  }

  const VALID_VOICE_CATEGORIES = new Set<VoiceRoomCategory>([
    'Party Chat',
    'KTV Music',
    'Gaming Squad',
    'PK & Gifts',
    'Draw & Guess',
  ]);
  const VALID_VOICE_THEMES = new Set<VoiceRoomTheme>(['sky', 'sunset', 'emerald', 'midnight']);

  const DEFAULT_VOICE_ROOMS: Array<{
    roomId: string;
    title: string;
    category: VoiceRoomCategory;
    announcement: string;
    theme: VoiceRoomTheme;
  }> = [
    {
      roomId: 'GLOBAL',
      title: 'Global Party Lounge',
      category: 'Party Chat',
      announcement: 'Welcome to the Global WePlay Party Room! Hop on any open mic seat (0–8) or send gifts.',
      theme: 'sky',
    },
    {
      roomId: 'KTV01',
      title: 'KTV Music & Singing Party',
      category: 'KTV Music',
      announcement: 'Search songs in the Music tab, take a party mic, and enjoy live DJ vibes!',
      theme: 'sunset',
    },
    {
      roomId: 'GAME01',
      title: 'Arena & Squad Voice Lobby',
      category: 'Gaming Squad',
      announcement: 'Team up for Ludo, Connect-4, and IOIS Champion KBC matches right here.',
      theme: 'emerald',
    },
    {
      roomId: 'DRAW01',
      title: 'Draw & Guess Stage',
      category: 'Draw & Guess',
      announcement: 'Pick a prompt word, sketch live on the shared board, and guess in room chat!',
      theme: 'midnight',
    },
  ];

  const voiceRooms = new Map<string, VoiceRoomBucket>();

  function getOrCreateVoiceRoom(
    rawRoomId?: unknown,
    defaults?: Partial<{
      title: string;
      category: VoiceRoomCategory;
      announcement: string;
      hostUid: string;
      hostName: string;
      theme: VoiceRoomTheme;
    }>
  ): VoiceRoomBucket {
    const cleanRoomId =
      typeof rawRoomId === 'string' && /^[A-Z0-9]{2,12}$/.test(rawRoomId.trim().toUpperCase())
        ? rawRoomId.trim().toUpperCase()
        : 'GLOBAL';
    let bucket = voiceRooms.get(cleanRoomId);
    if (!bucket) {
      const preset = DEFAULT_VOICE_ROOMS.find((d) => d.roomId === cleanRoomId);
      const ownerRec = defaults?.hostUid ? state.users[defaults.hostUid] : undefined;
      bucket = {
        roomId: cleanRoomId,
        title:
          defaults?.title?.trim().slice(0, 60) ||
          preset?.title ||
          (ownerRec ? `${ownerRec.name}'s Voice Party` : `Voice Room ${cleanRoomId}`),
        category:
          defaults?.category && VALID_VOICE_CATEGORIES.has(defaults.category)
            ? defaults.category
            : preset?.category || 'Party Chat',
        announcement:
          defaults?.announcement?.trim().slice(0, 180) ||
          preset?.announcement ||
          `Welcome to Room ${cleanRoomId}! Claim a mic seat (0–8), send reactions, or jam together.`,
        hostUid: defaults?.hostUid || ownerRec?.uid || 'system',
        hostName: defaults?.hostName || ownerRec?.name || 'IOIS Host',
        theme:
          defaults?.theme && VALID_VOICE_THEMES.has(defaults.theme)
            ? defaults.theme
            : preset?.theme || 'sky',
        lockedSeats: [],
        isOfficial: Boolean(preset),
        seats: {},
        chatMessages: [
          {
            id: `ws_welcome_${cleanRoomId}`,
            sender: 'Party Host',
            text:
              preset?.announcement ||
              `Welcome to Voice Room ${cleanRoomId}! Tap any open mic seat to join on stage.`,
            timestamp: new Date().toISOString(),
            kind: 'system',
          },
        ],
      };
      voiceRooms.set(cleanRoomId, bucket);
    }
    return bucket;
  }

  for (const preset of DEFAULT_VOICE_ROOMS) {
    getOrCreateVoiceRoom(preset.roomId);
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  const clientMeta = new WeakMap<
    WebSocket,
    { userId?: string; verifiedUid?: string | null; seatNumber?: number; voiceRoomId?: string }
  >();

  function countListenersInRoom(roomId: string): number {
    let count = 0;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        const meta = clientMeta.get(client);
        if ((meta?.voiceRoomId || 'GLOBAL') === roomId) {
          count += 1;
        }
      }
    }
    return count;
  }

  function getVoiceRoomSummaries() {
    return Array.from(voiceRooms.values())
      .map((b) => ({
        roomId: b.roomId,
        title: b.title,
        category: b.category,
        announcement: b.announcement,
        hostUid: b.hostUid,
        hostName: b.hostName,
        theme: b.theme,
        occupiedSeats: Object.keys(b.seats).length,
        maxSeats: 9,
        listenerCount: countListenersInRoom(b.roomId),
        lockedSeats: [...b.lockedSeats],
        isOfficial: Boolean(b.isOfficial),
      }))
      .sort((a, b) => {
        if (b.occupiedSeats !== a.occupiedSeats) return b.occupiedSeats - a.occupiedSeats;
        if (b.listenerCount !== a.listenerCount) return b.listenerCount - a.listenerCount;
        if (a.roomId === 'GLOBAL') return -1;
        if (b.roomId === 'GLOBAL') return 1;
        return a.title.localeCompare(b.title);
      });
  }

  function broadcastWs(message: { type: string; payload: unknown }) {
    const encoded = JSON.stringify(message);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(encoded);
      }
    }
  }
  latestBroadcastWs = broadcastWs;

  function broadcastRoomSnapshot(targetRoomId = 'GLOBAL') {
    const bucket = getOrCreateVoiceRoom(targetRoomId);
    const listenerCount = countListenersInRoom(bucket.roomId);
    broadcastWs({
      type: 'room:state',
      payload: {
        roomId: bucket.roomId,
        title: bucket.title,
        category: bucket.category,
        announcement: bucket.announcement,
        hostUid: bucket.hostUid,
        hostName: bucket.hostName,
        theme: bucket.theme,
        lockedSeats: [...bucket.lockedSeats],
        listenerCount,
        seats: Object.values(bucket.seats),
        chatMessages: bucket.chatMessages.slice(-40),
        onlineUsers: wss.clients.size,
        leaderboard: Object.values(state.arenaLeaderboard)
          .sort((a, b) => b.score - a.score)
          .slice(0, 15),
        gameRooms: getRoomSummaries(),
      },
    });
  }

  function broadcastVoiceRoomList() {
    broadcastWs({
      type: 'room:list',
      payload: { rooms: getVoiceRoomSummaries() },
    });
  }

  app.get('/api/voice-rooms', (_req, res) => {
    return res.json({ rooms: getVoiceRoomSummaries() });
  });

  app.post('/api/voice-rooms', (req, res) => {
    const actorUid = extractPlayerUid(req);
    const body = (req.body || {}) as Record<string, unknown>;
    if (!actorUid || !state.users[actorUid]) {
      return res.status(401).json({ error: 'Please sign in to create or host a Voice Room.' });
    }
    const actor = state.users[actorUid];
    const requestedRoomId =
      typeof body.roomId === 'string' && /^[A-Z0-9]{2,12}$/.test(body.roomId.trim().toUpperCase())
        ? body.roomId.trim().toUpperCase()
        : actor.fixedRoomId || `RM${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const cleanCategory = VALID_VOICE_CATEGORIES.has(body.category as VoiceRoomCategory)
      ? (body.category as VoiceRoomCategory)
      : 'Party Chat';
    const cleanTheme = VALID_VOICE_THEMES.has(body.theme as VoiceRoomTheme)
      ? (body.theme as VoiceRoomTheme)
      : 'sky';

    const bucket = getOrCreateVoiceRoom(requestedRoomId, {
      title: typeof body.title === 'string' ? body.title : `${actor.name}'s Voice Party`,
      category: cleanCategory,
      announcement: typeof body.announcement === 'string' ? body.announcement : undefined,
      hostUid: actor.uid,
      hostName: actor.name,
      theme: cleanTheme,
    });

    if (bucket.hostUid === 'system' || bucket.hostUid === actor.uid || actor.role === 'admin') {
      if (typeof body.title === 'string' && body.title.trim()) {
        bucket.title = body.title.trim().slice(0, 60);
      }
      bucket.category = cleanCategory;
      if (typeof body.announcement === 'string' && body.announcement.trim()) {
        bucket.announcement = body.announcement.trim().slice(0, 180);
      }
      bucket.theme = cleanTheme;
      if (bucket.hostUid === 'system') {
        bucket.hostUid = actor.uid;
        bucket.hostName = actor.name;
      }
    }

    broadcastRoomSnapshot(bucket.roomId);
    broadcastVoiceRoomList();

    return res.json({
      ok: true,
      room: getVoiceRoomSummaries().find((r) => r.roomId === bucket.roomId),
      rooms: getVoiceRoomSummaries(),
    });
  });

  // Frontend Vite / Static Integration
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '30d',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  function resolveWsVerifiedUid(
    meta: { userId?: string; verifiedUid?: string | null; seatNumber?: number; voiceRoomId?: string },
    payloadToken?: unknown
  ): string | null {
    if (meta.verifiedUid) return meta.verifiedUid;
    if (typeof payloadToken === 'string' && payloadToken.trim()) {
      const uid = verifyPlayerToken(`Bearer ${payloadToken.trim()}`);
      if (uid) {
        meta.verifiedUid = uid;
        return uid;
      }
    }
    return null;
  }

  function isWsActorAuthorized(
    meta: { userId?: string; verifiedUid?: string | null; seatNumber?: number; voiceRoomId?: string },
    actorUid: string,
    payloadToken?: unknown
  ): boolean {
    const cleanActor = actorUid.trim();
    if (!cleanActor) return false;
    const verified = resolveWsVerifiedUid(meta, payloadToken);
    if (verified && verified !== cleanActor) return false;
    if (state.users[cleanActor] && verified !== cleanActor) return false;
    return true;
  }

  function canModerateVoiceRoom(bucket: VoiceRoomBucket, uid: string): boolean {
    const rec = state.users[uid];
    if (!rec) return false;
    if (rec.role === 'admin') return true;
    if (bucket.hostUid === uid) return true;
    if (rec.fixedRoomId && rec.fixedRoomId.toUpperCase() === bucket.roomId) return true;
    return false;
  }

  wss.on('connection', (ws, request) => {
    const upgradeReq = request as http.IncomingMessage & { verifiedPlayerUid?: string | null };
    const initialVerifiedUid =
      upgradeReq?.verifiedPlayerUid ??
      (() => {
        const cookieToken = parseCookies(request?.headers?.cookie)[PLAYER_COOKIE_NAME];
        return cookieToken ? verifyPlayerToken(`Bearer ${cookieToken}`) : null;
      })();

    clientMeta.set(ws, { voiceRoomId: 'GLOBAL', verifiedUid: initialVerifiedUid });
    ws.send(JSON.stringify({ type: 'site:config', payload: state.siteConfig }));
    broadcastRoomSnapshot('GLOBAL');

    ws.on('message', (rawBuf) => {
      try {
        const msg = JSON.parse(rawBuf.toString()) as { type: string; payload?: Record<string, unknown> };
        const p = msg.payload || {};
        const meta = clientMeta.get(ws) || { voiceRoomId: 'GLOBAL', verifiedUid: initialVerifiedUid };

        if (msg.type === 'user:online') {
          const uid = String(p.userId || '').trim();
          if (uid && isWsActorAuthorized(meta, uid, p.token)) {
            if (meta.userId !== uid) {
              if (meta.userId) {
                const prevCount = Math.max(0, (onlineSocketCounts.get(meta.userId) || 1) - 1);
                if (prevCount === 0) {
                  onlineSocketCounts.delete(meta.userId);
                  onlineUidSet.delete(meta.userId);
                  broadcastWs({ type: 'players:update', payload: { uid: meta.userId, online: false } });
                } else {
                  onlineSocketCounts.set(meta.userId, prevCount);
                }
              }
              meta.userId = uid;
              clientMeta.set(ws, meta);
              const nextCount = (onlineSocketCounts.get(uid) || 0) + 1;
              onlineSocketCounts.set(uid, nextCount);
              onlineUidSet.add(uid);
              if (nextCount === 1) {
                broadcastWs({ type: 'players:update', payload: { uid, online: true } });
              }
            }
          }
        } else if (msg.type === 'user:offline') {
          if (meta.userId) {
            const nextCount = Math.max(0, (onlineSocketCounts.get(meta.userId) || 1) - 1);
            if (nextCount === 0) {
              onlineSocketCounts.delete(meta.userId);
              onlineUidSet.delete(meta.userId);
              broadcastWs({ type: 'players:update', payload: { uid: meta.userId, online: false } });
            } else {
              onlineSocketCounts.set(meta.userId, nextCount);
            }
            meta.userId = undefined;
          }
          meta.verifiedUid = null;
          clientMeta.set(ws, meta);
        } else if (msg.type === 'room:join') {
          const prevRoomId = meta.voiceRoomId || 'GLOBAL';
          const nextBucket = getOrCreateVoiceRoom(p.roomId, {
            title: typeof p.title === 'string' ? p.title : undefined,
            category: VALID_VOICE_CATEGORIES.has(p.category as VoiceRoomCategory)
              ? (p.category as VoiceRoomCategory)
              : undefined,
            hostUid: typeof p.hostUid === 'string' ? p.hostUid : undefined,
            hostName: typeof p.hostName === 'string' ? p.hostName : undefined,
          });
          if (prevRoomId !== nextBucket.roomId && meta.seatNumber !== undefined) {
            const prevBucket = voiceRooms.get(prevRoomId);
            if (prevBucket && prevBucket.seats[meta.seatNumber]?.userId === meta.userId) {
              delete prevBucket.seats[meta.seatNumber];
              broadcastRoomSnapshot(prevRoomId);
            }
            meta.seatNumber = undefined;
          }
          meta.voiceRoomId = nextBucket.roomId;
          clientMeta.set(ws, meta);
          broadcastRoomSnapshot(nextBucket.roomId);
          broadcastVoiceRoomList();
        } else if (msg.type === 'room:seat_claim') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const seatNum = Number(p.seatNumber);
          const uid = String(p.userId || 'guest').trim();
          const isValidSeat = Number.isInteger(seatNum) && seatNum >= 0 && seatNum <= 8;
          if (isValidSeat && isWsActorAuthorized(meta, uid, p.token)) {
            if (bucket.lockedSeats.includes(seatNum) && !canModerateVoiceRoom(bucket, uid)) {
              ws.send(
                JSON.stringify({
                  type: 'room:error',
                  payload: { error: `Seat #${seatNum} is locked by the room host.` },
                })
              );
              return;
            }
            const currentOccupant = bucket.seats[seatNum];
            if (currentOccupant && currentOccupant.userId !== uid) {
              ws.send(
                JSON.stringify({
                  type: 'room:error',
                  payload: { error: `Seat #${seatNum} is occupied by ${currentOccupant.occupantName}.` },
                })
              );
              return;
            }

            if (meta.voiceRoomId && meta.voiceRoomId !== bucket.roomId && meta.seatNumber !== undefined) {
              const oldBucket = voiceRooms.get(meta.voiceRoomId);
              if (oldBucket && oldBucket.seats[meta.seatNumber]?.userId === uid) {
                delete oldBucket.seats[meta.seatNumber];
                broadcastRoomSnapshot(meta.voiceRoomId);
              }
            }
            for (const [existingSeatStr, seatRec] of Object.entries(bucket.seats)) {
              if (seatRec.userId === uid) {
                delete bucket.seats[Number(existingSeatStr)];
              }
            }
            const verifiedRec = state.users[uid];
            meta.userId = uid;
            meta.seatNumber = seatNum;
            meta.voiceRoomId = bucket.roomId;
            clientMeta.set(ws, meta);

            if (seatNum === 0 && bucket.hostUid === 'system' && verifiedRec) {
              bucket.hostUid = verifiedRec.uid;
              bucket.hostName = verifiedRec.name;
            }

            const safeAvatar =
              typeof p.avatarUrl === 'string' && isSafeHttpOrMediaUrl(p.avatarUrl, { allowRelativeAsset: true })
                ? p.avatarUrl
                : undefined;

            bucket.seats[seatNum] = {
              seatNumber: seatNum,
              userId: uid,
              shortUserId: verifiedRec?.shortUserId || String(p.shortUserId || 'RGN00PL'),
              username: verifiedRec?.username || (typeof p.username === 'string' ? p.username : undefined),
              occupantName: verifiedRec?.name || String(p.occupantName || 'Player').slice(0, 40),
              avatarUrl: verifiedRec?.avatarUrl || safeAvatar,
              avatarFrame: verifiedRec?.avatarFrame || (typeof p.avatarFrame === 'string' ? p.avatarFrame : undefined),
              micMuted: Boolean(p.micMuted),
              speaking: false,
              isHost: seatNum === 0 || bucket.hostUid === uid,
              membershipTier: verifiedRec?.membershipTier || 'FREE',
              ringName: typeof p.ringName === 'string' ? p.ringName : undefined,
              level: verifiedRec?.level ?? (typeof p.level === 'number' ? p.level : undefined),
              charmPoints: verifiedRec?.charmPoints ?? (typeof p.charmPoints === 'number' ? p.charmPoints : undefined),
            };
            broadcastRoomSnapshot(bucket.roomId);
            broadcastVoiceRoomList();
          }
        } else if (msg.type === 'room:seat_leave') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const uid = String(p.userId || meta.userId || '').trim();
          if (uid && isWsActorAuthorized(meta, uid, p.token)) {
            let removed = false;
            for (const [seatStr, seatRec] of Object.entries(bucket.seats)) {
              if (seatRec.userId === uid) {
                delete bucket.seats[Number(seatStr)];
                removed = true;
              }
            }
            if (meta.seatNumber !== undefined) {
              meta.seatNumber = undefined;
              clientMeta.set(ws, meta);
            }
            if (removed) {
              broadcastRoomSnapshot(bucket.roomId);
              broadcastVoiceRoomList();
            }
          }
        } else if (msg.type === 'room:seat_mic') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const seatNum = Number(p.seatNumber);
          const uid = String(p.userId || '').trim();
          if (
            isWsActorAuthorized(meta, uid, p.token) &&
            bucket.seats[seatNum] &&
            bucket.seats[seatNum].userId === uid
          ) {
            bucket.seats[seatNum].micMuted = Boolean(p.micMuted);
            if (bucket.seats[seatNum].micMuted) {
              bucket.seats[seatNum].speaking = false;
            }
            broadcastRoomSnapshot(bucket.roomId);
          }
        } else if (msg.type === 'room:seat_speaking') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const seatNum = Number(p.seatNumber);
          const uid = String(p.userId || '').trim();
          if (
            isWsActorAuthorized(meta, uid, p.token) &&
            bucket.seats[seatNum] &&
            bucket.seats[seatNum].userId === uid
          ) {
            const nextSpeaking = !bucket.seats[seatNum].micMuted && Boolean(p.speaking);
            if (Boolean(bucket.seats[seatNum].speaking) !== nextSpeaking) {
              bucket.seats[seatNum].speaking = nextSpeaking;
              broadcastRoomSnapshot(bucket.roomId);
            }
          }
        } else if (msg.type === 'room:lock_seat') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const seatNum = Number(p.seatNumber);
          const uid = String(p.userId || '').trim();
          if (
            Number.isInteger(seatNum) &&
            seatNum >= 0 &&
            seatNum <= 8 &&
            isWsActorAuthorized(meta, uid, p.token) &&
            canModerateVoiceRoom(bucket, uid)
          ) {
            const lock = Boolean(p.locked);
            const hasLock = bucket.lockedSeats.includes(seatNum);
            if (lock && !hasLock) {
              bucket.lockedSeats.push(seatNum);
              if (bucket.seats[seatNum] && bucket.seats[seatNum].userId !== uid) {
                delete bucket.seats[seatNum];
              }
            } else if (!lock && hasLock) {
              bucket.lockedSeats = bucket.lockedSeats.filter((n) => n !== seatNum);
            }
            broadcastRoomSnapshot(bucket.roomId);
            broadcastVoiceRoomList();
          }
        } else if (msg.type === 'room:kick_seat') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const seatNum = Number(p.seatNumber);
          const uid = String(p.userId || '').trim();
          if (
            Number.isInteger(seatNum) &&
            seatNum >= 0 &&
            seatNum <= 8 &&
            isWsActorAuthorized(meta, uid, p.token) &&
            canModerateVoiceRoom(bucket, uid) &&
            bucket.seats[seatNum]
          ) {
            const removedName = bucket.seats[seatNum].occupantName;
            delete bucket.seats[seatNum];
            bucket.chatMessages.push({
              id: `sys_${crypto.randomBytes(4).toString('hex')}`,
              sender: 'Host',
              text: `${removedName} stepped down from Mic #${seatNum}.`,
              timestamp: new Date().toISOString(),
              kind: 'system',
            });
            broadcastRoomSnapshot(bucket.roomId);
            broadcastVoiceRoomList();
          }
        } else if (msg.type === 'room:update_meta') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const uid = String(p.userId || '').trim();
          if (isWsActorAuthorized(meta, uid, p.token) && canModerateVoiceRoom(bucket, uid)) {
            if (typeof p.title === 'string' && p.title.trim()) {
              bucket.title = p.title.trim().slice(0, 60);
            }
            if (typeof p.announcement === 'string' && p.announcement.trim()) {
              bucket.announcement = p.announcement.trim().slice(0, 180);
            }
            if (VALID_VOICE_CATEGORIES.has(p.category as VoiceRoomCategory)) {
              bucket.category = p.category as VoiceRoomCategory;
            }
            if (VALID_VOICE_THEMES.has(p.theme as VoiceRoomTheme)) {
              bucket.theme = p.theme as VoiceRoomTheme;
            }
            broadcastRoomSnapshot(bucket.roomId);
            broadcastVoiceRoomList();
          }
        } else if (msg.type === 'room:gift_event') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const uid = String(p.fromUid || meta.userId || '').trim();
          if (uid && isWsActorAuthorized(meta, uid, p.token)) {
            const fromRec = state.users[uid];
            const fromName = fromRec?.name || String(p.fromName || 'Player').slice(0, 40);
            const toName = String(p.toName || 'Room Stage').slice(0, 40);
            const giftName = String(p.giftName || 'Gift').slice(0, 32);
            const giftIcon = String(p.giftIcon || '🎁').slice(0, 8);
            const comboCount = Math.max(1, Math.min(99, Number(p.comboCount || 1)));
            const costCoins = Math.max(0, Number(p.costCoins || 0));

            const giftEvent = {
              id: `gf_${crypto.randomBytes(5).toString('hex')}`,
              roomId: bucket.roomId,
              fromUid: uid,
              fromName,
              toUid: typeof p.toUid === 'string' ? p.toUid : undefined,
              toName,
              giftId: String(p.giftId || 'gift'),
              giftName,
              giftIcon,
              costCoins,
              comboCount,
              timestamp: new Date().toISOString(),
            };
            bucket.chatMessages.push({
              id: `chat_${crypto.randomBytes(5).toString('hex')}`,
              sender: fromName,
              shortUserId: fromRec?.shortUserId,
              text: `sent ${giftIcon} ${giftName}${comboCount > 1 ? ` ×${comboCount}` : ''} to ${toName}!`,
              timestamp: new Date().toISOString(),
              kind: 'gift',
            });
            if (bucket.chatMessages.length > 40) {
              bucket.chatMessages = bucket.chatMessages.slice(-40);
            }
            broadcastWs({ type: 'room:gift_event', payload: giftEvent });
            broadcastRoomSnapshot(bucket.roomId);
          }
        } else if (msg.type === 'room:chat') {
          const bucket = getOrCreateVoiceRoom(p.roomId || meta.voiceRoomId);
          const text = String(p.text || '').trim().slice(0, 280);
          if (text) {
            bucket.chatMessages.push({
              id: `chat_${crypto.randomBytes(5).toString('hex')}`,
              sender: String(p.sender || 'Player').slice(0, 40),
              shortUserId: typeof p.shortUserId === 'string' ? p.shortUserId : undefined,
              text,
              timestamp: new Date().toISOString(),
              kind: 'chat',
            });
            if (bucket.chatMessages.length > 40) {
              bucket.chatMessages = bucket.chatMessages.slice(-40);
            }
            broadcastRoomSnapshot(bucket.roomId);
          }
        } else if (msg.type === 'arena:chat') {
          const text = String(p.text || '').trim().slice(0, 260);
          if (text) {
            const entry: ServerSquadChatMessage = {
              id: `sqc_${crypto.randomBytes(5).toString('hex')}`,
              userId: String(p.userId || 'guest'),
              shortUserId: typeof p.shortUserId === 'string' ? p.shortUserId : undefined,
              sender: String(p.sender || 'Player').slice(0, 40),
              gameTag: String(p.gameTag || 'Squad Finder').slice(0, 24),
              text,
              timestamp: new Date().toISOString(),
            };
            state.squadChat = [...state.squadChat, entry].slice(-80);
            saveState(state);
            broadcastWs({ type: 'arena:chat', payload: entry });
          }
        } else if (
          msg.type === 'stage:emote' ||
          msg.type === 'stage:pose' ||
          msg.type === 'stage:mood' ||
          msg.type === 'sketch:stroke' ||
          msg.type === 'sketch:clear'
        ) {
          const targetRoom = typeof p.roomId === 'string' ? p.roomId.trim().toUpperCase() : undefined;
          const encoded = JSON.stringify({ type: msg.type, payload: p });
          for (const client of wss.clients) {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              if (targetRoom) {
                const cMeta = clientMeta.get(client);
                if ((cMeta?.voiceRoomId || 'GLOBAL') !== targetRoom) continue;
              }
              client.send(encoded);
            }
          }
        } else if (msg.type === 'arena:score') {
          const uid = String(p.userId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
          const points = Math.min(2500, Math.max(0, Number(p.points || 0)));
          const reactionMs = typeof p.reactionMs === 'number' ? p.reactionMs : undefined;
          if (uid && Number.isFinite(points) && points >= 0 && isWsActorAuthorized(meta, uid, p.token)) {
            const existing = state.arenaLeaderboard[uid] || {
              userId: uid,
              shortUserId: state.users[uid]?.shortUserId || String(p.shortUserId || 'RGN00PL'),
              username: state.users[uid]?.username || (typeof p.username === 'string' ? p.username : undefined),
              userName: state.users[uid]?.name || String(p.userName || 'Player').slice(0, 40),
              score: 0,
              gamesPlayed: 0,
              gamesWon: state.users[uid]?.gamesWon || 0,
              level: state.users[uid]?.level || 1,
              charmPoints: state.users[uid]?.charmPoints || 0,
              lastPlayedAt: new Date().toISOString(),
            };
            existing.score += Math.round(points);
            existing.gamesPlayed += 1;
            existing.level = state.users[uid]?.level || existing.level;
            existing.charmPoints = state.users[uid]?.charmPoints || existing.charmPoints;
            existing.lastPlayedAt = new Date().toISOString();
            if (reactionMs && (!existing.bestReactionMs || reactionMs < existing.bestReactionMs)) {
              existing.bestReactionMs = Math.round(reactionMs);
            }
            state.arenaLeaderboard[uid] = existing;
            appendActivity({
              userId: uid,
              shortUserId: existing.shortUserId,
              username: existing.username,
              userName: existing.userName,
              module: 'gaming_arena',
              action: String(p.gameMode || 'Arena Match'),
              details: `Scored +${Math.round(points)} pts (Total: ${existing.score})`,
            });
            broadcastRoomSnapshot();
          }
        } else if (msg.type === 'game:create') {
          const actorUid = String(p.userId || 'guest').trim();
          if (!isWsActorAuthorized(meta, actorUid, p.token)) return;
          const rawType = String(p.gameType || 'connect4').toLowerCase();
          const gameType: 'connect4' | 'ludo' | 'tictactoe' =
            rawType === 'ludo' ? 'ludo' : rawType === 'tictactoe' ? 'tictactoe' : 'connect4';
          const room = createGameRoomRecord({
            actorUid,
            shortUserId: typeof p.shortUserId === 'string' ? p.shortUserId : undefined,
            userName: typeof p.userName === 'string' ? p.userName : undefined,
            gameType,
            withBot: Boolean(p.withBot),
            botCount: Number(p.botCount),
            roomId: typeof p.roomId === 'string' ? p.roomId : undefined,
          });
          broadcastGameRoom(room);
        } else if (msg.type === 'game:join') {
          const roomId = String(p.roomId || '').trim().toUpperCase();
          const room = gameRooms.get(roomId);
          if (!room) {
            ws.send(JSON.stringify({ type: 'game:error', payload: { error: `Room ${roomId} not found.` } }));
            return;
          }
          const uid = String(p.userId || 'guest').trim();
          if (!isWsActorAuthorized(meta, uid, p.token)) {
            ws.send(JSON.stringify({ type: 'game:error', payload: { error: 'Unauthorized player session for game join.' } }));
            return;
          }
          const joined = joinGameRoomRecord(
            room,
            uid,
            typeof p.shortUserId === 'string' ? p.shortUserId : undefined,
            typeof p.userName === 'string' ? p.userName : undefined
          );
          if (!joined.ok) {
            ws.send(JSON.stringify({ type: 'game:error', payload: { error: joined.error } }));
            return;
          }
          broadcastGameRoom(joined.room);
        } else if (msg.type === 'game:move') {
          const roomId = String(p.roomId || '').trim().toUpperCase();
          const room = gameRooms.get(roomId);
          if (!room || room.gameType !== 'connect4') return;
          const uid = String(p.userId || '').trim();
          if (!isWsActorAuthorized(meta, uid, p.token)) return;
          if (playConnect4MoveOnRoom(room, uid, Number(p.col))) {
            broadcastGameRoom(room);
          }
        } else if (msg.type === 'game:ttt_move') {
          const roomId = String(p.roomId || '').trim().toUpperCase();
          const room = gameRooms.get(roomId);
          if (!room || room.gameType !== 'tictactoe') return;
          const uid = String(p.userId || '').trim();
          if (!isWsActorAuthorized(meta, uid, p.token)) return;
          if (playTicTacToeMoveOnRoom(room, uid, Number(p.index))) {
            broadcastGameRoom(room);
          }
        } else if (msg.type === 'game:ludo_roll') {
          const roomId = String(p.roomId || '').trim().toUpperCase();
          const room = gameRooms.get(roomId);
          if (!room || room.gameType !== 'ludo') return;
          const uid = String(p.userId || '').trim();
          if (!isWsActorAuthorized(meta, uid, p.token)) return;
          if (playLudoRollOnRoom(room, uid)) {
            broadcastGameRoom(room);
          }
        } else if (msg.type === 'game:rematch') {
          const roomId = String(p.roomId || '').trim().toUpperCase();
          const room = gameRooms.get(roomId);
          if (!room) return;
          const actorUid = String(p.userId || meta.userId || '').trim();
          if (actorUid && !isWsActorAuthorized(meta, actorUid, p.token)) return;
          if (actorUid && !room.players.some((pl) => pl.userId === actorUid)) return;
          resetGameRoomForRematch(room);
          broadcastGameRoom(room);
        }
      } catch {
        // Ignore malformed WS payloads
      }
    });

    ws.on('close', () => {
      const meta = clientMeta.get(ws);
      let roomChanged = false;
      if (meta?.userId) {
        const nextCount = Math.max(0, (onlineSocketCounts.get(meta.userId) || 1) - 1);
        if (nextCount === 0) {
          onlineSocketCounts.delete(meta.userId);
          onlineUidSet.delete(meta.userId);
          broadcastWs({ type: 'players:update', payload: { uid: meta.userId, online: false } });
        } else {
          onlineSocketCounts.set(meta.userId, nextCount);
        }
      }
      const rId = meta?.voiceRoomId || 'GLOBAL';
      const bucket = voiceRooms.get(rId);
      if (bucket && meta?.seatNumber !== undefined && bucket.seats[meta.seatNumber]?.userId === meta.userId) {
        delete bucket.seats[meta.seatNumber];
        roomChanged = true;
      }
      if (roomChanged) {
        broadcastRoomSnapshot(rId);
      }
      broadcastVoiceRoomList();
    });
  });

  httpServer.on('upgrade', (request, socket, head) => {
    if (request.url?.startsWith('/ws')) {
      const cookieToken = parseCookies(request.headers.cookie)[PLAYER_COOKIE_NAME];
      (request as http.IncomingMessage & { verifiedPlayerUid?: string | null }).verifiedPlayerUid =
        cookieToken ? verifyPlayerToken(`Bearer ${cookieToken}`) : null;
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ioisplay server running on http://0.0.0.0:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
