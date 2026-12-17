import { type ReactNode, useMemo } from "react";

import { useAuth } from "@features/auth/useAuth";

import { createApiClient } from "@shared/api/client";
import { ApiContext } from "@shared/contexts/ApiContext";

interface ApiProviderProps {
  children: ReactNode;
}

export function ApiProvider({ children }: ApiProviderProps) {
  const { refreshAccessToken, token } = useAuth();
  const api = useMemo(
    () => createApiClient(token, refreshAccessToken),
    [refreshAccessToken, token],
  );

  return <ApiContext.Provider value={api}>{children}</ApiContext.Provider>;
}
