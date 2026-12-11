import { Routes } from '@angular/router';
import { authGuard, inverseAuthGuard, logoutGuard } from './core/auth/auth-guard';
import { AuthShellComponent } from './shared/layout/auth-shell';
import { AppShellComponent } from './shared/layout/app-shell';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  { path: 'login', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/login-page').then(m => m.LoginPage) }] },
  { path: 'signup', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/signup-page').then(m => m.SignupPage) }] },
  { path: 'forgot-password', component: AuthShellComponent, canActivate: [inverseAuthGuard], children: [{ path: '', loadComponent: () => import('./features/auth/forgot-password-page').then(m => m.ForgotPasswordPage) }] },
  { path: 'logout', canActivate: [logoutGuard], children: [{ path: '', redirectTo: '/login', pathMatch: 'full' }] },
  { path: 'logout', canActivate: [logoutGuard], children: [{ path: '', redirectTo: '/login', pathMatch: 'full' }] },
  {
    path: '', component: AppShellComponent, canActivate: [authGuard], children: [
      { path: 'dashboard', data: { title: 'Dashboard' }, loadComponent: () => import('./features/dashboard/dashboard-page').then(m => m.DashboardPageComponent) },
      { path: 'upload', data: { title: 'Upload dataset' }, loadComponent: () => import('./features/datasets/upload-page').then(m => m.UploadPage) },
      { path: 'datasets', data: { title: 'Datasets' }, loadComponent: () => import('./features/datasets/datasets-list-page').then(m => m.DatasetsListPage) },
      { path: 'datasets/:id/audit', data: { title: 'Dataset audit' }, loadComponent: () => import('./features/datasets/dataset-audit-page').then(m => m.DatasetAuditPage) },
      { path: 'datasets/:id', data: { title: 'Dataset details' }, loadComponent: () => import('./features/datasets/dataset-detail-page').then(m => m.DatasetDetailPage) },
      { path: 'models', data: { title: 'Model evaluation' }, loadComponent: () => import('./features/models/models-page').then(m => m.ModelsPage) },
      { path: 'settings', data: { title: 'Settings' }, loadComponent: () => import('./features/settings/settings-page').then(m => m.SettingsPage) },
      { path: 'cleaning', data: { title: 'Cleaning recommendations' }, loadComponent: () => import('./features/cleaning/cleaning-page').then(m => m.CleaningPage) },
      { path: 'cleaning/history', data: { title: 'Cleaning history' }, loadComponent: () => import('./features/cleaning/cleaning-history-page').then(m => m.CleaningHistoryPage) },
      { path: 'predictions', data: { title: 'Power simulator' }, loadComponent: () => import('./features/predictions/simulator-page').then(m => m.SimulatorPage) },
      { path: 'loss-assessment', data: { title: 'Loss assessment' }, loadComponent: () => import('./features/predictions/loss-assessment-page').then(m => m.LossAssessmentPage) },
      { path: 'forecast', data: { title: 'Forecast' }, loadComponent: () => import('./features/forecast/forecast-page').then(m => m.ForecastPage) },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: '**', data: { title: 'Not found' }, loadComponent: () => import('./features/stub-page').then(m => m.StubPageComponent) },
    ],
  },
  { path: '**', children: [] },
];
