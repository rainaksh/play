import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User as FirebaseUser } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  HomeSliderPhoto,
  PrivateCredentialsRecord,
  PushNotification,
  SiteConfig,
  UserActivityLog,
  UserProfile,
  WorkspaceNote,
} from '../types';
import {
  encryptFieldAESGCM,
  generateSaltHex,
  hashCredentialPBKDF2,
} from '../utils/crypto';
import { computePlayerLevel, computePlayerTier, DEFAULT_AVATAR_URL } from './storage';

function toIsoString(ts: unknown): string {
  if (ts instanceof Timestamp) {
    return ts.toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

function logSnapshotListenerError(
  operationType: OperationType,
  path: string,
  error: unknown
): void {
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`Firestore listener (${operationType} ${path}): ${message}`);
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function generateCryptoShortId(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const twoDigits = String(10 + (arr[0] % 90)).padStart(2, '0');
  return `RGN${twoDigits}PL`;
}

async function allocateUniqueShortId(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const candidate = generateCryptoShortId();
    const snap = await getDoc(doc(db, 'user_ids', candidate));
    if (!snap.exists()) {
      return candidate;
    }
  }
  return `RGN${Date.now().toString().slice(-3)}PL`;
}

// firestore.rules allows notification.type in ['earning', 'payout', 'task', 'security', 'campaign']
function toFirestoreNotificationType(
  type: PushNotification['type']
): 'security' | 'campaign' {
  return type === 'security' ? 'security' : 'campaign';
}

export const FirestoreService = {
  /**
   * Ensures a signed-in Firebase user has:
   * 1. Public player profile at /users/{uid} with symbol-free shortUserId (EP######)
   * 2. Immutable uniqueness reservation at /user_ids/{shortUserId}
   * 3. Isolated encrypted credentials at /users/{uid}/private/credentials
   */
  async ensureUserProvisioned(
    fbUser: FirebaseUser,
    referredByCode?: string
  ): Promise<void> {
    const uid = fbUser.uid;
    const userRef = doc(db, 'users', uid);
    const credRef = doc(db, 'users', uid, 'private', 'credentials');

    try {
      const userSnap = await getDoc(userRef);
      const isBootstrapAdmin =
        fbUser.email === 'accaiwork@gmail.com' && fbUser.emailVerified;

      if (!userSnap.exists()) {
        const displayName = (
          fbUser.displayName ||
          fbUser.email?.split('@')[0] ||
          'Player'
        ).slice(0, 100);
        const shortUserId = await allocateUniqueShortId();
        const batch = writeBatch(db);

        const profilePayload: Record<string, unknown> = {
          uid,
          shortUserId,
          displayName,
          avatarUrl: fbUser.photoURL || DEFAULT_AVATAR_URL,
          role: isBootstrapAdmin ? 'admin' : 'user',
          tier: 'Gold',
          referralCode: shortUserId,
          kycStatus: isBootstrapAdmin ? 'verified' : 'unverified',
          streakDays: 1,
          coinsBalance: 50,
          xp: 0,
          charmPoints: 0,
          activeness: 15,
          gamesPlayed: 0,
          gamesWon: 0,
          winStreak: 0,
          avatarFrame: 'frame_none',
          approvalStatus: isBootstrapAdmin ? 'approved' : 'pending',
          ownedRingIds: [],
          ownedFrameIds: ['frame_none'],
          ownedSkinIds: [],
          joinedDate: new Date().toISOString().slice(0, 10),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (referredByCode && /^[a-zA-Z0-9]{3,32}$/.test(referredByCode)) {
          profilePayload.referredBy = referredByCode.slice(0, 32);
        }

        batch.set(userRef, profilePayload);

        batch.set(doc(db, 'user_ids', shortUserId), {
          shortUserId,
          uid,
          createdAt: serverTimestamp(),
        });

        const salt = generateSaltHex(16);
        const defaultPinHash = await hashCredentialPBKDF2('1234', salt);
        const encryptedPhone = await encryptFieldAESGCM('+91 98765 43210', uid);

        batch.set(credRef, {
          uid,
          email: fbUser.email || 'player@ioisplay.gg',
          isEmailVerified: Boolean(fbUser.emailVerified),
          phoneEncrypted: encryptedPhone,
          pinHash: defaultPinHash,
          pinSalt: salt,
          credentialAlgorithm: 'PBKDF2-SHA256',
          keyVersion: 1,
          isTwoFactorEnabled: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const notifId = `notif_welcome_${uid.slice(0, 12)}`;
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: uid,
          title: 'RGN Profile Synced',
          message: `Unique Player ID ${shortUserId} assigned. Your gaming profile, encrypted vault, and squad identity are active.`,
          type: 'security',
          read: false,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
      } else {
        const existingData = userSnap.data();
        if (
          existingData.shortUserId &&
          /^(RGN[0-9]{2,6}[A-Z]{2}|PLAYERRK[0-9]{2,6})$/.test(existingData.shortUserId)
        ) {
          const idMapSnap = await getDoc(
            doc(db, 'user_ids', existingData.shortUserId)
          );
          if (!idMapSnap.exists()) {
            await setDoc(doc(db, 'user_ids', existingData.shortUserId), {
              shortUserId: existingData.shortUserId,
              uid,
              createdAt: serverTimestamp(),
            }).catch(() => {});
          }
        }

        const credSnap = await getDoc(credRef);
        if (!credSnap.exists()) {
          const salt = generateSaltHex(16);
          const defaultPinHash = await hashCredentialPBKDF2('1234', salt);
          await setDoc(credRef, {
            uid,
            email: fbUser.email || 'player@ioisplay.gg',
            isEmailVerified: Boolean(fbUser.emailVerified),
            phoneEncrypted: '',
            pinHash: defaultPinHash,
            pinSalt: salt,
            credentialAlgorithm: 'PBKDF2-SHA256',
            keyVersion: 1,
            isTwoFactorEnabled: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  },

  subscribeToUserProfile(
    uid: string,
    email: string,
    onChange: (profile: UserProfile) => void
  ) {
    const path = `users/${uid}`;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const shortUserId =
          typeof d.shortUserId === 'string' &&
          /^(RGN[0-9]{2,6}[A-Z]{2}|PLAYERRK[0-9]{2,6})$/.test(d.shortUserId)
            ? d.shortUserId
            : `RGN${String(d.uid || '01')
                .replace(/\D/g, '')
                .padEnd(2, '0')
                .slice(0, 4)}PL`;
        const storedXp = Number.isFinite(Number(d.xp)) ? Math.max(0, Number(d.xp)) : 0;
        const level = computePlayerLevel(storedXp);
        onChange({
          id: d.uid,
          shortUserId,
          fixedRoomId: shortUserId.replace(/\D/g, '').padStart(4, '0').slice(-4),
          fixedGamingId: `GM${shortUserId.replace(/\D/g, '').padStart(4, '0').slice(-4)}`,
          username: typeof d.username === 'string' ? d.username : undefined,
          name: d.displayName,
          email,
          isEmailVerified: true,
          phone: 'Encrypted (AES-GCM-256)',
          avatarUrl:
            d.avatarUrl && !String(d.avatarUrl).startsWith('data:image/svg+xml')
              ? d.avatarUrl
              : DEFAULT_AVATAR_URL,
          avatarFrame: typeof d.avatarFrame === 'string' ? d.avatarFrame : 'frame_none',
          equippedSkin: typeof d.equippedSkin === 'string' ? d.equippedSkin : undefined,
          role: d.role,
          tier: d.tier || computePlayerTier(level),
          joinedDate: d.joinedDate,
          referralCode: d.referralCode || shortUserId,
          referredBy: typeof d.referredBy === 'string' ? d.referredBy : undefined,
          isTwoFactorEnabled: true,
          kycStatus: d.kycStatus,
          streakDays: d.streakDays,
          xp: storedXp,
          level,
          charmPoints: Number.isFinite(Number(d.charmPoints)) ? Math.max(0, Number(d.charmPoints)) : 0,
          activeness: Number.isFinite(Number(d.activeness)) ? Math.max(0, Math.min(100, Number(d.activeness))) : 15,
          claimedActivenessChests: [],
          completedTaskIds: [],
          gamesPlayed: Number.isFinite(Number(d.gamesPlayed)) ? Math.max(0, Number(d.gamesPlayed)) : 0,
          gamesWon: Number.isFinite(Number(d.gamesWon)) ? Math.max(0, Number(d.gamesWon)) : 0,
          winStreak: Number.isFinite(Number(d.winStreak)) ? Math.max(0, Number(d.winStreak)) : 0,
          equippedTitle: 'RGN Challenger',
          freeFireUid: typeof d.freeFireUid === 'string' ? d.freeFireUid : undefined,
          pubgBgmiId: typeof d.pubgBgmiId === 'string' ? d.pubgBgmiId : undefined,
          wePlayId: typeof d.wePlayId === 'string' ? d.wePlayId : undefined,
          approvalStatus:
            d.approvalStatus === 'approved' || d.approvalStatus === 'rejected'
              ? d.approvalStatus
              : 'pending',
          rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
          ownedRingIds: Array.isArray(d.ownedRingIds) ? d.ownedRingIds.map(String) : [],
          equippedRingId: typeof d.equippedRingId === 'string' ? d.equippedRingId : null,
          ownedFrameIds: Array.isArray(d.ownedFrameIds) ? d.ownedFrameIds.map(String) : ['frame_none'],
          ownedSkinIds: Array.isArray(d.ownedSkinIds) ? d.ownedSkinIds.map(String) : [],
          membershipTier:
            d.membershipTier === 'VIP' || d.membershipTier === 'PREMIUM' || d.membershipTier === 'FREE'
              ? d.membershipTier
              : undefined,
          membershipActivatedAt:
            typeof d.membershipActivatedAt === 'string' ? d.membershipActivatedAt : undefined,
          payoutUpiId: typeof d.payoutUpiId === 'string' ? d.payoutUpiId : undefined,
        });
      },
      (error) => logSnapshotListenerError(OperationType.GET, path, error)
    );
  },

  subscribeToPrivateCredentials(
    uid: string,
    onChange: (creds: PrivateCredentialsRecord) => void
  ) {
    const path = `users/${uid}/private/credentials`;
    return onSnapshot(
      doc(db, 'users', uid, 'private', 'credentials'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        onChange({
          uid: d.uid,
          email: d.email,
          isEmailVerified: d.isEmailVerified,
          phoneEncrypted: d.phoneEncrypted,
          pinHash: d.pinHash,
          pinSalt: d.pinSalt,
          credentialAlgorithm: d.credentialAlgorithm,
          keyVersion: d.keyVersion,
          isTwoFactorEnabled: d.isTwoFactorEnabled,
        });
      },
      (error) => logSnapshotListenerError(OperationType.GET, path, error)
    );
  },

  subscribeToNotifications(
    uid: string,
    onChange: (notifs: PushNotification[]) => void
  ) {
    const path = 'notifications';
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(50)
    );
    return onSnapshot(
      q,
      (snap) => {
        const items = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const iso = toIsoString(d.createdAt);
            const createdAtMs = Date.parse(iso) || 0;
            const mappedType: PushNotification['type'] =
              d.type === 'security' ? 'security' : 'campaign';
            return {
              createdAtMs,
              notif: {
                id: d.id,
                title: d.title,
                message: d.message,
                type: mappedType,
                read: Boolean(d.read),
                timestamp: new Date(iso).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              } satisfies PushNotification,
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .map((entry) => entry.notif);
        onChange(items);
      },
      (error) => logSnapshotListenerError(OperationType.LIST, path, error)
    );
  },

  async updateSecurityCredentials(params: {
    uid: string;
    newPin?: string;
    phone?: string;
    isTwoFactorEnabled: boolean;
  }): Promise<void> {
    const path = `users/${params.uid}/private/credentials`;
    try {
      const updates: Record<string, unknown> = {
        isTwoFactorEnabled: params.isTwoFactorEnabled,
        updatedAt: serverTimestamp(),
      };
      if (params.newPin && params.newPin.length >= 4) {
        const salt = generateSaltHex(16);
        const pinHash = await hashCredentialPBKDF2(params.newPin, salt);
        updates.pinSalt = salt;
        updates.pinHash = pinHash;
        updates.credentialAlgorithm = 'PBKDF2-SHA256';
      }
      if (params.phone !== undefined) {
        updates.phoneEncrypted = await encryptFieldAESGCM(
          params.phone,
          params.uid
        );
      }
      await updateDoc(
        doc(db, 'users', params.uid, 'private', 'credentials'),
        updates
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateStreakCount(uid: string, nextStreak: number): Promise<void> {
    const path = `users/${uid}`;
    try {
      await updateDoc(doc(db, 'users', uid), {
        streakDays: nextStreak,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async updateUserProfileFields(
    uid: string,
    updates: {
      displayName?: string;
      avatarUrl?: string;
      bio?: string;
      city?: string;
      coverGradient?: string;
      payoutUpiId?: string;
      coinsBalance?: number;
      xp?: number;
      charmPoints?: number;
      activeness?: number;
      avatarFrame?: string;
      equippedSkin?: string;
      ownedRingIds?: string[];
      equippedRingId?: string;
      ownedFrameIds?: string[];
      ownedSkinIds?: string[];
    }
  ): Promise<void> {
    const path = `users/${uid}`;
    try {
      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (updates.displayName && updates.displayName.trim().length > 0) {
        payload.displayName = updates.displayName.trim().slice(0, 100);
      }
      if (updates.avatarUrl && updates.avatarUrl.length <= 500) {
        payload.avatarUrl = updates.avatarUrl;
      }
      if (typeof updates.bio === 'string') {
        payload.bio = updates.bio.trim().slice(0, 240);
      }
      if (typeof updates.city === 'string') {
        payload.city = updates.city.trim().slice(0, 80);
      }
      if (typeof updates.coverGradient === 'string') {
        payload.coverGradient = updates.coverGradient.trim().slice(0, 120);
      }
      if (typeof updates.payoutUpiId === 'string') {
        payload.payoutUpiId = updates.payoutUpiId.trim().slice(0, 80);
      }
      if (typeof updates.coinsBalance === 'number') {
        payload.coinsBalance = Math.max(0, Math.floor(updates.coinsBalance));
      }
      if (typeof updates.xp === 'number') {
        payload.xp = Math.max(0, Math.floor(updates.xp));
      }
      if (typeof updates.charmPoints === 'number') {
        payload.charmPoints = Math.max(0, Math.floor(updates.charmPoints));
      }
      if (typeof updates.activeness === 'number') {
        payload.activeness = Math.max(0, Math.min(100, Math.floor(updates.activeness)));
      }
      if (typeof updates.avatarFrame === 'string') {
        payload.avatarFrame = updates.avatarFrame.slice(0, 48);
      }
      if (typeof updates.equippedSkin === 'string') {
        payload.equippedSkin = updates.equippedSkin.slice(0, 48);
      }
      if (Array.isArray(updates.ownedRingIds)) {
        payload.ownedRingIds = updates.ownedRingIds.slice(0, 50);
      }
      if (typeof updates.equippedRingId === 'string') {
        payload.equippedRingId = updates.equippedRingId.slice(0, 48);
      }
      if (Array.isArray(updates.ownedFrameIds)) {
        payload.ownedFrameIds = updates.ownedFrameIds.slice(0, 50);
      }
      if (Array.isArray(updates.ownedSkinIds)) {
        payload.ownedSkinIds = updates.ownedSkinIds.slice(0, 50);
      }
      if (Object.keys(payload).length > 1) {
        await updateDoc(doc(db, 'users', uid), payload);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async appendUserVaultHistory(params: {
    userId: string;
    ledgerType: 'activity' | 'name' | 'coins' | 'coins_claim' | 'coins_buy' | 'task' | 'gift' | 'charm';
    summary: string;
    amountCoins?: number;
  }): Promise<void> {
    const cleanUid = sanitizeId(params.userId);
    const historyId = sanitizeId(`hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const payload: Record<string, unknown> = {
      id: historyId,
      userId: cleanUid,
      ledgerType: params.ledgerType,
      summary: params.summary.slice(0, 400) || 'Action logged',
      recordedAt: serverTimestamp(),
    };
    if (typeof params.amountCoins === 'number' && Number.isFinite(params.amountCoins)) {
      payload.amountCoins = Math.floor(params.amountCoins);
    }
    await setDoc(doc(db, 'users', cleanUid, 'histories', historyId), payload).catch(() => {});
  },

  async createNotification(uid: string, notif: PushNotification): Promise<void> {
    const notifId = sanitizeId(notif.id);
    const path = `notifications/${notifId}`;
    try {
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: uid,
        title: notif.title.slice(0, 120),
        message: notif.message.slice(0, 500),
        type: toFirestoreNotificationType(notif.type),
        read: notif.read,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async markNotificationRead(notifId: string): Promise<void> {
    const path = `notifications/${notifId}`;
    try {
      await updateDoc(doc(db, 'notifications', notifId), {
        read: true,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  },

  async claimUsername(params: {
    uid: string;
    shortUserId: string;
    username: string;
  }): Promise<void> {
    const normalized = params.username.trim().toLowerCase();
    if (!/^[a-z0-9]{3,20}$/.test(normalized)) {
      throw new Error(
        'Username must be 3-20 lowercase alphanumeric characters (no symbols).'
      );
    }
    const unameRef = doc(db, 'usernames', normalized);
    const existing = await getDoc(unameRef);
    if (existing.exists() && existing.data().uid !== params.uid) {
      throw new Error('This username is already claimed by another player.');
    }

    const batch = writeBatch(db);
    if (!existing.exists()) {
      batch.set(unameRef, {
        username: normalized,
        uid: params.uid,
        shortUserId: params.shortUserId,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(doc(db, 'users', params.uid), {
      username: normalized,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  },

  async resolveReferralIdentifier(code: string): Promise<{
    uid: string;
    shortUserId: string;
    username?: string;
  } | null> {
    const clean = code.trim().replace(/^@/, '');
    if (/^(RGN[0-9]{2,6}[A-Z]{2}|PLAYERRK[0-9]{2,6})$/i.test(clean)) {
      const snap = await getDoc(doc(db, 'user_ids', clean.toUpperCase()));
      if (snap.exists()) {
        const d = snap.data();
        return { uid: d.uid, shortUserId: d.shortUserId };
      }
    }
    if (/^[a-z0-9]{3,20}$/i.test(clean)) {
      const snap = await getDoc(doc(db, 'usernames', clean.toLowerCase()));
      if (snap.exists()) {
        const d = snap.data();
        return { uid: d.uid, shortUserId: d.shortUserId, username: d.username };
      }
    }
    return null;
  },

  async logUserActivity(params: {
    userId: string;
    shortUserId: string;
    username?: string;
    module: string;
    action: string;
    details: string;
  }): Promise<void> {
    const activityId = sanitizeId(`act_${Date.now()}_${params.userId.slice(0, 8)}`);
    const payload: Record<string, unknown> = {
      id: activityId,
      userId: params.userId,
      shortUserId: params.shortUserId.slice(0, 16),
      module: params.module.slice(0, 40),
      action: params.action.slice(0, 80),
      details: params.details.slice(0, 400),
      recordedAt: serverTimestamp(),
    };
    if (params.username) {
      payload.username = params.username.slice(0, 32);
    }
    await setDoc(doc(db, 'user_activity_logs', activityId), payload).catch(
      () => {}
    );
  },

  async adminUpdateUserAccount(
    targetUid: string,
    updates: Partial<{
      displayName: string;
      tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
      kycStatus: 'unverified' | 'pending' | 'verified';
      approvalStatus: 'pending' | 'approved' | 'rejected';
      rejectionReason: string;
      membershipTier: 'FREE' | 'VIP' | 'PREMIUM';
      coinsBalance: number;
      xp: number;
      charmPoints: number;
      activeness: number;
      gamesPlayed: number;
      gamesWon: number;
      winStreak: number;
      bio: string;
      city: string;
      payoutUpiId: string;
    }>
  ): Promise<void> {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.displayName) {
      payload.displayName = updates.displayName.trim().slice(0, 100);
    }
    if (updates.tier) payload.tier = updates.tier;
    if (updates.kycStatus) payload.kycStatus = updates.kycStatus;
    if (updates.approvalStatus) payload.approvalStatus = updates.approvalStatus;
    if (typeof updates.rejectionReason === 'string') {
      payload.rejectionReason = updates.rejectionReason.trim().slice(0, 300);
    }
    if (updates.membershipTier) {
      payload.membershipTier = updates.membershipTier;
      if (updates.membershipTier !== 'FREE') {
        payload.membershipActivatedAt = new Date().toISOString();
      }
    }
    if (typeof updates.coinsBalance === 'number' && Number.isFinite(updates.coinsBalance)) {
      payload.coinsBalance = Math.max(0, Math.min(100000000, Math.floor(updates.coinsBalance)));
    }
    if (typeof updates.xp === 'number' && Number.isFinite(updates.xp)) {
      payload.xp = Math.max(0, Math.min(100000000, Math.floor(updates.xp)));
    }
    if (typeof updates.charmPoints === 'number' && Number.isFinite(updates.charmPoints)) {
      payload.charmPoints = Math.max(0, Math.min(100000000, Math.floor(updates.charmPoints)));
    }
    if (typeof updates.activeness === 'number' && Number.isFinite(updates.activeness)) {
      payload.activeness = Math.max(0, Math.min(100, Math.floor(updates.activeness)));
    }
    if (typeof updates.gamesPlayed === 'number' && Number.isFinite(updates.gamesPlayed)) {
      payload.gamesPlayed = Math.max(0, Math.min(10000000, Math.floor(updates.gamesPlayed)));
    }
    if (typeof updates.gamesWon === 'number' && Number.isFinite(updates.gamesWon)) {
      payload.gamesWon = Math.max(0, Math.min(10000000, Math.floor(updates.gamesWon)));
    }
    if (typeof updates.winStreak === 'number' && Number.isFinite(updates.winStreak)) {
      payload.winStreak = Math.max(0, Math.min(1000000, Math.floor(updates.winStreak)));
    }
    if (typeof updates.bio === 'string') {
      payload.bio = updates.bio.trim().slice(0, 240);
    }
    if (typeof updates.city === 'string') {
      payload.city = updates.city.trim().slice(0, 80);
    }
    if (typeof updates.payoutUpiId === 'string') {
      payload.payoutUpiId = updates.payoutUpiId.trim().slice(0, 80);
    }
    await updateDoc(doc(db, 'users', targetUid), payload);
  },

  subscribeToAllUsers(
    onChange: (users: import('../types').ServerUserRecord[]) => void,
    onError?: (err: unknown) => void
  ) {
    const q = query(collection(db, 'users'), limit(200));
    return onSnapshot(
      q,
      (snap) => {
        const list: import('../types').ServerUserRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          const shortUserId =
            typeof d.shortUserId === 'string' && d.shortUserId
              ? d.shortUserId
              : `RGN${String(docSnap.id).replace(/\D/g, '').padStart(2, '0').slice(0, 4)}PL`;
          const numericDigits = shortUserId.replace(/\D/g, '').padStart(4, '0').slice(-4);
          const storedXp = Number.isFinite(Number(d.xp)) ? Math.max(0, Number(d.xp)) : 0;
          const level = computePlayerLevel(storedXp);
          return {
            uid: typeof d.uid === 'string' ? d.uid : docSnap.id,
            shortUserId,
            fixedRoomId: numericDigits,
            fixedGamingId: `GM${numericDigits}`,
            username: typeof d.username === 'string' ? d.username : undefined,
            name: typeof d.displayName === 'string' && d.displayName ? d.displayName : shortUserId,
            email: 'Verified via Google',
            avatarUrl:
              typeof d.avatarUrl === 'string' && !d.avatarUrl.startsWith('data:image/svg+xml')
                ? d.avatarUrl
                : DEFAULT_AVATAR_URL,
            avatarFrame: typeof d.avatarFrame === 'string' ? d.avatarFrame : 'frame_none',
            equippedSkin: typeof d.equippedSkin === 'string' ? d.equippedSkin : undefined,
            bio: typeof d.bio === 'string' ? d.bio : '',
            city: typeof d.city === 'string' ? d.city : '',
            coverGradient: typeof d.coverGradient === 'string' ? d.coverGradient : undefined,
            freeFireUid: typeof d.freeFireUid === 'string' ? d.freeFireUid : '',
            pubgBgmiId: typeof d.pubgBgmiId === 'string' ? d.pubgBgmiId : '',
            wePlayId: typeof d.wePlayId === 'string' ? d.wePlayId : '',
            payoutUpiId: typeof d.payoutUpiId === 'string' ? d.payoutUpiId : '',
            role: d.role === 'admin' ? 'admin' : 'user',
            tier:
              d.tier === 'Bronze' || d.tier === 'Silver' || d.tier === 'Gold' || d.tier === 'Platinum'
                ? d.tier
                : computePlayerTier(level),
            membershipTier:
              d.membershipTier === 'VIP' || d.membershipTier === 'PREMIUM' || d.membershipTier === 'FREE'
                ? d.membershipTier
                : 'FREE',
            kycStatus:
              d.kycStatus === 'verified' || d.kycStatus === 'pending' ? d.kycStatus : 'unverified',
            approvalStatus:
              d.approvalStatus === 'approved' || d.approvalStatus === 'rejected'
                ? d.approvalStatus
                : 'pending',
            rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : undefined,
            coinsBalance: Number.isFinite(Number(d.coinsBalance)) ? Math.max(0, Number(d.coinsBalance)) : 0,
            xp: storedXp,
            level,
            charmPoints: Number.isFinite(Number(d.charmPoints)) ? Math.max(0, Number(d.charmPoints)) : 0,
            activeness: Number.isFinite(Number(d.activeness)) ? Math.max(0, Number(d.activeness)) : 0,
            gamesPlayed: Number.isFinite(Number(d.gamesPlayed)) ? Math.max(0, Number(d.gamesPlayed)) : 0,
            gamesWon: Number.isFinite(Number(d.gamesWon)) ? Math.max(0, Number(d.gamesWon)) : 0,
            winStreak: Number.isFinite(Number(d.winStreak)) ? Math.max(0, Number(d.winStreak)) : 0,
            joinedDate:
              typeof d.joinedDate === 'string' && d.joinedDate
                ? d.joinedDate
                : toIsoString(d.createdAt).slice(0, 10),
            lastActiveAt: toIsoString(d.updatedAt || d.createdAt),
            lastModuleUsed: typeof d.lastModuleUsed === 'string' && d.lastModuleUsed ? d.lastModuleUsed : 'Home Hub',
            totalActionsCount: Number.isFinite(Number(d.totalActionsCount)) ? Math.max(0, Number(d.totalActionsCount)) : 0,
            privacyPrefs: {
              showCity: true,
              showBio: true,
              showRoomId: true,
              showGamingStats: true,
            },
          };
        });
        list.sort((a, b) => (a.joinedDate || '').localeCompare(b.joinedDate || ''));
        onChange(list);
      },
      (error) => {
        logSnapshotListenerError(OperationType.LIST, 'users', error);
        onError?.(error);
      }
    );
  },

  subscribeToAllActivityLogs(onChange: (logs: UserActivityLog[]) => void) {
    const q = query(
      collection(db, 'user_activity_logs'),
      orderBy('recordedAt', 'desc'),
      limit(120)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: UserActivityLog[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            userId: d.userId,
            shortUserId: d.shortUserId,
            username: d.username,
            userName: d.username ? `@${d.username}` : d.shortUserId,
            module: d.module,
            action: d.action,
            details: d.details,
            timestamp: toIsoString(d.recordedAt),
          };
        });
        onChange(list);
      },
      () => {}
    );
  },

  subscribeToWorkspaceNotes(
    uid: string,
    onChange: (notes: WorkspaceNote[]) => void
  ) {
    const cleanUid = sanitizeId(uid);
    const path = `users/${cleanUid}/notes`;
    const q = query(
      collection(db, 'users', cleanUid, 'notes'),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list: WorkspaceNote[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: d.id,
            userId: d.userId,
            title: String(d.title || 'Untitled Note'),
            content: String(d.content || ''),
            color:
              d.color === 'amber' ||
              d.color === 'emerald' ||
              d.color === 'sky' ||
              d.color === 'rose'
                ? d.color
                : 'slate',
            keepNoteName:
              typeof d.keepNoteName === 'string' ? d.keepNoteName : undefined,
            syncStatus:
              d.syncStatus === 'synced' || d.syncStatus === 'error'
                ? d.syncStatus
                : 'local',
            lastSyncedAt:
              typeof d.lastSyncedAt === 'string' ? d.lastSyncedAt : undefined,
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          };
        });
        onChange(list);
      },
      (error) => logSnapshotListenerError(OperationType.LIST, path, error)
    );
  },

  async saveWorkspaceNote(
    uid: string,
    note: {
      id: string;
      title: string;
      content: string;
      color: WorkspaceNote['color'];
      keepNoteName?: string;
      syncStatus: WorkspaceNote['syncStatus'];
      lastSyncedAt?: string;
      isNew?: boolean;
    }
  ): Promise<void> {
    const cleanUid = sanitizeId(uid);
    const noteId = sanitizeId(note.id);
    const path = `users/${cleanUid}/notes/${noteId}`;
    try {
      const ref = doc(db, 'users', cleanUid, 'notes', noteId);
      const cleanTitle = note.title.trim().slice(0, 160) || 'Untitled Note';
      const cleanContent = note.content.slice(0, 4000);
      if (note.isNew) {
        const payload: Record<string, unknown> = {
          id: noteId,
          userId: cleanUid,
          title: cleanTitle,
          content: cleanContent,
          color: note.color,
          syncStatus: note.syncStatus,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (note.keepNoteName) {
          payload.keepNoteName = note.keepNoteName.slice(0, 200);
        }
        if (note.lastSyncedAt) {
          payload.lastSyncedAt = note.lastSyncedAt.slice(0, 64);
        }
        await setDoc(ref, payload);
      } else {
        const updates: Record<string, unknown> = {
          title: cleanTitle,
          content: cleanContent,
          color: note.color,
          syncStatus: note.syncStatus,
          updatedAt: serverTimestamp(),
        };
        if (note.keepNoteName) {
          updates.keepNoteName = note.keepNoteName.slice(0, 200);
        }
        if (note.lastSyncedAt) {
          updates.lastSyncedAt = note.lastSyncedAt.slice(0, 64);
        }
        await updateDoc(ref, updates);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        note.isNew ? OperationType.CREATE : OperationType.UPDATE,
        path
      );
    }
  },

  async deleteWorkspaceNote(uid: string, noteId: string): Promise<void> {
    const cleanUid = sanitizeId(uid);
    const cleanNoteId = sanitizeId(noteId);
    const path = `users/${cleanUid}/notes/${cleanNoteId}`;
    try {
      await deleteDoc(doc(db, 'users', cleanUid, 'notes', cleanNoteId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async fetchPublicPortalOverlay(): Promise<{
    configPatch: Partial<SiteConfig> | null;
    sliderPhotos: HomeSliderPhoto[];
  }> {
    let configPatch: Partial<SiteConfig> | null = null;
    const sliderPhotos: HomeSliderPhoto[] = [];

    try {
      const cfgSnap = await getDoc(doc(db, 'portal_config', 'public'));
      if (cfgSnap.exists()) {
        const d = cfgSnap.data();
        const patch: Partial<SiteConfig> = {};
        if (typeof d.announcementBanner === 'string' && d.announcementBanner) {
          patch.announcementBanner = d.announcementBanner;
        }
        if (typeof d.maintenanceMode === 'boolean') {
          patch.maintenanceMode = d.maintenanceMode;
        }
        if (typeof d.contactWhatsapp === 'string' && d.contactWhatsapp) {
          patch.contactWhatsapp = d.contactWhatsapp;
        }
        if (typeof d.contactTelegramHandle === 'string' && d.contactTelegramHandle) {
          patch.contactTelegramHandle = d.contactTelegramHandle;
        }
        if (typeof d.contactTelegramUrl === 'string' && d.contactTelegramUrl) {
          patch.contactTelegramUrl = d.contactTelegramUrl;
        }
        if (typeof d.contactEmail === 'string' && d.contactEmail) {
          patch.contactEmail = d.contactEmail;
        }
        if (typeof d.contactAddress === 'string' && d.contactAddress) {
          patch.contactAddress = d.contactAddress;
        }
        if (typeof d.superAdminName === 'string' && d.superAdminName) {
          patch.superAdminName = d.superAdminName;
        }
        if (typeof d.superAdminTitle === 'string' && d.superAdminTitle) {
          patch.superAdminTitle = d.superAdminTitle;
        }
        if (typeof d.superAdminAvatarUrl === 'string' && d.superAdminAvatarUrl) {
          patch.superAdminAvatarUrl = d.superAdminAvatarUrl;
        }
        if (typeof d.superAdminBio === 'string' && d.superAdminBio) {
          patch.superAdminBio = d.superAdminBio;
        }
        if (typeof d.superAdminCity === 'string' && d.superAdminCity) {
          patch.superAdminCity = d.superAdminCity;
        }
        if (Object.keys(patch).length > 0) {
          configPatch = patch;
        }
      }
    } catch {
      // Non-fatal read fallback
    }

    try {
      const q = query(
        collection(db, 'portal_config', 'public', 'slider_photos'),
        where('isPublic', '==', true),
        limit(7)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        if (typeof d.imageUrl === 'string' && d.imageUrl.length >= 5) {
          sliderPhotos.push({
            id: typeof d.id === 'string' ? d.id : docSnap.id,
            title: typeof d.title === 'string' ? d.title : 'Promo Highlight',
            imageUrl: d.imageUrl,
            linkUrl: typeof d.linkUrl === 'string' ? d.linkUrl : undefined,
            naturalWidth:
              typeof d.naturalWidth === 'number' && Number.isFinite(d.naturalWidth)
                ? Math.floor(d.naturalWidth)
                : undefined,
            naturalHeight:
              typeof d.naturalHeight === 'number' && Number.isFinite(d.naturalHeight)
                ? Math.floor(d.naturalHeight)
                : undefined,
            uploadedAt: toIsoString(d.createdAt),
          });
        }
      });
    } catch {
      // Non-fatal read fallback
    }

    return { configPatch, sliderPhotos };
  },

  async savePublicPortalConfigToCloud(siteConfig: Partial<SiteConfig>): Promise<void> {
    const path = 'portal_config/public';
    try {
      const payload: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (typeof siteConfig.announcementBanner === 'string') {
        payload.announcementBanner = siteConfig.announcementBanner.trim().slice(0, 300);
      }
      if (typeof siteConfig.maintenanceMode === 'boolean') {
        payload.maintenanceMode = siteConfig.maintenanceMode;
      }
      if (typeof siteConfig.contactWhatsapp === 'string') {
        payload.contactWhatsapp = siteConfig.contactWhatsapp.trim().slice(0, 32);
      }
      if (typeof siteConfig.contactTelegramHandle === 'string') {
        payload.contactTelegramHandle = siteConfig.contactTelegramHandle.trim().slice(0, 64);
      }
      if (typeof siteConfig.contactTelegramUrl === 'string') {
        payload.contactTelegramUrl = siteConfig.contactTelegramUrl.trim().slice(0, 200);
      }
      if (typeof siteConfig.contactEmail === 'string') {
        payload.contactEmail = siteConfig.contactEmail.trim().slice(0, 120);
      }
      if (typeof siteConfig.contactAddress === 'string') {
        payload.contactAddress = siteConfig.contactAddress.trim().slice(0, 200);
      }
      if (typeof siteConfig.superAdminName === 'string') {
        payload.superAdminName = siteConfig.superAdminName.trim().slice(0, 80);
      }
      if (typeof siteConfig.superAdminTitle === 'string') {
        payload.superAdminTitle = siteConfig.superAdminTitle.trim().slice(0, 120);
      }
      if (
        typeof siteConfig.superAdminAvatarUrl === 'string' &&
        siteConfig.superAdminAvatarUrl.trim().length <= 500
      ) {
        payload.superAdminAvatarUrl = siteConfig.superAdminAvatarUrl.trim();
      }
      if (typeof siteConfig.superAdminBio === 'string') {
        payload.superAdminBio = siteConfig.superAdminBio.trim().slice(0, 400);
      }
      if (typeof siteConfig.superAdminCity === 'string') {
        payload.superAdminCity = siteConfig.superAdminCity.trim().slice(0, 80);
      }
      await setDoc(doc(db, 'portal_config', 'public'), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },

  async addPublicSliderPhotoToCloud(photo: HomeSliderPhoto): Promise<void> {
    if (!photo.imageUrl || photo.imageUrl.length < 5 || photo.imageUrl.length > 450000) {
      return;
    }
    const cleanPhotoId = sanitizeId(photo.id || `slide_${Date.now()}`);
    const path = `portal_config/public/slider_photos/${cleanPhotoId}`;
    try {
      const payload: Record<string, unknown> = {
        id: cleanPhotoId,
        imageUrl: photo.imageUrl,
        isPublic: true,
        createdAt: serverTimestamp(),
      };
      if (photo.title && photo.title.trim()) {
        payload.title = photo.title.trim().slice(0, 120);
      }
      if (photo.linkUrl && photo.linkUrl.trim()) {
        payload.linkUrl = photo.linkUrl.trim().slice(0, 300);
      }
      if (
        typeof photo.naturalWidth === 'number' &&
        Number.isFinite(photo.naturalWidth) &&
        photo.naturalWidth >= 1 &&
        photo.naturalWidth <= 10000
      ) {
        payload.naturalWidth = Math.floor(photo.naturalWidth);
      }
      if (
        typeof photo.naturalHeight === 'number' &&
        Number.isFinite(photo.naturalHeight) &&
        photo.naturalHeight >= 1 &&
        photo.naturalHeight <= 10000
      ) {
        payload.naturalHeight = Math.floor(photo.naturalHeight);
      }
      await setDoc(doc(db, 'portal_config', 'public', 'slider_photos', cleanPhotoId), payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  },

  async deletePublicSliderPhotoFromCloud(photoId: string): Promise<void> {
    const cleanPhotoId = sanitizeId(photoId);
    const path = `portal_config/public/slider_photos/${cleanPhotoId}`;
    try {
      await deleteDoc(doc(db, 'portal_config', 'public', 'slider_photos', cleanPhotoId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  },

  async syncPlayerDirectoryEntry(user: UserProfile): Promise<void> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || !user.id || fbUser.uid !== user.id) return;
    if (!user.shortUserId || !/^(RGN[0-9]{2,6}[A-Z]{2}|PLAYERRK[0-9]{2,6}|RAINAKSH)$/.test(user.shortUserId)) {
      return;
    }
    const path = `player_directory/${fbUser.uid}`;
    try {
      const payload: Record<string, unknown> = {
        uid: fbUser.uid,
        shortUserId: user.shortUserId,
        displayName: (user.name || user.shortUserId).trim().slice(0, 100),
        avatarUrl:
          user.avatarUrl && !user.avatarUrl.startsWith('data:') && user.avatarUrl.length <= 500
            ? user.avatarUrl
            : DEFAULT_AVATAR_URL,
        avatarFrame: (user.avatarFrame || 'frame_none').slice(0, 48),
        level: Math.max(1, Math.min(9999, Math.floor(Number(user.level) || 1))),
        charmPoints: Math.max(0, Math.min(100000000, Math.floor(Number(user.charmPoints) || 0))),
        isPublic: true,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'player_directory', fbUser.uid), payload);
    } catch (error) {
      console.warn('Player directory sync skipped:', error instanceof Error ? error.message : error);
    }
  },

  async listPlayerDirectory(excludeUid?: string): Promise<
    Array<{
      uid: string;
      name: string;
      shortUserId: string;
      avatarUrl: string;
      level: number;
      charmPoints: number;
    }>
  > {
    if (!auth.currentUser) return [];
    const path = 'player_directory';
    try {
      const q = query(
        collection(db, path),
        where('isPublic', '==', true),
        limit(24)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            uid: String(d.uid || docSnap.id),
            name: String(d.displayName || d.shortUserId || 'Player'),
            shortUserId: String(d.shortUserId || ''),
            avatarUrl:
              typeof d.avatarUrl === 'string' && d.avatarUrl
                ? d.avatarUrl
                : DEFAULT_AVATAR_URL,
            level: Number.isFinite(Number(d.level)) ? Math.max(1, Number(d.level)) : 1,
            charmPoints: Number.isFinite(Number(d.charmPoints))
              ? Math.max(0, Number(d.charmPoints))
              : 0,
          };
        })
        .filter((p) => !excludeUid || p.uid !== excludeUid);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  },

  async sendGiftViaFirestore(params: {
    user: UserProfile;
    toUid?: string;
    toName: string;
    toAvatarUrl?: string;
    giftId: string;
    giftName: string;
    giftIcon: string;
    quantity: number;
    grossCost: number;
    senderCashback: number;
    senderNetDeduct: number;
    receiverCoins: number;
    charmGain: number;
    isPrivate: boolean;
    roomId?: string;
    flirtLine: string;
    comboStreak?: number;
  }): Promise<{
    eventId: string;
    coinsBalanceAfter: number;
    charmPointsAfter: number;
    activenessAfter: number;
    xpAfter: number;
    timestamp: string;
  }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified) {
      throw new Error('Please sign in with Google to send gifts in Free Cloud Mode.');
    }
    const uid = fbUser.uid;
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      throw new Error('Player profile not synced to Cloud yet. Please sign in again.');
    }
    const d = snap.data();
    const curCoins = Number.isFinite(Number(d.coinsBalance)) ? Math.max(0, Math.floor(Number(d.coinsBalance))) : 0;
    const curCharm = Number.isFinite(Number(d.charmPoints)) ? Math.max(0, Math.floor(Number(d.charmPoints))) : 0;
    const curActiveness = Number.isFinite(Number(d.activeness)) ? Math.max(0, Math.floor(Number(d.activeness))) : 0;
    const curXp = Number.isFinite(Number(d.xp)) ? Math.max(0, Math.floor(Number(d.xp))) : 0;

    const grossCost = Math.max(1, Math.floor(params.grossCost));
    const netDeduct = Math.max(0, Math.min(grossCost, Math.floor(params.senderNetDeduct)));
    const cashback = Math.max(0, Math.min(grossCost, Math.floor(params.senderCashback)));
    const charmGain = Math.max(0, Math.min(50000, Math.floor(params.charmGain)));
    const receiverCoins = Math.max(0, Math.min(10000000, Math.floor(params.receiverCoins)));
    const qty = Math.max(1, Math.min(99, Math.floor(params.quantity)));

    if (curCoins < netDeduct) {
      throw new Error(`Insufficient Gold Coins (Need ${netDeduct}, Available ${curCoins}).`);
    }

    const coinsBalanceAfter = Math.max(0, curCoins - netDeduct);
    const charmPointsAfter = Math.min(100000000, curCharm + charmGain);
    const activenessAfter = Math.min(100, curActiveness + Math.min(15, Math.max(2, Math.floor(qty * 2))));
    const xpGain = Math.min(500, Math.max(5, Math.floor(grossCost / 10)));
    const xpAfter = Math.min(100000000, curXp + xpGain);

    const eventId = sanitizeId(`gft_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    const histId = sanitizeId(`vh_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
    const batch = writeBatch(db);

    batch.update(userRef, {
      coinsBalance: coinsBalanceAfter,
      charmPoints: charmPointsAfter,
      activeness: activenessAfter,
      xp: xpAfter,
      updatedAt: serverTimestamp(),
    });

    const giftPayload: Record<string, unknown> = {
      id: eventId,
      fromUid: uid,
      fromName: (params.user.name || params.user.shortUserId || 'Player').slice(0, 100),
      toName: (params.toName || 'Party Stage').slice(0, 100),
      giftId: sanitizeId(params.giftId).slice(0, 48),
      giftName: params.giftName.slice(0, 80),
      giftIcon: (params.giftIcon || '🎁').slice(0, 16),
      quantity: qty,
      grossCost,
      senderCashback: cashback,
      senderNetDeduct: netDeduct,
      receiverCoins,
      charmGain,
      isPrivate: Boolean(params.isPrivate),
      flirtLine: (params.flirtLine || '').slice(0, 200),
      createdAt: serverTimestamp(),
    };
    if (params.toUid && params.toUid.trim()) {
      giftPayload.toUid = params.toUid.trim().slice(0, 128);
    }
    if (
      params.toAvatarUrl &&
      !params.toAvatarUrl.startsWith('data:') &&
      params.toAvatarUrl.length <= 500
    ) {
      giftPayload.toAvatarUrl = params.toAvatarUrl;
    }
    if (params.roomId && params.roomId.trim()) {
      giftPayload.roomId = params.roomId.trim().slice(0, 64);
    }
    batch.set(doc(db, 'gift_events', eventId), giftPayload);

    batch.set(doc(db, 'users', uid, 'histories', histId), {
      id: histId,
      userId: uid,
      ledgerType: 'gift',
      summary: `Sent ${qty}x ${params.giftName} to ${params.toName}${params.isPrivate ? ' [PRIVATE]' : ''} (+${charmGain} Charm)`.slice(0, 400),
      amountCoins: -netDeduct,
      recordedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return {
        eventId,
        coinsBalanceAfter,
        charmPointsAfter,
        activenessAfter,
        xpAfter,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `gift_events/${eventId}`);
    }
  },

  async listUserGiftEvents(uid: string): Promise<{
    counts: Record<string, number>;
    received: Array<{
      id: string;
      giftId: string;
      giftName: string;
      senderName: string;
      count: number;
      charmBoost: number;
      receivedCoins: number;
      isPrivate?: boolean;
      timestamp: string;
    }>;
  }> {
    if (!auth.currentUser || !uid) return { counts: {}, received: [] };
    try {
      const sentQ = query(
        collection(db, 'gift_events'),
        where('fromUid', '==', uid),
        limit(40)
      );
      const recvQ = query(
        collection(db, 'gift_events'),
        where('toUid', '==', uid),
        limit(40)
      );
      const [sentSnap, recvSnap] = await Promise.all([getDocs(sentQ), getDocs(recvQ)]);
      const counts: Record<string, number> = {};
      const addCount = (gid: string, qty: number) => {
        if (!gid) return;
        counts[gid] = (counts[gid] || 0) + Math.max(1, qty);
      };
      sentSnap.docs.forEach((docSnap) => {
        const d = docSnap.data();
        addCount(String(d.giftId || ''), Number(d.quantity) || 1);
      });
      const received = recvSnap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          const gid = String(d.giftId || '');
          const qty = Number(d.quantity) || 1;
          addCount(gid, qty);
          return {
            id: String(d.id || docSnap.id),
            giftId: gid,
            giftName: String(d.giftName || 'Gift'),
            senderName: String(d.fromName || 'Player'),
            count: qty,
            charmBoost: Number(d.charmGain) || 0,
            receivedCoins: Number(d.receiverCoins) || 0,
            isPrivate: Boolean(d.isPrivate),
            timestamp: toIsoString(d.createdAt),
          };
        })
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
      return { counts, received };
    } catch (error) {
      console.warn('Gift events load skipped:', error instanceof Error ? error.message : error);
      return { counts: {}, received: [] };
    }
  },

  async getFamilyDailyState(
    uid: string,
    dateKey: string
  ): Promise<{
    dateKey: string;
    activeness: number;
    spinsUsed: number;
    familyPoints: number;
    completedTasks: string[];
    claimedChests: string[];
    lastPrize?: string;
  }> {
    const empty = {
      dateKey,
      activeness: 0,
      spinsUsed: 0,
      familyPoints: 0,
      completedTasks: [] as string[],
      claimedChests: [] as string[],
    };
    if (!auth.currentUser || !uid || auth.currentUser.uid !== uid) return empty;
    const path = `users/${uid}/family_state/${dateKey}`;
    try {
      const snap = await getDoc(doc(db, 'users', uid, 'family_state', dateKey));
      if (!snap.exists()) return empty;
      const d = snap.data();
      return {
        dateKey,
        activeness: Number.isFinite(Number(d.activeness)) ? Math.max(0, Math.min(100, Number(d.activeness))) : 0,
        spinsUsed: Number.isFinite(Number(d.spinsUsed)) ? Math.max(0, Math.min(5, Number(d.spinsUsed))) : 0,
        familyPoints: Number.isFinite(Number(d.familyPoints)) ? Math.max(0, Number(d.familyPoints)) : 0,
        completedTasks: Array.isArray(d.completedTasks) ? d.completedTasks.map(String).slice(0, 12) : [],
        claimedChests: Array.isArray(d.claimedChests) ? d.claimedChests.map(String).slice(0, 6) : [],
        lastPrize: typeof d.lastPrize === 'string' ? d.lastPrize : undefined,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  },

  async saveFamilyStateWithReward(params: {
    uid: string;
    dateKey: string;
    nextState: {
      activeness: number;
      spinsUsed: number;
      familyPoints: number;
      completedTasks: string[];
      claimedChests: string[];
      lastPrize?: string;
    };
    coinsDelta?: number;
    charmDelta?: number;
    xpDelta?: number;
    summary: string;
  }): Promise<{ coinsBalanceAfter?: number; charmPointsAfter?: number; activenessAfter?: number }> {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.emailVerified || fbUser.uid !== params.uid) {
      throw new Error('Please sign in with Google to save Family progress.');
    }
    const uid = fbUser.uid;
    const path = `users/${uid}/family_state/${params.dateKey}`;
    const statePayload: Record<string, unknown> = {
      dateKey: params.dateKey,
      userId: uid,
      activeness: Math.max(0, Math.min(100, Math.floor(params.nextState.activeness))),
      spinsUsed: Math.max(0, Math.min(5, Math.floor(params.nextState.spinsUsed))),
      familyPoints: Math.max(0, Math.min(1000000, Math.floor(params.nextState.familyPoints))),
      completedTasks: params.nextState.completedTasks.slice(0, 12),
      claimedChests: params.nextState.claimedChests.slice(0, 6),
      updatedAt: serverTimestamp(),
    };
    if (params.nextState.lastPrize) {
      statePayload.lastPrize = params.nextState.lastPrize.slice(0, 160);
    }

    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'family_state', params.dateKey), statePayload);

    const coinsDelta = Math.max(0, Math.min(600, Math.floor(params.coinsDelta || 0)));
    const charmDelta = Math.max(0, Math.min(200, Math.floor(params.charmDelta || 0)));
    const xpDelta = Math.max(0, Math.min(250, Math.floor(params.xpDelta || 0)));

    let coinsBalanceAfter: number | undefined;
    let charmPointsAfter: number | undefined;
    let activenessAfter: number | undefined;

    if (coinsDelta > 0 || charmDelta > 0 || xpDelta > 0) {
      const userSnap = await getDoc(doc(db, 'users', uid));
      if (userSnap.exists()) {
        const u = userSnap.data();
        const curCoins = Number.isFinite(Number(u.coinsBalance)) ? Math.max(0, Math.floor(Number(u.coinsBalance))) : 0;
        const curCharm = Number.isFinite(Number(u.charmPoints)) ? Math.max(0, Math.floor(Number(u.charmPoints))) : 0;
        const curXp = Number.isFinite(Number(u.xp)) ? Math.max(0, Math.floor(Number(u.xp))) : 0;
        coinsBalanceAfter = Math.min(100000000, curCoins + coinsDelta);
        charmPointsAfter = Math.min(100000000, curCharm + charmDelta);
        activenessAfter = Math.max(0, Math.min(100, Math.floor(params.nextState.activeness)));
        batch.update(doc(db, 'users', uid), {
          coinsBalance: coinsBalanceAfter,
          charmPoints: charmPointsAfter,
          activeness: activenessAfter,
          xp: Math.min(100000000, curXp + xpDelta),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const histId = sanitizeId(`vfam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    batch.set(doc(db, 'users', uid, 'histories', histId), {
      id: histId,
      userId: uid,
      ledgerType: coinsDelta > 0 ? 'coins_claim' : 'task',
      summary: params.summary.slice(0, 400),
      amountCoins: coinsDelta,
      recordedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return { coinsBalanceAfter, charmPointsAfter, activenessAfter };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  },
};
