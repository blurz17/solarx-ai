/**
 * Auth service for the SolarX ASP.NET Core v2 API.
 *
 * Handles access/refresh token storage (localStorage + memory) and the
 * login / register / refresh / logout API calls. No npm dependencies —
 * plain fetch only.
 */

function buildApiBase(value) {
  if (!value) return '/api/v2';
  const trimmed = value.replace(/\/+$/, '');
  if (trimmed.endsWith('/api/v2')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v2`;
  return `${trimmed}/api/v2`;
}

const API_BASE = buildApiBase((import.meta.env.VITE_API_URL || '').trim());

const ACCESS_TOKEN_KEY = 'solarx_access_token';
const REFRESH_TOKEN_KEY = 'solarx_refresh_token';

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken, refreshToken) {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
}

async function throwApiError(res, fallback) {
  const body = await res.json().catch(() => ({}));
  throw new Error(body.title || body.detail || body.error || fallback);
}

export async function login(email, password) {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, rememberMe: false }),
  });
  if (!res.ok) await throwApiError(res, 'Login failed');
  return res.json(); // { accessToken, expiresIn, refreshToken, user }
}

export async function register(email, password, displayName) {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, displayName }),
  });
  if (!res.ok) await throwApiError(res, 'Register failed');
  return res.json(); // AuthUserResponse (no tokens — log in separately)
}

export async function refreshSession(refreshToken) {
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) await throwApiError(res, 'Refresh failed');
  return res.json(); // { accessToken, expiresIn, refreshToken, user }
}

export async function logout(refreshToken) {
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
  } catch {
    // Ignore logout errors — we clear tokens regardless.
  }
  clearTokens();
}

export { API_BASE };
