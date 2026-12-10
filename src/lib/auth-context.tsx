import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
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

export const BUSINESS_PROFILE_QUERY_KEY = ["business-profile"] as const;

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
  const queryClient = useQueryClient();
  const [hydrated, setHydrated] = useState(false);
  const [hasToken, setHasToken] = useState(false);

  useEffect(() => {
    const token =
      typeof window !== "undefined" ? localStorage.getItem("business_access_token") : null;
    setHasToken(Boolean(token));
    setHydrated(true);
  }, []);

  // Single Source of Truth: React Query holds the business profile so AppShell, /settings, and /business-profile stay synchronized.
  const profileQuery = useQuery({
    queryKey: BUSINESS_PROFILE_QUERY_KEY,
    queryFn: async () => {
      const [, data] = await Promise.all([getMe(), getBusinessProfile()]);
      return data;
    },
    enabled: hydrated && hasToken,
    retry: false,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (profileQuery.isError && hasToken) {
      clearStoredSession();
      setHasToken(false);
      queryClient.removeQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEY });
    }
  }, [profileQuery.isError, hasToken, queryClient]);

  const fetchProfile = useCallback(async () => {
    setHasToken(true);
    try {
      const [, data] = await Promise.all([getMe(), getBusinessProfile()]);
      queryClient.setQueryData(BUSINESS_PROFILE_QUERY_KEY, data);
    } catch {
      clearStoredSession();
      setHasToken(false);
      queryClient.removeQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEY });
      throw new Error("Session verification failed");
    }
  }, [queryClient]);

  const login = async (email: string, pass: string): Promise<LoginResponse> => {
    const res = await loginBusiness(email, pass);
    if (!res.mfa_required && res.access) {
      await fetchProfile();
    }
    return res;
  };

  const verifyMfa = async (mfaToken: string, code: string, email?: string) => {
    await verifyMfaCode(mfaToken, code, email);
    await fetchProfile();
  };

  const register = async (payload: any) => {
    await registerBusiness(payload);
    await fetchProfile();
  };

  const logout = () => {
    setHasToken(false);
    queryClient.removeQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEY });
    void logoutBusiness();
  };

  const business = hasToken ? (profileQuery.data ?? null) : null;
  const isLoading = !hydrated || (hasToken && profileQuery.isPending && !profileQuery.data);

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
          if (!hasToken) return;
          await queryClient.invalidateQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEY });
          await queryClient.refetchQueries({ queryKey: BUSINESS_PROFILE_QUERY_KEY });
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
