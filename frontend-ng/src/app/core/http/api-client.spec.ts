import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ApiClient } from './api-client';
import { API_BASE_URL } from './api-config';
import { ApiError } from './problem-details';

describe('ApiClient', () => {
  let client: ApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'https://api.example.test/' },
      ],
    });
    client = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends a typed GET request with the configured API base URL', () => {
    let result: { ok: boolean } | undefined;
    client.get<{ ok: boolean }>('health').subscribe((value) => result = value);

    const request = http.expectOne('https://api.example.test/api/v2/health');
    expect(request.request.method).toBe('GET');
    request.flush({ ok: true });
    expect(result).toEqual({ ok: true });
  });

  it('sends POST and PUT bodies and supports empty DELETE responses', () => {
    client.post<void>('auth/logout', { refreshToken: 'refresh' }).subscribe();
    const post = http.expectOne('https://api.example.test/api/v2/auth/logout');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ refreshToken: 'refresh' });
    post.flush(null);

    client.put<{ name: string }>('settings/profile', { name: 'Mai' }).subscribe();
    const put = http.expectOne('https://api.example.test/api/v2/settings/profile');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ name: 'Mai' });
    put.flush({ name: 'Mai' });

    client.del<void>('datasets/1').subscribe();
    const del = http.expectOne('https://api.example.test/api/v2/datasets/1');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });

  it('maps HTTP failures into ApiError instances', () => {
    let thrown: unknown;
    client.get('missing').subscribe({ error: (error: unknown) => thrown = error });
    http.expectOne('https://api.example.test/api/v2/missing').flush(
      { title: 'not_found', detail: 'No record.' },
      { status: 404, statusText: 'Not Found' },
    );

    expect(thrown).toBeInstanceOf(ApiError);
    expect(thrown).toMatchObject({ code: 'not_found', status: 404, detail: 'No record.' });
  });

  it('preserves query parameters and custom headers', () => {
    client.get('datasets', { params: { page: 2 }, headers: { 'X-Trace': 'test' } }).subscribe();
    const request = http.expectOne((req) => req.url === 'https://api.example.test/api/v2/datasets');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.headers.get('X-Trace')).toBe('test');
    request.flush([]);
  });
});
