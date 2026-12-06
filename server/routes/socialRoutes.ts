import crypto from 'crypto';
import type express from 'express';
import { isSafeHttpOrMediaUrl } from '../security';

export interface SocialUserSnapshot {
  uid: string;
  shortUserId: string;
  username?: string;
  name: string;
  avatarUrl?: string;
  avatarFrame?: string;
  bio?: string;
  city?: string;
  email: string;
  tier: string;
  level: number;
  charmPoints: number;
  gamesPlayed: number;
  xp: number;
  familyId?: string;
  referredBy?: string;
  joinedDate: string;
  lastActiveAt: string;
}

export interface SocialNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: 'reward' | 'game' | 'social' | 'security' | 'campaign';
}

export interface SocialMomentPost {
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

export interface SocialStoryItem {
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

export interface SocialDirectChatMessage {
  id: string;
  fromUid: string;
  toUid: string;
  senderName: string;
  text: string;
  attachmentUrl?: string;
  attachmentName?: string;
  createdAt: string;
}

export interface SocialGlobalChatMessage {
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

export interface SocialGuildFamilyRecord {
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

export interface SocialCustomTournament {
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

export interface SocialSquadChatMessage {
  id: string;
  userId: string;
  shortUserId?: string;
  sender: string;
  gameTag: string;
  text: string;
  timestamp: string;
}

export interface SocialStateRef {
  users: Record<string, SocialUserSnapshot>;
  notifications: Record<string, SocialNotification[]>;
  friendships: Record<string, string[]>;
  friendRequests: Record<string, string[]>;
  friendTags: Record<string, Record<string, string>>;
  guilds: Record<string, SocialGuildFamilyRecord>;
  guildChat: Record<string, SocialGlobalChatMessage[]>;
  globalChat: SocialGlobalChatMessage[];
  moments: SocialMomentPost[];
  stories: SocialStoryItem[];
  directMessages: SocialDirectChatMessage[];
  tournaments: SocialCustomTournament[];
  squadChat: SocialSquadChatMessage[];
}

export interface SocialRoutesDeps {
  state: SocialStateRef;
  defaultAvatarSvg: string;
  saveState: () => void;
  extractPlayerUid: (req: express.Request) => string | null;
  verifyAdminToken: (authHeader?: string) => boolean;
  buildDirectoryForUser: (viewerUid: string, searchFilter?: string) => unknown[];
  pushUserNotification: (
    uid: string,
    notif: Omit<SocialNotification, 'id' | 'timestamp' | 'read'>
  ) => SocialNotification;
  appendActivity: (entry: {
    userId: string;
    shortUserId: string;
    username?: string;
    userName: string;
    module: string;
    action: string;
    details: string;
  }) => unknown;
  broadcastWs: (message: { type: string; payload: unknown }) => void;
}

function sanitizeUid(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
}

function sanitizeOptionalMediaUrl(
  raw: unknown,
  options: { allowDataAudio?: boolean; allowDocumentData?: boolean } = {}
): { valid: boolean; value?: string } {
  if (raw === undefined || raw === null || raw === '') {
    return { valid: true, value: undefined };
  }
  if (typeof raw !== 'string' || raw.length > 450_000) {
    return { valid: false };
  }
  if (
    !isSafeHttpOrMediaUrl(raw, {
      allowRelativeAsset: true,
      allowDataAudio: options.allowDataAudio,
      allowDocumentData: options.allowDocumentData,
    })
  ) {
    return { valid: false };
  }
  return { valid: true, value: raw.trim() };
}

export function registerSocialRoutes(app: express.Express, deps: SocialRoutesDeps) {
  const {
    state,
    defaultAvatarSvg,
    saveState,
    extractPlayerUid,
    verifyAdminToken,
    buildDirectoryForUser,
    pushUserNotification,
    appendActivity,
    broadcastWs,
  } = deps;

  /**
   * Enforces ownership whenever an action targets or impersonates a registered user account,
   * or when a signed-in player attempts an action under a mismatched UID.
   */
  function assertActorOwnership(
    req: express.Request,
    res: express.Response,
    targetUid: string,
    opts: { allowAdmin?: boolean; requireAuthAlways?: boolean } = {}
  ): boolean {
    const cleanTarget = sanitizeUid(targetUid);
    if (!cleanTarget) {
      res.status(400).json({ error: 'Valid player UID is required.' });
      return false;
    }
    if (opts.allowAdmin && verifyAdminToken(req.headers.authorization)) {
      return true;
    }
    const sessionUid = extractPlayerUid(req);
    if (sessionUid && sessionUid !== cleanTarget) {
      res.status(403).json({ error: 'Authenticated player session does not match target UID.' });
      return false;
    }
    if (!sessionUid && (opts.requireAuthAlways || Boolean(state.users[cleanTarget]))) {
      res.status(401).json({ error: 'Player sign-in required for this account action.' });
      return false;
    }
    return true;
  }

  // Player Directory & @username / PLAYERRKxx Search
  app.get('/api/players/directory', (req, res) => {
    const uid = String(req.query.uid || '').trim();
    const players = buildDirectoryForUser(uid);
    return res.json({ players });
  });

  app.get('/api/players/search', (req, res) => {
    const uid = String(req.query.uid || '').trim();
    const q = String(req.query.q || '').trim();
    const players = buildDirectoryForUser(uid, q);
    return res.json({ players });
  });

  // Friends (Request / Accept / Unfriend / Relationship Tag)
  app.post('/api/friends/request', (req, res) => {
    const { fromUid, targetUid } = req.body || {};
    if (!fromUid || !targetUid || fromUid === targetUid) {
      return res.status(400).json({ error: 'Valid fromUid and targetUid are required.' });
    }
    if (!assertActorOwnership(req, res, String(fromUid))) return;

    const cleanFrom = String(fromUid).trim();
    const cleanTarget = String(targetUid).trim();
    const sender = state.users[cleanFrom];
    const target = state.users[cleanTarget];
    if (!target) {
      return res.status(404).json({ error: 'Target player not found.' });
    }

    const fromFriends = state.friendships[cleanFrom] || [];
    if (fromFriends.includes(cleanTarget)) {
      return res.json({ status: 'friend' });
    }

    const myIncoming = state.friendRequests[cleanFrom] || [];
    if (myIncoming.includes(cleanTarget)) {
      state.friendRequests[cleanFrom] = myIncoming.filter((id) => id !== cleanTarget);
      state.friendships[cleanFrom] = Array.from(
        new Set([...(state.friendships[cleanFrom] || []), cleanTarget])
      );
      state.friendships[cleanTarget] = Array.from(
        new Set([...(state.friendships[cleanTarget] || []), cleanFrom])
      );
      pushUserNotification(cleanTarget, {
        title: 'Friend Request Accepted',
        message: `${sender?.name || 'A player'} accepted your friend request!`,
        type: 'social',
      });
      saveState();
      broadcastWs({ type: 'friends:update', payload: { uids: [cleanFrom, cleanTarget] } });
      return res.json({ status: 'friend' });
    }

    const targetReqs = state.friendRequests[cleanTarget] || [];
    if (!targetReqs.includes(cleanFrom)) {
      state.friendRequests[cleanTarget] = [cleanFrom, ...targetReqs];
      pushUserNotification(cleanTarget, {
        title: 'New Friend Request',
        message: `${sender?.name || 'A player'} (${sender?.shortUserId || ''}) sent you a friend request!`,
        type: 'social',
      });
      saveState();
      broadcastWs({ type: 'friends:update', payload: { uids: [cleanFrom, cleanTarget] } });
    }
    return res.json({ status: 'outgoing_request' });
  });

  app.post('/api/friends/accept', (req, res) => {
    const { uid, fromUid } = req.body || {};
    if (!uid || !fromUid) {
      return res.status(400).json({ error: 'uid and fromUid required.' });
    }
    if (!assertActorOwnership(req, res, String(uid))) return;

    const cleanUid = String(uid).trim();
    const cleanFrom = String(fromUid).trim();
    state.friendRequests[cleanUid] = (state.friendRequests[cleanUid] || []).filter(
      (id) => id !== cleanFrom
    );
    state.friendships[cleanUid] = Array.from(
      new Set([...(state.friendships[cleanUid] || []), cleanFrom])
    );
    state.friendships[cleanFrom] = Array.from(
      new Set([...(state.friendships[cleanFrom] || []), cleanUid])
    );

    const accepter = state.users[cleanUid];
    pushUserNotification(cleanFrom, {
      title: 'Friend Connected',
      message: `${accepter?.name || 'Player'} is now your friend! Start a private chat or invite them to a 3D Room.`,
      type: 'social',
    });
    saveState();
    broadcastWs({ type: 'friends:update', payload: { uids: [cleanUid, cleanFrom] } });
    return res.json({ status: 'friend' });
  });

  app.delete('/api/friends/:uid/:targetUid', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    const targetUid = String(req.params.targetUid || '').trim();
    if (!assertActorOwnership(req, res, uid)) return;

    state.friendships[uid] = (state.friendships[uid] || []).filter((id) => id !== targetUid);
    state.friendships[targetUid] = (state.friendships[targetUid] || []).filter((id) => id !== uid);
    state.friendRequests[uid] = (state.friendRequests[uid] || []).filter((id) => id !== targetUid);
    state.friendRequests[targetUid] = (state.friendRequests[targetUid] || []).filter(
      (id) => id !== uid
    );
    saveState();
    broadcastWs({ type: 'friends:update', payload: { uids: [uid, targetUid] } });
    return res.json({ status: 'removed' });
  });

