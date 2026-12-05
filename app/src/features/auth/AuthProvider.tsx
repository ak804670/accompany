import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { warmSession, wipeUserCache } from '@/database/session-cache';
import { configureApiAuth } from '@/services/api';
import { notificationService } from '@/services/notifications/notification.service';
import { socketService } from '@/services/realtime/socket';
import { secureStorage } from '@/services/storage';
import { ApiError } from '@/services/api/types';

import { AuthContext, type AuthContextValue } from '@/features/auth/auth-context';
import { authService, toAuthFailure } from '@/features/auth/services/auth.service';
import type { AuthChannel, AuthFailure, AuthStatus, AuthUser } from '@/features/auth/types';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [error, setError] = useState<AuthFailure | null>(null);

  const restoreSession = useCallback(async (isCancelled: () => boolean = () => false) => {
    setStatus('checking');
    setError(null);

    const accessToken = await secureStorage.getAccessToken();
    const refreshToken = await secureStorage.getRefreshToken();

    if (!accessToken && !refreshToken) {
      if (!isCancelled()) setStatus('unauthenticated');
      return;
    }

    try {
      if (!accessToken) {
        const refreshed = await authService.refresh();
        if (!refreshed) {
          await secureStorage.clearTokens();
          if (!isCancelled()) {
            setUser(null);
            setStatus('unauthenticated');
          }
          return;
        }
      }

      const session = await authService.currentSession();
      if (!isCancelled()) {
        setUser(session.user);
        setStatus('authenticated');
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        await secureStorage.clearTokens();
        if (!isCancelled()) {
          setUser(null);
          setStatus('unauthenticated');
        }
        return;
      }

      if (!isCancelled()) setStatus('sessionUnavailable');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    configureApiAuth({
      refresh: () => authService.refresh(),
      onSessionLost: () => {
        if (cancelled) {
          return;
        }
        setUser(null);
        setStatus('unauthenticated');
      },
    });

    void restoreSession(() => cancelled);

    return () => {
      cancelled = true;
    };
  }, [restoreSession]);

  useEffect(() => {
    if (status === 'authenticated' && user?.id) {
      void warmSession(user.id);
      socketService.connect();
      void notificationService.registerDeviceToken(true);
    }
    if (status === 'unauthenticated') socketService.disconnect();
  }, [status, user?.id]);

  const requestOtp = useCallback(async (channel: AuthChannel, destination: string) => {
    setStatus('requestingOtp');
    setError(null);

    try {
      const result = await authService.requestOtp(channel, destination);
      setStatus('unauthenticated');
      return { resendAfter: result.resendAfter };
    } catch (caught) {
      setError(toAuthFailure(caught));
      setStatus('error');
      throw caught;
    }
  }, []);

  const verifyOtp = useCallback(async (channel: AuthChannel, destination: string, otp: string) => {
    setStatus('verifyingOtp');
    setError(null);

    try {
      const result = await authService.verifyOtp(channel, destination, otp);
      setUser(result.user);
      setStatus('authenticated');
    } catch (caught) {
      setError(toAuthFailure(caught));
      setStatus('error');
    }
  }, []);

  const logout = useCallback(async () => {
    const userId = user?.id;
    try {
      await notificationService.unregisterDeviceToken().catch(() => undefined);
      await authService.logout();
    } finally {
      if (userId) await wipeUserCache(userId);
      setUser(null);
      setError(null);
      setStatus('unauthenticated');
    }
  }, [user?.id]);

  const clearError = useCallback(() => {
    setError(null);
    setStatus((current) => (current === 'error' ? 'unauthenticated' : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      error,
      requestOtp,
      verifyOtp,
      logout,
      clearError,
      retrySession: () => restoreSession(),
    }),
    [user, status, error, requestOtp, verifyOtp, logout, clearError, restoreSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
