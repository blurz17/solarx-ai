import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../http/api-client';
import { AuthService } from './auth.service';
import { AuthStore } from './auth-store';

describe('AuthService', () => {
  const post = vi.fn();
  const get = vi.fn();
  let service: AuthService;

  afterEach(() => vi.clearAllMocks());

  it('sends required rememberMe and exact auth wire payloads', () => {
    post.mockReturnValue(of({})); get.mockReturnValue(of({}));
    TestBed.configureTestingModule({ providers: [AuthService, AuthStore, { provide: ApiClient, useValue: { post, get } }] });
    service = TestBed.inject(AuthService);
    service.login({ email: 'a@b.test', password: 'pass', rememberMe: false }).subscribe();
    expect(post).toHaveBeenLastCalledWith('/auth/login', { email: 'a@b.test', password: 'pass', rememberMe: false });
    service.register({ email: 'a@b.test', password: 'pass', displayName: 'Ada' }).subscribe();
    expect(post).toHaveBeenLastCalledWith('/auth/register', { email: 'a@b.test', password: 'pass', displayName: 'Ada' });
    service.refresh('refresh').subscribe();
    expect(post).toHaveBeenLastCalledWith('/auth/refresh', { refreshToken: 'refresh' });
    service.resetPassword({ email: 'a@b.test', newPassword: 'new', confirmPassword: 'new' }).subscribe();
    expect(post).toHaveBeenLastCalledWith('/auth/password-reset', { email: 'a@b.test', newPassword: 'new', confirmPassword: 'new' });
  });

  it('restores by validating me and updates the persisted user', async () => {
    const user = { userId: 'u', email: 'u@example.test', displayName: 'New Name', workspaceId: 'w', roles: [] };
    get.mockReturnValue(of(user));
    TestBed.configureTestingModule({ providers: [AuthService, AuthStore, { provide: ApiClient, useValue: { post, get } }] });
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { ...user, displayName: 'Old Name' } });
    const result = await TestBed.inject(AuthService).ensureSession();
    expect(result).toBe(true);
    expect(get).toHaveBeenCalledWith('/auth/me');
    expect(store.user()?.displayName).toBe('New Name');
  });

  it('refreshes after me validation fails and clears invalid persisted sessions', async () => {
    get.mockReturnValue(throwError(() => new Error('expired')));
    const user = { userId: 'u', email: 'u@example.test', displayName: 'Name', workspaceId: 'w', roles: [] };
    const session = { accessToken: 'new-a', refreshToken: 'new-r', expiresIn: 900, user };
    post.mockReturnValue(of(session));
    TestBed.configureTestingModule({ providers: [AuthService, AuthStore, { provide: ApiClient, useValue: { post, get } }] });
    const store = TestBed.inject(AuthStore);
    store.setSession({ ...session, accessToken: 'old-a', refreshToken: 'old-r' });
    expect(await TestBed.inject(AuthService).ensureSession()).toBe(true);
    expect(post).toHaveBeenCalledWith('/auth/refresh', { refreshToken: 'old-r' });
    expect(store.accessToken()).toBe('new-a');
  });

  it('finishes bootstrap anonymously when refresh also fails', async () => {
    get.mockReturnValue(throwError(() => new Error('expired')));
    post.mockReturnValue(throwError(() => new Error('refresh rejected')));
    TestBed.configureTestingModule({ providers: [AuthService, AuthStore, { provide: ApiClient, useValue: { post, get } }] });
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: 'old-a', refreshToken: 'old-r', expiresIn: 900, user: { userId: 'u', email: 'u@example.test', displayName: 'Name', workspaceId: 'w', roles: [] } });
    expect(await TestBed.inject(AuthService).ensureSession()).toBe(false);
    expect(store.sessionStatus()).toBe('anonymous');
    expect(store.accessToken()).toBeNull();
  });
});