  app.post('/api/friends/tag', (req, res) => {
    const { uid, targetUid, tag } = req.body || {};
    if (!uid || !targetUid) {
      return res.status(400).json({ error: 'uid and targetUid required.' });
    }
    if (!assertActorOwnership(req, res, String(uid))) return;

    const allowedTags = new Set(['CP Partner', 'Bestie', 'Squad Bro', 'Mentor', 'Guild Mate', '']);
    const cleanTag = String(tag || '').trim();
    if (!allowedTags.has(cleanTag)) {
      return res.status(400).json({ error: 'Invalid relationship tag.' });
    }
    const cleanUid = String(uid).trim();
    const cleanTarget = String(targetUid).trim();
    if (!state.friendTags[cleanUid]) state.friendTags[cleanUid] = {};
    if (!cleanTag) {
      delete state.friendTags[cleanUid][cleanTarget];
    } else {
      state.friendTags[cleanUid][cleanTarget] = cleanTag;
    }
    saveState();
    broadcastWs({ type: 'friends:update', payload: { uids: [cleanUid, cleanTarget] } });
    return res.json({ ok: true, relationshipTag: cleanTag || undefined });
  });

  // Moments & 24h Stories
  app.get('/api/moments', (req, res) => {
    const uid = String(req.query.uid || '').trim();
    const list = state.moments.map((m) => ({
      id: m.id,
      authorId: m.authorId,
      authorShortId: m.authorShortId,
      authorName: m.authorName,
      authorAvatar: m.authorAvatar,
      content: m.content,
      mood: m.mood,
      imageUrl: m.imageUrl,
      likes: m.likedByIds.length,
      likedByMe: Boolean(uid && m.likedByIds.includes(uid)),
      likedByIds: m.likedByIds,
      comments: m.comments,
      createdAt: m.createdAt,
    }));
    return res.json({ moments: list });
  });

