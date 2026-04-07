import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  session: null,
  workspace: null,
  loading: true,
  
  setUser: (user) => set({ user }),
  setSession: (session) => set({ session }),
  setWorkspace: (workspace) => set({ workspace }),
  setLoading: (loading) => set({ loading }),
  
  logout: () => set({ user: null, session: null, workspace: null, loading: false }),
}));
