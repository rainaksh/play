import type express from 'express';
import crypto from 'crypto';
import type { ServerUserRecord } from '../server';
import { isOriginAllowedForBridge } from './security';

export interface ExternalBridgeDeps {
  getUsersMap: () => Record<string, ServerUserRecord>;
  getShortIdIndex: () => Record<string, string>;
  getFixedRoomIndex: () => Record<string, string>;
  getFixedGamingIndex: () => Record<string, string>;
  getUsernameIndex: () => Record<string, string>;
  getUserPasswords: () => Record<string, { salt: string; hash: string }>;
  generateUniqueShortId: (fullName?: string) => string;
  generateUniqueFixedRoomId: () => string;
  generateUniqueFixedGamingId: () => string;
  isValidUsername: (raw: string) => boolean;
  isValidShortId: (raw: string) => boolean;
  isCodeGloballyTaken: (rawCode: string, excludeUid?: string) => boolean;
  makeSvgAvatar: (initials: string, bgHex: string, accentHex: string) => string;
  hashPasscodeScrypt: (passcode: string) => { salt: string; hash: string };
  ensureUserVault: (uid: string) => unknown;
  recordCoinsLedger: (
    uid: string,
    entry: {
      kind: 'credit' | 'claim' | 'buy' | 'spend' | 'combo_refund';
      amountCoins: number;
      balanceAfter: number;
      source: string;
      details: string;
      itemId?: string;
    }
  ) => void;
  pushUserNotification: (
    uid: string,
    notif: { title: string; message: string; type: 'game' | 'social' | 'reward' | 'security' | 'campaign' }
  ) => unknown;
  appendActivity: (entry: {
    userId: string;
    shortUserId: string;
    username?: string;
    userName: string;
    module: string;
    action: string;
    details: string;
  }) => unknown;
  toPublicUserRecord: (rec: ServerUserRecord) => ServerUserRecord;
  saveState: () => void;
  broadcastWs: ((message: { type: string; payload: unknown }) => void) | null;
  rateLimiter: express.RequestHandler;
}

