import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthStore } from './auth-store';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const auth = inject(AuthService);
  const authenticated = store.isAuthenticated() || await auth.ensureSession();
  return authenticated ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const inverseAuthGuard: CanActivateFn = async () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const auth = inject(AuthService);
  return store.isAuthenticated() || await auth.ensureSession()
    ? router.createUrlTree(['/dashboard'])
    : true;
};

export const logoutGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.logoutAndClear();
  return router.createUrlTree(['/login']);
};
