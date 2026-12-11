import { computed, Injectable, signal } from '@angular/core';

export interface AuthUser {
  userId: string;
  email: string;
  displayName: string;
  workspaceId: string;
  roles: string[];
}

export interface AuthSession {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: AuthUser;
}

export type SessionStatus = 'restoring' | 'authenticated' | 'anonymous';

interface PersistedSession {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const STORAGE_KEY = 'sc.session';

export function parsePersistedSession(raw: string | null): PersistedSession | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const session = value as Partial<PersistedSession>;
    const user = session.user;
    if (
      typeof session.accessToken !== 'string' ||
      typeof session.refreshToken !== 'string' ||
      typeof user !== 'object' || user === null ||
      typeof user.userId !== 'string' ||
      typeof user.email !== 'string' ||
      typeof user.displayName !== 'string' ||
      typeof user.workspaceId !== 'string' ||
      !Array.isArray(user.roles) || !user.roles.every((role: unknown) => typeof role === 'string')
    ) return null;

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: user as AuthUser,
    };
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class AuthStore {
  private readonly accessTokenState = signal<string | null>(null);
  private readonly refreshTokenState = signal<string | null>(null);
  private readonly userState = signal<AuthUser | null>(null);
  private readonly sessionStatusState = signal<SessionStatus>('restoring');

  readonly accessToken = this.accessTokenState.asReadonly();
  readonly refreshToken = this.refreshTokenState.asReadonly();
  readonly user = this.userState.asReadonly();
  readonly sessionStatus = this.sessionStatusState.asReadonly();
  readonly isAuthenticated = computed(() => this.sessionStatus() === 'authenticated');

  constructor() {
    this.restore();
  }

  setSession(session: AuthSession): void {
    this.accessTokenState.set(session.accessToken);
    this.refreshTokenState.set(session.refreshToken);
    this.userState.set(session.user);
    this.sessionStatusState.set('authenticated');
    this.persist({
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      user: session.user,
    });
  }

  updateUser(user: AuthUser): void {
    this.userState.set(user);
    const accessToken = this.accessTokenState();
    const refreshToken = this.refreshTokenState();
    if (accessToken && refreshToken) this.persist({ accessToken, refreshToken, user });
  }

  finishRestore(): void {
    if (this.sessionStatusState() === 'restoring') this.sessionStatusState.set('anonymous');
  }

  clearSession(): void {
    this.accessTokenState.set(null);
    this.refreshTokenState.set(null);
    this.userState.set(null);
    this.sessionStatusState.set('anonymous');
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be disabled by browser policy; in-memory sign-out still applies.
    }
  }

  restore(): void {
    try {
      const session = parsePersistedSession(globalThis.localStorage?.getItem(STORAGE_KEY) ?? null);
      if (session) {
        this.accessTokenState.set(session.accessToken);
        this.refreshTokenState.set(session.refreshToken);
        this.userState.set(session.user);
        this.sessionStatusState.set('authenticated');
        return;
      }
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be unavailable in private or restricted browsing contexts.
    }
    this.sessionStatusState.set('anonymous');
  }

  private persist(session: PersistedSession): void {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Keep the active in-memory session if browser storage is unavailable.
    }
  }
}
