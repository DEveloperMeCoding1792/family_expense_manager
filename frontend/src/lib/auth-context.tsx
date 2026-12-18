'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { AuthResponse, AuthUser, FamilyGroup } from '@/types/api';
import { apiRequest, tokenStorage } from './api-client';

interface AuthContextValue {
  user: AuthUser | null;
  families: FamilyGroup[];
  activeFamily: FamilyGroup | null;
  isLoading: boolean;
  setActiveFamilyId: (familyId: string) => void;
  refreshProfileAndFamilies: () => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [families, setFamilies] = useState<FamilyGroup[]>([]);
  const [activeFamilyId, setActiveFamilyIdState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshProfileAndFamilies = useCallback(async () => {
    const token = tokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      setFamilies([]);
      setIsLoading(false);
      return;
    }

    try {
      const [me, myFamilies] = await Promise.all([
        apiRequest<AuthUser>('/users/me'),
        apiRequest<FamilyGroup[]>('/families'),
      ]);
      setUser(me);
      setFamilies(myFamilies);

      const savedFamilyId = tokenStorage.getActiveFamilyId();
      const matchingSaved = myFamilies.find((f) => f.id === savedFamilyId);
      const nextFamilyId = matchingSaved?.id ?? myFamilies[0]?.id ?? null;
      setActiveFamilyIdState(nextFamilyId);
      tokenStorage.setActiveFamilyId(nextFamilyId);
    } catch {
      tokenStorage.clearTokens();
      setUser(null);
      setFamilies([]);
      setActiveFamilyIdState(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshProfileAndFamilies();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshProfileAndFamilies]);

  const setActiveFamilyId = useCallback(
    (familyId: string) => {
      setActiveFamilyIdState(familyId);
      tokenStorage.setActiveFamilyId(familyId);
      void queryClient.invalidateQueries();
    },
    [queryClient],
  );

  const handleAuthSuccess = useCallback(
    async (res: AuthResponse) => {
      tokenStorage.setTokens(res.accessToken, res.refreshToken);
      setUser(res.user);
      await refreshProfileAndFamilies();
    },
    [refreshProfileAndFamilies],
  );

  const loginWithGoogle = useCallback(
    async (idToken: string) => {
      const res = await apiRequest<AuthResponse>('/auth/google', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ idToken }),
      });
      await handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ email, password }),
      });
      await handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await apiRequest<AuthResponse>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({ fullName, email, password, timezone: 'Asia/Kolkata' }),
      });
      await handleAuthSuccess(res);
    },
    [handleAuthSuccess],
  );

  const logout = useCallback(async () => {
    const refreshToken = tokenStorage.getRefreshToken();
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    } catch {
      // Clear local session regardless
    }
    tokenStorage.clearTokens();
    tokenStorage.setActiveFamilyId(null);
    setUser(null);
    setFamilies([]);
    setActiveFamilyIdState(null);
    queryClient.clear();
  }, [queryClient]);

  const activeFamily = useMemo(
    () => families.find((f) => f.id === activeFamilyId) ?? families[0] ?? null,
    [families, activeFamilyId],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      families,
      activeFamily,
      isLoading,
      setActiveFamilyId,
      refreshProfileAndFamilies,
      loginWithGoogle,
      login,
      register,
      logout,
    }),
    [
      user,
      families,
      activeFamily,
      isLoading,
      setActiveFamilyId,
      refreshProfileAndFamilies,
      loginWithGoogle,
      login,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
