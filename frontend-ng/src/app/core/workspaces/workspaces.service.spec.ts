import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthStore } from '../auth/auth-store';
import { WorkspacesService } from './workspaces.service';
import { API_BASE_URL } from '../http/api-config';

describe('WorkspacesService', () => {
  afterEach(() => { TestBed.inject(HttpTestingController).verify(); TestBed.resetTestingModule(); });

  it('loads the current workspace for an authenticated session and clears it on sign-out', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), AuthStore, { provide: API_BASE_URL, useValue: 'http://localhost:8000' }] });
    const auth = TestBed.inject(AuthStore); const service = TestBed.inject(WorkspacesService); const http = TestBed.inject(HttpTestingController);
    auth.setSession({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'u@test', displayName: 'U', workspaceId: 'w', roles: [] } });
    TestBed.flushEffects();
    const request = http.expectOne('http://localhost:8000/api/v2/workspaces/current');
    request.flush({ id: 'w', name: 'Demo', isDemo: true, plan: 'demo', panelCount: 4, plantCount: 1, createdAt: '2026-01-01T00:00:00Z' });
    expect(service.current()?.name).toBe('Demo');
    auth.clearSession();
    TestBed.flushEffects();
    expect(service.current()).toBeNull();
  });
});
