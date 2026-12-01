"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";

export type UserProfile = {
  id: string;
  name: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
};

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
  login: (email: string, password: string) => Promise<UserProfile>;
  demoLogin: (role: DemoRole) => Promise<UserProfile>;
  register: (name: string, email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  authorizedRequest: (path: string, options?: RequestInit) => Promise<any>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

async function apiRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  if (!response.ok) {
    let detail = `Request failed (HTTP ${response.status})`;
    const responseText = await response.text();
    try {
      const body: unknown = JSON.parse(responseText);
      if (typeof body === "object" && body !== null && "detail" in body && typeof body.detail === "string") {
        detail = body.detail;
      } else if (responseText) {
        detail = `${detail}: ${responseText.slice(0, 200)}`;
      }
    } catch {
      if (responseText) detail = `${detail}: ${responseText.slice(0, 200)}`;
    }
    throw new Error(detail);
  }
  if (response.status === 204) return null;
  return response.json();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest("/api/v1/auth/refresh", { method: "POST" })
      .then((result) => {
        setAccessToken(result.access_token);
        setUser(result.user);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const result = await apiRequest("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    return result.user as UserProfile;
  };

  const demoLogin = async (role: DemoRole) => {
    const result = await apiRequest("/api/v1/auth/demo", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    return result.user as UserProfile;
  };

  const register = async (name: string, email: string, password: string) => {
    const result = await apiRequest("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setAccessToken(result.access_token);
    setUser(result.user);
    return result.user as UserProfile;
  };

  const logout = async () => {
    if (accessToken) {
      await apiRequest("/api/v1/auth/logout", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
      }).catch(() => {});
    }
    setAccessToken(null);
    setUser(null);
  };

  const authorizedRequest = useCallback(async (path: string, options: RequestInit = {}) => {
    if (!accessToken) throw new Error("Authentication required");
    return apiRequest(path, {
      ...options,
      headers: { Authorization: `Bearer ${accessToken}`, ...options.headers },
    });
  }, [accessToken]);

  return (
    <AuthContext.Provider value={{ user, accessToken, loading, login, demoLogin, register, logout, authorizedRequest }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
