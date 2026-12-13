import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loginAuth, registerPatientAuth, switchRoleAuth } from '../api/endpoints';
import {
  clearClientApiCache,
  configureApiClient,
  getApiConfig,
} from '../api/queueClient';
import {
  AuthSessionResponse,
  BookingStaff,
  DoctorSessionProfile,
  PatientSessionProfile,
  UserRole,
} from '../api/types';

const SESSION_STORAGE_KEY = 'mydoc_secure_session_v1';
const BRANCH_STORAGE_KEY = 'mydoc_selected_branch_v1';

interface StoredSession {
  token: string;
  expiresAt: number;
  activeRole: UserRole;
  availableRoles: UserRole[];
  patient: PatientSessionProfile | null;
  doctor: DoctorSessionProfile | null;
  isDemo: boolean;
}

interface AuthContextValue {
  isBootstrapping: boolean;
  isAuthenticated: boolean;
  isDemoMode: boolean;
  hasProxyConfigured: boolean;
  sessionNotice: string | null;
  activeRole: UserRole;
  availableRoles: UserRole[];
  patient: PatientSessionProfile | null;
  doctor: DoctorSessionProfile | null;
  selectedBranchId: number | null;
  setSelectedBranchId: (branchId: number) => Promise<void>;
  setDemoMode: (enabled: boolean) => void;
  clearSessionNotice: () => void;
  login: (params: {
    phone: string;
    password?: string;
    role: UserRole;
    doctorStaffId?: number;
  }) => Promise<{
    ok: boolean;
    needsDoctorSelection?: boolean;
    doctors?: BookingStaff[];
    error?: string;
    networkFailed?: boolean;
  }>;
  registerPatient: (params: {
    branch_id?: number;
    cl_name: string;
    cl_dob: string;
    cl_sex: '0' | '1';
    phone: string;
    cl_resident: boolean;
    cl_iin?: string;
  }) => Promise<{ ok: boolean; error?: string; networkFailed?: boolean }>;
  switchRole: (role: UserRole, doctorStaffId?: number) => Promise<{ ok: boolean; error?: string }>;
  logout: (notice?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const initialConfig = getApiConfig();
  const hasProxyConfigured = Boolean(initialConfig.baseApiUrl);

  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isDemoMode, setIsDemoModeState] = useState(!hasProxyConfigured);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [selectedBranchId, setSelectedBranchIdState] = useState<number | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const persistSession = useCallback(async (next: StoredSession | null) => {
    setSession(next);
    if (next) {
      await SecureStore.setItemAsync(SESSION_STORAGE_KEY, JSON.stringify(next));
      configureApiClient({
        token: next.token,
        demoMode: next.isDemo,
      });
    } else {
      await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
      configureApiClient({
        token: null,
      });
    }
  }, []);

  const logout = useCallback(
    async (notice?: string) => {
      clearClientApiCache();
      queryClient.clear();
      await persistSession(null);
      if (notice) {
        setSessionNotice(notice);
      }
    },
    [persistSession, queryClient]
  );

