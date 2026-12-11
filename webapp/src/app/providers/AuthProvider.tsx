import { type ReactNode, useEffect, useState } from "react";

import { AuthContext, logoutToken, refreshToken } from "@features/auth";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Why isAuthLoading true by default ? Prevent mounting #map too early, since the map ref needs to be attached once
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function restoreSession() {
      try {
        const accessToken = await refreshToken();
        if (accessToken && isMounted) {
          setToken(accessToken);
          setIsAuthenticated(true);
        } else if (isMounted) {
          localStorage.removeItem("username");
        }
      } catch (error) {
        if (isMounted) {
          localStorage.removeItem("username");
        }
        throw error;
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    }

    void restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  const login = (newToken: string) => {
    setToken(newToken);
    setIsAuthenticated(true);
  };

  const logout = async () => {
    await logoutToken();
    localStorage.removeItem("username");
    setToken(null);
    setIsAuthenticated(false);
    // Reload page to reinstantiate map at logout
    window.location.reload();
  };

  return (
    <AuthContext
      value={{ isAuthenticated, isAuthLoading, login, logout, token }}
    >
      {children}
    </AuthContext>
  );
}
