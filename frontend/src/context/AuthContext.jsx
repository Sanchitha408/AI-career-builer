import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearToken, getToken, setToken } from '../lib/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);

  const applySession = useCallback((data) => {
    if (data?.access_token) setToken(data.access_token);
    if (data?.user) setUser(data.user);
    if (data?.profile) setProfile(data.profile);
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setInitializing(false);
      return;
    }
    try {
      const data = await api.get('/auth/me');
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      clearToken();
      setUser(null);
      setProfile(null);
    } finally {
      setInitializing(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearToken();
      setUser(null);
      setProfile(null);
    };
    window.addEventListener('skillbridge:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('skillbridge:unauthorized', handleUnauthorized);
  }, []);

  const login = useCallback(
    async (email, password) => {
      const data = await api.post('/auth/login', { email, password });
      applySession(data);
      return data;
    },
    [applySession]
  );

  const register = useCallback(async (payload) => {
    return api.post('/auth/register', payload);
  }, []);

  const requestOtp = useCallback(async (payload) => {
    return api.post('/auth/request-otp', payload);
  }, []);

  const resendOtp = useCallback(async (payload) => {
    return api.post('/auth/resend-otp', payload);
  }, []);

  const verifyOtp = useCallback(
    async (payload) => {
      const data = await api.post('/auth/verify-otp', payload);
      applySession(data);
      return data;
    },
    [applySession]
  );

  const resetPassword = useCallback(async (payload) => {
    return api.post('/auth/reset-password', payload);
  }, []);

  const completeOnboarding = useCallback(async (payload) => {
    const data = await api.post('/auth/onboarding', payload);
    setUser(data.user);
    setProfile(data.profile);
    return data;
  }, []);

  const updateProfile = useCallback(async (payload) => {
    const data = await api.patch('/me/profile', payload);
    setUser(data.user);
    setProfile(data.profile);
    return data;
  }, []);

  const refreshMe = useCallback(async () => {
    const data = await api.get('/auth/me');
    setUser(data.user);
    setProfile(data.profile);
    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* stateless token — ignore network errors on sign out */
    }
    clearToken();
    setUser(null);
    setProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      initializing,
      isAuthenticated: Boolean(user),
      login,
      register,
      requestOtp,
      resendOtp,
      verifyOtp,
      resetPassword,
      completeOnboarding,
      updateProfile,
      refreshMe,
      logout,
    }),
    [
      user,
      profile,
      initializing,
      login,
      register,
      requestOtp,
      resendOtp,
      verifyOtp,
      resetPassword,
      completeOnboarding,
      updateProfile,
      refreshMe,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}

export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'SB'
  );
}