  app.post('/api/moments', (req, res) => {
    const { authorId, authorName, authorAvatar, authorShortId, content, mood, imageUrl } =
      req.body || {};
    if (!authorId || !String(content || '').trim()) {
      return res.status(400).json({ error: 'authorId and content are required.' });
    }
    if (!assertActorOwnership(req, res, String(authorId))) return;

    const safeImg = sanitizeOptionalMediaUrl(imageUrl);
    if (!safeImg.valid) {
      return res.status(400).json({ error: 'Invalid or oversized moment image URL.' });
    }
    const safeAvatar = sanitizeOptionalMediaUrl(authorAvatar);
    const authorRec = state.users[String(authorId)];

    const post: SocialMomentPost = {
      id: `mom_${crypto.randomBytes(6).toString('hex')}`,
      authorId: String(authorId),
      authorShortId:
        authorRec?.shortUserId || (typeof authorShortId === 'string' ? authorShortId : undefined),
      authorName: authorRec?.name || String(authorName || 'Player').slice(0, 60),
      authorAvatar:
        authorRec?.avatarUrl || (safeAvatar.valid && safeAvatar.value ? safeAvatar.value : defaultAvatarSvg),
      content: String(content).trim().slice(0, 600),
      mood: String(mood || '🎮 In Arena').slice(0, 40),
      imageUrl: safeImg.value,
      likedByIds: [],
      comments: [],
      createdAt: new Date().toISOString(),
    };
    state.moments = [post, ...state.moments].slice(0, 150);
    appendActivity({
      userId: post.authorId,
      shortUserId: post.authorShortId || 'PLAYERRK00',
      userName: post.authorName,
      module: 'social_moments',
      action: 'Published Moment',
      details: post.content.slice(0, 100),
    });
    broadcastWs({ type: 'moments:update', payload: { id: post.id } });
    return res.json({
      moment: {
        ...post,
        likes: 0,
        likedByMe: false,
      },
    });
  });

