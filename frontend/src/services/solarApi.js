/**
 * API client for the SolarX ASP.NET Core v2 API.
 *
 * The Vite dev server proxies /api to http://localhost:8000. In production the
 * ASP.NET Core app can serve the built frontend directly.
 */

const rawUrl = (import.meta.env.VITE_API_URL || '').trim();

function buildApiBase(value) {
  if (!value) return '/api/v2';
  const trimmed = value.replace(/\/+$/, '');
  if (trimmed.endsWith('/api/v2')) return trimmed;
  if (trimmed.endsWith('/api')) return `${trimmed}/v2`;
  return `${trimmed}/api/v2`;
}

const API_BASE = buildApiBase(rawUrl);

async function throwApiError(res, fallback) {
  const body = await res.json().catch(() => ({}));
  const detail = body.detail || body.title || body.error || fallback;
  throw new Error(detail);
}

export async function checkHealth() {
  const res = await fetch(`${API_BASE}/health`);
  if (!res.ok) throw new Error('Backend unreachable');
  return res.json();
}

export async function predictPower(weather, algorithm = 'gradient-boosting', inverterCount = 1) {
  const res = await fetch(`${API_BASE}/predictions`, {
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
  const res = await fetch(`${API_BASE}/loss-assessments`, {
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
  const res = await fetch(`${API_BASE}/audits/demo?${params.toString()}`);
  if (!res.ok) await throwApiError(res, 'Demo audit failed');
  return res.json();
}

export async function uploadDataset(file, algorithm = 'gradient-boosting') {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('algorithm', algorithm);
  const res = await fetch(`${API_BASE}/datasets`, {
    method: 'POST',
    body: formData,
    headers: authHeaders(),
  });
  if (!res.ok) await throwApiError(res, 'CSV upload failed');
  return res.json();
}

export async function getDataset(datasetId) {
  const res = await fetch(`${API_BASE}/datasets/${datasetId}`, {
    headers: authHeaders(),
  });
  if (!res.ok) await throwApiError(res, 'Failed to load dataset status');
  return res.json();
}

export async function processDataset(datasetId) {
  const res = await fetch(`${API_BASE}/datasets/${datasetId}/process`, {
    method: 'POST',
    headers: authHeaders(),
  });
  if (!res.ok) await throwApiError(res, 'Dataset processing failed');
  return res.json();
}

export async function fetchDatasetAudit(datasetId, algorithm = 'gradient-boosting', plantId = null) {
  const params = new URLSearchParams({ algorithm });
  if (plantId) params.set('plantId', String(plantId));
  const res = await fetch(`${API_BASE}/datasets/${datasetId}/audit?${params.toString()}`, {
    headers: authHeaders(),
  });
  if (!res.ok) await throwApiError(res, 'Dataset audit failed');
  return res.json();
}

function authHeaders() {
  const token = localStorage.getItem('solarx_access_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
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
  const res = await fetch(`${API_BASE}/forecasts?${params.toString()}`);
  if (!res.ok) await throwApiError(res, 'Forecast request failed');
  return res.json();
}

export async function fetchModelsMetadata() {
  const res = await fetch(`${API_BASE}/models`);
  if (!res.ok) await throwApiError(res, 'Failed to load model metadata');
  return res.json();
}
