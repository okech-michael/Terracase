"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  apiDownload,
  apiRequest,
  ApiError,
  type ApiFile,
  type AuthResponse,
  type UserProfile,
} from "@/lib/api";

export type DemoRole =
  | "complainant"
  | "huduma_staff"
  | "registry_officer"
  | "investigator"
  | "adr_officer"
  | "advocate";

type AuthContextValue = {
  user: UserProfile | null;
  accessToken: string | null;
  loading: boolean;
  sessionIssue: string | null;
  login: (email: string, password: string) => Promise<UserProfile>;
  demoLogin: (role: DemoRole) => Promise<UserProfile>;
  register: (name: string, email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  authorizedRequest: <T>(path: string, options?: RequestInit) => Promise<T>;
  authorizedDownload: (path: string) => Promise<ApiFile>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionIssue, setSessionIssue] = useState<string | null>(null);
  const refreshFlight = useRef<Promise<AuthResponse> | null>(null);

  const refreshSession = useCallback(async () => {
    if (!refreshFlight.current) {
      refreshFlight.current = apiRequest<AuthResponse>(
        "/api/v1/auth/refresh",
        { method: "POST" },
      ).finally(() => {
        refreshFlight.current = null;
      });
    }

    const result = await refreshFlight.current;
    setAccessToken(result.access_token);
    setUser(result.user);
    setSessionIssue(null);
    return result;
  }, []);

  useEffect(() => {
    let active = true;
    void refreshSession()
      .catch((caught: unknown) => {
        if (caught instanceof ApiError && caught.status === 401) return;
        if (active) {
          setSessionIssue(
            caught instanceof Error
              ? caught.message
              : "The session could not be checked. Try again.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await apiRequest<AuthResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    setSessionIssue(null);
    return result.user;
  }, []);

  const demoLogin = useCallback(async (role: DemoRole) => {
    const result = await apiRequest<AuthResponse>("/api/v1/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    setSessionIssue(null);
    return result.user;
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const result = await apiRequest<AuthResponse>("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    setSessionIssue(null);
    return result.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (accessToken) {
        await apiRequest<void>(
          "/api/v1/auth/logout",
          { method: "POST" },
          accessToken,
        );
      }
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, [accessToken]);

  const authorizedRequest = useCallback(
    async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
      if (!accessToken) throw new ApiError("Sign in to continue.", 401);
      try {
        return await apiRequest<T>(path, options, accessToken);
      } catch (caught) {
        if (!(caught instanceof ApiError) || caught.status !== 401) throw caught;
        try {
          const refreshed = await refreshSession();
          return await apiRequest<T>(path, options, refreshed.access_token);
        } catch (refreshError) {
          setAccessToken(null);
          setUser(null);
          throw refreshError;
        }
      }
    },
    [accessToken, refreshSession],
  );

  const authorizedDownload = useCallback(
    async (path: string): Promise<ApiFile> => {
      if (!accessToken) throw new ApiError("Sign in to continue.", 401);
      try {
        return await apiDownload(path, accessToken);
      } catch (caught) {
        if (!(caught instanceof ApiError) || caught.status !== 401) throw caught;
        try {
          const refreshed = await refreshSession();
          return await apiDownload(path, refreshed.access_token);
        } catch (refreshError) {
          setAccessToken(null);
          setUser(null);
          throw refreshError;
        }
      }
    },
    [accessToken, refreshSession],
  );

  const value = useMemo(
    () => ({
      user,
      accessToken,
      loading,
      sessionIssue,
      login,
      demoLogin,
      register,
      logout,
      authorizedRequest,
      authorizedDownload,
    }),
    [
      user,
      accessToken,
      loading,
      sessionIssue,
      login,
      demoLogin,
      register,
      logout,
      authorizedRequest,
      authorizedDownload,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