  app.post('/api/moments/:id/like', (req, res) => {
    const uid = String(req.body?.uid || '').trim();
    const post = state.moments.find((m) => m.id === req.params.id);
    if (!post || !uid) return res.status(404).json({ error: 'Moment not found.' });
    if (!assertActorOwnership(req, res, uid)) return;

    if (post.likedByIds.includes(uid)) {
      post.likedByIds = post.likedByIds.filter((id) => id !== uid);
    } else {
      post.likedByIds.push(uid);
    }
    saveState();
    broadcastWs({ type: 'moments:update', payload: { id: post.id } });
    return res.json({ likes: post.likedByIds.length, likedByMe: post.likedByIds.includes(uid) });
  });

  app.post('/api/moments/:id/comment', (req, res) => {
    const { authorName, text } = req.body || {};
    const post = state.moments.find((m) => m.id === req.params.id);
    if (!post || !String(text || '').trim()) {
      return res.status(404).json({ error: 'Moment or comment invalid.' });
    }
    const sessionUid = extractPlayerUid(req);
    const verifiedAuthor = sessionUid ? state.users[sessionUid]?.name : undefined;
    const comment = {
      id: `cmt_${crypto.randomBytes(4).toString('hex')}`,
      authorName: verifiedAuthor || String(authorName || 'Player').slice(0, 50),
      text: String(text).trim().slice(0, 280),
      createdAt: new Date().toISOString(),
    };
    post.comments.push(comment);
    saveState();
    broadcastWs({ type: 'moments:update', payload: { id: post.id } });
    return res.json({ comment });
  });

  app.delete('/api/moments/:id', (req, res) => {
    const uid = String(req.query.uid || req.body?.uid || '').trim();
    const idx = state.moments.findIndex((m) => m.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Moment not found.' });
    if (!assertActorOwnership(req, res, uid, { allowAdmin: true })) return;

    const isAdmin = verifyAdminToken(req.headers.authorization);
    if (!isAdmin && state.moments[idx].authorId !== uid) {
      return res.status(403).json({ error: 'Only the author can remove this moment post.' });
    }
    state.moments.splice(idx, 1);
    saveState();
    broadcastWs({ type: 'moments:update', payload: { deletedId: req.params.id } });
    return res.json({ ok: true });
  });

  app.get('/api/stories', (_req, res) => {
    const now = Date.now();
    const prevLen = state.stories.length;
    state.stories = state.stories.filter((s) => new Date(s.expiresAt).getTime() > now);
    if (state.stories.length !== prevLen) {
      saveState();
    }
    return res.json({ stories: state.stories });
  });

  app.post('/api/stories', (req, res) => {
    const { authorId, authorName, authorAvatar, caption, bgGradient, imageUrl } = req.body || {};
    if (!authorId || (!String(caption || '').trim() && !imageUrl)) {
      return res.status(400).json({ error: 'Story caption or image required.' });
    }
    if (!assertActorOwnership(req, res, String(authorId))) return;

    const safeImg = sanitizeOptionalMediaUrl(imageUrl);
    if (!safeImg.valid) {
      return res.status(400).json({ error: 'Invalid or oversized story image URL.' });
    }
    const safeAvatar = sanitizeOptionalMediaUrl(authorAvatar);
    const authorRec = state.users[String(authorId)];

    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000);
    const story: SocialStoryItem = {
      id: `sty_${crypto.randomBytes(5).toString('hex')}`,
      authorId: String(authorId),
      authorName: authorRec?.name || String(authorName || 'Player').slice(0, 50),
      authorAvatar:
        authorRec?.avatarUrl || (safeAvatar.valid && safeAvatar.value ? safeAvatar.value : defaultAvatarSvg),
      caption: String(caption || '').trim().slice(0, 140),
      bgGradient: String(bgGradient || 'from-emerald-600 via-teal-700 to-slate-900').slice(0, 80),
      imageUrl: safeImg.value,
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
    state.stories = [story, ...state.stories].slice(0, 60);
    saveState();
    broadcastWs({ type: 'stories:update', payload: { id: story.id } });
    return res.json({ story });
  });

  // 1:1 Direct Messaging + Attachment Support (Protected Private Inbox)
  app.get('/api/chats/:uid', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) return res.json({ messages: [] });
    if (state.users[uid]) {
      if (!assertActorOwnership(req, res, uid, { allowAdmin: true, requireAuthAlways: true })) {
        return;
      }
    } else {
      const sessionUid = extractPlayerUid(req);
      if (sessionUid && sessionUid !== uid) {
        return res.status(403).json({ error: 'Session does not match chat participant.' });
      }
    }
    const messages = state.directMessages.filter(
      (m) => m.fromUid === uid || m.toUid === uid
    );
    return res.json({ messages: messages.slice(-200) });
  });

