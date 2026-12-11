import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { AuthStore } from './auth-store';

// F1 placeholders keep route guards inert until login behavior lands in F2.
export const authGuard: CanActivateFn = () => {
  inject(AuthStore);
  inject(Router);
  return true;
};

export const inverseAuthGuard: CanActivateFn = () => {
  inject(AuthStore);
  inject(Router);
  return true;
};
