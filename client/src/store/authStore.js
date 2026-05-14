// =============================================================================
// Auth Store — Zustand + Supabase Auth
// client/src/store/authStore.js
// =============================================================================

import { create } from "zustand";
import { supabase } from "../lib/supabase";
import { api } from "../lib/api";

const LOCAL_WORKSPACE_KEY_PREFIX = "velora.local.workspaces";

function getWorkspaceStorageKey(userId) {
  return `${LOCAL_WORKSPACE_KEY_PREFIX}.${userId || "anonymous"}`;
}

function readLocalWorkspaces(userId) {
  try {
    const raw = localStorage.getItem(getWorkspaceStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalWorkspaces(userId, workspaces) {
  localStorage.setItem(getWorkspaceStorageKey(userId), JSON.stringify(workspaces));
}

function createLocalWorkspace(name = "My Workspace") {
  const normalizedName = name.trim() || "My Workspace";
  const slugBase =
    normalizedName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") || "workspace";

  const id =
    globalThis.crypto?.randomUUID?.() ||
    `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  // Use growth plan in development to bypass restrictions
  const isDevelopment = import.meta.env.DEV;

  return {
    id,
    name: normalizedName,
    slug: `${slugBase}-${Date.now().toString(36)}`,
    plan: isDevelopment ? "growth" : "starter",
    user_role: "admin",
    is_local_fallback: true,
    created_at: new Date().toISOString(),
  };
}

export const useAuthStore = create((set, get) => ({
  user: null,
  session: null,
  workspace: null,
  workspaces: [],
  workspaceSyncFallback: false,
  loading: true,
  initialized: false,
  mfaEnabled: false,
  mfaVerified: false,

  // --- Setters ---
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setMfaEnabled: (mfaEnabled) => set({ mfaEnabled }),
  setMfaVerified: (mfaVerified) => set({ mfaVerified }),
  setWorkspace: (workspace) => {
    if (workspace?.id) {
      localStorage.setItem("workspaceId", workspace.id);
    }
    set({ workspace });
  },
  setLoading: (loading) => set({ loading }),

  // --- Provision a local workspace when backend workspace APIs are unavailable ---
  provisionLocalWorkspace: (name = "My Workspace", options = {}) => {
    const { onlyIfMissing = false } = options;
    const userId = get().user?.id || "anonymous";
    const existing = readLocalWorkspaces(userId);

    if (onlyIfMissing && existing.length > 0) {
      const savedId = localStorage.getItem("workspaceId");
      const selected = savedId
        ? existing.find((ws) => ws.id === savedId) || existing[0]
        : existing[0];

      set({
        workspaces: existing,
        workspace: selected,
        workspaceSyncFallback: true,
      });

      if (selected?.id) {
        localStorage.setItem("workspaceId", selected.id);
      }

      return selected;
    }

    const workspace = createLocalWorkspace(name);
    const next = [workspace, ...existing];

    writeLocalWorkspaces(userId, next);
    localStorage.setItem("workspaceId", workspace.id);

    set({
      workspaces: next,
      workspace,
      workspaceSyncFallback: true,
    });

    return workspace;
  },

  // --- Initialize: listen to Supabase Auth state ---
  initialize: () => {
    const { initialized } = get();
    if (initialized) return;

    set({ initialized: true });

    // Check existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session) {
        set({
          session,
          user: session.user,
        });
        localStorage.setItem("token", session.access_token);
        await get().loadWorkspaces();
      } else {
        localStorage.removeItem("token");
        localStorage.removeItem("workspaceId");
      }

      set({ loading: false });
    });

    // Subscribe to auth changes
    supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        set({ session, user: session.user });
        localStorage.setItem("token", session.access_token);
        get().loadWorkspaces();
      } else {
        set({
          session: null,
          user: null,
          workspace: null,
          workspaces: [],
          workspaceSyncFallback: false,
        });
        localStorage.removeItem("token");
        localStorage.removeItem("workspaceId");
      }
    });
  },

  // --- Load user's workspaces ---
  loadWorkspaces: async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await fetch(
        `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/workspaces`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!res.ok) {
        console.warn(`[authStore] Workspace sync failed with status ${res.status}. Falling back to local workspace.`);
        get().provisionLocalWorkspace("My Workspace", { onlyIfMissing: true });
        return;
      }

      const { data } = await res.json();
      set({
        workspaces: data || [],
        workspaceSyncFallback: false,
      });

      if (!data?.length) {
        set({ workspace: null });
        localStorage.removeItem("workspaceId");
        return;
      }

      // Auto-select workspace
      const savedId = localStorage.getItem("workspaceId");
      const target = savedId ? data.find((ws) => ws.id === savedId) || data[0] : data[0];
      get().setWorkspace(target);
    } catch (err) {
      console.error("[authStore] Failed to load workspaces:", err);
      get().provisionLocalWorkspace("My Workspace", { onlyIfMissing: true });
    }
  },

  // --- Select a workspace ---
  selectWorkspace: (workspaceId) => {
    const { workspaces } = get();
    const ws = workspaces.find((w) => w.id === workspaceId);
    if (ws) {
      get().setWorkspace(ws);
    }
  },

  // --- Check MFA Status ---
  checkMfaStatus: async () => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return false;

      // We'll use the user's token to check their MFA status
      // The middleware or a dedicated endpoint can return this
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1"}/auth/mfa/status`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) return false;
      const { enabled } = await res.json();
      set({ mfaEnabled: enabled });
      return enabled;
    } catch (err) {
      console.error("[authStore] MFA status check failed:", err);
      return false;
    }
  },

  // --- Login ---
  login: async (email, password) => {
    // Development bypass: create local user without backend
    if (import.meta.env.DEV) {
      const mockUser = {
        id: `dev-user-${Date.now()}`,
        email: email,
        user_metadata: { full_name: "Dev User" },
        created_at: new Date().toISOString(),
      };
      
      const mockSession = {
        access_token: `dev-token-${Date.now()}`,
        user: mockUser,
        expires_at: Date.now() + 3600000,
      };

      set({
        session: mockSession,
        user: mockUser,
      });

      localStorage.setItem("token", mockSession.access_token);
      
      // Create local workspace
      get().provisionLocalWorkspace("Dev Workspace", { onlyIfMissing: true });
      
      return { ...mockSession, mfaEnabled: false };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    set({
      session: data.session,
      user: data.user,
    });

    localStorage.setItem("token", data.session.access_token);
    
    // Check if MFA is enabled for this user
    // Since we don't have the status endpoint yet, we'll try a simple fetch or assume based on user metadata if we store it there
    // For now, let's use a dedicated check
    const mfaEnabled = await get().checkMfaStatus();
    
    if (!mfaEnabled) {
        await get().loadWorkspaces();
    }

    return { ...data, mfaEnabled };
  },

  // --- Google OAuth Login ---
  loginWithGoogle: async () => {
    // Development bypass: create local user without backend
    if (import.meta.env.DEV) {
      const mockUser = {
        id: `dev-user-${Date.now()}`,
        email: "dev@example.com",
        user_metadata: { full_name: "Dev Google User" },
        created_at: new Date().toISOString(),
      };
      
      const mockSession = {
        access_token: `dev-token-${Date.now()}`,
        user: mockUser,
        expires_at: Date.now() + 3600000,
      };

      set({
        session: mockSession,
        user: mockUser,
      });

      localStorage.setItem("token", mockSession.access_token);
      
      // Create local workspace
      get().provisionLocalWorkspace("Google Dev Workspace", { onlyIfMissing: true });
      
      return mockSession;
    }

    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          access_type: "offline",
          prompt: "consent",
        },
      },
    });

    if (error) throw error;
    return data;
  },

  // --- Signup ---
  signup: async ({ email, password, fullName, companyName, deviceFingerprint }) => {
    // Development bypass: create local user without backend
    if (import.meta.env.DEV) {
      const mockUser = {
        id: `dev-user-${Date.now()}`,
        email: email,
        user_metadata: { full_name: fullName || "Dev User" },
        created_at: new Date().toISOString(),
      };
      
      const mockSession = {
        access_token: `dev-token-${Date.now()}`,
        user: mockUser,
        expires_at: Date.now() + 3600000,
      };

      set({
        session: mockSession,
        user: mockUser,
      });

      localStorage.setItem("token", mockSession.access_token);
      
      // Create local workspace with company name
      get().provisionLocalWorkspace(companyName || "Dev Workspace", { onlyIfMissing: true });
      
      return mockSession;
    }

    try {
      await api.post("/api/v1/auth/register", {
        full_name: fullName,
        company_name: companyName,
        email,
        password,
        device_fingerprint: deviceFingerprint || null,
      });
    } catch (err) {
      const details = err.response?.data?.details;
      if (Array.isArray(details) && details.length > 0) {
        const firstMessage = details[0]?.message;
        if (firstMessage) {
          throw new Error(firstMessage);
        }
      }

      throw new Error(err.response?.data?.error || err.message || "Failed to create account.");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    set({
      session: data.session,
      user: data.user,
    });

    localStorage.setItem("token", data.session.access_token);
    await get().loadWorkspaces();

    return data;
  },

  // --- Logout ---
  logout: async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.warn("[authStore] Supabase signOut failed, clearing local session anyway:", err);
    }

    set({
      user: null,
      session: null,
      workspace: null,
      workspaces: [],
      workspaceSyncFallback: false,
      loading: false,
    });
    localStorage.removeItem("token");
    localStorage.removeItem("workspaceId");
  },
}));