  app.post('/api/chats/send', (req, res) => {
    const { fromUid, toUid, senderName, text, attachmentUrl, attachmentName } = req.body || {};
    const cleanText = String(text || '').trim().slice(0, 500);
    const safeAttachment = sanitizeOptionalMediaUrl(attachmentUrl, {
      allowDataAudio: true,
      allowDocumentData: true,
    });
    if (!safeAttachment.valid) {
      return res.status(400).json({ error: 'Invalid or unsupported chat attachment URL.' });
    }
    const hasAttachment = Boolean(safeAttachment.value);
    if (!fromUid || !toUid || (!cleanText && !hasAttachment)) {
      return res.status(400).json({ error: 'fromUid, toUid, and text or attachment are required.' });
    }
    if (!assertActorOwnership(req, res, String(fromUid))) return;

    const senderRec = state.users[String(fromUid)];
    const msg: SocialDirectChatMessage = {
      id: `dm_${crypto.randomBytes(6).toString('hex')}`,
      fromUid: String(fromUid),
      toUid: String(toUid),
      senderName: senderRec?.name || String(senderName || 'Player').slice(0, 50),
      text:
        cleanText ||
        (attachmentName ? `Shared attachment: ${String(attachmentName).slice(0, 80)}` : 'Shared a file'),
      attachmentUrl: safeAttachment.value,
      attachmentName:
        hasAttachment && attachmentName ? String(attachmentName).slice(0, 80) : undefined,
      createdAt: new Date().toISOString(),
    };
    state.directMessages = [...state.directMessages, msg].slice(-1000);
    pushUserNotification(String(toUid), {
      title: `Message from ${msg.senderName}`,
      message: msg.text.slice(0, 120),
      type: 'social',
    });
    saveState();
    broadcastWs({ type: 'chat:dm', payload: msg });
    return res.json({ message: msg });
  });

  // Global Chat Channel
  app.get('/api/chat/global', (_req, res) => {
    return res.json({ messages: state.globalChat.slice(-100) });
  });

  app.post('/api/chat/global', (req, res) => {
    const {
      userId,
      shortUserId,
      username,
      senderName,
      senderAvatar,
      text,
      attachmentUrl,
      attachmentName,
    } = req.body || {};
    const cleanText = String(text || '').trim().slice(0, 500);
    const safeAttachment = sanitizeOptionalMediaUrl(attachmentUrl, {
      allowDataAudio: true,
      allowDocumentData: true,
    });
    if (!safeAttachment.valid) {
      return res.status(400).json({ error: 'Invalid or unsupported attachment URL.' });
    }
    const hasAttachment = Boolean(safeAttachment.value);
    if (!userId || (!cleanText && !hasAttachment)) {
      return res.status(400).json({ error: 'userId and text or attachment required.' });
    }
    if (!assertActorOwnership(req, res, String(userId))) return;

    const rec = state.users[String(userId)];
    const safeAvatar = sanitizeOptionalMediaUrl(senderAvatar);
    const entry: SocialGlobalChatMessage = {
      id: `gc_${crypto.randomBytes(6).toString('hex')}`,
      userId: String(userId),
      shortUserId: rec?.shortUserId || (typeof shortUserId === 'string' ? shortUserId : undefined),
      username: rec?.username || (typeof username === 'string' ? username : undefined),
      senderName: rec?.name || String(senderName || 'Player').slice(0, 50),
      senderAvatar: rec?.avatarUrl || (safeAvatar.valid && safeAvatar.value ? safeAvatar.value : ''),
      text:
        cleanText ||
        (attachmentName ? `Shared attachment: ${String(attachmentName).slice(0, 80)}` : 'Shared a file'),
      attachmentUrl: safeAttachment.value,
      attachmentName:
        hasAttachment && attachmentName ? String(attachmentName).slice(0, 80) : undefined,
      createdAt: new Date().toISOString(),
    };
    state.globalChat = [...state.globalChat, entry].slice(-200);
    saveState();
    broadcastWs({ type: 'chat:global', payload: entry });
    return res.json({ message: entry });
  });

  // Family / Guild System
  function serializeGuild(g: SocialGuildFamilyRecord) {
    const owner = state.users[g.ownerUid];
    const members = g.memberUids
      .map((mUid) => state.users[mUid])
      .filter(Boolean)
      .map((u) => ({
        uid: u.uid,
        shortUserId: u.shortUserId,
        username: u.username,
        name: u.name,
        avatarUrl: u.avatarUrl || '',
        avatarFrame: u.avatarFrame || 'frame_none',
        level: u.level,
        charmPoints: u.charmPoints,
      }));
    return {
      ...g,
      ownerName: owner?.name || 'Guild Leader',
      members,
    };
  }

