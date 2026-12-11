import { type ReactNode, useCallback, useEffect, useState } from "react";

import { AuthContext, logoutToken, refreshToken } from "@features/auth";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // Why isAuthLoading true by default ? Prevent mounting #map too early, since the map ref needs to be attached once
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [token, setToken] = useState<string | null>(null);

  const refreshAccessToken = useCallback(async () => {
    const accessToken = await refreshToken();
    setToken(accessToken);
    setIsAuthenticated(accessToken !== null);
    if (!accessToken) {
      localStorage.removeItem("username");
    }
    return accessToken;
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function restoreSession() {
      try {
        await refreshAccessToken();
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
  }, [refreshAccessToken]);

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
      value={{
        isAuthenticated,
        isAuthLoading,
        login,
        logout,
        refreshAccessToken,
        token,
      }}
    >
      {children}
    </AuthContext>
  );
}
