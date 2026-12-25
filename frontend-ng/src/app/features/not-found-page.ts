import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../core/auth/auth-store';

@Component({
  selector: 'sc-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="not-found">
      <div class="nf-card">
        <img src="/logo.svg" alt="SolarX" />
        <p class="eyebrow">SOLARX</p>
        <h1>Page not found</h1>
        <p class="desc">The page you’re looking for doesn’t exist or has moved.</p>
        @if (auth.isAuthenticated()) {
          <a class="sx-btn sx-btn-primary" routerLink="/dashboard">Back to Dashboard</a>
        } @else {
          <a class="sx-btn sx-btn-primary" routerLink="/login">Back to Sign In</a>
        }
      </div>
    </main>
  `,
  styles: [`
    .not-found{min-height:100vh;display:grid;place-items:center;padding:24px;background:var(--sc-bg-app);color:var(--sc-text-primary)}
    .nf-card{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:460px;width:100%;padding:40px 32px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:20px;box-shadow:var(--sx-shadow-card)}
    img{width:54px;height:54px}
    .eyebrow{margin:18px 0 4px;color:#D97706;font-size:11.5px;font-weight:800;letter-spacing:.1em}
    h1{margin:6px 0 10px;font-size:clamp(26px,4vw,36px);color:#0F172A}
    .desc{margin:0 0 22px;color:#475569;line-height:1.6;font-size:14.5px}
  `],
})
export class NotFoundPage {
  protected readonly auth = inject(AuthStore);
}