  app.get('/api/guilds', (_req, res) => {
    const guilds = Object.values(state.guilds)
      .sort((a, b) => b.activenessScore - a.activenessScore)
      .map(serializeGuild);
    return res.json({ guilds });
  });

  app.post('/api/guilds', (req, res) => {
    const { ownerUid, name, tag, emblem, motto } = req.body || {};
    const cleanName = String(name || '').trim().slice(0, 40);
    const cleanTag = String(tag || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6);
    if (!ownerUid || !state.users[String(ownerUid)]) {
      return res.status(400).json({ error: 'Valid user account required to create a Guild.' });
    }
    if (!assertActorOwnership(req, res, String(ownerUid), { requireAuthAlways: true })) return;

    if (cleanName.length < 3 || cleanTag.length < 2) {
      return res
        .status(400)
        .json({ error: 'Guild name (min 3 chars) and tag (2-6 letters/digits) required.' });
    }
    if (Object.values(state.guilds).some((g) => g.tag.toUpperCase() === cleanTag)) {
      return res.status(409).json({ error: `Guild tag [${cleanTag}] is already claimed.` });
    }

    const cleanOwner = String(ownerUid);
    const prevGuildId = state.users[cleanOwner].familyId;
    if (prevGuildId && state.guilds[prevGuildId]) {
      state.guilds[prevGuildId].memberUids = state.guilds[prevGuildId].memberUids.filter(
        (id) => id !== cleanOwner
      );
    }

    const guild: SocialGuildFamilyRecord = {
      id: `gld_${crypto.randomBytes(5).toString('hex')}`,
      name: cleanName,
      tag: cleanTag,
      emblem: String(emblem || '🛡️').slice(0, 8),
      motto: String(motto || 'United on ioisplay!').trim().slice(0, 140),
      ownerUid: cleanOwner,
      memberUids: [cleanOwner],
      level: 1,
      activenessScore: 100,
      createdAt: new Date().toISOString(),
    };
    state.guilds[guild.id] = guild;
    state.users[cleanOwner].familyId = guild.id;
    appendActivity({
      userId: cleanOwner,
      shortUserId: state.users[cleanOwner].shortUserId,
      username: state.users[cleanOwner].username,
      userName: state.users[cleanOwner].name,
      module: 'guilds',
      action: 'Created Family / Guild',
      details: `[${guild.tag}] ${guild.name}`,
    });
    broadcastWs({ type: 'guilds:update', payload: { id: guild.id } });
    return res.json({ guild: serializeGuild(guild) });
  });

  app.post('/api/guilds/:id/join', (req, res) => {
    const guild = state.guilds[req.params.id];
    const uid = String(req.body?.uid || '').trim();
    if (!guild || !uid || !state.users[uid]) {
      return res.status(404).json({ error: 'Guild or player not found.' });
    }
    if (!assertActorOwnership(req, res, uid, { requireAuthAlways: true })) return;

    const prevGuildId = state.users[uid].familyId;
    if (prevGuildId && prevGuildId !== guild.id && state.guilds[prevGuildId]) {
      state.guilds[prevGuildId].memberUids = state.guilds[prevGuildId].memberUids.filter(
        (id) => id !== uid
      );
    }
    if (!guild.memberUids.includes(uid)) {
      guild.memberUids.push(uid);
      guild.activenessScore += 50;
      guild.level = Math.max(1, Math.floor(guild.activenessScore / 1000) + 1);
    }
    state.users[uid].familyId = guild.id;
    saveState();
    broadcastWs({ type: 'guilds:update', payload: { id: guild.id } });
    return res.json({ guild: serializeGuild(guild) });
  });

  app.post('/api/guilds/:id/leave', (req, res) => {
    const guild = state.guilds[req.params.id];
    const uid = String(req.body?.uid || '').trim();
    if (!guild || !uid) return res.status(404).json({ error: 'Guild not found.' });
    if (!assertActorOwnership(req, res, uid)) return;

    guild.memberUids = guild.memberUids.filter((id) => id !== uid);
    if (state.users[uid]) state.users[uid].familyId = undefined;
    saveState();
    broadcastWs({ type: 'guilds:update', payload: { id: guild.id } });
    return res.json({ ok: true });
  });

  app.get('/api/guilds/:id/chat', (req, res) => {
    return res.json({ messages: (state.guildChat[req.params.id] || []).slice(-80) });
  });

