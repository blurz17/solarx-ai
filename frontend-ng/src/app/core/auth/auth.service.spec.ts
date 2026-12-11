import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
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
});
