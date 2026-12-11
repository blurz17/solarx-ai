import { describe, expect, it } from 'vitest';
import { API_BASE_URL, DEFAULT_API_BASE_URL, apiUrl } from './api-config';

describe('API configuration', () => {
  it('defaults to the local API and normalizes versioned endpoint paths', () => {
    expect(API_BASE_URL).toBeDefined();
    expect(DEFAULT_API_BASE_URL).toBe('http://localhost:8000');
    expect(apiUrl('/health')).toBe('http://localhost:8000/api/v2/health');
    expect(apiUrl('/api/v2/auth/login', 'https://api.example.test/')).toBe('https://api.example.test/api/v2/auth/login');
  });
});
