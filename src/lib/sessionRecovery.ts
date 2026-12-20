import { LiveApi } from './realtimeClient';
import type { PendingRegistrationState, ServerUserRecord } from '../types';

export type PendingRegistrationDraft = PendingRegistrationState;

export interface PersistedPlayerSession {
  uid: string;
  token: string;
  expiresAt: number;
  shortUserId?: string;
  username?: string;
  savedAt: string;
  /** Non-sensitive public UI profile snapshot for instant zero-flash startup */
  cachedProfile?: Partial<ServerUserRecord>;
}

const PLAYER_SESSION_KEY = 'rgn_persistent_player_session';
const LEGACY_TAB_SESSION_KEY = 'iois_tab_player_session';
const PENDING_REG_KEY = 'iois_tab_pending_reg';

let inMemoryPendingReg: PendingRegistrationDraft | null = null;
let inMemoryPlayerSession: PersistedPlayerSession | null = null;

function readStorage<T>(store: Storage | undefined, key: string): T | null {
  if (typeof window === 'undefined' || !store) return null;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(store: Storage | undefined, key: string, value: unknown): void {
  if (typeof window === 'undefined' || !store) return;
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-mode restriction errors
  }
}

function removeStorage(store: Storage | undefined, key: string): void {
  if (typeof window === 'undefined' || !store) return;
  try {
    store.removeItem(key);
  } catch {
    // Ignore
  }
}

function getLocalStore(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function getSessionStore(): Storage | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

function sanitizeCachedProfile(
  profile?: Partial<ServerUserRecord>
): Partial<ServerUserRecord> | undefined {
  if (!profile) return undefined;
  return {
    uid: profile.uid,
    shortUserId: profile.shortUserId,
    fixedRoomId: profile.fixedRoomId,
    fixedGamingId: profile.fixedGamingId,
    username: profile.username,
    name: profile.name,
    email: profile.email,
    avatarUrl: profile.avatarUrl,
    avatarFrame: profile.avatarFrame,
    equippedSkin: profile.equippedSkin,
    role: profile.role,
    tier: profile.tier,
    joinedDate: profile.joinedDate,
    kycStatus: profile.kycStatus,
    coinsBalance: profile.coinsBalance,
    xp: profile.xp,
    level: profile.level,
    charmPoints: profile.charmPoints,
    activeness: profile.activeness,
    gamesPlayed: profile.gamesPlayed,
    gamesWon: profile.gamesWon,
    winStreak: profile.winStreak,
    bestWinStreak: profile.bestWinStreak,
    approvalStatus: profile.approvalStatus,
    membershipTier: profile.membershipTier,
    canAccessControl: Boolean(profile.canAccessControl),
    hasControlPassword: Boolean(profile.hasControlPassword),
    isMasterOwner: Boolean(profile.isMasterOwner || profile.uid === 'admin_rainaksh'),
    equippedTitle: profile.equippedTitle,
    equippedBadge: profile.equippedBadge,
  };
}

let hasCloudPendingDraft = false;

export function loadPendingRegistration(): PendingRegistrationDraft | null {
  if (!inMemoryPendingReg) {
    inMemoryPendingReg =
      readStorage<PendingRegistrationDraft>(getLocalStore(), PENDING_REG_KEY) ||
      readStorage<PendingRegistrationDraft>(getSessionStore(), PENDING_REG_KEY);
    if (inMemoryPendingReg) {
      hasCloudPendingDraft = true;
    }
  }
  return inMemoryPendingReg;
}

export function savePendingRegistration(
  draft: PendingRegistrationDraft,
  options?: { skipCloud?: boolean }
): void {
  inMemoryPendingReg = draft;
  const { password: _omittedPassword, ...cloudSafeDraft } = draft;
  writeStorage(getLocalStore(), PENDING_REG_KEY, cloudSafeDraft);
  writeStorage(getSessionStore(), PENDING_REG_KEY, cloudSafeDraft);
  if (!options?.skipCloud) {
    hasCloudPendingDraft = true;
    void LiveApi.savePendingRegistrationCloud(cloudSafeDraft).catch(() => {});
  }
}

export function clearPendingRegistration(options?: { skipCloud?: boolean }): void {
  const hadDraft = Boolean(
    hasCloudPendingDraft ||
      inMemoryPendingReg ||
      readStorage<PendingRegistrationDraft>(getLocalStore(), PENDING_REG_KEY) ||
      readStorage<PendingRegistrationDraft>(getSessionStore(), PENDING_REG_KEY)
  );
  inMemoryPendingReg = null;
  hasCloudPendingDraft = false;
  removeStorage(getLocalStore(), PENDING_REG_KEY);
  removeStorage(getSessionStore(), PENDING_REG_KEY);
  if (!options?.skipCloud && hadDraft) {
    void LiveApi.clearPendingRegistrationCloud().catch(() => {});
  }
}

export function loadPersistedPlayerSession(): PersistedPlayerSession | null {
  if (inMemoryPlayerSession?.token) {
    return inMemoryPlayerSession;
  }

  const fromLocal = readStorage<PersistedPlayerSession>(getLocalStore(), PLAYER_SESSION_KEY);
  if (fromLocal?.token && fromLocal.uid) {
    inMemoryPlayerSession = fromLocal;
    return inMemoryPlayerSession;
  }

  // Seamless one-time migration from legacy sessionStorage key
  const fromLegacy = readStorage<PersistedPlayerSession>(getSessionStore(), LEGACY_TAB_SESSION_KEY);
  if (fromLegacy?.token && fromLegacy.uid) {
    inMemoryPlayerSession = fromLegacy;
    writeStorage(getLocalStore(), PLAYER_SESSION_KEY, fromLegacy);
    removeStorage(getSessionStore(), LEGACY_TAB_SESSION_KEY);
    return inMemoryPlayerSession;
  }

  return null;
}

export function savePersistedPlayerSession(session: PersistedPlayerSession): void {
  const safeSession: PersistedPlayerSession = {
    uid: session.uid,
    token: session.token,
    expiresAt: session.expiresAt,
    shortUserId: session.shortUserId,
    username: session.username,
    savedAt: session.savedAt,
    cachedProfile: sanitizeCachedProfile(
      session.cachedProfile || inMemoryPlayerSession?.cachedProfile
    ),
  };
  inMemoryPlayerSession = safeSession;
  writeStorage(getLocalStore(), PLAYER_SESSION_KEY, safeSession);
}

export function clearPersistedPlayerSession(): void {
  inMemoryPlayerSession = null;
  removeStorage(getLocalStore(), PLAYER_SESSION_KEY);
  removeStorage(getSessionStore(), LEGACY_TAB_SESSION_KEY);
}

export function subscribeToSessionChanges(
  onChanged: (next: PersistedPlayerSession | null) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key !== PLAYER_SESSION_KEY) return;
    if (!event.newValue) {
      inMemoryPlayerSession = null;
      onChanged(null);
      return;
    }
    try {
      const parsed = JSON.parse(event.newValue) as PersistedPlayerSession;
      if (parsed?.token && parsed.uid) {
        inMemoryPlayerSession = parsed;
        onChanged(parsed);
      }
    } catch {
      // Ignore malformed external storage writes
    }
  };
  try {
    window.addEventListener('storage', handleStorage);
  } catch {
    return () => {};
  }
  return () => {
    try {
      window.removeEventListener('storage', handleStorage);
    } catch {
      // Ignore cleanup errors in restricted contexts
    }
  };
}