  useEffect(() => {
    configureApiClient({
      onUnauthorized: () => {
        void logout('Сессия истекла или токен недействителен (401). Войдите снова.');
      },
    });
  }, [logout]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [rawSession, rawBranch] = await Promise.all([
          SecureStore.getItemAsync(SESSION_STORAGE_KEY),
          AsyncStorage.getItem(BRANCH_STORAGE_KEY),
        ]);

        if (!mounted) return;

        if (rawBranch && /^\d+$/.test(rawBranch)) {
          setSelectedBranchIdState(Number(rawBranch));
        }

        if (rawSession) {
          const parsed = JSON.parse(rawSession) as StoredSession;
          const nowSec = Math.floor(Date.now() / 1000);
          if (parsed.expiresAt > nowSec && parsed.token) {
            const effectiveDemo = parsed.isDemo || !hasProxyConfigured;
            setIsDemoModeState(effectiveDemo);
            configureApiClient({
              token: parsed.token,
              demoMode: effectiveDemo,
            });
            setSession({ ...parsed, isDemo: effectiveDemo });
          } else {
            await SecureStore.deleteItemAsync(SESSION_STORAGE_KEY);
          }
        } else if (hasProxyConfigured) {
          // Проверяем доступность прокси; при недоступности автоматически включаем Демо-режим
          try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 3500);
            const res = await fetch(`${initialConfig.baseApiUrl}/health`, {
              signal: controller.signal,
            });
            clearTimeout(timer);
            if (!res.ok) {
              setIsDemoModeState(true);
              configureApiClient({ demoMode: true });
              setSessionNotice('Прокси-сервер недоступен — автоматически включён Демо-режим.');
            }
          } catch {
            if (mounted) {
              setIsDemoModeState(true);
              configureApiClient({ demoMode: true });
              setSessionNotice('Нет связи с прокси — автоматически включён Демо-режим.');
            }
          }
        }
      } catch {
        // Ignore corrupt storage
      } finally {
        if (mounted) setIsBootstrapping(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [hasProxyConfigured, initialConfig.baseApiUrl]);

  const setDemoMode = useCallback(
    (enabled: boolean) => {
      const nextDemo = !hasProxyConfigured ? true : enabled;
      setIsDemoModeState(nextDemo);
      configureApiClient({ demoMode: nextDemo });
      clearClientApiCache();
      queryClient.clear();
    },
    [hasProxyConfigured, queryClient]
  );

  const setSelectedBranchId = useCallback(
    async (branchId: number) => {
      setSelectedBranchIdState(branchId);
      await AsyncStorage.setItem(BRANCH_STORAGE_KEY, String(branchId));
      // Инвалидация кэша при смене клиники/филиала
      clearClientApiCache();
      await queryClient.invalidateQueries();
    },
    [queryClient]
  );

  const applyAuthResponse = useCallback(
    async (res: AuthSessionResponse, demo: boolean) => {
      const nextSession: StoredSession = {
        token: res.token,
        expiresAt: res.expiresAt,
        activeRole: res.activeRole,
        availableRoles: res.availableRoles,
        patient: res.patient,
        doctor: res.doctor,
        isDemo: demo,
      };
      await persistSession(nextSession);
      const preferredBranch =
        res.activeRole === 'doctor'
          ? res.doctor?.branch_id || res.patient?.branch_id
          : res.patient?.branch_id || res.doctor?.branch_id;
      if (preferredBranch && !selectedBranchId) {
        await setSelectedBranchId(preferredBranch);
      }
    },
    [persistSession, selectedBranchId, setSelectedBranchId]
  );

  const login = useCallback(
    async (params: {
      phone: string;
      password?: string;
      role: UserRole;
      doctorStaffId?: number;
    }) => {
      try {
        setSessionNotice(null);
        configureApiClient({ demoMode: isDemoMode });
        const res = await loginAuth(params);

        if (res.needsDoctorSelection) {
          return {
            ok: false,
            needsDoctorSelection: true,
            doctors: res.doctors || [],
          };
        }

        if (!res.token) {
          return { ok: false, error: 'Не удалось получить токен сессии.' };
        }

        await applyAuthResponse(res, isDemoMode);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ошибка входа.';
        const isNetwork =
          msg.toLowerCase().includes('network') ||
          msg.toLowerCase().includes('abort') ||
          msg.toLowerCase().includes('failed to fetch') ||
          msg.toLowerCase().includes('связаться');
        return { ok: false, error: msg, networkFailed: isNetwork };
      }
    },
    [applyAuthResponse, isDemoMode]
  );

  const registerPatient = useCallback(
    async (params: {
      branch_id?: number;
      cl_name: string;
      cl_dob: string;
      cl_sex: '0' | '1';
      phone: string;
      cl_resident: boolean;
      cl_iin?: string;
    }) => {
      try {
        setSessionNotice(null);
        configureApiClient({ demoMode: isDemoMode });
        const res = await registerPatientAuth(params);
        if (!res.token) {
          return { ok: false, error: 'Не удалось завершить регистрацию.' };
        }
        await applyAuthResponse(res, isDemoMode);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ошибка регистрации.';
        const isNetwork =
          msg.toLowerCase().includes('network') ||
          msg.toLowerCase().includes('abort') ||
          msg.toLowerCase().includes('связаться');
        return { ok: false, error: msg, networkFailed: isNetwork };
      }
    },
    [applyAuthResponse, isDemoMode]
  );

  const switchRole = useCallback(
    async (role: UserRole, doctorStaffId?: number) => {
      if (!session) return { ok: false, error: 'Нет активной сессии.' };
      try {
        if (session.isDemo) {
          const phone = session.patient?.phone || '77022223344';
          const res = await loginAuth({ phone, role, doctorStaffId });
          if (!res.token) {
            return { ok: false, error: 'Не удалось переключить роль в Демо-режиме.' };
          }
          await applyAuthResponse(res, true);
          clearClientApiCache();
          queryClient.clear();
          return { ok: true };
        }

        const res = await switchRoleAuth({ role, doctorStaffId });
        if (!res.token) {
          return { ok: false, error: 'Не удалось переключить роль.' };
        }
        await applyAuthResponse(res, false);
        clearClientApiCache();
        queryClient.clear();
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Ошибка переключения роли.',
        };
      }
    },
    [applyAuthResponse, queryClient, session]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      isBootstrapping,
      isAuthenticated: Boolean(session?.token),
      isDemoMode: session ? session.isDemo : isDemoMode,
      hasProxyConfigured,
      sessionNotice,
      activeRole: session?.activeRole || 'patient',
      availableRoles: session?.availableRoles || [],
      patient: session?.patient || null,
      doctor: session?.doctor || null,
      selectedBranchId,
      setSelectedBranchId,
      setDemoMode,
      clearSessionNotice: () => setSessionNotice(null),
      login,
      registerPatient,
      switchRole,
      logout,
    }),
    [
      hasProxyConfigured,
      isBootstrapping,
      isDemoMode,
      login,
      logout,
      registerPatient,
      selectedBranchId,
      session,
      sessionNotice,
      setDemoMode,
      setSelectedBranchId,
      switchRole,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth должен использоваться внутри AuthProvider');
  }
  return ctx;
}