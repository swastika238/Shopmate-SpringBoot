import React, { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './hooks';
import {
  clearAuthSession,
  getStoredTokens,
  getStoredUser,
  saveAuthSession,
} from '../services/apiClient';
import { shopmateApi } from '../services/shopmateApi';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(() => Boolean(getStoredTokens().accessToken));

  const syncUser = useCallback(async () => {
    const { accessToken } = getStoredTokens();
    if (!accessToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const me = await shopmateApi.getMe();
      setUser(me);
      saveAuthSession({ user: me });
      return me;
    } catch {
      clearAuthSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    syncUser();
    const onCleared = () => setUser(null);
    window.addEventListener('shopmate:auth-cleared', onCleared);
    return () => window.removeEventListener('shopmate:auth-cleared', onCleared);
  }, [syncUser]);

  const login = async (email, password) => {
    const authData = await shopmateApi.login({ email, password });
    saveAuthSession(authData);
    setUser(authData.user);
    return authData;
  };

  const register = async (name, email, password) => {
    const authData = await shopmateApi.register({ name, email, password });
    saveAuthSession(authData);
    setUser(authData.user);
    return authData;
  };

  const logout = () => {
    clearAuthSession();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'ADMIN',
        loading,
        login,
        register,
        logout,
        refreshUser: syncUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
