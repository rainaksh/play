# Security Specification & Payload-First TDD (`firestore.rules`)

## 1. Data Invariants
1. **Owner-Only PII & Encrypted Credentials**: No user can read or write another user's `/users/{userId}/private/credentials` document or `/wallets/{userId}` document. Only the authenticated owner (`request.auth.uid == userId`) or a verified admin (`isAdmin()`) may access them.
2. **No Self-Assigned Admin Roles**: During `/users/{userId}` creation or update, a non-admin user cannot set `role: "admin"` or escalate `kycStatus` to `"verified"`.
3. **Immutable Unique User IDs & Usernames (Zero Duplication / Zero Deletion)**: Every `/user_ids/{shortUserId}` (symbol-free `^EP[0-9]{6}$`) and `/usernames/{username}` (`^[a-z0-9]{3,20}$`) reservation enforces `!exists(...)` on create and `allow update, delete: if false;`, preventing collisions, hijacking, or data loss.
4. **Zero User Data Deletion**: `/users`, `/wallets`, `/transactions`, `/transaction_audit_logs`, `/user_activity_logs`, `/referrals`, `/user_ids`, and `/usernames` strictly enforce `allow delete: if false;`.
5. **Immutable Append-Only Financial Audit & Activity Logs**: Every `/transactions/{transactionId}` creation MUST occur atomically alongside a `/transaction_audit_logs/{auditId}` entry (`existsAfter()`). Both `/transaction_audit_logs` and `/user_activity_logs` prohibit updates and deletes (`allow update, delete: if false;`).
6. **Terminal Transaction Locking & Server Timestamps**: Terminal transactions cannot be reopened by non-admins, and `createdAt`, `updatedAt`, `recordedAt` must equal `request.time`.
7. **Verified Email Mandate**: All user mutations require `request.auth.token.email_verified == true`.
8. **Admin-Only Membership & Public Portal Config**: Non-admin users cannot self-assign `membershipTier` (`VIP`/`PREMIUM`) or `membershipActivatedAt`, and only `isAdmin()` can write `/portal_config/public` or `/portal_config/public/slider_photos/*`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated Wallet Read**: `get(/wallets/user_1)` with `auth == null`.
2. **Cross-User Private Credential Read**: `get(/users/victim_uid/private/credentials)` signed in as `attacker_uid`.
3. **Self-Assigned Admin Privilege Escalation on Create**: `create(/users/attacker_uid, { ..., role: "admin" })`.
4. **Profile Role Escalation on Update**: `update(/users/attacker_uid, { role: "admin" })`.
5. **Duplicate Username Hijack**: `create(/usernames/priya99, { uid: "attacker_uid" })` when `priya99` already exists.
6. **Symbol Injection in Username or ShortUserId**: `create(/usernames/priya_99!, ...)` or `create(/user_ids/PLAYERRK-1234, ...)`.
7. **User Record Deletion Attempt (even by Admin)**: `delete(/users/user_1)`.
8. **Shadow Field Injection ("Ghost Field")**: `create(/users/uid/private/credentials, { ..., bypassKyc: true })`.
9. **Spoofed Unverified Email Admin Bypass**: Signed in with `{ email: "accaiwork@gmail.com", email_verified: false }` attempting admin write.
10. **Orphan Transaction Without Audit Log**: `create(/transactions/tx_1, { ... })` without creating `/transaction_audit_logs/{initialAuditId}` in the same batch (`existsAfter` fails).
11. **Activity or Audit Log Mutation/Deletion**: `update` or `delete` on `/transaction_audit_logs/*` or `/user_activity_logs/*`.
12. **Blanket List Query Scraping**: `list(/transactions)` or `list(/user_activity_logs)` without `where("userId", "==", auth.uid)` as non-admin.
13. **Self-Assigned Membership Tier Upgrade**: `update(/users/attacker_uid, { membershipTier: "PREMIUM" })` as non-admin.
14. **Unauthorized Portal Config Tampering**: `create(/portal_config/public, { superAdminName: "Attacker" })` as non-admin.
