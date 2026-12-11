/**
 * Auth context for the SolarX frontend.
 *
 * Tracks the signed-in user and tokens (memory + localStorage) and exposes
 * login / register / refresh / logout. The token is restored from
 * localStorage on mount so a page reload keeps the session.
 *
 * Anonymous screens (simulator, forecast, benchmarks, demo audit) do not
 * consume this context and keep working with no token.
 */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  login as apiLogin,
  register as apiRegister,
  refreshSession as apiRefresh,
  logout as apiLogout,
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
} from '../services/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session from localStorage on mount.
  useEffect(() => {
    const accessToken = getAccessToken();
    const refreshToken = getRefreshToken();
    if (accessToken && refreshToken) {
      // Validate the session with the backend before trusting localStorage.
      apiRefresh(refreshToken)
        .then((data) => {
          setTokens(data.accessToken, data.refreshToken);
          setUser(data.user);
        })
        .catch(() => {
          // Session invalid — clear and require sign in.
          clearTokens();
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const doLogin = useCallback(async (email, password) => {
    const data = await apiLogin(email, password);
    setTokens(data.accessToken, data.refreshToken);
    setUser(data.user);
    return data;
  }, []);

  const doRegister = useCallback(async (email, password, displayName) => {
    return apiRegister(email, password, displayName);
  }, []);

  const doLogout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    await apiLogout(refreshToken);
    setUser(null);
  }, []);

  const value = {
    user,
    loading,
    isAuthenticated: !!user,
    login: doLogin,
    register: doRegister,
    logout: doLogout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
