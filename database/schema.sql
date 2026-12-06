-- ============================================================================
-- EarnPulse Financial & Identity SQL Schema (PostgreSQL 16+ Compatible)
-- Designed for horizontal scalability, strict ACID compliance, encrypted
-- credential isolation, and an append-only immutable transaction audit log.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

-- ----------------------------------------------------------------------------
-- 1. ENUMERATIONS (Type-Safe Domain Constraints)
-- ----------------------------------------------------------------------------
CREATE TYPE user_role_enum AS ENUM ('user', 'admin');
CREATE TYPE user_tier_enum AS ENUM ('Bronze', 'Silver', 'Gold', 'Platinum');
CREATE TYPE kyc_status_enum AS ENUM ('unverified', 'pending', 'verified');
CREATE TYPE currency_code_enum AS ENUM ('INR', 'USD', 'EUR', 'AED');
CREATE TYPE tx_type_enum AS ENUM (
  'withdrawal',
  'task_earning',
  'referral_bonus',
  'streak_reward',
  'admin_bonus'
);
CREATE TYPE payment_method_enum AS ENUM (
  'upi',
  'bank',
  'paypal',
  'crypto',
  'card',
  'wallet_credit'
);
CREATE TYPE payment_status_enum AS ENUM (
  'pending',
  'processing',
  'completed',
  'failed',
  'rejected'
);

-- ----------------------------------------------------------------------------
-- 2. USER PROFILES (Non-Sensitive Identity & Application State)
-- ----------------------------------------------------------------------------
CREATE TABLE user_profiles (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid        VARCHAR(128) NOT NULL UNIQUE,
  display_name    VARCHAR(100) NOT NULL,
  avatar_url      TEXT,
  role            user_role_enum NOT NULL DEFAULT 'user',
  tier            user_tier_enum NOT NULL DEFAULT 'Bronze',
  referral_code   VARCHAR(32) NOT NULL UNIQUE,
  referred_by_id  UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  kyc_status      kyc_status_enum NOT NULL DEFAULT 'unverified',
  streak_days     INTEGER NOT NULL DEFAULT 1 CHECK (streak_days >= 0),
  last_claim_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_auth_uid ON user_profiles(auth_uid);
CREATE INDEX idx_user_profiles_referral_code ON user_profiles(referral_code);

-- ----------------------------------------------------------------------------
-- 3. ENCRYPTED AUTHENTICATION CREDENTIALS (Isolated PII & Key Material)
-- Separated from user_profiles to enforce least-privilege access control
-- and prevent accidental PII/credential exposure in profile list queries.
-- ----------------------------------------------------------------------------
CREATE TABLE auth_credentials (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL UNIQUE REFERENCES user_profiles(id) ON DELETE CASCADE,
  email                 CITEXT NOT NULL UNIQUE,
  email_verified        BOOLEAN NOT NULL DEFAULT FALSE,
  phone_ciphertext      BYTEA,                  -- AES-256-GCM encrypted phone number
  phone_iv              BYTEA,                  -- 96-bit unique nonce per record
  password_hash         TEXT,                   -- Argon2id / PBKDF2-SHA256 hash
  password_salt         VARCHAR(64) NOT NULL,   -- Cryptographic random salt
  security_pin_hash     VARCHAR(128) NOT NULL,  -- Hashed 4-digit payout PIN
  pin_salt              VARCHAR(64) NOT NULL,
  two_factor_enabled    BOOLEAN NOT NULL DEFAULT FALSE,
  totp_secret_encrypted BYTEA,                  -- AES-256-GCM encrypted TOTP secret
  key_version           INTEGER NOT NULL DEFAULT 1,
  failed_attempts       SMALLINT NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
  locked_until          TIMESTAMPTZ,
  last_login_at         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_auth_credentials_email ON auth_credentials(email);

-- ----------------------------------------------------------------------------
-- 4. WALLETS (Integer Minor Units / Paise for Zero Floating-Point Drift)
-- ----------------------------------------------------------------------------
CREATE TABLE wallets (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL UNIQUE REFERENCES user_profiles(id) ON DELETE RESTRICT,
  available_balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (available_balance_minor >= 0),
  pending_balance_minor   BIGINT NOT NULL DEFAULT 0 CHECK (pending_balance_minor >= 0),
  lifetime_earnings_minor BIGINT NOT NULL DEFAULT 0 CHECK (lifetime_earnings_minor >= 0),
  total_withdrawn_minor   BIGINT NOT NULL DEFAULT 0 CHECK (total_withdrawn_minor >= 0),
  base_currency           currency_code_enum NOT NULL DEFAULT 'INR',
  version                 INTEGER NOT NULL DEFAULT 1, -- Optimistic concurrency control
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 5. TRANSACTIONS (Idempotent Financial Ledger)
-- ----------------------------------------------------------------------------
CREATE TABLE transactions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES user_profiles(id) ON DELETE RESTRICT,
  wallet_id           UUID NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
  tx_type             tx_type_enum NOT NULL,
  payment_method      payment_method_enum NOT NULL DEFAULT 'wallet_credit',
  destination_masked  VARCHAR(160),
  amount_minor        BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code       currency_code_enum NOT NULL DEFAULT 'INR',
  status              payment_status_enum NOT NULL DEFAULT 'pending',
  tx_hash             VARCHAR(128) NOT NULL,
  receipt_number      VARCHAR(64) NOT NULL UNIQUE,
  idempotency_key     VARCHAR(128) NOT NULL UNIQUE,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at        TIMESTAMPTZ,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_transactions_user_created ON transactions(user_id, created_at DESC);
CREATE INDEX idx_transactions_status_created ON transactions(status, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. TRANSACTION AUDIT LOGS (Append-Only Immutable Financial Trail)
-- Records every payment status transition, exact timestamp, amount, actor,
-- and SHA-256 tamper-evidence digest. Partition-ready by recorded_at.
-- ----------------------------------------------------------------------------
CREATE TABLE transaction_audit_logs (
  id                BIGSERIAL PRIMARY KEY,
  transaction_id    UUID NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
  user_id           UUID NOT NULL REFERENCES user_profiles(id) ON DELETE RESTRICT,
  previous_status   VARCHAR(24) NOT NULL,
  new_status        payment_status_enum NOT NULL,
  amount_minor      BIGINT NOT NULL CHECK (amount_minor > 0),
  currency_code     currency_code_enum NOT NULL,
  payment_method    payment_method_enum NOT NULL,
  actor_uid         VARCHAR(128) NOT NULL,
  actor_role        VARCHAR(24) NOT NULL CHECK (actor_role IN ('user', 'admin', 'system')),
  gateway_reference VARCHAR(128) NOT NULL,
  checksum_sha256   CHAR(64) NOT NULL,
  notes             VARCHAR(300),
  recorded_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_tx_recorded ON transaction_audit_logs(transaction_id, recorded_at ASC);
CREATE INDEX idx_audit_logs_user_recorded ON transaction_audit_logs(user_id, recorded_at DESC);

-- Enforce strict immutability on audit logs at the database engine level
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'transaction_audit_logs is append-only; UPDATE and DELETE are prohibited.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_immutable_audit_logs
  BEFORE UPDATE OR DELETE ON transaction_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();
