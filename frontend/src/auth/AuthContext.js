import { jsx as _jsx } from 'react/jsx-runtime';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginRequest, logoutRequest, refreshRequest, registerRequest } from '../api/authApi';
import { setAccessToken, setSessionExpiredHandler } from '../api/client';
const AuthContext = createContext(undefined);
// Coalesce concurrent boot refresh calls (prevents React StrictMode double-mount from triggering refresh-token reuse)
let inFlightBootRefresh = null;
function runCoalescedBootRefresh() {
  if (!inFlightBootRefresh) {
    inFlightBootRefresh = refreshRequest().finally(() => {
      inFlightBootRefresh = null;
    });
  }
  return inFlightBootRefresh;
}
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isInitializing, setIsInitializing] = useState(true);
  useEffect(() => {
    setSessionExpiredHandler(() => {
      setUser(null);
      setAccessToken(null);
    });
    let active = true;
    runCoalescedBootRefresh()
      .then((res) => {
        if (!active) return;
        setAccessToken(res.accessToken);
        setUser(res.user);
      })
      .catch(() => {
        if (!active) return;
        setAccessToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setIsInitializing(false);
      });
    return () => {
      active = false;
      setSessionExpiredHandler(null);
    };
  }, []);
  const login = useCallback(async (email, password) => {
    const res = await loginRequest({ email, password });
    setAccessToken(res.accessToken);
    setUser(res.user);
    return res.user;
  }, []);
  const register = useCallback(async (name, email, password) => {
    const res = await registerRequest({ name, email, password });
    return res.user;
  }, []);
  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);
  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isInitializing,
      login,
      register,
      logout,
    }),
    [user, isInitializing, login, register, logout],
  );
  return _jsx(AuthContext.Provider, { value: value, children: children });
}
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
