import { Routes } from '@angular/router';
import { authGuard, inverseAuthGuard, logoutGuard } from './core/auth/auth-guard';
import { AuthShellComponent } from './shared/layout/auth-shell';
import { AppShellComponent } from './shared/layout/app-shell';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard', title: 'Home' },
  { path: 'login', title: 'Login', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/login-page').then(m => m.LoginPage) }] },
  { path: 'signup', title: 'Sign up', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/signup-page').then(m => m.SignupPage) }] },
  { path: 'forgot-password', title: 'Forgot password', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/forgot-password-page').then(m => m.ForgotPasswordPage) }] },
  { path: 'logout', title: 'Log out', canActivate: [logoutGuard], children: [{ path: '', redirectTo: '/login', pathMatch: 'full' }] },
  {
    path: '', component: AppShellComponent, canActivate: [authGuard], children: [
      { path: 'dashboard', title: 'Dashboard', loadComponent: () => import('./features/dashboard/dashboard-page').then(m => m.DashboardPageComponent) },
      { path: 'predictions', title: 'Power Simulator', loadComponent: () => import('./features/predictions/simulator-page').then(m => m.SimulatorPage) },
      { path: 'loss-assessment', title: 'Loss & Fleet Audit', loadComponent: () => import('./features/predictions/loss-assessment-page').then(m => m.LossAssessmentPage) },
      { path: 'forecast', title: '7-Day Forecast', loadComponent: () => import('./features/forecast/forecast-page').then(m => m.ForecastPage) },
      { path: 'upload', title: 'Upload Dataset', loadComponent: () => import('./features/datasets/upload-page').then(m => m.UploadPage) },
      { path: 'datasets', title: 'Datasets', loadComponent: () => import('./features/datasets/datasets-list-page').then(m => m.DatasetsListPage) },
      { path: 'datasets/:id/audit', title: 'Dataset Audit', loadComponent: () => import('./features/datasets/dataset-audit-page').then(m => m.DatasetAuditPage) },
      { path: 'datasets/:id', title: 'Dataset Details', loadComponent: () => import('./features/datasets/dataset-detail-page').then(m => m.DatasetDetailPage) },
      { path: 'models', title: 'Model Evaluation', loadComponent: () => import('./features/models/models-page').then(m => m.ModelsPage) },
      { path: 'settings', title: 'Settings', loadComponent: () => import('./features/settings/settings-page').then(m => m.SettingsPage) },
      // Legacy redirects from deprecated Cleaning routes
      { path: 'cleaning', redirectTo: 'loss-assessment', pathMatch: 'full' },
      { path: 'cleaning/history', redirectTo: 'loss-assessment', pathMatch: 'full' },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', title: 'Page not found', loadComponent: () => import('./features/not-found-page').then(m => m.NotFoundPage) },
];
