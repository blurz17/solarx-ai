import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthSession, AuthStore } from './auth-store';

const session: AuthSession = {
  accessToken: 'access-token',
  refreshToken: 'refresh-token',
  expiresIn: 900,
  user: {
    userId: 'user-id',
    email: 'mai@example.test',
    displayName: 'Mai Ebrahim',
    workspaceId: 'workspace-id',
    roles: ['OWNER'],
  },
};

describe('AuthStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('starts anonymous when no persisted session exists', () => {
    const store = TestBed.inject(AuthStore);
    store.finishRestore();
    expect(store.sessionStatus()).toBe('anonymous');
    expect(store.isAuthenticated()).toBe(false);
    expect(store.accessToken()).toBeNull();
  });

  it('sets reactive session state and persists only session fields', () => {
    const store = TestBed.inject(AuthStore);
    store.setSession(session);

    expect(store.sessionStatus()).toBe('authenticated');
    expect(store.isAuthenticated()).toBe(true);
    expect(store.accessToken()).toBe('access-token');
    expect(store.refreshToken()).toBe('refresh-token');
    expect(store.user()).toEqual(session.user);
    expect(JSON.parse(localStorage.getItem('sc.session') ?? '{}')).toEqual({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: session.user,
    });
  });

  it('clears signals and removes the persisted storage key', () => {
    const store = TestBed.inject(AuthStore);
    store.finishRestore();
    store.setSession(session);
    store.clearSession();

    expect(store.sessionStatus()).toBe('anonymous');
    expect(store.accessToken()).toBeNull();
    expect(store.refreshToken()).toBeNull();
    expect(store.user()).toBeNull();
    expect(localStorage.getItem('sc.session')).toBeNull();
  });

  it('restores a valid persisted session on creation', () => {
    localStorage.setItem('sc.session', JSON.stringify({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user,
    }));

    const store = TestBed.inject(AuthStore);
    expect(store.sessionStatus()).toBe('restoring');
    store.updateUser(session.user);
    expect(store.sessionStatus()).toBe('authenticated');
    expect(store.user()).toEqual(session.user);
  });

  it('removes malformed persisted data and becomes anonymous', () => {
    localStorage.setItem('sc.session', '{not json');
    const store = TestBed.inject(AuthStore);
    store.finishRestore();
    expect(store.sessionStatus()).toBe('anonymous');
    expect(localStorage.getItem('sc.session')).toBeNull();
  });

  it('does not trust an incomplete persisted session', () => {
    localStorage.setItem('sc.session', JSON.stringify({ accessToken: 'partial' }));
    const store = TestBed.inject(AuthStore);
    store.finishRestore();
    expect(store.sessionStatus()).toBe('anonymous');
    expect(localStorage.getItem('sc.session')).toBeNull();
  });
});
