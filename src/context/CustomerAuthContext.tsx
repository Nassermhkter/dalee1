import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { CustomerUser } from '../types/daleel.ts';
import {
  customerFetch,
  setCustomerInMemoryToken,
} from '../lib/customerApi.ts';
import { parseJsonResponse, resolveApiUrl } from '../lib/http.ts';

interface RegisterPayload {
  fullName: string;
  phone: string;
  whatsapp?: string;
  city?: string;
  email: string;
  password: string;
  confirmPassword: string;
}

interface CustomerAuthContextValue {
  customer: CustomerUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<CustomerUser>;
  register: (payload: RegisterPayload) => Promise<{ customer: CustomerUser; message: string }>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<CustomerUser | null>;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue>({
  customer: null,
  loading: true,
  login: async () => {
    throw new Error('CustomerAuthProvider not mounted');
  },
  register: async () => {
    throw new Error('CustomerAuthProvider not mounted');
  },
  logout: async () => {},
  refreshMe: async () => null,
});

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [customer, setCustomer] = useState<CustomerUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async (): Promise<CustomerUser | null> => {
    try {
      const res = await fetch(resolveApiUrl('/api/customer/auth/me'), {
        credentials: 'include',
        headers: { 'X-Daleel-CSRF': '1' },
      });
      if (!res.ok) {
        setCustomer(null);
        setCustomerInMemoryToken(null);
        return null;
      }
      const data = await parseJsonResponse<any>(res, 'تعذر التحقق من جلسة العميل');
      if (data?.customer) {
        setCustomer(data.customer);
        return data.customer as CustomerUser;
      }
      setCustomer(null);
      return null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string): Promise<CustomerUser> => {
    const data = await customerFetch<{ token?: string; customer: CustomerUser }>(
      '/api/customer/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    if (data.token) {
      setCustomerInMemoryToken(data.token);
    }
    setCustomer(data.customer);
    return data.customer;
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<{ customer: CustomerUser; message: string }> => {
      const data = await customerFetch<{
        token?: string;
        customer: CustomerUser;
        message: string;
      }>('/api/customer/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (data.token) {
        setCustomerInMemoryToken(data.token);
      }
      setCustomer(data.customer);
      return { customer: data.customer, message: data.message };
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await customerFetch('/api/customer/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    } finally {
      setCustomerInMemoryToken(null);
      setCustomer(null);
    }
  }, []);

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        loading,
        login,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
