import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decryptCredential,
  encryptCredential,
  isEncryptedCredential,
} from "../../../lib/credentials.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("credentials crypto helpers", () => {
  it("encrypts and decrypts credential values", () => {
    vi.stubEnv("CREDENTIAL_ENCRYPTION_KEY", "test-key-123");

    const encrypted = encryptCredential("my-secret-token");

    expect(encrypted).not.toBe("my-secret-token");
    expect(isEncryptedCredential(encrypted)).toBe(true);
    expect(decryptCredential(encrypted)).toBe("my-secret-token");
  });

  it("returns plaintext values for legacy records", () => {
    expect(decryptCredential("legacy-plain-text-token")).toBe("legacy-plain-text-token");
  });

  it("produces non-deterministic ciphertext for same input", () => {
    vi.stubEnv("CREDENTIAL_ENCRYPTION_KEY", "test-key-123");

    const encryptedA = encryptCredential("same-token");
    const encryptedB = encryptCredential("same-token");

    expect(encryptedA).not.toBe(encryptedB);
    expect(decryptCredential(encryptedA)).toBe("same-token");
    expect(decryptCredential(encryptedB)).toBe("same-token");
  });
});
