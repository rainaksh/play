import { LiveApi } from './realtimeClient';
import type { PendingRegistrationState } from '../types';

export type PendingRegistrationDraft = PendingRegistrationState;

export interface PersistedPlayerSession {
  uid: string;
  token: string;
  expiresAt: number;
  shortUserId?: string;
  username?: string;
  savedAt: string;
}

let inMemoryPendingReg: PendingRegistrationDraft | null = null;
let inMemoryPlayerSession: PersistedPlayerSession | null = null;

export function loadPendingRegistration(): PendingRegistrationDraft | null {
  return inMemoryPendingReg;
}

export function savePendingRegistration(draft: PendingRegistrationDraft): void {
  inMemoryPendingReg = draft;
  const { password: _omittedPassword, ...cloudSafeDraft } = draft;
  void LiveApi.savePendingRegistrationCloud(cloudSafeDraft).catch(() => {});
}

export function clearPendingRegistration(): void {
  inMemoryPendingReg = null;
  void LiveApi.clearPendingRegistrationCloud().catch(() => {});
}

export function loadPersistedPlayerSession(): PersistedPlayerSession | null {
  if (inMemoryPlayerSession && inMemoryPlayerSession.expiresAt <= Date.now()) {
    inMemoryPlayerSession = null;
  }
  return inMemoryPlayerSession;
}

export function savePersistedPlayerSession(session: PersistedPlayerSession): void {
  inMemoryPlayerSession = session;
}

export function clearPersistedPlayerSession(): void {
  inMemoryPlayerSession = null;
}
