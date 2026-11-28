import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setApiAuthToken } from '../services/api';
import { AuthUser, UserRole } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  needsSetup: boolean;
  loading: boolean;
  login: (identifier: string, password: string, role: UserRole) => Promise<AuthUser>;
  bootstrap: (payload: {
    email: string;
    fullName: string;
    password: string;
    seedDemoAccounts: boolean;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSetupStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshSetupStatus = useCallback(async () => {
    try {
      const res = await api.get<{ needsSetup: boolean }>('/auth/setup-status');
      setNeedsSetup(Boolean(res.data.needsSetup));
    } catch {
      setNeedsSetup(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSetupStatus();
  }, [refreshSetupStatus]);

  const login = useCallback(async (identifier: string, password: string, role: UserRole) => {
    const res = await api.post<{ token: string; user: AuthUser }>('/auth/login', {
      identifier,
      password,
      role,
    });
    setApiAuthToken(res.data.token);
    setToken(res.data.token);
    setUser(res.data.user);
    setNeedsSetup(false);
    return res.data.user;
  }, []);

  const bootstrap = useCallback(
    async (payload: {
      email: string;
      fullName: string;
      password: string;
      seedDemoAccounts: boolean;
    }) => {
      const res = await api.post<{ token: string; user: AuthUser }>('/auth/bootstrap', payload);
      setApiAuthToken(res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      setNeedsSetup(false);
      return res.data.user;
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore network error on logout
    } finally {
      setApiAuthToken(null);
      setToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        needsSetup,
        loading,
        login,
        bootstrap,
        logout,
        refreshSetupStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
