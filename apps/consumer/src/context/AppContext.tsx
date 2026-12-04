import React, { createContext, useContext, useEffect, useState } from 'react';
import type { RecommendationResultDTO } from '@evalyzer/shared';
import {
  apiFetch,
  getStoredRefreshToken,
  getStoredToken,
  setStoredRefreshToken,
  setStoredToken,
} from '@/lib/api';

export interface ConsumerUser {
  id: string;
  name: string;
  email: string;
  role: 'GUEST' | 'CONSUMER' | 'PHARMACIST' | 'DATA_TEAM' | 'ADMIN' | string;
  status?: string;
  gender?: string;
  ageGroup?: string;
  region: string;
  phone?: string;
  address?: string;
  pharmacyId?: string;
  pharmacyCode?: string;
  permissions?: string[];
  allergies?: Array<{ id: string; name: string; nameAr: string }>;
  goals?: Array<{ id: string; code: string; name: string; nameAr: string }>;
}

export interface CartItem {
  productId: string;
  name: string;
  nameAr: string;
  priceEgp: number;
  imageUrl: string;
  quantity: number;
}

interface AppContextValue {
  user: ConsumerUser | null;
  authLoading: boolean;
  lang: 'ar' | 'en';
  setLang: (lang: 'ar' | 'en') => void;
  login: (email: string, password: string) => Promise<ConsumerUser>;
  requestPhoneOtp: (phone: string) => Promise<{
    sent: boolean;
    phone: string;
    expiresInSeconds: number;
    deliveryMode: string;
    devOtp?: string;
  }>;
  loginWithPhone: (params: {
    phone: string;
    otp: string;
    name?: string;
    gender?: 'male' | 'female';
    region?: string;
    routineId?: string;
    pharmacyId?: string;
    boothToken?: string;
  }) => Promise<{ user: ConsumerUser; syncSession: any }>;
  register: (input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    gender?: 'male' | 'female';
    region?: string;
  }) => Promise<ConsumerUser>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  cart: CartItem[];
  addToCart: (item: Omit<CartItem, 'quantity'>, qty?: number) => void;
  removeFromCart: (productId: string) => void;
  updateCartQty: (productId: string, qty: number) => void;
  clearCart: () => void;
  cartTotal: number;
  latestRoutine: RecommendationResultDTO | null;
  setLatestRoutine: (r: RecommendationResultDTO | null) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<ConsumerUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [lang, setLangState] = useState<'ar' | 'en'>(
    () => (localStorage.getItem('evalyzer_lang') as 'ar' | 'en') || 'ar'
  );
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem('evalyzer_cart');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [latestRoutine, setLatestRoutineState] = useState<RecommendationResultDTO | null>(() => {
    try {
      const raw = sessionStorage.getItem('evalyzer_latest_routine');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const setLang = (next: 'ar' | 'en') => {
    setLangState(next);
    localStorage.setItem('evalyzer_lang', next);
  };

  const setLatestRoutine = (r: RecommendationResultDTO | null) => {
    setLatestRoutineState(r);
    if (r) {
      sessionStorage.setItem('evalyzer_latest_routine', JSON.stringify(r));
    } else {
      sessionStorage.removeItem('evalyzer_latest_routine');
    }
  };

  useEffect(() => {
    localStorage.setItem('evalyzer_cart', JSON.stringify(cart));
  }, [cart]);

  const refreshUser = async () => {
    if (!getStoredToken()) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const me = await apiFetch<ConsumerUser>('/auth/me');
      setUser(me);
    } catch {
      setStoredToken(null);
      setStoredRefreshToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ token: string; refreshToken?: string; user: ConsumerUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStoredToken(res.token);
    if (res.refreshToken) setStoredRefreshToken(res.refreshToken);
    await refreshUser();
    return res.user;
  };

  const requestPhoneOtp = async (phone: string) => {
    return apiFetch<{
      sent: boolean;
      phone: string;
      expiresInSeconds: number;
      deliveryMode: string;
      devOtp?: string;
    }>('/auth/phone-otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  };

  const loginWithPhone = async (params: {
    phone: string;
    otp: string;
    name?: string;
    gender?: 'male' | 'female';
    region?: string;
    routineId?: string;
    pharmacyId?: string;
    boothToken?: string;
  }) => {
    const res = await apiFetch<{
      token: string;
      refreshToken?: string;
      user: ConsumerUser;
      syncSession: any;
    }>('/auth/phone-login', {
      method: 'POST',
      body: JSON.stringify(params),
    });
    setStoredToken(res.token);
    if (res.refreshToken) setStoredRefreshToken(res.refreshToken);
    await refreshUser();
    return { user: res.user, syncSession: res.syncSession };
  };

  const register = async (input: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    gender?: 'male' | 'female';
    region?: string;
  }) => {
    const res = await apiFetch<{ token: string; refreshToken?: string; user: ConsumerUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setStoredToken(res.token);
    if (res.refreshToken) setStoredRefreshToken(res.refreshToken);
    await refreshUser();
    return res.user;
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    await apiFetch('/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  };

  const logout = () => {
    const refreshToken = getStoredRefreshToken();
    void apiFetch('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }).catch(() => {});
    setStoredToken(null);
    setStoredRefreshToken(null);
    setUser(null);
  };

  const hasRole = (...roles: string[]) => {
    const activeRole = user?.role || 'GUEST';
    return roles.includes(activeRole);
  };

  const hasPermission = (permission: string) => {
    if (!user?.permissions) return false;
    return user.permissions.includes(permission);
  };

  const addToCart = (item: Omit<CartItem, 'quantity'>, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.productId === item.productId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
        return next;
      }
      return [...prev, { ...item, quantity: qty }];
    });
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((x) => x.productId !== productId));
  };

  const updateCartQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }
    setCart((prev) => prev.map((x) => (x.productId === productId ? { ...x, quantity: qty } : x)));
  };

  const clearCart = () => setCart([]);

  const cartTotal = Number(
    cart.reduce((sum, item) => sum + item.priceEgp * item.quantity, 0).toFixed(2)
  );

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        lang,
        setLang,
        login,
        requestPhoneOtp,
        loginWithPhone,
        register,
        changePassword,
        logout,
        refreshUser,
        hasRole,
        hasPermission,
        cart,
        addToCart,
        removeFromCart,
        updateCartQty,
        clearCart,
        cartTotal,
        latestRoutine,
        setLatestRoutine,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
