import { HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, of, Subject, tap } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../http/api-config';
import { AuthService } from './auth.service';
import { AuthSession, AuthStore } from './auth-store';
import { authInterceptor } from './auth.interceptor';
import { HttpClient } from '@angular/common/http';

const user = { userId: 'u', email: 'u@example.test', displayName: 'User', workspaceId: 'w', roles: [] };
const session: AuthSession = { accessToken: 'rotated-access', expiresIn: 900, refreshToken: 'rotated-refresh', user };

describe('auth interceptor', () => {
  it('attaches bearer, refreshes once across concurrent 401s, retries once, and bypasses anonymous auth', () => {
    const refreshSubject = new Subject<AuthSession>();
    const activeStore: { value?: AuthStore } = {};
    const refresh = vi.fn(() => refreshSubject.asObservable().pipe(tap(sessionValue => activeStore.value?.setSession(sessionValue))));
    const router = { url: '/settings?tab=profile', navigate: vi.fn() };
    TestBed.configureTestingModule({ providers: [
      provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'https://api.test' }, { provide: AuthService, useValue: { refresh } },
      { provide: Router, useValue: router }, AuthStore,
    ] });
    const client = TestBed.inject(HttpClient); const http = TestBed.inject(HttpTestingController); const store = TestBed.inject(AuthStore); activeStore.value = store;
    store.setSession({ ...session, accessToken: 'expired', refreshToken: 'refresh-old' });
    const results: unknown[] = [];
    client.get('https://api.test/api/v2/workspaces/current').subscribe(v => results.push(v));
    client.get('https://api.test/api/v2/settings/profile').subscribe(v => results.push(v));
    http.expectOne('https://api.test/api/v2/workspaces/current').flush({}, { status: 401, statusText: 'Unauthorized' });
    http.expectOne('https://api.test/api/v2/settings/profile').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith('refresh-old');
    refreshSubject.next(session); refreshSubject.complete();
    const retries = http.match(r => r.url.startsWith('https://api.test/api/v2/'));
    expect(retries).toHaveLength(2);
    expect(retries.map(r => r.request.headers.get('Authorization'))).toEqual(['Bearer rotated-access', 'Bearer rotated-access']);
    retries.forEach(req => req.flush({ ok: true }));
    expect(results).toHaveLength(2);
    client.post('https://api.test/api/v2/auth/login', {}).subscribe();
    const login = http.expectOne('https://api.test/api/v2/auth/login');
    expect(login.request.headers.has('Authorization')).toBe(false); login.flush(session);
    http.verify();
  });

  it('does not turn a failed refresh into an external return URL', () => {
    const router = { url: 'https://attacker.example/path', navigate: vi.fn() };
    const refresh = vi.fn(() => new Observable<AuthSession>(s => s.error(new HttpErrorResponse({ status: 401 }))));
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'https://api.test' }, { provide: AuthService, useValue: { refresh } }, { provide: Router, useValue: router }, AuthStore] });
    const client = TestBed.inject(HttpClient); const http = TestBed.inject(HttpTestingController); const store = TestBed.inject(AuthStore);
    store.setSession({ ...session, accessToken: 'expired', refreshToken: 'old-refresh' });
    client.get('https://api.test/api/v2/workspaces/current').subscribe({ error: () => undefined });
    http.expectOne('https://api.test/api/v2/workspaces/current').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/dashboard', sessionExpired: 'true' } });
    http.verify();
  });

  it.each(['refresh-fails', 'retry-fails'])('clears local session and routes to sign-in when %s', async mode => {
    const refresh = vi.fn(() => mode === 'refresh-fails' ? new Observable<AuthSession>(s => s.error(new HttpErrorResponse({ status: 401 }))) : of(session));
    const router = { url: '/settings?tab=profile', navigate: vi.fn() };
    TestBed.configureTestingModule({ providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'https://api.test' }, { provide: AuthService, useValue: { refresh } }, { provide: Router, useValue: router }, AuthStore] });
    const client = TestBed.inject(HttpClient); const http = TestBed.inject(HttpTestingController); const store = TestBed.inject(AuthStore);
    store.setSession({ ...session, accessToken: 'expired', refreshToken: 'old-refresh' });
    client.get('https://api.test/api/v2/workspaces/current').subscribe({ error: () => undefined });
    http.expectOne('https://api.test/api/v2/workspaces/current').flush({}, { status: 401, statusText: 'Unauthorized' });
    if (mode === 'retry-fails') http.expectOne('https://api.test/api/v2/workspaces/current').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(store.isAuthenticated()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/settings?tab=profile', sessionExpired: 'true' } });
    http.verify();
  });
});
