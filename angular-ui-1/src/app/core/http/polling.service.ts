import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Subscription, timer, exhaustMap, tap, catchError, EMPTY } from 'rxjs';
import { ApiClient } from './api-client';

export interface PollOptions<T> {
  interval?: number;
  isTerminal: (value: T) => boolean;
  capMs?: number;
  onValue?: (value: T) => void;
  onError?: (error: unknown) => void;
}

/** Provide this service at the page/component that owns polling, never at root. */
@Injectable()
export class PollingService<T = unknown> {
  private readonly api = inject(ApiClient);
  private readonly destroyRef = inject(DestroyRef);
  private subscription?: Subscription;
  private capTimer?: ReturnType<typeof setTimeout>;
  private readonly latestState = signal<T | null>(null);
  private readonly slowState = signal(false);
  private readonly errorState = signal<unknown | null>(null);
  readonly latest = this.latestState.asReadonly();
  readonly slow = this.slowState.asReadonly();
  readonly error = this.errorState.asReadonly();

  constructor() { this.destroyRef.onDestroy(() => this.cancel()); }

  poll(url: string, options: PollOptions<T>): void {
    this.cancel();
    this.latestState.set(null);
    this.slowState.set(false);
    this.errorState.set(null);
    const interval = options.interval ?? 2000;
    const capMs = options.capMs ?? 300000;
    const startedAt = Date.now();
    // First request is immediate; exhaustMap prevents overlapping slow HTTP calls.
    this.subscription = timer(0, interval).pipe(
      exhaustMap(() => this.api.get<T>(url).pipe(
        tap(value => {
          this.latestState.set(value);
          options.onValue?.(value);
          if (options.isTerminal(value)) this.cancel();
        }),
        catchError((error: unknown) => {
          this.errorState.set(error);
          options.onError?.(error);
          this.cancel();
          return EMPTY;
        }),
      )),
    ).subscribe();
    this.capTimer = setTimeout(() => {
      if (this.subscription && !this.subscription.closed && Date.now() - startedAt >= capMs) {
        this.slowState.set(true);
        this.cancel();
      }
    }, capMs);
  }

  cancel(): void {
    this.subscription?.unsubscribe();
    this.subscription = undefined;
    if (this.capTimer !== undefined) clearTimeout(this.capTimer);
    this.capTimer = undefined;
  }
}
