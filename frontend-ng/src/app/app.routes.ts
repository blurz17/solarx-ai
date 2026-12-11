import { Routes } from '@angular/router';
import { authGuard, inverseAuthGuard, logoutGuard } from './core/auth/auth-guard';
import { AuthShellComponent } from './shared/layout/auth-shell';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'login', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/login-page').then(m => m.LoginPage) }] },
  { path: 'signup', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/signup-page').then(m => m.SignupPage) }] },
  { path: 'forgot-password', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/forgot-password-page').then(m => m.ForgotPasswordPage) }] },
  { path: 'logout', canActivate: [logoutGuard], children: [{ path: '', redirectTo: '/login', pathMatch: 'full' }] },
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
