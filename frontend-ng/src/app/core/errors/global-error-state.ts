import { ErrorHandler, inject, Injectable, isDevMode, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class GlobalErrorState {
  private readonly capturedState = signal(false);
  readonly captured = this.capturedState.asReadonly();

  capture(): void { this.capturedState.set(true); }
  dismiss(): void { this.capturedState.set(false); }
}

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  private readonly state = inject(GlobalErrorState);

  handleError(error: unknown): void {
    this.state.capture();
    if (isDevMode()) console.error('Unhandled application error', error);
  }
}
