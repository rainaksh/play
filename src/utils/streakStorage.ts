export interface StoredStreakState {
  currentDay: number; // 1..7 last claimed day
  lastClaimDate: string; // YYYY-MM-DD
  totalClaimedDays: number;
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayKey(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - 1);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function storageKeyForStreak(userId: string): string {
  return `rgn_daily_streak_v1_${userId || 'guest'}`;
}

export function loadStreakState(userId: string): StoredStreakState {
  try {
    const raw = localStorage.getItem(storageKeyForStreak(userId));
    if (!raw) return { currentDay: 0, lastClaimDate: '', totalClaimedDays: 0 };
    const parsed = JSON.parse(raw) as Partial<StoredStreakState>;
    const currentDay = Math.max(0, Math.min(7, Number(parsed.currentDay) || 0));
    const lastClaimDate = typeof parsed.lastClaimDate === 'string' ? parsed.lastClaimDate : '';
    const totalClaimedDays = Math.max(0, Number(parsed.totalClaimedDays) || 0);
    return { currentDay, lastClaimDate, totalClaimedDays };
  } catch {
    return { currentDay: 0, lastClaimDate: '', totalClaimedDays: 0 };
  }
}

export function saveStreakState(userId: string, state: StoredStreakState): void {
  try {
    localStorage.setItem(storageKeyForStreak(userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeStreakState(
  local: StoredStreakState,
  remote?: Partial<StoredStreakState> | null
): StoredStreakState {
  if (!remote) return local;
  const rDate = typeof remote.lastClaimDate === 'string' ? remote.lastClaimDate : '';
  const rDay = Math.max(0, Math.min(7, Number(remote.currentDay) || 0));
  const rTotal = Math.max(0, Number(remote.totalClaimedDays) || 0);
  const useRemoteDate = Boolean(rDate && (!local.lastClaimDate || rDate >= local.lastClaimDate));
  return {
    currentDay: useRemoteDate ? rDay : local.currentDay,
    lastClaimDate: useRemoteDate ? rDate : local.lastClaimDate,
    totalClaimedDays: Math.max(local.totalClaimedDays, rTotal),
  };
}

export function canClaimStreakToday(userId: string): boolean {
  const st = loadStreakState(userId);
  return st.lastClaimDate !== getTodayKey();
}
