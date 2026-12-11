import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, finalize, Observable, shareReplay, switchMap, throwError } from 'rxjs';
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
  // Bootstrap owns the /me → refresh sequence; intercepting its 401 here would
  // otherwise cause AuthService to issue a second refresh after this one fails.
  const isBootstrapProbe = /\/auth\/me(\?|$)/.test(request.url);

  const token = store.accessToken();
  const outgoing = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;
  return next(outgoing).pipe(catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse) || error.status !== 401 || isBootstrapProbe) return throwError(() => error);
    const refreshToken = store.refreshToken();
    if (!refreshToken) return failSession(store, router, error);
    const refreshRequest = refreshInFlight ?? defer(() => auth.refresh(refreshToken)).pipe(
      catchError(refreshError => { store.clearSession(); return throwError(() => refreshError); }),
      finalize(() => { if (refreshInFlight === refreshRequest) refreshInFlight = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    if (!refreshInFlight) refreshInFlight = refreshRequest;
    let retried = false;
    return refreshRequest.pipe(
      switchMap(() => {
        if (retried) return throwError(() => error);
        retried = true;
        const newToken = store.accessToken();
        if (!newToken) return throwError(() => error);
        return next(request.clone({ setHeaders: { Authorization: `Bearer ${newToken}` } })).pipe(
        catchError(retryError => failSession(store, router, retryError)),
        );
      }),
      catchError(refreshError => refreshError === error
        ? failSession(store, router, error)
        : failSession(store, router, refreshError)),
    );
  }));
};

function failSession(store: AuthStore, router: Router, error: unknown): Observable<never> {
  store.clearSession();
  const currentUrl = router.url;
  const returnUrl = currentUrl.startsWith('/') && !currentUrl.startsWith('//') && !currentUrl.includes('\\')
    ? currentUrl
    : '/dashboard';
  void router.navigate(['/login'], { queryParams: { returnUrl, sessionExpired: 'true' } });
  return throwError(() => error);
}
