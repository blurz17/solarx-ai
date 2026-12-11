import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import { AuthStore } from './auth-store';
import { authGuard, inverseAuthGuard } from './auth-guard';

describe('auth guards', () => {
  it('covers allow, login redirect, refresh recovery, and inverse redirect branches', async () => {
    const store = { isAuthenticated: vi.fn(() => false) };
    const auth = { ensureSession: vi.fn() };
    const router = { createUrlTree: vi.fn(() => ({ tree: true } as unknown as UrlTree)) };
    TestBed.configureTestingModule({ providers: [{ provide: AuthStore, useValue: store }, { provide: AuthService, useValue: auth }, { provide: Router, useValue: router }] });
    const state = { url: '/settings' } as never;
    store.isAuthenticated.mockReturnValue(true);
    expect(await TestBed.runInInjectionContext(() => authGuard({} as never, state))).toBe(true);
    expect(await TestBed.runInInjectionContext(() => inverseAuthGuard({} as never, state))).toEqual({ tree: true });
    store.isAuthenticated.mockReturnValue(false);
    auth.ensureSession.mockResolvedValue(false);
    expect(await TestBed.runInInjectionContext(() => authGuard({} as never, state))).toEqual({ tree: true });
    expect(router.createUrlTree).toHaveBeenLastCalledWith(['/login'], { queryParams: { returnUrl: '/settings' } });
    auth.ensureSession.mockResolvedValue(true);
    expect(await TestBed.runInInjectionContext(() => authGuard({} as never, state))).toBe(true);
    expect(await TestBed.runInInjectionContext(() => inverseAuthGuard({} as never, state))).toEqual({ tree: true });
  });
});
