import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setAuthToken, setUnauthorizedHandler } from '../services/api';
import { storage } from '../services/storage';

// Sessiya: token + istifadəçi. Şifrə heç vaxt saxlanmır — yalnız serverin qaytardığı token.
// status: 'loading' (saxlanmış sessiya oxunur) | 'guest' | 'authed'
// Rollar: user (xəstə), dispatcher, admin. İşçinin mustChangePassword bayrağı varsa, əvvəl şifrəsini dəyişməlidir.
export const AuthContext = createContext(null);
const SESSION_KEY = 'tty.session';

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('loading');
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  const clearSession = useCallback(() => {
    setAuthToken(null);
    storage.remove(SESSION_KEY);
    setSession(null);
    setNeedsOnboarding(false);
    setStatus('guest');
  }, []);

  useEffect(() => {
    // Server 401 qaytarsa (token köhnəlib), avtomatik çıxış.
    setUnauthorizedHandler(clearSession);
    storage.get(SESSION_KEY, null).then((saved) => {
      if (saved?.token) {
        setAuthToken(saved.token);
        api.resumeSession(saved.user);
        setSession(saved);
        setStatus('authed');
      } else {
        setStatus('guest');
      }
    });
  }, [clearSession]);

  const startSession = useCallback((next, isNewAccount = false) => {
    setAuthToken(next.token);
    storage.set(SESSION_KEY, next);
    setSession(next);
    setNeedsOnboarding(isNewAccount);
    setStatus('authed');
  }, []);

  // Admin girişi iki addımlıdır: əvvəl ID + şifrə, sonra iş telefonuna gələn kod (birinci addım { otpRequired } qaytarır).
  // Dispetçer və müdir yalnız ID + şifrə ilə daxil olur; vətəndaş SMS kodunu qeydiyyatda və şifrə bərpasında alır.
  const login = useCallback(
    async (credentials) => {
      const result = await api.login(credentials);
      if (result?.otpRequired) return result;
      startSession(result);
      return null;
    },
    [startSession],
  );
  const register = useCallback(async (data) => startSession(await api.register(data), true), [startSession]);
  const completeOnboarding = useCallback(() => setNeedsOnboarding(false), []);

  // Təsdiq kodu və şifrə bərpası (1-ci mərhələdə demo: server istənilən kodu qəbul edir).
  const requestOtp = useCallback((phone) => api.requestOtp(phone), []);
  const verifyIdentity = useCallback((data) => api.verifyIdentity(data), []);
  const simaStart = useCallback((data) => api.simaStart(data), []);
  const simaStatus = useCallback((requestId) => api.simaStatus(requestId), []);
  // SİMA ilə giriş təsdiqləndikdə server sessiya qaytarır.
  const loginWithSession = useCallback((result) => startSession(result), [startSession]);
  const verifyOtp = useCallback((phone, code) => api.verifyOtp(phone, code), []);
  const resetPassword = useCallback((data) => api.resetPassword(data), []);

  // Giriş ekranı üçün açıq məlumat: dispetçer müraciəti açıqdırmı, stansiyalar, müraciət göndərmə.

  // İşçi müvəqqəti şifrəni dəyişəndə sessiyadakı istifadəçi də yenilənir.
  const changePassword = useCallback(async (data) => {
    const user = await api.changePassword(data);
    setSession((current) => {
      const next = { ...current, user };
      storage.set(SESSION_KEY, next);
      return next;
    });
    return user;
  }, []);

  // Server istifadəçinin məlumatını dəyişəndə (məs. müdir dispetçerin masasını dəyişdi) sessiya da yenilənir.
  const updateUser = useCallback((patch) => {
    setSession((current) => {
      if (!current) return current;
      const next = { ...current, user: { ...current.user, ...patch } };
      storage.set(SESSION_KEY, next);
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // Server əlçatmaz olsa da lokal sessiya silinir.
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(() => {
    const user = session?.user ?? null;
    return {
      status,
      user,
      isDispatcher: user?.role === 'dispatcher',
      isManager: user?.role === 'manager',
      isAdmin: user?.role === 'admin',
      mustChangePassword: Boolean(user?.mustChangePassword),
      needsOnboarding,
      login,
      register,
      logout,
      completeOnboarding,
      requestOtp,
      verifyIdentity,
      simaStart,
      simaStatus,
      loginWithSession,
      verifyOtp,
      resetPassword,
      changePassword,
      updateUser,
    };
  }, [status, session, needsOnboarding, login, register, logout, completeOnboarding, requestOtp, verifyIdentity, simaStart, simaStatus, loginWithSession, verifyOtp, resetPassword, changePassword, updateUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
