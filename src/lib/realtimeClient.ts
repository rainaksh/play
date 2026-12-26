import type {
  AdminSheetLink,
  ArenaLeaderboardEntry,
  ArenaTriviaQuestion,
  ClientPreferencesState,
  ContactInquiryMessage,
  CustomTournament,
  DirectChatMessage,
  FriendRecord,
  FriendRelationshipTag,
  GlobalChatMessage,
  GuildFamilyRecord,
  HomeSliderPhoto,
  KbcQuizMode,
  KbcQuizResponse,
  LiveRoomSeat,
  MomentPost,
  MultiplayerGameRoomState,
  MultiplayerRoomSummary,
  PendingRegistrationState,
  PlaylistTrack,
  PrivacyPrefs,
  PushNotification,
  ServerUserRecord,
  SiteConfig,
  SponsorResolvedCard,
  SquadChatMessage,
  SquadMember,
  StoryItem,
  UpiPaymentOrder,
  UpiPaymentPlan,
  UserActivityLog,
  UserDetailsSheetRow,
  UserVaultLedger,
  VoiceRoomCategory,
  VoiceRoomSummary,
  VoiceRoomTheme,
} from '../types';

export interface RoomChatMessage {
  id: string;
  sender: string;
  shortUserId?: string;
  text: string;
  timestamp: string;
  kind?: 'chat' | 'system' | 'gift';
}

export interface RoomSnapshot {
  roomId?: string;
  title?: string;
  category?: VoiceRoomCategory;
  announcement?: string;
  hostUid?: string;
  hostName?: string;
  theme?: VoiceRoomTheme;
  lockedSeats?: number[];
  listenerCount?: number;
  seats: LiveRoomSeat[];
  chatMessages: RoomChatMessage[];
  onlineUsers: number;
  leaderboard: ArenaLeaderboardEntry[];
  gameRooms?: MultiplayerRoomSummary[];
}

export type WsMessageHandler = (msg: { type: string; payload: unknown }) => void;

const DEFAULT_GITHUB_LIVE_BACKEND_URL = 'https://rainaksh-gaming-network-api.onrender.com';

const TRUSTED_API_HOST_PATTERNS: RegExp[] = [
  /\.run\.app$/i,
  /\.onrender\.com$/i,
  /\.up\.railway\.app$/i,
  /\.web\.app$/i,
  /\.firebaseapp\.com$/i,
  /\.pages\.dev$/i,
  /\.netlify\.app$/i,
  /\.vercel\.app$/i,
];

function isTrustedApiOverride(url: URL): boolean {
  if (url.protocol === 'http:') {
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  }
  if (url.protocol !== 'https:') return false;
  return TRUSTED_API_HOST_PATTERNS.some((re) => re.test(url.hostname));
}

export function isGitHubPagesHost(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.location.hostname.toLowerCase().endsWith('.github.io')
  );
}

export function isStaticHostWithoutBackend(): boolean {
  return isGitHubPagesHost() && !getApiBaseUrl();
}

export function getApiBaseUrl(): string {
  const envBase = (import.meta.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    try {
      const apiOverride = new URLSearchParams(window.location.search).get('api')?.trim();
      if (apiOverride) {
        const parsed = new URL(apiOverride);
        if (isTrustedApiOverride(parsed)) {
          return parsed.origin;
        }
      }
    } catch {
      // Ignore malformed api query parameter
    }
    if (envBase) {
      return envBase;
    }
    if (isGitHubPagesHost()) {
      return DEFAULT_GITHUB_LIVE_BACKEND_URL;
    }
    return '';
  }
  return envBase;
}

export function isCrossOriginApi(): boolean {
  const base = getApiBaseUrl();
  if (!base || typeof window === 'undefined') return false;
  return base.toLowerCase() !== window.location.origin.toLowerCase();
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function resolveWsUrl(): string {
  const base = getApiBaseUrl();
  if (base) {
    return `${base.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:')}/ws`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}

class RealtimeHubClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<WsMessageHandler>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;
  private activeUserId: string | null = null;
  private activeToken: string | null = null;
  private identifiedUserId: string | null = null;
  private pendingQueue: Array<{ type: string; payload: Record<string, unknown> }> = [];

  connect() {
    if (typeof window === 'undefined' || this.destroyed || isStaticHostWithoutBackend()) return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const url = resolveWsUrl();
    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onopen = () => {
        if (this.activeUserId) {
          this.identifiedUserId = this.activeUserId;
          this.send('user:online', {
            userId: this.activeUserId,
            ...(this.activeToken ? { token: this.activeToken } : {}),
          });
        }
        const queued = this.pendingQueue.splice(0, 20);
        for (const item of queued) {
          socket.send(JSON.stringify(item));
        }
      };

      socket.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as { type: string; payload: unknown };
          this.listeners.forEach((cb) => cb(parsed));
        } catch {
          // Ignore invalid payloads
        }
      };

      socket.onclose = () => {
        this.identifiedUserId = null;
        if (!this.destroyed) {
          this.reconnectTimer = setTimeout(() => this.connect(), 2500);
        }
      };

      socket.onerror = () => {
        // Close triggers reconnect cleanly
      };
    } catch {
      this.reconnectTimer = setTimeout(() => this.connect(), 3000);
    }
  }

  identify(userId: string, token?: string | null) {
    this.activeUserId = userId;
    if (token !== undefined) {
      this.activeToken = token || null;
    }
    this.connect();
    if (
      this.ws &&
      this.ws.readyState === WebSocket.OPEN &&
      this.identifiedUserId !== userId
    ) {
      this.identifiedUserId = userId;
      this.send('user:online', {
        userId,
        ...(this.activeToken ? { token: this.activeToken } : {}),
      });
    }
  }

  getToken(): string | null {
    return this.activeToken;
  }

  clearIdentity() {
    if (this.activeUserId && this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.send('user:offline', { userId: this.activeUserId });
    }
    this.activeUserId = null;
    this.activeToken = null;
    this.identifiedUserId = null;
  }

  subscribe(handler: WsMessageHandler): () => void {
    this.destroyed = false;
    this.listeners.add(handler);
    this.connect();
    return () => {
      this.listeners.delete(handler);
    };
  }

  send(type: string, payload: Record<string, unknown>) {
    const withToken =
      this.activeToken && payload.token === undefined
        ? { ...payload, token: this.activeToken }
        : payload;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type, payload: withToken }));
    } else {
      this.pendingQueue.push({ type, payload: withToken });
      if (this.pendingQueue.length > 25) {
        this.pendingQueue.shift();
      }
      this.connect();
    }
  }

  disconnect() {
    this.destroyed = true;
    this.identifiedUserId = null;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const realtimeHub = new RealtimeHubClient();

function isTransientNetworkStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504 || status === 408;
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error('Network is slow right now. Please check your connection and try again.');
    }
    if (externalSignal?.aborted) {
      throw err;
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', forwardAbort);
    }
  }
}

