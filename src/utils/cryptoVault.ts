const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTE_LENGTH = 16;
const IV_BYTE_LENGTH = 12;

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(view: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(view.byteLength);
  copy.set(view);
  return copy.buffer;
}

async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export interface EncryptedPayload {
  saltBase64: string;
  ivBase64: string;
  ciphertextBase64: string;
}

export async function encryptVaultText(plaintext: string, passphrase: string): Promise<EncryptedPayload> {
  if (!plaintext.trim()) {
    throw new Error('Cannot encrypt an empty thought.');
  }
  if (passphrase.trim().length < 4) {
    throw new Error('Use a passphrase with at least 4 characters.');
  }

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT_BYTE_LENGTH));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(IV_BYTE_LENGTH));
  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(plaintext);

  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    encoded,
  );

  return {
    saltBase64: toBase64(salt),
    ivBase64: toBase64(iv),
    ciphertextBase64: toBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptVaultText(payload: EncryptedPayload, passphrase: string): Promise<string> {
  if (!passphrase) {
    throw new Error('Enter the passphrase to unlock this entry.');
  }

  const salt = fromBase64(payload.saltBase64);
  const iv = fromBase64(payload.ivBase64);
  const ciphertext = fromBase64(payload.ciphertextBase64);
  const key = await deriveAesKey(passphrase, salt);

  try {
    const plainBuffer = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(ciphertext),
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error('Incorrect passphrase or corrupted record.');
  }
}

export function isCapsuleSealed(unlockDateISO: string, nowMs = Date.now()): boolean {
  const unlockMs = Date.parse(unlockDateISO);
  if (Number.isNaN(unlockMs)) return false;
  return nowMs < unlockMs;
}

export function formatUnlockCountdown(unlockDateISO: string, nowMs = Date.now()): string {
  const diffMs = Date.parse(unlockDateISO) - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) return 'Ready to open';
  const days = Math.ceil(diffMs / 86_400_000);
  if (days >= 365) {
    const years = Math.floor(days / 365);
    const remDays = days % 365;
    return remDays > 0 ? `${years}y ${remDays}d remaining` : `${years}y remaining`;
  }
  return `${days}d remaining`;
}

export function formatCipherPreview(ciphertextBase64: string, maxChars = 44): string {
  const clean = ciphertextBase64.replace(/\s+/g, '');
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars / 2)}…${clean.slice(-maxChars / 2)}`;
}
