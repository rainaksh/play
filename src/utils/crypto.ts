/**
 * Browser-native Web Crypto API utilities for:
 * - PBKDF2-SHA256 credential hashing (PIN & auth secrets)
 * - AES-GCM-256 field encryption for isolated PII
 * - SHA-256 tamper-evidence checksums for immutable Transaction Audit Logs
 */

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

export function generateSaltHex(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export async function hashCredentialPBKDF2(
  secret: string,
  saltHex: string
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = hexToBytes(saltHex);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(derivedBits));
}

export async function encryptFieldAESGCM(
  plaintext: string,
  uidScope: string
): Promise<string> {
  if (!plaintext.trim()) return '';
  const enc = new TextEncoder();
  const keyHash = await crypto.subtle.digest(
    'SHA-256',
    enc.encode(`earnpulse-pii-key-v1:${uidScope}`)
  );
  const aesKey = await crypto.subtle.importKey(
    'raw',
    keyHash,
    { name: 'AES-GCM' },
    false,
    ['encrypt']
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    enc.encode(plaintext)
  );
  return `gcm1:${bytesToHex(iv)}:${bytesToHex(new Uint8Array(cipherBuffer))}`;
}

export async function computeAuditChecksumSha256(payload: {
  transactionId: string;
  userId: string;
  previousStatus: string;
  newStatus: string;
  amountINR: number;
  currency: string;
  paymentMethod: string;
  gatewayReference: string;
}): Promise<string> {
  const canonical = [
    payload.transactionId,
    payload.userId,
    payload.previousStatus,
    payload.newStatus,
    payload.amountINR.toFixed(2),
    payload.currency,
    payload.paymentMethod,
    payload.gatewayReference,
  ].join('|');

  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(canonical)
  );
  return bytesToHex(new Uint8Array(digest));
}