async function jsonRequest<T>(
  url: string,
  options?: RequestInit & { timeoutMs?: number; retryTransient?: number }
): Promise<T> {
  if (isStaticHostWithoutBackend() && !/^https?:\/\//i.test(url)) {
    const err = new Error(
      'GitHub Pages static mode active hai — live backend actions ke liye server URL connect karein.'
    ) as Error & { code?: string };
    err.code = 'BACKEND_UNREACHABLE';
    throw err;
  }
  const { timeoutMs = 15000, retryTransient = 0, signal, ...fetchOptions } = options || {};
  const customHeaders = (fetchOptions.headers || {}) as Record<string, string>;
  const activePlayerTok = realtimeHub.getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'IOIS-Web',
    ...customHeaders,
  };
  if (!headers.Authorization && !headers.authorization && activePlayerTok) {
    headers.Authorization = `Bearer ${activePlayerTok}`;
  }

  let attempt = 0;
  let lastError: unknown = null;
  while (attempt <= retryTransient) {
    try {
      const res = await fetchWithTimeout(
        resolveApiUrl(url),
        {
          credentials: 'include',
          ...fetchOptions,
          headers,
        },
        timeoutMs,
        signal ?? undefined
      );
      if (isTransientNetworkStatus(res.status) && attempt < retryTransient) {
        attempt += 1;
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      return data;
    } catch (err) {
      lastError = err;
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (isAbort || attempt >= retryTransient) {
        throw err;
      }
      attempt += 1;
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Request failed');
}

export const LiveApi = {
  getApiHealth(): Promise<{
    ok: boolean;
    platform: string;
    uptimeSeconds: number;
    registeredUsers: number;
    onlineUsers: number;
    activeGuilds: number;
    globalMessages: number;
    firebaseProjectId: string;
    firestoreDatabaseId: string;
    timestamp: string;
  }> {
    return jsonRequest('/api/health');
  },

  getSiteConfig(): Promise<{
    siteConfig: SiteConfig;
    adminConfigured: boolean;
    requiresBootstrap: boolean;
  }> {
    return jsonRequest('/api/site-config');
  },

  syncFirebaseSession(payload: {
    idToken: string;
    shortUserId?: string;
    referredByCode?: string;
  }): Promise<{
    ok: boolean;
    user: ServerUserRecord;
    token: string;
    expiresAt: number;
    adminToken?: string | null;
    clientPrefs?: ClientPreferencesState;
  }> {
    return jsonRequest('/api/auth/firebase-session', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  checkAvailability(
    params: { username?: string; email?: string },
    options?: { signal?: AbortSignal }
  ): Promise<{
    usernameAvailable: boolean;
    usernameReason: string | null;
    emailAvailable: boolean;
    emailReason: string | null;
  }> {
    const qs = new URLSearchParams();
    if (params.username) qs.set('username', params.username);
    if (params.email) qs.set('email', params.email);
    return jsonRequest(`/api/auth/check-availability?${qs.toString()}`, {
      signal: options?.signal,
      timeoutMs: 8000,
    });
  },

  registerAccount(payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    city?: string;
    bio?: string;
    freeFireUid?: string;
    pubgBgmiId?: string;
    wePlayId?: string;
    referredByCode?: string;
    payoutUpiId?: string;
  }): Promise<{
    user: ServerUserRecord;
    token: string;
    expiresAt: number;
    recoveryKey?: string;
    welcomeNotification?: PushNotification | null;
    clientPrefs?: ClientPreferencesState;
  }> {
    return jsonRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 18000,
    });
  },

  rotateRecoveryKey(
    playerToken?: string | null
  ): Promise<{ ok: boolean; recoveryKey: string; hasRecoveryKey: boolean }> {
    return jsonRequest('/api/auth/me/recovery-key', {
      method: 'POST',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      timeoutMs: 12000,
    });
  },

  findMyUserId(payload: {
    email: string;
    recoveryKey?: string;
    password?: string;
  }): Promise<{
    ok: boolean;
    shortUserId: string;
    fixedRoomId: string;
    fixedGamingId: string;
    username: string | null;
  }> {
    return jsonRequest('/api/auth/recovery/find-id', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 15000,
    });
  },

  resetPasswordWithRecovery(payload: {
    email: string;
    recoveryKey?: string;
    resetCode?: string;
    newPassword: string;
  }): Promise<{
    ok: boolean;
    shortUserId: string;
    fixedRoomId: string;
    fixedGamingId: string;
    message: string;
  }> {
    return jsonRequest('/api/auth/recovery/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 15000,
    });
  },

  submitRecoveryRequest(payload: {
    email: string;
    name: string;
    city?: string;
    note?: string;
  }): Promise<{ ok: boolean; message: string }> {
    return jsonRequest('/api/auth/recovery/request', {
      method: 'POST',
      body: JSON.stringify(payload),
      timeoutMs: 15000,
    });
  },

  getAdminRecoveryRequests(adminToken: string): Promise<{
    requests: Array<{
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
    }>;
  }> {
    return jsonRequest('/api/admin/recovery-requests', {
      headers: { Authorization: `Bearer ${adminToken}` },
      timeoutMs: 12000,
    });
  },

  approveAdminRecoveryRequest(
    adminToken: string,
    id: string
  ): Promise<{
    ok: boolean;
    resetCode: string;
    expiresAt: number;
    shortUserId: string;
  }> {
    return jsonRequest(`/api/admin/recovery-requests/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      timeoutMs: 12000,
    });
  },

  rejectAdminRecoveryRequest(
    adminToken: string,
    id: string
  ): Promise<{ ok: boolean }> {
    return jsonRequest(`/api/admin/recovery-requests/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      timeoutMs: 12000,
    });
  },

  async loginAccount(payload: {
    identifier: string;
    password: string;
  }): Promise<
    | {
        ok: true;
        user: ServerUserRecord;
        token: string;
        expiresAt: number;
        adminToken?: string | null;
        clientPrefs?: ClientPreferencesState;
      }
    | {
        ok: false;
        requiresInitialPassword: true;
        error: string;
        userPreview?: {
          shortUserId: string;
          fixedRoomId: string;
          fixedGamingId: string;
          username?: string;
          name: string;
        };
      }
  > {
    if (isStaticHostWithoutBackend()) {
      const err = new Error(
        'GitHub Pages static hosting par ID/Password login direct nahi chalta — live login ke liye Render server URL connect karein ya Render link use karein.'
      ) as Error & { status?: number; code?: string };
      err.code = 'BACKEND_UNREACHABLE';
      throw err;
    }
    let attempt = 0;
    let res: Response | null = null;
    const isRemote = isGitHubPagesHost() || isCrossOriginApi();
    const timeoutMs = isRemote ? 60000 : 30000;
    const retryDelays = isRemote ? [2000, 4000, 6000] : [450, 1000];
    const maxRetries = retryDelays.length;
    while (attempt <= maxRetries) {
      try {
        res = await fetchWithTimeout(
          resolveApiUrl('/api/auth/login'),
          {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'IOIS-Web',
            },
            body: JSON.stringify(payload),
          },
          timeoutMs
        );
        if (isTransientNetworkStatus(res.status) && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, retryDelays[attempt] || 2000));
          attempt += 1;
          continue;
        }
        break;
      } catch (err) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, retryDelays[attempt] || 2000));
          attempt += 1;
          continue;
        }
        const netErr = new Error(
          isRemote
            ? 'Live login server abhi connect nahi ho raha hai. Kripya thodi der baad dobara try karein.'
            : err instanceof Error
              ? err.message
              : 'Unable to reach server. Please check your internet and try again.'
        ) as Error & { status?: number; code?: string };
        netErr.code = 'BACKEND_UNREACHABLE';
        throw netErr;
      }
    }
    if (!res) {
      const err = new Error(
        'Unable to reach server. Please check your internet and try again.'
      ) as Error & { status?: number; code?: string };
      err.code = 'BACKEND_UNREACHABLE';
      throw err;
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 428 && data?.requiresInitialPassword) {
      return {
        ok: false,
        requiresInitialPassword: true,
        error: data.error || 'Choose an initial password for this account.',
        userPreview: data.userPreview,
      };
    }
    if (!res.ok) {
      const isGatewayError = isTransientNetworkStatus(res.status) && !data?.error;
      const isMissingBackend =
        isGatewayError ||
        ((res.status === 404 || res.status === 405) &&
          (isGitHubPagesHost() || isCrossOriginApi()) &&
          !data?.error);
      const err = new Error(
        isMissingBackend
          ? 'Live login server abhi start ho raha hai ya connect nahi hai. Kripya thodi der baad dobara try karein.'
          : data?.error || `Login failed (${res.status})`
      ) as Error & {
        status?: number;
        code?: string;
      };
      err.status = res.status;
      if (isMissingBackend) err.code = 'BACKEND_UNREACHABLE';
      throw err;
    }
    return {
      ok: true,
      user: data.user as ServerUserRecord,
      token: String(data.token),
      expiresAt: Number(data.expiresAt),
      adminToken: typeof data.adminToken === 'string' ? data.adminToken : null,
      clientPrefs: data.clientPrefs as ClientPreferencesState | undefined,
    };
  },

  restoreSession(
    token?: string | null,
    softCheck = true
  ): Promise<{
    ok: boolean;
    authenticated?: boolean;
    invalidToken?: boolean;
    user?: ServerUserRecord;
    token?: string;
    expiresAt?: number;
    adminToken?: string | null;
    pendingRegistration?: PendingRegistrationState | null;
    clientPrefs?: ClientPreferencesState;
  }> {
    return jsonRequest('/api/auth/restore', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: JSON.stringify({ ...(token ? { token } : {}), softCheck }),
      timeoutMs: 12000,
      retryTransient: 1,
    });
  },

  getClientState(): Promise<{
    ok: boolean;
    authenticated: boolean;
    clientPrefs: ClientPreferencesState;
    pendingRegistration: PendingRegistrationState | null;
  }> {
    return jsonRequest('/api/client-state');
  },

  patchClientState(
    patch: ClientPreferencesState,
    playerToken?: string | null
  ): Promise<{ ok: boolean; clientPrefs: ClientPreferencesState }> {
    return jsonRequest('/api/client-state', {
      method: 'PATCH',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      body: JSON.stringify(patch),
    });
  },

  savePendingRegistrationCloud(
    draft: PendingRegistrationState
  ): Promise<{ ok: boolean; pendingRegistration: PendingRegistrationState }> {
    return jsonRequest('/api/auth/pending-registration', {
      method: 'POST',
      body: JSON.stringify(draft),
    });
  },

  clearPendingRegistrationCloud(): Promise<{ ok: boolean }> {
    return jsonRequest('/api/auth/pending-registration', {
      method: 'DELETE',
    });
  },

  logoutAccount(playerToken?: string | null): Promise<{ ok: boolean }> {
    return jsonRequest('/api/auth/logout', {
      method: 'POST',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
    });
  },

  updateMyProfile(
    playerToken: string,
    patch: Partial<{
      name: string;
      avatarUrl: string;
      avatarFrame: string;
      avatarConfig: Record<string, unknown>;
      equippedSkin: string;
      bio: string;
      city: string;
      coverGradient: string;
      freeFireUid: string;
      pubgBgmiId: string;
      wePlayId: string;
      payoutUpiId: string;
      gender: string;
      birthday: string;
      equippedTitle: string;
      equippedBadge: string;
    }>
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest('/api/auth/me/profile', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${playerToken}` },
      body: JSON.stringify(patch),
    });
  },

  changeMyPassword(
    playerToken: string | null,
    payload: { currentPassword?: string; newPassword: string }
  ): Promise<{
    ok: boolean;
    user: ServerUserRecord;
    token?: string;
    expiresAt?: number;
    adminToken?: string | null;
  }> {
    return jsonRequest('/api/auth/me/password', {
      method: 'POST',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  updateMyPrivacy(
    playerToken: string | null,
    patch: Partial<PrivacyPrefs>
  ): Promise<{ ok: boolean; user: ServerUserRecord; privacyPrefs: PrivacyPrefs }> {
    return jsonRequest('/api/auth/me/privacy', {
      method: 'PATCH',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      body: JSON.stringify(patch),
    });
  },

  enrollMemberUnderSponsor(
    playerToken: string | null,
    payload: {
      name: string;
      username: string;
      email: string;
      initialPassword: string;
      city?: string;
    }
  ): Promise<{ ok: boolean; member: ServerUserRecord }> {
    return jsonRequest('/api/sponsor/enroll-member', {
      method: 'POST',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  registerUser(payload: {
    uid: string;
    name: string;
    email: string;
    avatarUrl?: string;
    bio?: string;
    city?: string;
    kycStatus?: string;
    coinsBalance?: number;
    xp?: number;
    charmPoints?: number;
    referredByCode?: string;
    requestedShortId?: string;
    username?: string;
    isGuest?: boolean;
  }): Promise<{
    user: ServerUserRecord;
    isNewUser?: boolean;
    isGuest?: boolean;
    welcomeNotification?: PushNotification | null;
  }> {
    return jsonRequest('/api/users/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateUserProfile(
    uid: string,
    payload: Partial<{
      name: string;
      avatarUrl: string;
      avatarFrame: string;
      avatarConfig: Record<string, unknown>;
      equippedSkin: string;
      bio: string;
      city: string;
      coverGradient: string;
      freeFireUid: string;
      pubgBgmiId: string;
      wePlayId: string;
      payoutUpiId: string;
      gender: string;
      birthday: string;
      equippedTitle: string;
      equippedBadge: string;
    }>
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest(`/api/users/${encodeURIComponent(uid)}/profile`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  syncProgression(
    uid: string,
    payload: Partial<{
      coinsBalance: number;
      xp: number;
      charmPoints: number;
      activeness: number;
      claimedActivenessChests: number[];
      completedTaskIds: string[];
      avatarFrame: string;
      equippedSkin: string;
      ownedRingIds: string[];
      equippedRingId: string | null;
      ownedFrameIds: string[];
      ownedSkinIds: string[];
      bestWinStreak: number;
      voiceRoomSeconds: number;
      claimedMissionIds: string[];
      dailyStreakState: {
        currentDay: number;
        lastClaimDate: string;
        totalClaimedDays: number;
      };
      referralState: {
        appliedCode: string;
        appliedAt: string;
        invitesSharedCount: number;
        claimedMilestoneIds: string[];
      };
      claimedAchievementIds: string[];
      equippedTitle: string;
      claimReason: string;
      taskMeta: { title: string; rewardCoins: number; rewardXp: number; activenessGain: number };
    }>
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest(`/api/users/${encodeURIComponent(uid)}/progression`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  saveUserPlaylist(uid: string, tracks: PlaylistTrack[]): Promise<{ tracks: PlaylistTrack[] }> {
    return jsonRequest(`/api/users/${encodeURIComponent(uid)}/playlist`, {
      method: 'POST',
      body: JSON.stringify({ tracks }),
    });
  },

  purchaseShopItem(payload: {
    uid: string;
    itemId: string;
    itemType: 'ring' | 'charm_pack' | 'frame' | 'skin' | 'powerup' | 'coins_pack';
    itemName: string;
    priceCoins: number;
    coinsGrant?: number;
    charmBonus?: number;
    xpBonus?: number;
    activenessBonus?: number;
    frameId?: string;
    equipNow?: boolean;
  }): Promise<{ user: ServerUserRecord; alreadyOwned?: boolean }> {
    return jsonRequest('/api/shop/purchase', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  sendVirtualGift(
    payload: {
      fromUid: string;
      toUid?: string;
      toName: string;
      giftId: string;
      giftName: string;
      giftIcon: string;
      costCoins: number;
      charmBoost: number;
      comboCount?: number;
      flirtLine?: string;
      isPrivate?: boolean;
      roomId?: string;
    },
    playerToken?: string | null
  ): Promise<{
    user: ServerUserRecord;
    refundedCoins: number;
    receiverCoins: number;
    senderNetDeduct: number;
    grossCost: number;
    platformFee: number;
    charmGain: number;
    comboStreak?: number;
    comboMessage?: string;
    liveGiftEvent: {
      id: string;
      roomId?: string;
      fromUid: string;
      fromName: string;
      fromShortId?: string;
      toUid?: string;
      toName: string;
      toShortId?: string;
      toAvatarUrl?: string;
      giftId: string;
      giftName: string;
      giftIcon: string;
      category?: 'flirt' | 'romantic' | 'party' | 'luxury';
      quantity: number;
      comboStreak?: number;
      isPrivate?: boolean;
      flirtLine: string;
      grossCost: number;
      senderCashbackPct: number;
      senderCashback: number;
      senderNetDeduct: number;
      senderBalanceAfter: number;
      receiverReturnPct: number;
      receiverCoins: number;
      receiverBalanceAfter?: number;
      platformFee: number;
      charmGain: number;
      timestamp: string;
    };
  }> {
    return jsonRequest('/api/gifts/send', {
      method: 'POST',
      headers: playerToken ? { Authorization: `Bearer ${playerToken}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  activateVip(
    playerToken: string
  ): Promise<{ user: ServerUserRecord; vipLevel: number; message: string }> {
    return jsonRequest('/api/vip/activate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${playerToken}` },
      body: JSON.stringify({}),
    });
  },

  getUserVault(
    uid: string,
    adminToken?: string | null
  ): Promise<{ vault: UserVaultLedger; user: ServerUserRecord }> {
    return jsonRequest(`/api/users/${encodeURIComponent(uid)}/vault`, {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined,
    });
  },

  claimUsername(uid: string, username: string): Promise<{ user: ServerUserRecord }> {
    return jsonRequest('/api/users/username', {
      method: 'POST',
      body: JSON.stringify({ uid, username }),
    });
  },

  resolveReferral(
    code: string,
    options?: { signal?: AbortSignal }
  ): Promise<{
    found: boolean;
    matchedBy: 'shortUserId' | 'username' | null;
    referrer?: SponsorResolvedCard;
  }> {
    return jsonRequest(`/api/referrals/resolve/${encodeURIComponent(code)}`, {
      signal: options?.signal,
      timeoutMs: 8000,
    });
  },

  getVoiceRooms(): Promise<{ rooms: VoiceRoomSummary[] }> {
    return jsonRequest('/api/voice-rooms');
  },

  createVoiceRoom(payload: {
    roomId?: string;
    title: string;
    category: VoiceRoomCategory;
    announcement?: string;
    theme?: VoiceRoomTheme;
    userId?: string;
    token?: string | null;
  }): Promise<{ ok: boolean; room?: VoiceRoomSummary; rooms: VoiceRoomSummary[] }> {
    return jsonRequest('/api/voice-rooms', {
      method: 'POST',
      headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  getGameRooms(): Promise<{ rooms: MultiplayerRoomSummary[] }> {
    return jsonRequest('/api/games/rooms');
  },

  getGameRoom(roomId: string): Promise<{ room: MultiplayerGameRoomState }> {
    return jsonRequest(`/api/games/rooms/${encodeURIComponent(roomId)}`);
  },

  createGameRoom(payload: {
    userId: string;
    shortUserId?: string;
    userName?: string;
    gameType: 'connect4' | 'ludo' | 'tictactoe';
    withBot?: boolean;
    botCount?: number;
    roomId?: string;
    token?: string | null;
  }): Promise<{ ok: boolean; room: MultiplayerGameRoomState; rooms: MultiplayerRoomSummary[] }> {
    return jsonRequest('/api/games/rooms', {
      method: 'POST',
      headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  joinGameRoom(
    roomId: string,
    payload: { userId: string; shortUserId?: string; userName?: string; token?: string | null }
  ): Promise<{ ok: boolean; room: MultiplayerGameRoomState; rooms: MultiplayerRoomSummary[] }> {
    return jsonRequest(`/api/games/rooms/${encodeURIComponent(roomId)}/join`, {
      method: 'POST',
      headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  submitGameMove(
    roomId: string,
    payload: { userId: string; col?: number; index?: number; token?: string | null }
  ): Promise<{ ok: boolean; room: MultiplayerGameRoomState }> {
    return jsonRequest(`/api/games/rooms/${encodeURIComponent(roomId)}/move`, {
      method: 'POST',
      headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  rematchGameRoom(
    roomId: string,
    payload: { userId: string; token?: string | null }
  ): Promise<{ ok: boolean; room: MultiplayerGameRoomState }> {
    return jsonRequest(`/api/games/rooms/${encodeURIComponent(roomId)}/rematch`, {
      method: 'POST',
      headers: payload.token ? { Authorization: `Bearer ${payload.token}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  logActivity(payload: {
    userId: string;
    userName: string;
    shortUserId?: string;
    username?: string;
    module: string;
    action: string;
    details: string;
  }): Promise<{ ok: boolean }> {
    return jsonRequest('/api/activity', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  spinWheelServer(payload: { userId: string; userName: string }): Promise<{
    prizeIndex: number;
    rewardCoins: number;
    rewardXp: number;
    rewardCharms: number;
    spinId: string;
    nextSpinAvailableAt: string;
  }> {
    return jsonRequest('/api/games/wheel-spin', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  awardGameProgress(payload: {
    userId: string;
    userName: string;
    coins: number;
    xp: number;
    charms: number;
    won?: boolean;
    matchPlayed?: boolean;
    gameMode: string;
  }): Promise<{
    awarded: { coins: number; xp: number; charms: number };
    user: ServerUserRecord | null;
  }> {
    return jsonRequest('/api/games/award', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getLiveTrivia(): Promise<{
    source: 'live_opentdb' | 'curated';
    questions: ArenaTriviaQuestion[];
  }> {
    return jsonRequest('/api/games/trivia');
  },

  getKbcQuiz(mode: KbcQuizMode = 'mixed'): Promise<KbcQuizResponse> {
    return jsonRequest(`/api/games/kbc-quiz?mode=${encodeURIComponent(mode)}`);
  },

  getSketchPrompt(excludeWords: string[] = []): Promise<{
    word: string;
    source: 'live_word_api' | 'curated';
  }> {
    const query = excludeWords.length > 0 ? `?exclude=${encodeURIComponent(excludeWords.join(','))}` : '';
    return jsonRequest(`/api/games/sketch/prompt${query}`);
  },

  verifyUniqueSketch(payload: {
    fingerprint: string;
    word: string;
    userId: string;
  }): Promise<{ unique: boolean; totalVerified: number }> {
    return jsonRequest('/api/games/sketch/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getArenaLeaderboard(): Promise<{ leaderboard: ArenaLeaderboardEntry[] }> {
    return jsonRequest('/api/games/arena/leaderboard');
  },

  searchMusicOnline(query: string): Promise<{
    source: 'live_itunes';
    tracks: PlaylistTrack[];
  }> {
    return jsonRequest(`/api/music/search?q=${encodeURIComponent(query)}`);
  },

  getPlayerDirectory(uid: string): Promise<{ players: FriendRecord[] }> {
    return jsonRequest(`/api/players/directory?uid=${encodeURIComponent(uid)}`);
  },

  searchPlayers(uid: string, q: string): Promise<{ players: FriendRecord[] }> {
    return jsonRequest(
      `/api/players/search?uid=${encodeURIComponent(uid)}&q=${encodeURIComponent(q)}`
    );
  },

  sendFriendRequest(fromUid: string, targetUid: string): Promise<{ status: string }> {
    return jsonRequest('/api/friends/request', {
      method: 'POST',
      body: JSON.stringify({ fromUid, targetUid }),
    });
  },

  acceptFriendRequest(uid: string, fromUid: string): Promise<{ status: string }> {
    return jsonRequest('/api/friends/accept', {
      method: 'POST',
      body: JSON.stringify({ uid, fromUid }),
    });
  },

  removeFriend(uid: string, targetUid: string): Promise<{ status: string }> {
    return jsonRequest(`/api/friends/${encodeURIComponent(uid)}/${encodeURIComponent(targetUid)}`, {
      method: 'DELETE',
    });
  },

  setFriendRelationshipTag(
    uid: string,
    targetUid: string,
    tag: FriendRelationshipTag | ''
  ): Promise<{ ok: boolean; relationshipTag?: string }> {
    return jsonRequest('/api/friends/tag', {
      method: 'POST',
      body: JSON.stringify({ uid, targetUid, tag }),
    });
  },

  getMoments(uid: string): Promise<{ moments: MomentPost[] }> {
    return jsonRequest(`/api/moments?uid=${encodeURIComponent(uid)}`);
  },

  createMoment(payload: {
    authorId: string;
    authorName: string;
    authorAvatar: string;
    authorShortId?: string;
    content: string;
    mood: string;
    imageUrl?: string;
  }): Promise<{ moment: MomentPost }> {
    return jsonRequest('/api/moments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleMomentLike(id: string, uid: string): Promise<{ likes: number; likedByMe: boolean }> {
    return jsonRequest(`/api/moments/${encodeURIComponent(id)}/like`, {
      method: 'POST',
      body: JSON.stringify({ uid }),
    });
  },

  addMomentComment(
    id: string,
    payload: { authorName: string; text: string }
  ): Promise<{ comment: { id: string; authorName: string; text: string; createdAt: string } }> {
    return jsonRequest(`/api/moments/${encodeURIComponent(id)}/comment`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteMoment(id: string, uid: string): Promise<{ ok: boolean }> {
    return jsonRequest(`/api/moments/${encodeURIComponent(id)}?uid=${encodeURIComponent(uid)}`, {
      method: 'DELETE',
    });
  },

  getStories(): Promise<{ stories: StoryItem[] }> {
    return jsonRequest('/api/stories');
  },

  createStory(payload: {
    authorId: string;
    authorName: string;
    authorAvatar: string;
    caption: string;
    bgGradient: string;
    imageUrl?: string;
  }): Promise<{ story: StoryItem }> {
    return jsonRequest('/api/stories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getDirectMessages(uid: string): Promise<{ messages: DirectChatMessage[] }> {
    return jsonRequest(`/api/chats/${encodeURIComponent(uid)}`);
  },

  sendDirectMessage(payload: {
    fromUid: string;
    toUid: string;
    senderName: string;
    text: string;
    attachmentUrl?: string;
    attachmentName?: string;
  }): Promise<{ message: DirectChatMessage }> {
    return jsonRequest('/api/chats/send', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getGlobalChat(): Promise<{ messages: GlobalChatMessage[] }> {
    return jsonRequest('/api/chat/global');
  },

  sendGlobalChat(payload: {
    userId: string;
    shortUserId?: string;
    username?: string;
    senderName: string;
    senderAvatar: string;
    text: string;
    attachmentUrl?: string;
    attachmentName?: string;
  }): Promise<{ message: GlobalChatMessage }> {
    return jsonRequest('/api/chat/global', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getGuilds(): Promise<{ guilds: GuildFamilyRecord[] }> {
    return jsonRequest('/api/guilds');
  },

  createGuild(payload: {
    ownerUid: string;
    name: string;
    tag: string;
    emblem: string;
    motto: string;
  }): Promise<{ guild: GuildFamilyRecord }> {
    return jsonRequest('/api/guilds', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  joinGuild(guildId: string, uid: string): Promise<{ guild: GuildFamilyRecord }> {
    return jsonRequest(`/api/guilds/${encodeURIComponent(guildId)}/join`, {
      method: 'POST',
      body: JSON.stringify({ uid }),
    });
  },

  leaveGuild(guildId: string, uid: string): Promise<{ ok: boolean }> {
    return jsonRequest(`/api/guilds/${encodeURIComponent(guildId)}/leave`, {
      method: 'POST',
      body: JSON.stringify({ uid }),
    });
  },

  getGuildChat(guildId: string): Promise<{ messages: GlobalChatMessage[] }> {
    return jsonRequest(`/api/guilds/${encodeURIComponent(guildId)}/chat`);
  },

  sendGuildChat(
    guildId: string,
    payload: {
      userId: string;
      senderName: string;
      senderAvatar: string;
      text: string;
      attachmentUrl?: string;
      attachmentName?: string;
    }
  ): Promise<{ message: GlobalChatMessage }> {
    return jsonRequest(`/api/guilds/${encodeURIComponent(guildId)}/chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getNotifications(uid: string): Promise<{ notifications: PushNotification[] }> {
    return jsonRequest(`/api/notifications/${encodeURIComponent(uid)}`);
  },

  markAllNotificationsRead(uid: string): Promise<{ ok: boolean }> {
    return jsonRequest(`/api/notifications/${encodeURIComponent(uid)}/read-all`, {
      method: 'POST',
    });
  },

  markNotificationRead(uid: string, notifId: string): Promise<{ ok: boolean }> {
    return jsonRequest(
      `/api/notifications/${encodeURIComponent(uid)}/${encodeURIComponent(notifId)}/read`,
      { method: 'POST' }
    );
  },

  clearReadNotifications(uid: string): Promise<{ notifications: PushNotification[] }> {
    return jsonRequest(`/api/notifications/${encodeURIComponent(uid)}/read`, {
      method: 'DELETE',
    });
  },

  getSquadMembers(uid: string): Promise<{ squad: SquadMember[] }> {
    return jsonRequest(`/api/squad/${encodeURIComponent(uid)}`);
  },

  getTournaments(uid: string): Promise<{ tournaments: CustomTournament[] }> {
    return jsonRequest(`/api/tournaments?uid=${encodeURIComponent(uid)}`);
  },

  createTournament(payload: {
    game: 'free_fire' | 'bgmi_pubg' | 'weplay_party';
    title: string;
    mode: 'Solo' | 'Duo' | 'Squad';
    mapName: string;
    entryCoins: number;
    prizeCoins: number;
    maxSlots: number;
    startsInMinutes: number;
    roomId: string;
    roomPassword: string;
    hostUid: string;
    hostName: string;
  }): Promise<{ tournament: CustomTournament }> {
    return jsonRequest('/api/tournaments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  joinTournament(
    tournamentId: string,
    payload: {
      userId: string;
      shortUserId: string;
      name: string;
      gameUid: string;
    }
  ): Promise<{ tournament: CustomTournament }> {
    return jsonRequest(`/api/tournaments/${encodeURIComponent(tournamentId)}/join`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getArenaChat(): Promise<{ messages: SquadChatMessage[] }> {
    return jsonRequest('/api/arena/chat');
  },

  bootstrapAdmin(password: string): Promise<{ ok: boolean; token: string; expiresAt: number }> {
    return jsonRequest('/api/admin/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  loginAdmin(password: string): Promise<{ ok: boolean; token: string; expiresAt: number }> {
    return jsonRequest('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  getAdminDashboard(adminToken: string): Promise<{
    siteConfig: SiteConfig;
    users: ServerUserRecord[];
    activityLogs: UserActivityLog[];
    moduleUsage: Record<string, number>;
    arenaLeaderboard: ArenaLeaderboardEntry[];
    adminSheetLink?: AdminSheetLink | null;
  }> {
    return jsonRequest('/api/admin/dashboard', {
      headers: { Authorization: `Bearer ${adminToken}` },
      timeoutMs: 15000,
    });
  },

  exportAdminBackup(adminToken: string): Promise<Record<string, unknown>> {
    return jsonRequest('/api/admin/backup-export', {
      headers: { Authorization: `Bearer ${adminToken}` },
      timeoutMs: 20000,
    });
  },

  saveAdminSheetLink(
    adminToken: string,
    spreadsheetId: string,
    spreadsheetUrl: string
  ): Promise<{ ok: boolean; adminSheetLink: AdminSheetLink }> {
    return jsonRequest('/api/admin/sheet-link', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ spreadsheetId, spreadsheetUrl }),
    });
  },

  updateSiteConfig(
    adminToken: string,
    patch: Partial<SiteConfig>
  ): Promise<{ siteConfig: SiteConfig }> {
    return jsonRequest('/api/admin/site-config', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(patch),
    });
  },

  adminCreateUser(
    adminToken: string,
    payload: {
      name: string;
      username: string;
      email: string;
      password: string;
      wePlayId?: string;
      payoutUpiId?: string;
      tier?: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
      kycStatus?: 'unverified' | 'pending' | 'verified';
      role?: 'user' | 'admin';
      coinsBalance?: number;
      xp?: number;
      charmPoints?: number;
      city?: string;
      bio?: string;
      freeFireUid?: string;
      pubgBgmiId?: string;
    }
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest('/api/admin/users', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(payload),
    });
  },

  adminUpdateUser(
    adminToken: string,
    uid: string,
    patch: Partial<{
      name: string;
      username: string;
      email: string;
      bio: string;
      city: string;
      avatarUrl: string;
      freeFireUid: string;
      pubgBgmiId: string;
      wePlayId: string;
      payoutUpiId: string;
      tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
      kycStatus: 'unverified' | 'pending' | 'verified';
      coinsBalance: number;
      xp: number;
      charmPoints: number;
      role: 'user' | 'admin';
      newPassword: string;
      canAccessControl: boolean;
      controlPassword: string;
      clearControlPassword: boolean;
    }>
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest(`/api/admin/users/${encodeURIComponent(uid)}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(patch),
    });
  },

  verifyControlKey(
    playerToken: string,
    controlPassword: string
  ): Promise<{
    ok: boolean;
    adminToken: string;
    expiresAt: number;
    isMasterOwner: boolean;
    user: ServerUserRecord;
  }> {
    return jsonRequest('/api/control/verify-key', {
      method: 'POST',
      headers: { Authorization: `Bearer ${playerToken}` },
      body: JSON.stringify({ controlPassword }),
    });
  },

  moderateUser(
    adminToken: string,
    uid: string,
    approvalStatus: 'pending' | 'approved' | 'rejected',
    rejectionReason?: string
  ): Promise<{ user: ServerUserRecord }> {
    return jsonRequest(`/api/admin/users/${encodeURIComponent(uid)}/moderation`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ approvalStatus, rejectionReason }),
    });
  },

  getUserDetailsSheet(adminToken: string): Promise<{
    sheetTitle: string;
    generatedAt: string;
    headers: string[];
    rows: UserDetailsSheetRow[];
  }> {
    return jsonRequest('/api/admin/user-details-sheet', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  },

  importAdminRegistrations(
    adminToken: string,
    entries: Array<{
      name?: string;
      fullName?: string;
      email?: string;
      username?: string;
      freeFireUid?: string;
      pubgBgmiId?: string;
      wePlayId?: string;
    }>
  ): Promise<{ importedCount: number; skippedCount: number }> {
    return jsonRequest('/api/admin/import-registrations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ entries }),
    });
  },

  resolveFormUrl(url: string): Promise<{
    ok: boolean;
    resolvedUrl: string;
    formId: string | null;
    isPublishedResponseUrl?: boolean;
  }> {
    return jsonRequest('/api/workspace/resolve-form-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  },

  getExternalBridgeHealth(): Promise<{
    ok: boolean;
    service: string;
    corsOriginAllowed: boolean;
    allowlistedOrigin: string;
    registeredPlayersCount: number;
    timestamp: string;
  }> {
    return jsonRequest('/api/external/health');
  },

  registerExternalBridge(payload: {
    name: string;
    email: string;
    username?: string;
    password?: string;
    freeFireUid?: string;
    pubgBgmiId?: string;
    wePlayId?: string;
    city?: string;
    bio?: string;
    referredByCode?: string;
    sourceUrl?: string;
  }): Promise<{ ok: boolean; existing: boolean; user: ServerUserRecord }> {
    return jsonRequest('/api/external/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getPaymentPlans(): Promise<{
    upiId: string;
    payeeName: string;
    currency: 'INR';
    plans: UpiPaymentPlan[];
  }> {
    return jsonRequest('/api/payments/plans');
  },

  createPaymentOrder(payload: {
    uid: string;
    planId: string;
  }): Promise<{ order: UpiPaymentOrder; plan: UpiPaymentPlan }> {
    return jsonRequest('/api/payments/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitPaymentUtr(
    orderId: string,
    payload: {
      uid: string;
      utrNumber: string;
      payerUpiApp?: string;
      payerNote?: string;
    }
  ): Promise<{ order: UpiPaymentOrder }> {
    return jsonRequest(`/api/payments/orders/${encodeURIComponent(orderId)}/submit-utr`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMyPaymentOrders(uid: string): Promise<{
    upiId: string;
    payeeName: string;
    orders: UpiPaymentOrder[];
  }> {
    return jsonRequest(`/api/payments/my-orders?uid=${encodeURIComponent(uid)}`);
  },

  getAdminPaymentOrders(adminToken: string): Promise<{
    upiId: string;
    payeeName: string;
    summary: {
      totalOrders: number;
      pendingVerification: number;
      approvedCount: number;
      rejectedCount: number;
      totalApprovedInr: number;
    };
    orders: UpiPaymentOrder[];
  }> {
    return jsonRequest('/api/admin/payments', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  },

  verifyAdminPaymentOrder(
    adminToken: string,
    orderId: string,
    payload: {
      decision: 'approved' | 'rejected';
      rejectionReason?: string;
      adminNote?: string;
    }
  ): Promise<{ order: UpiPaymentOrder; user: ServerUserRecord }> {
    return jsonRequest(`/api/admin/payments/${encodeURIComponent(orderId)}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(payload),
    });
  },

  adminTransferCoins(
    adminToken: string,
    payload: {
      targetIdentifier: string;
      amountCoins: number;
      action?: 'credit' | 'deduct';
      inrReceived?: number;
      note?: string;
      grantFirstRechargeBonus?: boolean;
    }
  ): Promise<{
    ok: boolean;
    user: ServerUserRecord;
    creditedCoins: number;
    bonusCoins: number;
    action: 'credit' | 'deduct';
    transferId: string;
  }> {
    return jsonRequest('/api/admin/coins/transfer', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(payload),
    });
  },

  getHomeSliderPhotos(): Promise<{ photos: HomeSliderPhoto[] }> {
    return jsonRequest('/api/home-slider');
  },

  addHomeSliderPhoto(
    adminToken: string,
    payload: {
      imageUrl: string;
      title?: string;
      linkUrl?: string;
      naturalWidth?: number;
      naturalHeight?: number;
    }
  ): Promise<{ ok: boolean; photo: HomeSliderPhoto; photos: HomeSliderPhoto[] }> {
    return jsonRequest('/api/admin/home-slider', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(payload),
    });
  },

  deleteHomeSliderPhoto(
    adminToken: string,
    photoId: string
  ): Promise<{ ok: boolean; photos: HomeSliderPhoto[] }> {
    return jsonRequest(`/api/admin/home-slider/${encodeURIComponent(photoId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  },

  submitContactMessage(payload: {
    name: string;
    email: string;
    telegramOrPhone?: string;
    subject: string;
    message: string;
  }): Promise<{
    ok: boolean;
    entry: ContactInquiryMessage;
    telegramSent: boolean;
    telegramConfigured: boolean;
  }> {
    return jsonRequest('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminContactMessages(adminToken: string): Promise<{
    messages: ContactInquiryMessage[];
    telegramConfigured: boolean;
  }> {
    return jsonRequest('/api/admin/contact-messages', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  },
};
