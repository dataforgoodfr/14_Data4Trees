import { API_URL } from "@shared/api/client";

export const fetchToken = async (username: string, password: string) => {
  const res = await fetch(`${API_URL}/auth/token/`, {
    body: JSON.stringify({ password, username }),
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(`Erreur de connexion: ${res.status} ${res.statusText}`);
  }
  const data: { access: string } = await res.json();

  return data.access;
};

export const verifyToken = async (token: string) => {
  const res = await fetch(`${API_URL}/auth/verify/`, {
    body: JSON.stringify({ token }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!res.ok) {
    return false;
  }
  return true;
};

export const refreshToken = async () => {
  const res = await fetch(`${API_URL}/auth/token/refresh/`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });

  if (!res.ok) {
    if (res.status === 401) {
      return null;
    }
    throw new Error(
      `Erreur de renouvellement: ${res.status} ${res.statusText}`,
    );
  }

  const data: { access: string } = await res.json();

  return data.access;
};

export const logoutToken = async () => {
  const res = await fetch(`${API_URL}/auth/logout/`, {
    credentials: "include",
    method: "POST",
  });
  if (!res.ok) {
    throw new Error(`Erreur de déconnexion: ${res.status} ${res.statusText}`);
  }
};
