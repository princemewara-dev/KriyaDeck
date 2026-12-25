import crypto from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

/**
 * Derives a 32-byte key from the provided secret or falls back to a 32-byte default
 */
function getKey(encryptionKey?: string): Buffer {
  const secret = encryptionKey || process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  return crypto.createHash('sha256').update(secret).digest();
}

/**
 * Encrypts a plain text or JSON string into IV:TAG:CIPHERTEXT format
 */
export function encryptCredential(plainText: string, encryptionKey?: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const key = getKey(encryptionKey);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
}

/**
 * Decrypts an encrypted credential envelope back to its original plain text
 */
export function decryptCredential(encryptedEnvelope: string, encryptionKey?: string): string {
  const parts = encryptedEnvelope.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted credential format');
  }

  const iv = Buffer.from(parts[0], 'hex');
  const authTag = Buffer.from(parts[1], 'hex');
  const encryptedText = parts[2];

  const key = getKey(encryptionKey);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');

  return decrypted;
}

/**
 * Masks a secret string for safe display in UI (e.g. sk-...a1b2)
 */
export function maskSecret(secret: string): string {
  if (!secret) return '••••••••';
  if (secret.length <= 8) return '••••••••';
  const prefix = secret.slice(0, 3);
  const suffix = secret.slice(-4);
  return `${prefix}••••••••${suffix}`;
}
