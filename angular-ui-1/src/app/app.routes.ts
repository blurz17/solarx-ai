import { Routes } from '@angular/router';
import { ClassicShellComponent } from './classic/classic-shell';

export const routes: Routes = [
  {
    path: '',
    component: ClassicShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'simulator' },
      {
        path: 'simulator',
        title: 'Power Simulator',
        loadComponent: () => import('./classic/pages/classic-simulator-page').then(m => m.ClassicSimulatorPage),
      },
      {
        path: 'loss-audit',
        title: 'Loss & Health Audit',
        loadComponent: () => import('./classic/pages/classic-loss-audit-page').then(m => m.ClassicLossAuditPage),
      },
      {
        path: 'forecast',
        title: 'Solar Forecast',
        loadComponent: () => import('./classic/pages/classic-forecast-page').then(m => m.ClassicForecastPage),
      },
      {
        path: 'benchmarks',
        title: 'Model Benchmarks',
        loadComponent: () => import('./classic/pages/classic-benchmarks-page').then(m => m.ClassicBenchmarksPage),
      },
      {
        path: 'guide',
        title: 'Guide',
        loadComponent: () => import('./classic/pages/classic-guide-page').then(m => m.ClassicGuidePage),
      },
      // Legacy route redirects so older bookmarks resolve smoothly
      { path: 'dashboard', redirectTo: 'simulator', pathMatch: 'full' },
      { path: 'predictions', redirectTo: 'simulator', pathMatch: 'full' },
      { path: 'loss-assessment', redirectTo: 'loss-audit', pathMatch: 'full' },
      { path: 'upload', redirectTo: 'loss-audit', pathMatch: 'full' },
      { path: 'datasets', redirectTo: 'loss-audit', pathMatch: 'full' },
      { path: 'models', redirectTo: 'benchmarks', pathMatch: 'full' },
      { path: '**', redirectTo: 'simulator' },
    ],
  },
];
