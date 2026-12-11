import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable, tap } from 'rxjs';
import { ApiClient } from '../http/api-client';
import { AuthSession, AuthStore, AuthUser } from './auth-store';

export interface RegisterRequest { email: string; password: string; displayName: string; }
export type RegisterResponse = AuthUser;
export interface LoginRequest { email: string; password: string; rememberMe: boolean; }

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly store = inject(AuthStore);
  private restoring: Promise<boolean> | null = null;

  ensureSession(): Promise<boolean> {
    if (this.restoring) return this.restoring;
    this.restoring = this.restoreSession().finally(() => { this.restoring = null; });
    return this.restoring;
  }

  private async restoreSession(): Promise<boolean> {
    const refreshToken = this.store.refreshToken();
    if (!refreshToken) { this.store.finishRestore(); return false; }
    try {
      const user = await firstValueFrom(this.me());
      this.store.updateUser(user);
      return true;
    } catch {
      try {
        const session = await firstValueFrom(this.refresh(refreshToken));
        this.store.setSession(session);
        return true;
      } catch {
        this.store.clearSession();
        return false;
      }
    }
  }

  login(request: LoginRequest): Observable<AuthSession> {
    return this.api.post<AuthSession>('/auth/login', request).pipe(tap(session => this.store.setSession(session)));
  }

  register(request: RegisterRequest): Observable<RegisterResponse> {
    return this.api.post<RegisterResponse>('/auth/register', request);
  }

  refresh(refreshToken: string): Observable<AuthSession> {
    return this.api.post<AuthSession>('/auth/refresh', { refreshToken }).pipe(tap(session => this.store.setSession(session)));
  }

  logout(): Observable<void> {
    const refreshToken = this.store.refreshToken();
    return this.api.post<void>('/auth/logout', refreshToken ? { refreshToken } : {}).pipe(
      tap(() => this.store.clearSession()),
    );
  }

  logoutAndClear(): Promise<void> {
    return new Promise(resolve => {
      this.logout().subscribe({
        next: () => resolve(),
        error: () => { this.store.clearSession(); resolve(); },
      });
    });
  }

  me(): Observable<AuthUser> { return this.api.get<AuthUser>('/auth/me'); }

  resetPassword(request: { email: string; newPassword: string; confirmPassword: string }): Observable<void> {
    return this.api.post<void>('/auth/password-reset', request);
  }

  changePassword(request: { currentPassword: string; newPassword: string; confirmPassword: string }): Observable<void> {
    return this.api.post<void>('/auth/change-password', request);
  }
}
