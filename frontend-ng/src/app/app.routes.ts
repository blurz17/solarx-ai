import { Routes } from '@angular/router';
import { authGuard, inverseAuthGuard } from './core/auth/auth-guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', canActivate: [inverseAuthGuard], children: [] },
  { path: 'signup', canActivate: [inverseAuthGuard], children: [] },
  { path: 'forgot-password', canActivate: [inverseAuthGuard], children: [] },
  { path: 'dashboard', canActivate: [authGuard], children: [] },
  { path: 'upload', canActivate: [authGuard], children: [] },
  { path: 'datasets', canActivate: [authGuard], children: [] },
  { path: 'datasets/:id', canActivate: [authGuard], children: [] },
  { path: 'datasets/:id/audit', canActivate: [authGuard], children: [] },
  { path: 'models', canActivate: [authGuard], children: [] },
  { path: 'settings', canActivate: [authGuard], children: [] },
  { path: 'cleaning', canActivate: [authGuard], children: [] },
  { path: 'cleaning/history', canActivate: [authGuard], children: [] },
  { path: 'predictions', canActivate: [authGuard], children: [] },
  { path: 'loss-assessment', canActivate: [authGuard], children: [] },
  { path: 'forecast', canActivate: [authGuard], children: [] },
  { path: '**', children: [] },
];
