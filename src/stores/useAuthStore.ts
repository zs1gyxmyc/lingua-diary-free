import { create } from "zustand";

interface AuthUser {
  id: string;
  email: string;
  name?: string | null;
  avatarUrl?: string | null;
}

interface AuthState {
  user: AuthUser | null;
  isLoaded: boolean;
  setUser: (user: AuthUser | null) => void;
  setLoaded: (loaded: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isLoaded: false,
  setUser: (user) => set({ user }),
  setLoaded: (isLoaded) => set({ isLoaded }),
}));
