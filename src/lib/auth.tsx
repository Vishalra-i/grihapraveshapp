import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, setSessionExpiredHandler } from "./api";
import { clearToken, readToken, saveToken } from "./storage";
import type { CurrentUser, StoreSummary } from "./types";

type Status = "loading" | "signedOut" | "signedIn";

type AuthValue = {
  status: Status;
  user: CurrentUser | null;
  store: StoreSummary | null;
  token: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  setSession: (token: string, user: CurrentUser) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

type MeResponse = { user: CurrentUser; store: StoreSummary | null };
type LoginResponse = { token: string; user: CurrentUser };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>("loading");
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [store, setStore] = useState<StoreSummary | null>(null);

  const clearSession = useCallback(async () => {
    await clearToken();
    setToken(null);
    setUser(null);
    setStore(null);
    setStatus("signedOut");
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(() => void clearSession());
    return () => setSessionExpiredHandler(null);
  }, [clearSession]);

  // Restore the session on startup. An invalid stored token is dropped.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const saved = await readToken();
      if (!saved) {
        if (!cancelled) setStatus("signedOut");
        return;
      }
      try {
        const me = await api<MeResponse>("/api/auth/me", { token: saved });
        if (cancelled) return;
        setToken(saved);
        setUser(me.user);
        setStore(me.store);
        setStatus("signedIn");
      } catch {
        if (!cancelled) await clearSession();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await api<LoginResponse>("/api/auth/login", { method: "POST", body: { email, password } });
    await saveToken(result.token);
    const me = await api<MeResponse>("/api/auth/me", { token: result.token });
    setToken(result.token);
    setUser(me.user);
    setStore(me.store);
    setStatus("signedIn");
  }, []);

  // Used after a password change, which returns a new token.
  const setSession = useCallback(async (newToken: string, nextUser: CurrentUser) => {
    await saveToken(newToken);
    setToken(newToken);
    setUser(nextUser);
  }, []);

  // Tokens are stateless, so signing out only clears this device. The server does not need to be reachable.
  const signOut = useCallback(async () => {
    await clearSession();
  }, [clearSession]);

  const value = useMemo<AuthValue>(
    () => ({ status, user, store, token, signIn, setSession, signOut }),
    [status, user, store, token, signIn, setSession, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
