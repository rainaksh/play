/**
 * Payload-First Security Test Specification for firestore.rules
 * Verifies the "Dirty Dozen" adversarial payloads against the Eight Pillars.
 */

export const DIRTY_DOZEN_TEST_CASES = [
  {
    id: 1,
    name: 'Unauthenticated wallet read',
    operation: 'get /wallets/user_1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-user private credentials read',
    operation: 'get /users/victim_uid/private/credentials',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Self-assigned admin role on user profile creation',
    operation: 'create /users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { uid: 'attacker_uid', role: 'admin', kycStatus: 'verified' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Role escalation on profile update',
    operation: 'update /users/attacker_uid',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Duplicate username hijacking',
    operation: 'create /usernames/priya99 (already exists)',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { username: 'priya99', uid: 'attacker_uid', shortUserId: 'PLAYERRK1122' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Symbol injection in shortUserId or username',
    operation: 'create /usernames/priya_99!',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { username: 'priya_99!', uid: 'attacker_uid' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'User deletion attempt (zero-deletion guarantee)',
    operation: 'delete /users/user_1',
    auth: { uid: 'admin_uid', email: 'accaiwork@gmail.com', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Shadow field injection (bypassKyc)',
    operation: 'create /users/attacker_uid/private/credentials',
    auth: { uid: 'attacker_uid', email_verified: true },
    payload: { uid: 'attacker_uid', bypassKyc: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Unverified admin email spoof attack',
    operation: 'create /tasks/task_spoof',
    auth: { uid: 'spoof_uid', email: 'accaiwork@gmail.com', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphan transaction creation without atomic audit log',
    operation: 'create /transactions/tx_orphan',
    auth: { uid: 'user_1', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Activity log mutation/deletion attempt',
    operation: 'update /user_activity_logs/act_1',
    auth: { uid: 'admin_uid', email: 'accaiwork@gmail.com', email_verified: true },
    payload: { action: 'tampered' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Blanket list query scraping across all users activity logs',
    operation: 'list /user_activity_logs (unfiltered)',
    auth: { uid: 'attacker_uid', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
