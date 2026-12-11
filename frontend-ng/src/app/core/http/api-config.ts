import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => environment.apiBaseUrl,
});

export const DEFAULT_API_BASE_URL = 'http://localhost:8000';

export function apiUrl(path: string, baseUrl: string = DEFAULT_API_BASE_URL): string {
  const base = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.replace(/^\/+/, '');
  const versionedPath = normalizedPath.startsWith('api/v2/') || normalizedPath === 'api/v2'
    ? normalizedPath
    : `api/v2/${normalizedPath}`;

  return `${base}/${versionedPath}`;
}
