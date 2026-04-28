export const DEFAULT_WORKSPACE_FEATURE_FLAGS = Object.freeze({
  concierge_enabled: false,
  self_serve_enabled: true,
});

const FEATURE_FLAG_KEYS = Object.keys(DEFAULT_WORKSPACE_FEATURE_FLAGS);

function toSettingsObject(settings) {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    return {};
  }
  return settings;
}

export function normalizeWorkspaceFeatureFlags(rawFlags) {
  const safeRawFlags =
    rawFlags && typeof rawFlags === "object" && !Array.isArray(rawFlags)
      ? rawFlags
      : {};

  const normalized = { ...DEFAULT_WORKSPACE_FEATURE_FLAGS };

  for (const key of FEATURE_FLAG_KEYS) {
    const value = safeRawFlags[key];
    if (typeof value === "boolean") {
      normalized[key] = value;
    }
  }

  return normalized;
}

export function extractWorkspaceFeatureFlags(settings) {
  const safeSettings = toSettingsObject(settings);
  return normalizeWorkspaceFeatureFlags(safeSettings.feature_flags);
}

export function mergeWorkspaceFeatureFlags(settings, partialFlags) {
  const safeSettings = toSettingsObject(settings);
  const currentFlags = extractWorkspaceFeatureFlags(safeSettings);
  const mergedFlags = normalizeWorkspaceFeatureFlags({
    ...currentFlags,
    ...(partialFlags || {}),
  });

  return {
    ...safeSettings,
    feature_flags: mergedFlags,
  };
}

export function getWorkspaceFeatureFlag(settings, flagName) {
  const flags = extractWorkspaceFeatureFlags(settings);
  return Boolean(flags[flagName]);
}
