import crypto from "crypto";

const ENCRYPTION_PREFIX = "enc:v1:";

function getCredentialKey() {
  const configuredKey = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (configuredKey && configuredKey.trim()) {
    return deriveAes256Key(configuredKey.trim());
  }

  if (process.env.NODE_ENV === "test" || process.env.VITEST) {
    return deriveAes256Key("velora-test-fallback-encryption-key");
  }

  if (process.env.NODE_ENV !== "production") {
    return deriveAes256Key("velora-dev-fallback-encryption-key");
  }

  throw new Error("CREDENTIAL_ENCRYPTION_KEY is required in production.");
}

function deriveAes256Key(source) {
  if (/^[0-9a-fA-F]{64}$/.test(source)) {
    return Buffer.from(source, "hex");
  }

  return crypto.createHash("sha256").update(source, "utf8").digest();
}

export function isEncryptedCredential(value) {
  return typeof value === "string" && value.startsWith(ENCRYPTION_PREFIX);
}

export function encryptCredential(plainText) {
  if (plainText == null || plainText === "") {
    return plainText;
  }

  const key = getCredentialKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(String(plainText), "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return `${ENCRYPTION_PREFIX}${iv.toString("base64")}:${encrypted.toString("base64")}:${authTag.toString("base64")}`;
}

export function decryptCredential(value) {
  if (value == null || value === "") {
    return value;
  }

  if (!isEncryptedCredential(value)) {
    // Legacy plaintext support for existing rows.
    return value;
  }

  const payload = value.slice(ENCRYPTION_PREFIX.length);
  const [ivB64, cipherB64, authTagB64] = payload.split(":");

  if (!ivB64 || !cipherB64 || !authTagB64) {
    throw new Error("Invalid encrypted credential format.");
  }

  const key = getCredentialKey();
  const iv = Buffer.from(ivB64, "base64");
  const encrypted = Buffer.from(cipherB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}
