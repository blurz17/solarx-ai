import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../http/api-config';
import { AuthStore } from './auth-store';
import { AuthService } from './auth.service';

let refreshInFlight: Observable<unknown> | null = null;

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(AuthStore);
  const auth = inject(AuthService);
  const router = inject(Router);
  const apiBase = inject(API_BASE_URL);
  const isApiRequest = request.url.startsWith(apiBase) && request.url.includes('/api/v2/');
  const isAnonymousAuth = /\/auth\/(login|register|refresh|password-reset)(\?|$)/.test(request.url);
  if (!isApiRequest || isAnonymousAuth) return next(request);

  const token = store.accessToken();
  const outgoing = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
  return next(outgoing).pipe(catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse) || error.status !== 401) return throwError(() => error);
    const refreshToken = store.refreshToken();
    if (!refreshToken) return failSession(store, router, request, error);
    if (!refreshInFlight) {
      refreshInFlight = auth.refresh(refreshToken).pipe(
        shareReplay({ bufferSize: 1, refCount: false }),
        catchError(refreshError => { store.clearSession(); return throwError(() => refreshError); }),
      );
    }
    return refreshInFlight.pipe(
      switchMap(() => next(request.clone({ setHeaders: { Authorization: `Bearer ${store.accessToken()}` } })).pipe(
        catchError(retryError => failSession(store, router, request, retryError)),
      )),
      catchError(refreshError => failSession(store, router, request, refreshError)),
      // Clear only after this request's retry has subscribed; concurrent 401s share the same refresh.
      finalizeRefresh(),
    );
  }));
};

function finalizeRefresh<T>(): (source: Observable<T>) => Observable<T> {
  return source => new Observable(subscriber => source.subscribe({
    next: value => subscriber.next(value),
    error: error => { refreshInFlight = null; subscriber.error(error); },
    complete: () => { refreshInFlight = null; subscriber.complete(); },
  }));
}

function failSession(store: AuthStore, router: Router, request: { url: string }, error: unknown): Observable<never> {
  store.clearSession();
  void router.navigate(['/login'], { queryParams: { returnUrl: request.url, sessionExpired: 'true' } });
  return throwError(() => error);
}