  app.post('/api/guilds/:id/chat', (req, res) => {
    const guild = state.guilds[req.params.id];
    const { userId, senderName, senderAvatar, text, attachmentUrl, attachmentName } = req.body || {};
    const cleanText = String(text || '').trim().slice(0, 500);
    const safeAttachment = sanitizeOptionalMediaUrl(attachmentUrl, {
      allowDataAudio: true,
      allowDocumentData: true,
    });
    if (!safeAttachment.valid) {
      return res.status(400).json({ error: 'Invalid or unsupported attachment URL.' });
    }
    const hasAttachment = Boolean(safeAttachment.value);
    if (!guild || !userId || (!cleanText && !hasAttachment)) {
      return res.status(400).json({ error: 'Guild, userId, and message required.' });
    }
    if (!assertActorOwnership(req, res, String(userId))) return;

    const rec = state.users[String(userId)];
    const safeAvatar = sanitizeOptionalMediaUrl(senderAvatar);
    const msg: SocialGlobalChatMessage = {
      id: `gmsg_${crypto.randomBytes(6).toString('hex')}`,
      userId: String(userId),
      shortUserId: rec?.shortUserId,
      username: rec?.username,
      senderName: rec?.name || String(senderName || 'Player').slice(0, 50),
      senderAvatar: rec?.avatarUrl || (safeAvatar.valid && safeAvatar.value ? safeAvatar.value : ''),
      text:
        cleanText ||
        (attachmentName ? `Shared attachment: ${String(attachmentName).slice(0, 80)}` : 'Shared a file'),
      attachmentUrl: safeAttachment.value,
      attachmentName:
        hasAttachment && attachmentName ? String(attachmentName).slice(0, 80) : undefined,
      createdAt: new Date().toISOString(),
    };
    const prev = state.guildChat[guild.id] || [];
    state.guildChat[guild.id] = [...prev, msg].slice(-120);
    guild.activenessScore += 10;
    saveState();
    broadcastWs({ type: 'guild:chat', payload: { guildId: guild.id, message: msg } });
    return res.json({ message: msg });
  });

  // Live Server Notifications & Squad Queries (Ownership Guarded)
  app.get('/api/notifications/:uid', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!uid) return res.json({ notifications: [] });
    if (state.users[uid]) {
      if (!assertActorOwnership(req, res, uid, { allowAdmin: true, requireAuthAlways: true })) {
        return;
      }
      return res.json({ notifications: state.notifications[uid] || [] });
    }
    return res.json({ notifications: [] });
  });

