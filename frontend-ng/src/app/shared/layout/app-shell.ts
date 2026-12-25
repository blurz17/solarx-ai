import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { ApiClient } from '../../core/http/api-client';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

interface NavItem {
  path: string;
  label: string;
  exact: boolean;
  icon: 'dashboard' | 'simulator' | 'loss' | 'forecast' | 'upload' | 'datasets' | 'models' | 'settings';
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

@Component({
  selector: 'sc-app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <a class="skip-link" href="#app-main">Skip to main content</a>

    <div class="shell">
      <div class="overlay" [class.visible]="drawerOpen()" (click)="closeDrawer()" aria-hidden="true"></div>

      <aside
        #sidebar
        id="app-navigation"
        class="sidebar"
        [class.open]="drawerOpen()"
        [attr.inert]="isMobile() && !drawerOpen() ? '' : null"
        [attr.aria-hidden]="isMobile() && !drawerOpen() ? 'true' : null"
        [attr.role]="isMobile() ? 'dialog' : null"
        [attr.aria-modal]="isMobile() && drawerOpen() ? 'true' : null"
        aria-label="Main navigation"
        tabindex="-1"
        (keydown)="trapDrawerFocus($event)"
      >
        <div class="sidebar-brand">
          <a class="brand" routerLink="/dashboard" aria-label="SolarX home" (click)="closeDrawer()">
            <img src="/logo.svg" alt="" />
            <div>
              <strong>SolarX</strong>
              <span>Solar AI Platform</span>
            </div>
          </a>
        </div>

        <nav class="sidebar-nav" aria-label="Primary navigation">
          @for (group of navGroups; track group.title) {
            <div class="nav-group">
              <p class="group-title">{{ group.title }}</p>
              <div class="group-items">
                @for (item of group.items; track item.path) {
                  <a
                    [routerLink]="item.path"
                    routerLinkActive="active"
                    [routerLinkActiveOptions]="{ exact: item.exact }"
                    [attr.aria-current]="ariaCurrent(item)"
                    (click)="closeDrawer()"
                  >
                    <span class="nav-icon" aria-hidden="true">
                      @switch (item.icon) {
                        @case ('dashboard') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>
                        }
                        @case ('simulator') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                        }
                        @case ('loss') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>
                        }
                        @case ('forecast') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>
                        }
                        @case ('upload') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                        }
                        @case ('datasets') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>
                        }
                        @case ('models') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                        }
                        @case ('settings') {
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                        }
                      }
                    </span>
                    <span class="nav-label">{{ item.label }}</span>
                  </a>
                }
              </div>
            </div>
          }
        </nav>

        <div class="sidebar-footer">
          <div class="api-pill" [class.online]="apiOnline() === true" [class.offline]="apiOnline() === false">
            <span class="dot"></span>
            <span>{{ apiOnline() === true ? 'ML API Online' : apiOnline() === false ? 'API Offline' : 'Checking API…' }}</span>
          </div>
          <button class="logout" type="button" (click)="logout()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            <span>Log out</span>
          </button>
        </div>
      </aside>

      <div class="body-col">
        <header class="topbar">
          <div class="top-left">
            <button #menuTrigger class="menu-button" type="button" (click)="toggleDrawer()" [attr.aria-expanded]="drawerOpen()" aria-controls="app-navigation" aria-label="Toggle navigation menu">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
              <span>Menu</span>
            </button>
            <a class="mobile-brand" routerLink="/dashboard">
              <img src="/logo.svg" alt="" />
              <strong>SolarX</strong>
            </a>
            @if (workspace.workspace(); as current) {
              <div class="workspace-pill">
                <span class="ws-tag">WORKSPACE</span>
                <strong>{{ current.name }}</strong>
              </div>
            }
          </div>

          <div class="top-right">
            <a class="quick-upload sx-btn sx-btn-primary" routerLink="/upload">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <span>Upload CSV</span>
            </a>
            <a class="user-chip" routerLink="/settings">
              <span class="avatar">{{ userInitials() }}</span>
              <span class="user-name">{{ auth.user()?.displayName || 'Account' }}</span>
            </a>
          </div>
        </header>

        <main id="app-main" class="main" tabindex="-1" [attr.inert]="isMobile() && drawerOpen() ? '' : null">
          <div class="content"><router-outlet /></div>
        </main>
      </div>
    </div>
  `,
  styles: [`
    :host{display:block;min-height:100vh}
    .skip-link{position:fixed;z-index:60;top:8px;left:8px;transform:translateY(-160%);padding:10px 16px;background:#0F172A;color:#F8FAFC;border:2px solid #F59E0B;border-radius:10px;text-decoration:none;font-weight:600}
    .skip-link:focus{transform:translateY(0)}
    .shell{display:flex;min-height:100vh}
    .sidebar{position:sticky;top:0;height:100vh;width:264px;flex:0 0 264px;display:flex;flex-direction:column;background:linear-gradient(180deg,#0F172A 0%,#111C33 100%);color:#F8FAFC;border-right:1px solid rgba(148,163,184,.14);overflow-y:auto;overscroll-behavior:contain;z-index:30}
    .sidebar-brand{padding:20px 20px 16px;border-bottom:1px solid rgba(148,163,184,.12)}
    .brand{display:flex;align-items:center;gap:12px;color:#FFFFFF;text-decoration:none;min-height:44px}
    .brand img{width:36px;height:36px;border-radius:10px;box-shadow:0 4px 14px rgba(245,158,11,.35)}
    .brand strong{display:block;font-family:var(--sx-font-display);font-size:20px;font-weight:800;line-height:1.1;letter-spacing:-.02em}
    .brand span{display:block;font-size:11px;font-weight:500;color:#94A3B8;margin-top:2px}
    .sidebar-nav{flex:1;padding:18px 14px;display:flex;flex-direction:column;gap:20px}
    .nav-group{display:flex;flex-direction:column;gap:6px}
    .group-title{margin:0 0 2px 10px;font-size:10.5px;font-weight:700;letter-spacing:.08em;color:#64748B;text-transform:uppercase}
    .group-items{display:flex;flex-direction:column;gap:4px}
    .group-items a{position:relative;min-height:42px;display:flex;align-items:center;gap:11px;padding:0 12px;border-radius:10px;color:#CBD5E1;font-size:13.5px;font-weight:500;text-decoration:none}
    .group-items a:hover{background:rgba(255,255,255,.06);color:#FFFFFF}
    .group-items a.active{background:linear-gradient(90deg,rgba(245,158,11,.20),rgba(234,88,12,.08));color:#FFFFFF;font-weight:600;box-shadow:inset 0 0 0 1px rgba(245,158,11,.28)}
    .group-items a.active::before{content:'';position:absolute;left:0;top:8px;bottom:8px;width:3.5px;border-radius:0 4px 4px 0;background:linear-gradient(180deg,#FDE047,#F59E0B)}
    .group-items a.active .nav-icon{color:#FBBF24}
    .nav-icon{width:18px;height:18px;display:inline-flex;align-items:center;justify-content:center;color:#94A3B8;flex:none}
    .nav-icon svg{width:18px;height:18px}
    .sidebar-footer{padding:14px;border-top:1px solid rgba(148,163,184,.12);display:flex;flex-direction:column;gap:10px}
    .api-pill{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:10px;background:rgba(255,255,255,.04);border:1px solid rgba(148,163,184,.12);font-size:12px;font-weight:600;color:#94A3B8}
    .api-pill .dot{width:8px;height:8px;border-radius:50%;background:#94A3B8;flex:none}
    .api-pill.online{color:#A7F3D0;background:rgba(16,185,129,.10);border-color:rgba(16,185,129,.25)}
    .api-pill.online .dot{background:#10B981;box-shadow:0 0 0 3px rgba(16,185,129,.25)}
    .api-pill.offline{color:#FECACA;background:rgba(239,68,68,.12);border-color:rgba(239,68,68,.28)}
    .api-pill.offline .dot{background:#EF4444}
    .logout{width:100%;min-height:42px;display:flex;align-items:center;gap:10px;padding:0 12px;border:1px solid rgba(248,113,113,.22);border-radius:10px;background:rgba(239,68,68,.08);color:#FCA5A5;font-size:13px;font-weight:600;cursor:pointer}
    .logout svg{width:16px;height:16px}
    .logout:hover{background:rgba(239,68,68,.18);color:#FFFFFF;border-color:rgba(248,113,113,.4)}
    .body-col{flex:1;min-width:0;display:flex;flex-direction:column}
    .topbar{position:sticky;top:0;z-index:20;height:68px;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 28px;background:rgba(255,255,255,.86);backdrop-filter:blur(12px);border-bottom:1px solid #E2E8F0}
    .top-left,.top-right{display:flex;align-items:center;gap:14px}
    .menu-button{display:none;align-items:center;gap:8px;min-height:40px;padding:0 12px;border:1px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:13px;font-weight:600;cursor:pointer}
    .mobile-brand{display:none;align-items:center;gap:8px;color:#0F172A;text-decoration:none;font-family:var(--sx-font-display);font-size:18px;font-weight:800}
    .mobile-brand img{width:28px;height:28px;border-radius:8px}
    .workspace-pill{display:inline-flex;align-items:center;gap:10px;padding:6px 14px;border-radius:999px;background:#F8FAFC;border:1px solid #E2E8F0}
    .ws-tag{font-size:10px;font-weight:700;letter-spacing:.07em;color:#D97706;background:#FFFBEB;padding:3px 8px;border-radius:999px;border:1px solid #FDE68A}
    .workspace-pill strong{font-size:12.5px;font-weight:700;color:#0F172A}
    .quick-upload{min-height:38px;padding:0 14px;font-size:12.5px}
    .user-chip{display:inline-flex;align-items:center;gap:9px;min-height:40px;padding:4px 12px 4px 5px;border-radius:999px;border:1px solid #E2E8F0;background:#FFFFFF;color:#0F172A;font-size:13px;font-weight:600;text-decoration:none}
    .user-chip:hover{border-color:#CBD5E1;background:#F8FAFC}
    .avatar{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#0F172A,#334155);color:#FDE047;font-size:11.5px;font-weight:700}
    .main{flex:1;min-width:0;padding:28px 32px 40px}
    .content{max-width:1220px;margin:0 auto}
    .overlay{display:none}
    @media(max-width:1023px){
      .topbar{padding:0 20px}
      .menu-button,.mobile-brand{display:inline-flex}
      .sidebar{position:fixed;inset:0 auto 0 0;width:276px;transform:translateX(-100%);transition:transform .2s ease}
      .sidebar.open{transform:translateX(0)}
      .overlay{position:fixed;z-index:25;inset:0;background:rgba(15,23,42,.48);backdrop-filter:blur(2px)}
      .overlay.visible{display:block}
      .main{padding:24px 20px}
    }
    @media(max-width:767px){
      .topbar{padding:0 14px}
      .workspace-pill,.quick-upload,.user-name{display:none}
      .user-chip{padding:4px}
      .main{padding:20px 14px}
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent implements OnInit, OnDestroy {
  protected readonly auth = inject(AuthStore);
  protected readonly workspace = inject(WorkspacesService);
  private readonly api = inject(ApiClient);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly drawerOpen = signal(false);
  protected readonly apiOnline = signal<boolean | null>(null);
  protected readonly isMobile = () => window.matchMedia('(max-width: 1023px)').matches;
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private returnFocus = false;
  private previousScrollStyles: { bodyOverflow: string; documentOverflow: string } | null = null;

  protected readonly navGroups: NavGroup[] = [
    {
      title: 'Overview',
      items: [
        { path: '/dashboard', label: 'Dashboard', exact: true, icon: 'dashboard' },
      ],
    },
    {
      title: 'ML Core Engine',
      items: [
        { path: '/predictions', label: 'Power Simulator', exact: true, icon: 'simulator' },
        { path: '/loss-assessment', label: 'Loss & Fleet Audit', exact: true, icon: 'loss' },
        { path: '/forecast', label: '7-Day Forecast', exact: true, icon: 'forecast' },
      ],
    },
    {
      title: 'Data & Models',
      items: [
        { path: '/upload', label: 'Upload Dataset', exact: true, icon: 'upload' },
        { path: '/datasets', label: 'Datasets', exact: false, icon: 'datasets' },
        { path: '/models', label: 'Model Evaluation', exact: true, icon: 'models' },
      ],
    },
    {
      title: 'Workspace',
      items: [
        { path: '/settings', label: 'Settings', exact: true, icon: 'settings' },
      ],
    },
  ];

  protected userInitials(): string {
    const name = this.auth.user()?.displayName?.trim() || 'SX';
    const parts = name.split(/\s+/);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')).toUpperCase() || 'SX';
  }

  protected ariaCurrent(item: { path: string }): 'page' | 'location' | null {
    const url = this.router.url.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
    if (url === item.path) return 'page';
    if (item.path === '/datasets' && url.startsWith('/datasets/')) return 'location';
    return null;
  }

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .pipe(takeUntilDestroyed()).subscribe(() => this.closeDrawer(false));
  }

  ngOnInit(): void {
    void this.checkApi();
  }

  private async checkApi(): Promise<void> {
    try {
      await firstValueFrom(this.api.get<unknown>('/health'));
      this.apiOnline.set(true);
    } catch {
      this.apiOnline.set(false);
    }
  }

  ngOnDestroy(): void { this.unlockPageScroll(); }

  toggleDrawer(): void { if (this.drawerOpen()) this.closeDrawer(); else this.openDrawer(); }
  private openDrawer(): void {
    this.returnFocus = true;
    this.lockPageScroll();
    this.drawerOpen.set(true);
    queueMicrotask(() => this.sidebar()?.nativeElement.querySelector<HTMLElement>('a,button')?.focus());
  }
  closeDrawer(restoreFocus = true): void {
    if (!this.drawerOpen()) return;
    this.drawerOpen.set(false);
    this.unlockPageScroll();
    if (this.returnFocus) { this.returnFocus = false; if (restoreFocus) queueMicrotask(() => this.menuTrigger()?.nativeElement.focus()); }
  }
  private lockPageScroll(): void {
    if (this.previousScrollStyles) return;
    this.previousScrollStyles = {
      bodyOverflow: document.body.style.overflow,
      documentOverflow: document.documentElement.style.overflow,
    };
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
  }
  private unlockPageScroll(): void {
    if (!this.previousScrollStyles) return;
    document.body.style.overflow = this.previousScrollStyles.bodyOverflow;
    document.documentElement.style.overflow = this.previousScrollStyles.documentOverflow;
    this.previousScrollStyles = null;
  }
  protected trapDrawerFocus(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const items = [...(this.sidebar()?.nativeElement.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)') ?? [])].filter(item => !item.hidden && item.getAttribute('aria-hidden') !== 'true');
    if (!items.length) { event.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    if (!this.sidebar()?.nativeElement.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
    else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  async logout(): Promise<void> {
    this.closeDrawer();
    await this.authService.logoutAndClear();
    await this.router.navigateByUrl('/login');
  }

  @HostListener('document:keydown.escape')
  onEscape(): void { if (this.isMobile() && this.drawerOpen()) this.closeDrawer(); }

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void { if (this.isMobile() && this.drawerOpen()) this.trapDrawerFocus(event); }
}
