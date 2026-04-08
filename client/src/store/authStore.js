// =============================================================================
// Auth Store — Zustand + Supabase Auth
// client/src/store/authStore.js
// =============================================================================

import { create } from "zustand";
import { supabase } from "../lib/supabase";

export const useAuthStore = create((set, get) => ({
  user: null,
  session: null,
  workspace: null,
  workspaces: [],
  loading: true,
  initialized: false,

  // --- Setters ---
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setWorkspace: (workspace) => {
    if (workspace?.id) {
      localStorage.setItem("workspaceId", workspace.id);
    }
    set({ workspace });
  },
  setLoading: (loading) => set({ loading }),

  // --- Initialize: listen to Supabase Auth state ---
  initialize: () => {
    const { initialized } = get();
    if (initialized) return;

    set({ initialized: true });

    // Check existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        set({
          session,
          user: session.user,
          loading: false,
        });
        localStorage.setItem("token", session.access_token);
        // Load workspaces
        get().loadWorkspaces();
      } else {
        set({ loading: false });
        localStorage.removeItem("token");
        localStorage.removeItem("workspaceId");
      }
    });

    // Subscribe to auth changes
    supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        set({ session, user: session.user });
        localStorage.setItem("token", session.access_token);
      } else {
        set({
          session: null,
          user: null,
          workspace: null,
          workspaces: [],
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

      if (!res.ok) return;

      const { data } = await res.json();
      set({ workspaces: data || [] });

      // Auto-select workspace
      const savedId = localStorage.getItem("workspaceId");
      const current = get().workspace;

      if (!current && data?.length > 0) {
        const target = savedId
          ? data.find((ws) => ws.id === savedId) || data[0]
          : data[0];
        get().setWorkspace(target);
      }
    } catch (err) {
      console.error("[authStore] Failed to load workspaces:", err);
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

  // --- Login ---
  login: async (email, password) => {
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
    await get().loadWorkspaces();

    return data;
  },

  // --- Signup ---
  signup: async (email, password, fullName) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });

    if (error) throw error;

    if (data.session) {
      set({
        session: data.session,
        user: data.user,
      });
      localStorage.setItem("token", data.session.access_token);
    }

    return data;
  },

  // --- Logout ---
  logout: async () => {
    await supabase.auth.signOut();
    set({
      user: null,
      session: null,
      workspace: null,
      workspaces: [],
      loading: false,
    });
    localStorage.removeItem("token");
    localStorage.removeItem("workspaceId");
  },
}));
