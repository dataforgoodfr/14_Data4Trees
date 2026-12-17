import type { APIError, CalculationFilters, Filters } from "./types";

export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8000/api";

type RefreshAccessToken = () => Promise<string | null>;

const createAuthenticatedRequests = (
  authToken: string | null,
  refreshAccessToken: RefreshAccessToken,
) => {
  let currentToken = authToken;
  let refreshPromise: Promise<string | null> | null = null;
  const refreshOnce = () => {
    if (!refreshPromise) {
      refreshPromise = refreshAccessToken()
        .then((refreshedToken) => {
          currentToken = refreshedToken;
          return refreshedToken;
        })
        .finally(() => {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  };
  const request = (endpoint: string, options: RequestInit = {}) =>
    fetchWithAuth(endpoint, options, currentToken, refreshOnce);
  const requestJSON = async (endpoint: string, options: RequestInit = {}) =>
    (await request(endpoint, options)).json();

  return { request, requestJSON };
};

export const fetchWithAuth = async (
  endpoint: string,
  options: RequestInit = {},
  authToken: string | null,
  refreshAccessToken: RefreshAccessToken,
) => {
  const requestWithToken = (token: string | null) => {
    const headers = new Headers(options.headers);
    headers.set("Authorization", token ? `Bearer ${token}` : "");

    return fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers,
    });
  };

  let res = await requestWithToken(authToken);
  if (res.status === 401 && authToken) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      res = await requestWithToken(refreshedToken);
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({
      details: [res.statusText],
      error: "Erreur de communication",
    }));

    const message = `Erreur API: ${res.status} ${res.statusText}`;
    const cause = JSON.stringify(errorData, null, 2);

    console.error(message);
    console.error("Détails de l'erreur:", cause);

    const error: APIError = { cause, message, status: res.status };

    throw error;
  }

  return res;
};

export const createApiClient = (
  authToken: string | null,
  refreshAccessToken: RefreshAccessToken,
) => {
  const { request, requestJSON } = createAuthenticatedRequests(
    authToken,
    refreshAccessToken,
  );

  return {
    appendData: (formData: FormData) =>
      request(`/maps/append-data/`, { body: formData, method: "POST" }),
    getCalculationFilters: (): Promise<CalculationFilters> =>
      requestJSON(`/maps/get-calculation-filters/`),
    getCatalogResource: (layerId: string, resourceName: string) =>
      requestJSON(`/catalog/${layerId}/${resourceName}`),
    getCatalogResourceList: (layerId: string, resourceList: string[]) =>
      requestJSON(`/catalog/${layerId}`, {
        body: JSON.stringify({ resources: resourceList }),
        method: "POST",
      }),
    getDashboardData: (layerId: string) =>
      requestJSON(`/maps/dashboard/${layerId}`),
    getFilters: (): Promise<Filters> => requestJSON(`/maps/get-filters/`),
  };
};

export type ApiClient = ReturnType<typeof createApiClient>;
