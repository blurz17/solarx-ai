import { Routes } from '@angular/router';
import { authGuard, inverseAuthGuard } from './core/auth/auth-guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', canActivate: [inverseAuthGuard] },
  { path: 'signup', canActivate: [inverseAuthGuard] },
  { path: 'forgot-password', canActivate: [inverseAuthGuard] },
  { path: 'dashboard', canActivate: [authGuard] },
  { path: 'upload', canActivate: [authGuard] },
  { path: 'datasets', canActivate: [authGuard] },
  { path: 'datasets/:id', canActivate: [authGuard] },
  { path: 'datasets/:id/audit', canActivate: [authGuard] },
  { path: 'models', canActivate: [authGuard] },
  { path: 'settings', canActivate: [authGuard] },
  { path: 'cleaning', canActivate: [authGuard] },
  { path: 'cleaning/history', canActivate: [authGuard] },
  { path: 'predictions', canActivate: [authGuard] },
  { path: 'loss-assessment', canActivate: [authGuard] },
  { path: 'forecast', canActivate: [authGuard] },
  { path: '**' }, // F1 leaves the public not-found route component-less; the page lands in F11.
];
