/**
 * API client for the SolarX ASP.NET Core v2 API.
 *
 * The Vite dev server proxies /api to http://localhost:8000. In production the
 * ASP.NET Core app can serve the built frontend directly.
 *
 * Authenticated endpoints (everything under /api/v2/datasets) use `authFetch`,
 * which attaches `Authorization: Bearer <accessToken>` and, on a 401, attempts
 * a single token refresh before retrying. If refresh fails the token is cleared
 * and `onAuthRequired` is invoked so the UI can show the login view.
 *
 * Anonymous endpoints (simulator, forecast, benchmarks, demo audit) use plain
 * `fetch` and keep working with no token and no login prompt.
 */

import {
  getAccessToken,
  getRefreshToken,
  setTokens,
  clearTokens,
  API_BASE,
} from './auth';

function buildApiBase(value) {
  if (!value) return '/api/v2';
  const trimmed = value.replace(/\/+$/, '');
  if (trimmed.endsWith('/api/v2')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v2`;
  return `${trimmed}/api/v2`;
}

// Kept for any callers that still build a base from env; the real base comes
// from auth.js (shared with the auth service).
const LOCAL_API_BASE = buildApiBase((import.meta.env.VITE_API_URL || '').trim());

// Callback invoked when the session is lost and the user must sign in again.
// Set by the App component (opens the login modal).
let onAuthRequired = null;
export function setOnAuthRequired(callback) {
  onAuthRequired = callback;
}

async function throwApiError(res, fallback) {
  const body = await res.json().catch(() => ({}));
  const detail = body.detail || body.title || body.error || fallback;
  throw new Error(detail);
}

/**
 * Fetch with automatic bearer auth and 401 refresh-then-retry.
 *
 * 1. Attaches `Authorization: Bearer <accessToken>` when a token exists.
 * 2. On 401: calls POST /auth/refresh once with the stored refresh token.
 * 3. If refresh succeeds: stores the new tokens and retries the original
 *    request once with the new access token.
 * 4. If refresh fails (or no refresh token): clears tokens, invokes
 *    `onAuthRequired`, and throws.
 */
async function authFetch(input, init = {}) {
  const token = getAccessToken();
  const headers = { ...init.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res = await fetch(input, { ...init, headers });

  if (res.status === 401) {
    const refreshToken = getRefreshToken();
    if (refreshToken) {
      try {
        const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (refreshRes.ok) {
          const data = await refreshRes.json();
          setTokens(data.accessToken, data.refreshToken);
          headers.Authorization = `Bearer ${data.accessToken}`;
          res = await fetch(input, { ...init, headers });
        } else {
          clearTokens();
          if (onAuthRequired) onAuthRequired();
          throw new Error('Session expired. Please sign in again.');
        }
      } catch {
        clearTokens();
        if (onAuthRequired) onAuthRequired();
        throw new Error('Session expired. Please sign in again.');
      }
    } else {
      clearTokens();
      if (onAuthRequired) onAuthRequired();
      throw new Error('Please sign in to continue.');
    }
  }

  return res;
}

export async function checkHealth() {
  const res = await fetch(`${LOCAL_API_BASE}/health`);
  if (!res.ok) throw new Error('Backend unreachable');
  return res.json();
}

export async function predictPower(weather, algorithm = 'gradient-boosting', inverterCount = 1) {
  const res = await fetch(`${LOCAL_API_BASE}/predictions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      weather,
      algorithm,
      inverterCount: Number(inverterCount),
    }),
  });
  if (!res.ok) await throwApiError(res, 'Prediction request failed');
  return res.json();
}

export async function quickLossCheck(actualAcPowerKw, weather, algorithm = 'gradient-boosting') {
  const res = await fetch(`${LOCAL_API_BASE}/loss-assessments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      actualAcPowerKw: Number(actualAcPowerKw),
      weather,
      algorithm,
    }),
  });
  if (!res.ok) await throwApiError(res, 'Loss check failed');
  return res.json();
}

export async function fetchDemoAudit(algorithm = 'gradient-boosting', plantId = null) {
  const params = new URLSearchParams({ algorithm });
  if (plantId) params.set('plantId', String(plantId));
  const res = await fetch(`${LOCAL_API_BASE}/audits/demo?${params.toString()}`);
  if (!res.ok) await throwApiError(res, 'Demo audit failed');
  return res.json();
}

export async function uploadDataset(file, algorithm = 'gradient-boosting') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('algorithm', algorithm);
  const res = await authFetch(`${API_BASE}/datasets`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) await throwApiError(res, 'CSV upload failed');
  return res.json();
}

export async function getDataset(datasetId) {
  const res = await authFetch(`${API_BASE}/datasets/${datasetId}`);
  if (!res.ok) await throwApiError(res, 'Failed to load dataset status');
  return res.json();
}

export async function processDataset(datasetId) {
  const res = await authFetch(`${API_BASE}/datasets/${datasetId}/process`, {
    method: 'POST',
  });
  if (!res.ok) await throwApiError(res, 'Dataset processing failed');
  return res.json();
}

export async function fetchDatasetAudit(datasetId, algorithm = 'gradient-boosting', plantId = null) {
  const params = new URLSearchParams({ algorithm });
  if (plantId) params.set('plantId', String(plantId));
  const res = await authFetch(`${API_BASE}/datasets/${datasetId}/audit?${params.toString()}`);
  if (!res.ok) await throwApiError(res, 'Dataset audit failed');
  return res.json();
}

export async function pollDatasetStatus(datasetId, { intervalMs = 2000, timeoutMs = 60000 } = {}) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const body = await getDataset(datasetId);
    const status = body.status;
    if (status === 'validated' || status === 'processed' || status === 'failed' || status === 'invalid') {
      return body;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Dataset ${datasetId} did not reach a terminal status in time`);
}

export async function uploadAndAuditCsv(file, algorithm = 'gradient-boosting') {
  // 1. Upload (multipart) -> queued.
  const { datasetId } = await uploadDataset(file, algorithm);

  // 2. Poll until the background worker validates the file.
  const validated = await pollDatasetStatus(datasetId);
  if (validated.status !== 'validated') {
    throw new Error(`Dataset validation ended with status ${validated.status}: ${validated.errorMessage ?? ''}`);
  }

  // 3. Process -> persists readings and runs the fleet audit.
  await processDataset(datasetId);

  // 4. Poll until processing is terminal.
  const processed = await pollDatasetStatus(datasetId);
  if (processed.status !== 'processed') {
    throw new Error(`Dataset processing ended with status ${processed.status}: ${processed.errorMessage ?? ''}`);
  }

  // 5. Fetch the dataset's audit (same shape as the demo audit).
  return fetchDatasetAudit(datasetId, algorithm);
}

export async function fetchLiveForecast({
  latitude = 12.97,
  longitude = 77.59,
  days = 3,
  inverterCount = 1,
  algorithm = 'gradient-boosting',
}) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    days: String(days),
    inverterCount: String(inverterCount),
    algorithm,
  });
  const res = await fetch(`${LOCAL_API_BASE}/forecasts?${params.toString()}`);
  if (!res.ok) await throwApiError(res, 'Forecast request failed');
  return res.json();
}

export async function fetchModelsMetadata() {
  const res = await fetch(`${LOCAL_API_BASE}/models`);
  if (!res.ok) await throwApiError(res, 'Failed to load model metadata');
  return res.json();
}
