import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../core/auth/auth-store';

@Component({
  selector: 'sc-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<main class="not-found"><img src="/logo.svg" alt="" /><p class="eyebrow">SOLARCLEAN AI</p><h1>Page not found</h1><p>The page you’re looking for doesn’t exist or may have moved.</p>@if (auth.isAuthenticated()) { <a routerLink="/dashboard">Back to dashboard</a> } @else { <a routerLink="/login">Back to log in</a> }</main>`,
  styles: [`.not-found{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:var(--sc-bg-app);color:var(--sc-text-primary)}img{width:44px;height:44px}.eyebrow{margin:18px 0 4px;color:var(--sc-green-700);font-size:11px;font-weight:600;letter-spacing:.08em}h1{margin:8px 0;font-size:clamp(28px,5vw,42px);color:var(--sc-green-900)}p:not(.eyebrow){max-width:440px;color:var(--sc-text-secondary);line-height:1.6}a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:12px;padding:0 20px;border-radius:8px;background:var(--sc-green-900);color:white;font-weight:600;text-decoration:none}`],
})
export class NotFoundPage {
  protected readonly auth = inject(AuthStore);
}
