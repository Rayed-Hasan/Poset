const STORAGE_KEY = "velora.device_fingerprint";

function createFingerprint() {
  const randomId =
    globalThis.crypto?.randomUUID?.() ||
    `fp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

  return randomId;
}

export function getDeviceFingerprint() {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }

    const generated = createFingerprint();
    localStorage.setItem(STORAGE_KEY, generated);
    return generated;
  } catch {
    // If localStorage is unavailable, fall back to a runtime-only ID.
    return createFingerprint();
  }
}
