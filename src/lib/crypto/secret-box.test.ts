import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, isSecretBoxConfigured } from "./secret-box";

const ORIGINAL_KEY = process.env.BYOK_ENCRYPTION_KEY;

describe("secret-box", () => {
  beforeEach(() => {
    process.env.BYOK_ENCRYPTION_KEY = randomBytes(32).toString("base64");
  });

  afterEach(() => {
    process.env.BYOK_ENCRYPTION_KEY = ORIGINAL_KEY;
  });

  it("reports configured only when a valid 32-byte key is present", () => {
    expect(isSecretBoxConfigured()).toBe(true);
    delete process.env.BYOK_ENCRYPTION_KEY;
    expect(isSecretBoxConfigured()).toBe(false);
    process.env.BYOK_ENCRYPTION_KEY = "too-short";
    expect(isSecretBoxConfigured()).toBe(false);
  });

  it("round-trips a secret through encrypt and decrypt", () => {
    const plaintext = "sk-ant-super-secret-key-1234567890";
    const ciphertext = encryptSecret(plaintext);
    expect(ciphertext).not.toContain(plaintext);
    expect(decryptSecret(ciphertext)).toBe(plaintext);
  });

  it("produces different ciphertext for the same plaintext each time (random IV)", () => {
    const a = encryptSecret("same-input");
    const b = encryptSecret("same-input");
    expect(a).not.toBe(b);
  });

  it("refuses to decrypt under a different key (GCM auth tag failure)", () => {
    const ciphertext = encryptSecret("rotate-me");
    process.env.BYOK_ENCRYPTION_KEY = randomBytes(32).toString("base64");
    expect(() => decryptSecret(ciphertext)).toThrow();
  });

  it("refuses to decrypt tampered ciphertext", () => {
    const ciphertext = encryptSecret("tamper-me");
    const [iv, authTag, body] = ciphertext.split(":");
    const tampered = [iv, authTag, Buffer.from(body, "base64").reverse().toString("base64")].join(":");
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it("throws rather than silently no-op when the key is missing", () => {
    delete process.env.BYOK_ENCRYPTION_KEY;
    expect(() => encryptSecret("x")).toThrow();
  });
});
