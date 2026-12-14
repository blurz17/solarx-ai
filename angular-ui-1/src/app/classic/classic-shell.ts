import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ThemeService } from '../core/theme/theme.service';
import { AuthStore } from '../core/auth/auth-store';
import { AuthService } from '../core/auth/auth.service';
import { SolarxApiService } from '../core/solarx/solarx-api.service';
import { AuthModalComponent, AuthModalService } from './components/auth-modal';

@Component({
  selector: 'sx-classic-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AuthModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell">
      <header class="topbar">
        <a routerLink="/simulator" class="brand">
          <span class="logo-box" aria-hidden="true">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          </span>
          <span class="brand-name font-display">SolarX</span>
          <span class="api-dot" [class.online]="backendOnline()" [title]="backendOnline() ? 'API Connected' : 'API Offline'"></span>
        </a>

        <div class="nav-right">
          <nav class="tab-nav" aria-label="Primary">
            <a routerLink="/simulator" routerLinkActive="active" class="tab-link sx-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
              <span>Simulator</span>
            </a>
            <a routerLink="/loss-audit" routerLinkActive="active" class="tab-link sx-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
              <span>Loss Audit</span>
            </a>
            <a routerLink="/forecast" routerLinkActive="active" class="tab-link sx-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/></svg>
              <span>Forecast</span>
            </a>
            <a routerLink="/benchmarks" routerLinkActive="active" class="tab-link sx-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>
              <span>Benchmarks</span>
            </a>
            <a routerLink="/guide" routerLinkActive="active" class="tab-link sx-btn">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>
              <span>Guide</span>
            </a>
          </nav>

          @if (authStore.user(); as u) {
            <div class="user-chip">
              <span>{{ u.displayName || u.email }}</span>
              <button type="button" class="icon-mini sx-btn" title="Sign out" (click)="signOut()">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </button>
            </div>
          } @else {
            <button type="button" class="icon-btn sx-btn" title="Sign in" (click)="authModal.open()">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            </button>
          }

          <button type="button" class="icon-btn sx-btn" [class.dark-on]="theme.isDark()" [title]="theme.isDark() ? 'Switch to Light Mode' : 'Switch to Dark Mode'" (click)="theme.toggle()">
            @if (theme.isDark()) {
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>
            } @else {
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            }
          </button>
        </div>
      </header>

      <main class="main-wrap">
        <router-outlet />
      </main>

      <sx-auth-modal />
    </div>
  `,
  styles: [`
    .shell{min-height:100vh;display:flex;flex-direction:column}
    .topbar{position:sticky;top:0;z-index:50;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;padding:12px 28px;background:var(--sx-bg-header);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--sx-border)}
    .brand{display:inline-flex;align-items:center;gap:10px;text-decoration:none}
    .logo-box{width:34px;height:34px;border-radius:10px;background:var(--sx-grad-solar);display:flex;align-items:center;justify-content:center}
    .brand-name{font-size:18.5px;font-weight:800;color:var(--sx-text-primary)}
    .api-dot{width:7.5px;height:7.5px;border-radius:50%;background:var(--sx-rose);transition:background-color .2s}
    .api-dot.online{background:var(--sx-emerald)}
    .nav-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .tab-nav{display:flex;align-items:center;flex-wrap:wrap;gap:2px;padding:3px;border-radius:10px;background:var(--sx-bg-nav)}
    .tab-link{display:inline-flex;align-items:center;gap:6px;padding:7px 13px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:500;color:var(--sx-text-secondary)}
    .tab-link.active{font-weight:700;background:var(--sx-bg-card);color:var(--sx-text-primary);box-shadow:0 1px 4px rgba(0,0,0,.08)}
    .tab-link.active svg{stroke:var(--sx-sky)}
    .icon-btn{width:36px;height:36px;border-radius:9px;border:1px solid var(--sx-border);background:var(--sx-bg-card);color:var(--sx-text-secondary);display:flex;align-items:center;justify-content:center}
    .icon-btn.dark-on{color:#fde047}
    .user-chip{display:flex;align-items:center;gap:8px;padding:4px 10px;border-radius:10px;border:1px solid var(--sx-border);background:var(--sx-bg-nav);font-size:12.5px;font-weight:600;color:var(--sx-text-secondary)}
    .icon-mini{width:28px;height:28px;border:none;border-radius:7px;background:transparent;color:var(--sx-text-secondary);display:flex;align-items:center;justify-content:center}
    .main-wrap{flex:1;max-width:1280px;width:100%;margin:0 auto;padding:28px 24px 48px}
    @media(max-width:768px){.topbar{padding:10px 16px}.main-wrap{padding:20px 14px 36px}}
  `],
})
export class ClassicShellComponent implements OnInit {
  protected readonly theme = inject(ThemeService);
  protected readonly authStore = inject(AuthStore);
  private readonly authService = inject(AuthService);
  protected readonly authModal = inject(AuthModalService);
  private readonly api = inject(SolarxApiService);

  protected readonly backendOnline = signal(true);

  ngOnInit(): void {
    this.api
      .checkHealth()
      .then(() => this.backendOnline.set(true))
      .catch(() => this.backendOnline.set(false));
  }

  protected signOut(): void {
    void this.authService.logoutAndClear();
  }
}
