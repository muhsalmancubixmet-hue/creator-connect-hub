import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  type BusinessProfileData,
  type LoginResponse,
  getBusinessProfile,
  getMe,
  loginBusiness,
  registerBusiness,
  verifyMfaCode,
  logoutBusiness,
} from "./business-api";

interface AuthContextType {
  business: BusinessProfileData | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, pass: string) => Promise<LoginResponse>;
  verifyMfa: (mfaToken: string, code: string, email?: string) => Promise<void>;
  register: (payload: any) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function clearStoredSession() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("business_access_token");
    localStorage.removeItem("business_refresh_token");
    localStorage.removeItem("business_email");
    localStorage.removeItem("cached_business_profile");
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [business, setBusiness] = useState<BusinessProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    try {
      const [, data] = await Promise.all([getMe(), getBusinessProfile()]);
      setBusiness(data);
    } catch {
      clearStoredSession();
      setBusiness(null);
      throw new Error("Session verification failed");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("business_access_token") : null;
    if (token) {
      fetchProfile().catch(() => {
        // Invalid/expired token cleared in fetchProfile
      });
    } else {
      setIsLoading(false);
    }
  }, [fetchProfile]);

  const login = async (email: string, pass: string): Promise<LoginResponse> => {
    setIsLoading(true);
    try {
      const res = await loginBusiness(email, pass);
      if (!res.mfa_required && res.access) {
        await fetchProfile();
      }
      return res;
    } finally {
      setIsLoading(false);
    }
  };

  const verifyMfa = async (mfaToken: string, code: string, email?: string) => {
    setIsLoading(true);
    try {
      await verifyMfaCode(mfaToken, code, email);
      await fetchProfile();
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (payload: any) => {
    setIsLoading(true);
    try {
      await registerBusiness(payload);
      await fetchProfile();
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setBusiness(null);
    void logoutBusiness();
  };

  return (
    <AuthContext.Provider
      value={{
        business,
        isAuthenticated: !!business,
        isLoading,
        login,
        verifyMfa,
        register,
        logout,
        refreshProfile: async () => {
          await fetchProfile().catch(() => {
            // Handled via state
          });
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
