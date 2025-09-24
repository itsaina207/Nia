import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface Admin {
  id: string;
  email: string;
}

interface AdminContextType {
  admin: Admin | null;
  isAdmin: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};

export const AdminProvider = ({ children }: { children: ReactNode }) => {
  const [admin, setAdmin] = useState<Admin | null>(null);
  const queryClient = useQueryClient();

  // Check if user is already authenticated
  const { data: authData, isLoading } = useQuery({
    queryKey: ["/api/admin/me"],
    retry: false,
  });

  useEffect(() => {
    if (authData && typeof authData === 'object' && 'isAdmin' in authData && authData.isAdmin && 'admin' in authData && authData.admin) {
      setAdmin(authData.admin as Admin);
    } else {
      setAdmin(null);
    }
  }, [authData]);

  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await apiRequest("POST", "/api/admin/login", { email, password });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success && data.admin) {
        setAdmin(data.admin);
        queryClient.invalidateQueries({ queryKey: ["/api/admin/me"] });
      }
    },
    onError: (error) => {
      console.error("Login failed:", error);
      throw error;
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/admin/logout");
      return response.json();
    },
    onSuccess: () => {
      setAdmin(null);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/me"] });
    },
    onError: (error) => {
      console.error("Logout failed:", error);
    },
  });

  const login = async (email: string, password: string) => {
    await loginMutation.mutateAsync({ email, password });
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  const value: AdminContextType = {
    admin,
    isAdmin: !!admin,
    isLoading: isLoading || loginMutation.isPending || logoutMutation.isPending,
    login,
    logout,
  };

  return (
    <AdminContext.Provider value={value}>
      {children}
    </AdminContext.Provider>
  );
};