import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { User, onAuthStateChanged, signInWithPopup, signOut as fbSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { parseJsonResponse, resolveApiUrl } from '../lib/http.ts';
import { AdminUser } from '../types/daleel.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  idToken: string | null;
  adminUser: AdminUser | null;
  hasAdmins: boolean;
  canClaimInitialAdmin: boolean;
  loading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<boolean>;
  setupInitialAdminPassword: (
    email: string,
    password: string,
    fullName?: string
  ) => Promise<boolean>;
  claimInitialAdmin: (fullName?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  getFreshToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue>({
  firebaseUser: null,
  idToken: null,
  adminUser: null,
  hasAdmins: true,
  canClaimInitialAdmin: false,
  loading: true,
  authError: null,
  signInWithGoogle: async () => {},
  signInWithPassword: async () => false,
  setupInitialAdminPassword: async () => false,
  claimInitialAdmin: async () => false,
  signOut: async () => {},
  getFreshToken: async () => null,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [idToken, setIdToken] = useState<string | null>(null);
  const customTokenRef = useRef<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [hasAdmins, setHasAdmins] = useState(true);
  const [canClaimInitialAdmin, setCanClaimInitialAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const verifySessionWithBackend = useCallback(async (user: User | null) => {
    if (!user) {
      if (!customTokenRef.current) {
        setIdToken(null);
        setAdminUser(null);
        setCanClaimInitialAdmin(false);
      }
      setLoading(false);
      return;
    }

    try {
      const token = await user.getIdToken();
      customTokenRef.current = null;
      setIdToken(token);
      const res = await fetch(resolveApiUrl('/api/admin/session'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await parseJsonResponse<any>(
        res,
        'تعذر التحقق من جلسة الإدارة'
      ).catch((err) => {
        if (err?.status === 401 || err?.status === 403) {
          return { authorized: false };
        }
        throw err;
      });
      if (res.ok && data.authorized && data.admin) {
        setAdminUser(data.admin);
        setCanClaimInitialAdmin(false);
        setAuthError(null);
      } else {
        setAdminUser(null);
        setCanClaimInitialAdmin(Boolean(data.canClaimInitialAdmin));
      }
    } catch (err) {
      console.error('Session check failed:', err);
      setAuthError('تعذر الاتصال بخادم التحقق من الصلاحيات');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch(resolveApiUrl('/api/admin/auth-status'))
      .then((res) => (res.ok ? parseJsonResponse<any>(res) : null))
      .then((json) => {
        if (json && typeof json.hasAdmins === 'boolean') {
          setHasAdmins(json.hasAdmins);
        }
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      verifySessionWithBackend(user);
    });
    return () => unsub();
  }, [verifySessionWithBackend]);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    setLoading(true);
    try {
      const res = await fetch(resolveApiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await parseJsonResponse<any>(
        res,
        'البريد الإلكتروني أو كلمة المرور غير صحيحة'
      );
      if (!data.token || !data.admin) {
        setAuthError(data.error || 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
        return false;
      }
      customTokenRef.current = data.token;
      setIdToken(data.token);
      setAdminUser(data.admin);
      setHasAdmins(true);
      setCanClaimInitialAdmin(false);
      setAuthError(null);
      return true;
    } catch (err: any) {
      setAuthError(err?.message || 'تعذر الاتصال بالخادم لتسجيل الدخول');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const setupInitialAdminPassword = useCallback(
    async (email: string, password: string, fullName?: string) => {
      setAuthError(null);
      setLoading(true);
      try {
        const res = await fetch(resolveApiUrl('/api/admin/setup-admin'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, fullName }),
        });
        const data = await parseJsonResponse<any>(res, 'تعذر إنشاء حساب المدير');
        if (!data.token || !data.admin) {
          setAuthError(data.error || 'تعذر إنشاء حساب المدير');
          return false;
        }
        customTokenRef.current = data.token;
        setIdToken(data.token);
        setAdminUser(data.admin);
        setHasAdmins(true);
        setCanClaimInitialAdmin(false);
        return true;
      } catch (err: any) {
        setAuthError(err?.message || 'تعذر الاتصال بالخادم');
        return false;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      await verifySessionWithBackend(result.user);
    } catch (err: any) {
      console.error('Google Sign-In error:', err);
      setAuthError('تم إلغاء تسجيل الدخول أو تعذر إتمام المصادقة');
      setLoading(false);
    }
  }, [verifySessionWithBackend]);

  const claimInitialAdmin = useCallback(
    async (fullName?: string) => {
      if (!firebaseUser) return false;
      setAuthError(null);
      try {
        const token = await firebaseUser.getIdToken(true);
        const res = await fetch(resolveApiUrl('/api/admin/bootstrap'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ fullName }),
        });
        const data = await parseJsonResponse<any>(res, 'تعذر تفعيل حساب المدير');
        setAdminUser(data.admin);
        setHasAdmins(true);
        setCanClaimInitialAdmin(false);
        setIdToken(token);
        return true;
      } catch (err: any) {
        setAuthError(err?.message || 'حدث خطأ أثناء تفعيل حساب المدير');
        return false;
      }
    },
    [firebaseUser]
  );

  const signOut = useCallback(async () => {
    customTokenRef.current = null;
    if (auth.currentUser) {
      await fbSignOut(auth);
    }
    setFirebaseUser(null);
    setIdToken(null);
    setAdminUser(null);
    setCanClaimInitialAdmin(false);
    setAuthError(null);
  }, []);

  const getFreshToken = useCallback(async () => {
    if (customTokenRef.current) {
      return customTokenRef.current;
    }
    if (!auth.currentUser) return null;
    const token = await auth.currentUser.getIdToken();
    setIdToken(token);
    return token;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        idToken,
        adminUser,
        hasAdmins,
        canClaimInitialAdmin,
        loading,
        authError,
        signInWithGoogle,
        signInWithPassword,
        setupInitialAdminPassword,
        claimInitialAdmin,
        signOut,
        getFreshToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
