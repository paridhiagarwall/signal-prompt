import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Server-only AES-256-GCM encrypt/decrypt for secrets we store at rest (BYOK
 * provider API keys). Never imported from client code — the key material and
 * plaintext secrets must never reach the browser bundle.
 *
 * Ciphertext is stored as "<iv>:<authTag>:<ciphertext>", each base64. GCM's
 * auth tag means a tampered or corrupted row fails to decrypt instead of
 * silently returning garbage.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;

function loadKey(): Buffer | null {
  const raw = process.env.BYOK_ENCRYPTION_KEY;
  if (!raw) return null;
  try {
    const key = Buffer.from(raw, "base64");
    if (key.length !== 32) return null;
    return key;
  } catch {
    return null;
  }
}

export function isSecretBoxConfigured(): boolean {
  return loadKey() !== null;
}

export function encryptSecret(plaintext: string): string {
  const key = loadKey();
  if (!key) throw new Error("BYOK_ENCRYPTION_KEY is not configured.");

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString("base64"), authTag.toString("base64"), ciphertext.toString("base64")].join(":");
}

export function decryptSecret(stored: string): string {
  const key = loadKey();
  if (!key) throw new Error("BYOK_ENCRYPTION_KEY is not configured.");

  const parts = stored.split(":");
  if (parts.length !== 3) throw new Error("Malformed secret payload.");
  const [ivB64, authTagB64, ciphertextB64] = parts;

  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(ivB64, "base64"));
  decipher.setAuthTag(Buffer.from(authTagB64, "base64"));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertextB64, "base64")),
    decipher.final(),
  ]);
  return plaintext.toString("utf8");
}
