import { inject, Injectable, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ApiClient } from '../../core/http/api-client';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';

export interface Profile {
  displayName: string | null;
  email: string;
  timezone: string | null;
  locale: string | null;
}
export type RequestStatus = 'idle' | 'loading' | 'ready' | 'error';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthService);
  readonly workspaces = inject(WorkspacesService);

  private readonly profileState = signal<Profile | null>(null);
  private readonly loadStatusState = signal<RequestStatus>('idle');
  private readonly loadErrorState = signal<ApiError | null>(null);
  private readonly savingState = signal(false);
  private readonly saveErrorState = signal<ApiError | null>(null);
  private readonly saveSuccessState = signal(false);
  private readonly passwordStatusState = signal<'idle' | 'saving' | 'success' | 'error'>('idle');
  private readonly passwordErrorState = signal<ApiError | null>(null);

  readonly profile = this.profileState.asReadonly();
  readonly loadStatus = this.loadStatusState.asReadonly();
  readonly loadError = this.loadErrorState.asReadonly();
  readonly saving = this.savingState.asReadonly();
  readonly saveError = this.saveErrorState.asReadonly();
  readonly saveSuccess = this.saveSuccessState.asReadonly();
  readonly passwordStatus = this.passwordStatusState.asReadonly();
  readonly passwordError = this.passwordErrorState.asReadonly();

  constructor() { this.loadProfile(); }

  loadProfile(): void {
    this.loadStatusState.set('loading');
    this.loadErrorState.set(null);
    this.api.get<Profile>('/settings/profile').subscribe({
      next: profile => { this.profileState.set(profile); this.loadStatusState.set('ready'); },
      error: error => { this.loadErrorState.set(this.toApiError(error)); this.loadStatusState.set('error'); },
    });
  }

  saveProfile(displayName: string, email: string): void {
    const profile = this.profileState();
    if (!profile || this.savingState()) return;
    this.savingState.set(true);
    this.saveErrorState.set(null);
    this.saveSuccessState.set(false);
    this.api.put<Profile>('/settings/profile', {
      displayName: displayName.trim() || null,
      email: email.trim(),
      timezone: profile.timezone,
      locale: profile.locale,
    }).pipe(finalize(() => this.savingState.set(false))).subscribe({
      next: updated => { this.profileState.set(updated); this.saveSuccessState.set(true); },
      error: error => this.saveErrorState.set(this.toApiError(error)),
    });
  }

  clearSaveSuccess(): void { this.saveSuccessState.set(false); }

  changePassword(currentPassword: string, newPassword: string, confirmPassword: string): void {
    if (this.passwordStatusState() === 'saving') return;
    this.passwordStatusState.set('saving');
    this.passwordErrorState.set(null);
    this.auth.changePassword({ currentPassword, newPassword, confirmPassword }).pipe(
      finalize(() => { if (this.passwordStatusState() === 'saving') this.passwordStatusState.set('idle'); }),
    ).subscribe({
      next: () => this.passwordStatusState.set('success'),
      error: error => { this.passwordErrorState.set(this.toApiError(error)); this.passwordStatusState.set('error'); },
    });
  }

  private toApiError(error: unknown): ApiError { return error instanceof ApiError ? error : parseProblemDetails(error); }
}
