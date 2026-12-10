import type { ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../api/client";
import type { User } from "../api/types";
import { AuthContext } from "./context";

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const me = useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<User | null> => {
      try {
        return await api<User>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: Infinity,
    retry: false,
  });

  async function login(email: string, password: string, totpCode?: string): Promise<User> {
    const user = await api<User>("/auth/login", {
      method: "POST",
      body: { email, password, totp_code: totpCode || null },
    });
    queryClient.setQueryData(["me"], user);
    return user;
  }

  async function logout(): Promise<void> {
    try {
      await api<void>("/auth/logout", { method: "POST" });
    } finally {
      // Forget everything cached for the previous person
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== "me" });
      queryClient.setQueryData(["me"], null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: me.data ?? null,
        loading: me.isPending,
        loadFailed: me.isError,
        reload: () => {
          void me.refetch();
        },
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}