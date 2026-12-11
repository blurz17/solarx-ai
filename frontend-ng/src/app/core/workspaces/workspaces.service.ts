import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ApiClient } from '../http/api-client';
import { AuthStore } from '../auth/auth-store';
import { finalize } from 'rxjs';
import { ApiError, parseProblemDetails } from '../http/problem-details';

export interface CurrentWorkspace {
  id: string;
  name: string;
  isDemo: boolean;
  plan: string;
  panelCount: number;
  plantCount: number;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class WorkspacesService {
  private readonly api = inject(ApiClient);
  private readonly auth = inject(AuthStore);
  private readonly workspaceState = signal<CurrentWorkspace | null>(null);
  private readonly loadingState = signal(false);
  private readonly requestedState = signal(false);
  private readonly errorState = signal<ApiError | null>(null);
  readonly workspace = this.workspaceState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  constructor() {
    effect(() => {
      if (this.auth.isAuthenticated()) {
        untracked(() => this.loadCurrent());
      } else {
        this.workspaceState.set(null);
        this.loadingState.set(false);
        this.requestedState.set(false);
      }
    });
  }

  current(): CurrentWorkspace | null {
    return this.workspaceState();
  }

  retry(): void { this.loadCurrent(true); }

  private loadCurrent(retry = false): void {
    if (this.loadingState() || (this.requestedState() && !retry)) return;
    this.requestedState.set(true);
    this.loadingState.set(true);
    this.errorState.set(null);
    this.api.get<CurrentWorkspace>('/workspaces/current').pipe(
      finalize(() => this.loadingState.set(false)),
    ).subscribe({
      next: workspace => this.workspaceState.set(workspace),
      error: error => {
        this.workspaceState.set(null);
        this.errorState.set(error instanceof ApiError ? error : parseProblemDetails(error));
      },
    });
  }
}