export function registerExternalBridgeRoutes(
  app: express.Express,
  deps: ExternalBridgeDeps
) {
  // Public CORS & Bridge Health Check (used by GitHub Pages client & Admin Bridge Diagnostics)
  app.get('/api/external/health', (req, res) => {
    const reqOrigin = typeof req.headers.origin === 'string' ? req.headers.origin : null;
    return res.json({
      ok: true,
      service: 'ioisplay-github-bridge',
      corsOriginAllowed: reqOrigin ? isOriginAllowedForBridge(reqOrigin) : true,
      allowlistedOrigin: 'https://rainaksh.github.io',
      registeredPlayersCount: Object.keys(deps.getUsersMap()).length,
      timestamp: new Date().toISOString(),
    });
  });

  // Public External Registration Bridge (for https://rainaksh.github.io/games)
  app.post('/api/external/register', deps.rateLimiter, (req, res) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const cleanName = String(body.name || body.fullName || '').trim().slice(0, 100);
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 120);
    const rawUsername = String(body.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20);
    const rawPassword = typeof body.password === 'string' ? body.password : '';
    const sourceUrl = String(body.sourceUrl || body.source || 'rainaksh.github.io/games')
      .trim()
      .slice(0, 160);

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Valid player name (min 2 chars) is required.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Valid email address is required.' });
    }
    if (rawPassword && rawPassword.length < 6) {
      return res.status(400).json({
        error: 'Optional initial password must be at least 6 characters when provided.',
      });
    }

    const freeFireUid =
      String(body.freeFireUid || body.ffUid || '').trim().slice(0, 32) || undefined;
    const pubgBgmiId =
      String(body.pubgBgmiId || body.bgmiId || '').trim().slice(0, 32) || undefined;
    const wePlayId = String(body.wePlayId || '').trim().slice(0, 32) || undefined;

    const usersMap = deps.getUsersMap();
    const shortIdIndex = deps.getShortIdIndex();
    const fixedRoomIndex = deps.getFixedRoomIndex();
    const fixedGamingIndex = deps.getFixedGamingIndex();
    const usernameIndex = deps.getUsernameIndex();
    const userPasswords = deps.getUserPasswords();

    const existing = Object.values(usersMap).find(
      (u) => u.email.toLowerCase() === cleanEmail
    );

    if (existing) {
      // Idempotent sync: refresh activity timestamp & bind missing UIDs without overwriting coins/approval
      existing.lastActiveAt = new Date().toISOString();
      if (freeFireUid && !existing.freeFireUid) existing.freeFireUid = freeFireUid;
      if (pubgBgmiId && !existing.pubgBgmiId) existing.pubgBgmiId = pubgBgmiId;
      if (wePlayId && !existing.wePlayId) existing.wePlayId = wePlayId;
      if (rawPassword.length >= 6 && !userPasswords[existing.uid]) {
        userPasswords[existing.uid] = deps.hashPasscodeScrypt(rawPassword);
      }
      deps.saveState();
      deps.broadcastWs?.({ type: 'players:update', payload: { uid: existing.uid } });
      return res.json({
        ok: true,
        existing: true,
        user: deps.toPublicUserRecord(existing),
      });
    }

    const uid = `usr_ext_${crypto.randomBytes(6).toString('hex')}`;
    const shortUserId = deps.generateUniqueShortId(cleanName);
    const fixedRoomId = deps.generateUniqueFixedRoomId();
    const fixedGamingId = deps.generateUniqueFixedGamingId();

    let finalUsername: string | undefined;
    if (rawUsername) {
      if (!deps.isValidUsername(rawUsername)) {
        return res.status(400).json({
          error: 'Username must be 3-20 non-reserved lowercase alphanumeric characters.',
        });
      }
      if (usernameIndex[rawUsername] || deps.isCodeGloballyTaken(rawUsername)) {
        return res.status(409).json({
          error: `Username @${rawUsername} is already taken by another player.`,
        });
      }
      finalUsername = rawUsername;
      usernameIndex[rawUsername] = uid;
    }

    let resolvedReferrerUid: string | undefined;
    if (typeof body.referredByCode === 'string' && body.referredByCode.trim()) {
      const code = body.referredByCode.trim().replace(/^@/, '');
      const upper = code.toUpperCase();
      const lower = code.toLowerCase();
      resolvedReferrerUid =
        (deps.isValidShortId(upper) ? shortIdIndex[upper] : undefined) ||
        (deps.isValidUsername(lower) ? usernameIndex[lower] : undefined);
    }

    const initials = cleanName
      .split(' ')
      .filter(Boolean)
      .map((p) => p.charAt(0))
      .join('');

    const rec: ServerUserRecord = {
      uid,
      shortUserId,
      fixedRoomId,
      fixedGamingId,
      username: finalUsername,
      name: cleanName,
      email: cleanEmail,
      avatarUrl: deps.makeSvgAvatar(initials || cleanName.slice(0, 2), '#059669', '#0f172a'),
      avatarFrame: 'frame_none',
      activeness: 20,
      claimedActivenessChests: [],
      completedTaskIds: [],
      ownedRingIds: [],
      ownedFrameIds: ['frame_none'],
      ownedSkinIds: [],
      approvalStatus: 'pending',
      membershipTier: 'FREE',
      giftWall: {
        sentCount: 0,
        receivedCount: 0,
        totalCoinsGifted: 0,
        totalCharmsFromGifts: 0,
        giftsReceivedCounts: {},
        giftsSentCounts: {},
      },
      bio:
        typeof body.bio === 'string' && body.bio.trim()
          ? body.bio.trim().slice(0, 200)
          : `Registered via ${sourceUrl}`,
      city:
        typeof body.city === 'string' && body.city.trim()
          ? body.city.trim().slice(0, 80)
          : 'India',
      freeFireUid,
      pubgBgmiId,
      wePlayId,
      referredBy: resolvedReferrerUid,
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
      lastModuleUsed: 'external_bridge',
      totalActionsCount: 1,
    };

    usersMap[uid] = rec;
    shortIdIndex[shortUserId] = uid;
    fixedRoomIndex[fixedRoomId] = uid;
    fixedGamingIndex[fixedGamingId] = uid;
    if (rawPassword.length >= 6) {
      userPasswords[uid] = deps.hashPasscodeScrypt(rawPassword);
    }

    deps.ensureUserVault(uid);
    deps.recordCoinsLedger(uid, {
      kind: 'credit',
      amountCoins: 50,
      balanceAfter: 50,
      source: `External Registration (${sourceUrl})`,
      details: `Auto-synced external registration -> ${shortUserId} · Room ${fixedRoomId}`,
    });
    deps.pushUserNotification(uid, {
      title: `Welcome ${cleanName}!`,
      message: `Synced from ${sourceUrl}. Assigned Fixed ID ${shortUserId} & Room ${fixedRoomId}.`,
      type: 'social',
    });
    deps.appendActivity({
      userId: uid,
      shortUserId,
      username: finalUsername,
      userName: cleanName,
      module: 'external_bridge',
      action: 'External Registration Synced',
      details: `Synced registration from ${sourceUrl} into User Details sheet`,
    });
    deps.broadcastWs?.({ type: 'players:update', payload: { uid } });

    return res.json({
      ok: true,
      existing: false,
      user: deps.toPublicUserRecord(rec),
    });
  });
}