  app.post('/api/notifications/:uid/read-all', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!assertActorOwnership(req, res, uid, { allowAdmin: true })) return;
    state.notifications[uid] = (state.notifications[uid] || []).map((n) => ({ ...n, read: true }));
    saveState();
    return res.json({ ok: true });
  });

  app.post('/api/notifications/:uid/:notifId/read', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    const notifId = String(req.params.notifId || '').trim();
    if (!assertActorOwnership(req, res, uid, { allowAdmin: true })) return;
    state.notifications[uid] = (state.notifications[uid] || []).map((n) =>
      n.id === notifId ? { ...n, read: true } : n
    );
    saveState();
    return res.json({ ok: true });
  });

  app.delete('/api/notifications/:uid/read', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    if (!assertActorOwnership(req, res, uid, { allowAdmin: true })) return;
    state.notifications[uid] = (state.notifications[uid] || []).filter((n) => !n.read);
    saveState();
    return res.json({ notifications: state.notifications[uid] });
  });

  app.get('/api/squad/:uid', (req, res) => {
    const uid = String(req.params.uid || '').trim();
    const members = Object.values(state.users)
      .filter((u) => u.referredBy === uid)
      .map((u) => ({
        id: u.uid,
        name: u.name,
        shortUserId: u.shortUserId,
        username: u.username,
        level: u.level,
        charmPoints: u.charmPoints,
        joinedDate: u.joinedDate,
        matchesTogether: u.gamesPlayed,
        coopXpContributed: u.xp,
      }));
    return res.json({ squad: members });
  });

  // Custom Room Tournaments & Squad Chat
  function serializeTournamentForViewer(t: SocialCustomTournament, viewerUid: string) {
    const now = Date.now();
    const revealMs = new Date(t.revealAt).getTime();
    const isJoined = Boolean(viewerUid && t.joinedPlayers.some((p) => p.userId === viewerUid));
    const isHost = Boolean(viewerUid && t.hostUid === viewerUid);
    const unlocked = isHost || (isJoined && now >= revealMs);
    return {
      ...t,
      roomId: unlocked ? t.roomId : null,
      roomPassword: unlocked ? t.roomPassword : null,
      roomLocked: !unlocked,
    };
  }

  app.get('/api/tournaments', (req, res) => {
    const sessionUid = extractPlayerUid(req);
    const requestedUid = String(req.query.uid || '').trim();
    // Never reveal another registered player's locked room password unless session matches
    const effectiveViewerUid =
      sessionUid || (!requestedUid || state.users[requestedUid] ? '' : requestedUid);
    const list = state.tournaments.map((t) => serializeTournamentForViewer(t, effectiveViewerUid));
    return res.json({ tournaments: list });
  });

  app.post('/api/tournaments', (req, res) => {
    const {
      game,
      title,
      mode,
      mapName,
      entryCoins,
      prizeCoins,
      maxSlots,
      startsInMinutes,
      roomId,
      roomPassword,
      hostUid,
      hostName,
    } = req.body || {};

    if (!hostUid || !String(title || '').trim() || !String(roomId || '').trim()) {
      return res.status(400).json({ error: 'Title, Host UID, and Custom Room ID are required.' });
    }
    if (!assertActorOwnership(req, res, String(hostUid))) return;

    const hostRec = state.users[String(hostUid)];
    const delayMin = Math.max(0, Math.min(1440, Number(startsInMinutes) || 15));
    const startsAt = new Date(Date.now() + delayMin * 60 * 1000);
    const revealAt = new Date(Math.max(Date.now(), startsAt.getTime() - 10 * 60 * 1000));

    const tournament: SocialCustomTournament = {
      id: `trn_${crypto.randomBytes(5).toString('hex')}`,
      game: game === 'bgmi_pubg' || game === 'weplay_party' ? game : 'free_fire',
      title: String(title).trim().slice(0, 90),
      mode: mode === 'Solo' || mode === 'Duo' ? mode : 'Squad',
      mapName: String(mapName || 'Bermuda / Erangel').trim().slice(0, 40),
      entryCoins: Math.max(0, Math.min(2000, Math.floor(Number(entryCoins) || 0))),
      prizeCoins: Math.max(50, Math.min(25000, Math.floor(Number(prizeCoins) || 250))),
      maxSlots: Math.max(2, Math.min(100, Math.floor(Number(maxSlots) || 48))),
      joinedPlayers: [],
      startsAt: startsAt.toISOString(),
      revealAt: revealAt.toISOString(),
      roomId: String(roomId).trim().slice(0, 32),
      roomPassword: String(roomPassword || 'OPEN').trim().slice(0, 32),
      hostUid: String(hostUid),
      hostName: hostRec?.name || String(hostName || 'Host').slice(0, 50),
      status: delayMin === 0 ? 'live' : 'open',
      createdAt: new Date().toISOString(),
    };

    state.tournaments = [tournament, ...state.tournaments].slice(0, 60);
    appendActivity({
      userId: tournament.hostUid,
      shortUserId: hostRec?.shortUserId || 'PLAYERRK00',
      userName: tournament.hostName,
      module: 'tournaments',
      action: 'Created Custom Room',
      details: `${tournament.game.toUpperCase()} · ${tournament.title} (${tournament.mode})`,
    });
    broadcastWs({ type: 'tournaments:update', payload: { id: tournament.id } });
    return res.json({ tournament: serializeTournamentForViewer(tournament, tournament.hostUid) });
  });

  app.post('/api/tournaments/:id/join', (req, res) => {
    const { userId, shortUserId, name, gameUid } = req.body || {};
    const tournament = state.tournaments.find((t) => t.id === req.params.id);
    if (!tournament) return res.status(404).json({ error: 'Tournament not found.' });
    if (!userId || !String(gameUid || '').trim()) {
      return res
        .status(400)
        .json({ error: 'Enter your in-game UID (Free Fire / BGMI / ioisplay) to join.' });
    }
    if (!assertActorOwnership(req, res, String(userId))) return;

    const playerRec = state.users[String(userId)];
    if (tournament.joinedPlayers.some((p) => p.userId === userId)) {
      return res.json({ tournament: serializeTournamentForViewer(tournament, String(userId)) });
    }
    if (tournament.joinedPlayers.length >= tournament.maxSlots) {
      return res.status(409).json({ error: 'Custom room slots are full.' });
    }
    tournament.joinedPlayers.push({
      userId: String(userId),
      shortUserId: playerRec?.shortUserId || String(shortUserId || 'PLAYERRK00'),
      name: playerRec?.name || String(name || 'Player').slice(0, 50),
      gameUid: String(gameUid).trim().slice(0, 32),
    });
    saveState();
    broadcastWs({ type: 'tournaments:update', payload: { id: tournament.id } });
    return res.json({ tournament: serializeTournamentForViewer(tournament, String(userId)) });
  });

  app.get('/api/arena/chat', (_req, res) => {
    return res.json({ messages: state.squadChat.slice(-80) });
  });
}
