export interface ReferralState {
  appliedCode: string;
  appliedAt: string;
  invitesSharedCount: number;
  claimedMilestoneIds: string[];
}

export const PENDING_REF_KEY = 'rgn_pending_ref_v1';

function storageKeyFor(userId: string): string {
  return `rgn_referral_v1_${userId || 'guest'}`;
}

export function normalizeInviteCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export function captureReferralFromUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const ref = normalizeInviteCode(params.get('ref') || '');
    if (ref && ref.length >= 3) {
      localStorage.setItem(PENDING_REF_KEY, ref);
      return ref;
    }
    return '';
  } catch {
    return '';
  }
}

export function getPendingReferralCode(): string {
  try {
    return normalizeInviteCode(localStorage.getItem(PENDING_REF_KEY) || '');
  } catch {
    return '';
  }
}

export function clearPendingReferralCode(): void {
  try {
    localStorage.removeItem(PENDING_REF_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadReferralState(userId: string): ReferralState {
  try {
    const raw = localStorage.getItem(storageKeyFor(userId));
    if (!raw) {
      return {
        appliedCode: '',
        appliedAt: '',
        invitesSharedCount: 0,
        claimedMilestoneIds: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<ReferralState>;
    return {
      appliedCode: typeof parsed.appliedCode === 'string' ? parsed.appliedCode : '',
      appliedAt: typeof parsed.appliedAt === 'string' ? parsed.appliedAt : '',
      invitesSharedCount: Math.max(0, Number(parsed.invitesSharedCount) || 0),
      claimedMilestoneIds: Array.isArray(parsed.claimedMilestoneIds)
        ? parsed.claimedMilestoneIds.filter((id): id is string => typeof id === 'string')
        : [],
    };
  } catch {
    return {
      appliedCode: '',
      appliedAt: '',
      invitesSharedCount: 0,
      claimedMilestoneIds: [],
    };
  }
}

export function saveReferralState(userId: string, state: ReferralState): void {
  try {
    localStorage.setItem(storageKeyFor(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeReferralState(
  local: ReferralState,
  remote?: Partial<ReferralState> | null
): ReferralState {
  if (!remote) return local;
  const appliedCode = remote.appliedCode || local.appliedCode || '';
  const appliedAt = remote.appliedAt || local.appliedAt || '';
  const invitesSharedCount = Math.max(
    local.invitesSharedCount,
    Math.max(0, Number(remote.invitesSharedCount) || 0)
  );
  const remoteMilestones = Array.isArray(remote.claimedMilestoneIds)
    ? remote.claimedMilestoneIds.filter((id): id is string => typeof id === 'string')
    : [];
  const claimedMilestoneIds = Array.from(
    new Set([...local.claimedMilestoneIds, ...remoteMilestones])
  );
  return { appliedCode, appliedAt, invitesSharedCount, claimedMilestoneIds };
}

export function buildInviteLink(code: string): string {
  const safeCode = normalizeInviteCode(code);
  const origin = window.location.origin;
  const pathname = window.location.pathname || '/';
  return `${origin}${pathname}?ref=${encodeURIComponent(safeCode)}`;
}
