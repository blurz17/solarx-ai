import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthStore } from './auth-store';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (route, state) => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const authenticated = store.isAuthenticated() || await inject(AuthService).ensureSession();
  return authenticated ? true : router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

export const inverseAuthGuard: CanActivateFn = async () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  return store.isAuthenticated() || await inject(AuthService).ensureSession()
    ? router.createUrlTree(['/dashboard'])
    : true;
};
