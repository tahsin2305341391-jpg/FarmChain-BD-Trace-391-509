import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/services';
import { tokenStore } from '../api/http';

const AuthContext = createContext(null);

/**
 * Holds the authenticated user. On load, a stored JWT is validated against
 * GET /auth/me; an invalid or expired token is discarded.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialising, setInitialising] = useState(Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!tokenStore.get()) return undefined;
    authApi
      .me()
      .then((data) => !cancelled && setUser(data.user))
      .catch(() => !cancelled && logout())
      .finally(() => !cancelled && setInitialising(false));
    return () => {
      cancelled = true;
    };
  }, [logout]);

  // Any 401 from the API (expired/invalid token, suspended account) logs out.
  useEffect(() => {
    const handler = () => logout();
    window.addEventListener('auth:expired', handler);
    return () => window.removeEventListener('auth:expired', handler);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login({ email, password });
    tokenStore.set(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const { data, message } = await authApi.register(payload);
    if (data.token) {
      tokenStore.set(data.token);
      setUser(data.user);
    }
    return { user: data.user, loggedIn: Boolean(data.token), message };
  }, []);

  const updateUser = useCallback((next) => setUser((prev) => ({ ...prev, ...next })), []);

  const value = useMemo(
    () => ({ user, initialising, isAuthenticated: Boolean(user), login, register, logout, updateUser }),
    [user, initialising, login, register, logout, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
