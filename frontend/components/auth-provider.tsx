"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, getTokens, setTokens } from "@/lib/api";
import type { User } from "@/lib/types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (fullName: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!getTokens()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const result = await api.me();
      setUser(result.data);
    } catch (error) {
      setUser(null);
      if (error instanceof ApiError && error.status === 401) setTokens(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Auth state comes from the API, so the result must be written back to state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void reload();
  }, [reload]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api.login(email.trim(), password);
    setTokens(result.data);
    const me = await api.me();
    setUser(me.data);
  }, []);

  const signUp = useCallback(async (fullName: string, email: string, password: string) => {
    const result = await api.register(email.trim(), password, fullName.trim());
    setTokens(result.data);
    const me = await api.me();
    setUser(me.data);
  }, []);

  const signOut = useCallback(async () => {
    const tokens = getTokens();
    if (tokens) {
      try {
        await api.logout(tokens.refresh_token);
      } catch {
        // The local session is cleared either way.
      }
    }
    setTokens(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signUp, signOut, reload }),
    [user, loading, signIn, signUp, signOut, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>.");
  return context;
}
