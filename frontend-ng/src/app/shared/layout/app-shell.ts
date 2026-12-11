import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, OnDestroy, signal, viewChild } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'sc-app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <a class="skip-link" href="#app-main">Skip to main content</a>
    <header class="topbar">
      <a class="brand" routerLink="/dashboard" aria-label="SolarClean AI home"><img src="/logo.svg" alt="" /><strong>SolarClean AI</strong></a>
      <div class="right">
        @if (workspace.workspace(); as current) { <div class="workspace"><span>WORKSPACE</span><strong>{{ current.name.toUpperCase() }}</strong></div> }
        <a class="user" routerLink="/settings">{{ auth.user()?.displayName }} <span>· Settings</span></a>
      <button #menuTrigger class="menu-button" type="button" (click)="toggleDrawer()" [attr.aria-expanded]="drawerOpen()" aria-controls="app-navigation">☰ Menu</button>
      </div>
    </header>
    <div class="layout">
      <div class="overlay" [class.visible]="drawerOpen()" aria-hidden="true"></div>
      <aside #sidebar id="app-navigation" class="sidebar" [class.open]="drawerOpen()" [attr.inert]="isMobile() && !drawerOpen() ? '' : null" [attr.aria-hidden]="isMobile() && !drawerOpen() ? 'true' : null" [attr.role]="isMobile() ? 'dialog' : null" [attr.aria-modal]="isMobile() && drawerOpen() ? 'true' : null" aria-label="Main navigation" tabindex="-1" (keydown)="trapDrawerFocus($event)">
        <p class="eyebrow">MONITOR &amp; MANAGE</p>
      <nav aria-label="Monitor and manage">
          @for (item of navItems; track item.path) { <a [routerLink]="item.path" routerLinkActive="active" [routerLinkActiveOptions]="{exact:item.exact}" [attr.aria-current]="ariaCurrent(item)" (click)="closeDrawer()">{{ item.label }}</a> }
        </nav>
        <button class="logout" type="button" (click)="logout()">← Log out</button>
      </aside>
      <main id="app-main" class="main" tabindex="-1" [attr.inert]="isMobile() && drawerOpen() ? '' : null"><div class="content"><router-outlet /></div></main>
    </div>`,
  styles: [`
    :host{display:block;min-height:100vh;background:var(--sc-bg-app)}
    .skip-link{position:fixed;z-index:50;top:8px;left:8px;transform:translateY(-150%);padding:12px 16px;background:var(--sc-bg-surface);color:var(--sc-green-900);border:2px solid var(--sc-green-500);border-radius:8px}
    .skip-link:focus{transform:translateY(0)}
    .topbar{position:sticky;top:0;z-index:30;height:72px;display:flex;align-items:center;justify-content:space-between;padding:0 32px;background:var(--sc-bg-surface);border-bottom:1px solid var(--sc-input-border)}
    .brand{display:flex;align-items:center;gap:10px;color:var(--sc-green-900);text-decoration:none}
    .brand img{width:32px;height:32px}
    .brand strong{font-size:18px;font-weight:600}
    .right{display:flex;align-items:center;gap:28px}
    .workspace{display:grid;gap:2px}
    .workspace span,.eyebrow{font-size:10px;font-weight:600;letter-spacing:.04em;color:var(--sc-text-secondary)}
    .workspace strong{font-size:11px;font-weight:500;color:var(--sc-green-900)}
    .user{color:var(--sc-green-900);font-size:13px;font-weight:500;text-decoration:none}
    .user span{color:var(--sc-text-secondary)}
    .menu-button{display:none;min-height:44px;border:0;background:transparent;color:var(--sc-green-900);font:500 13px Inter,sans-serif}
    .layout{min-height:calc(100vh - 72px);display:flex}
    .sidebar{position:sticky;top:72px;align-self:flex-start;width:232px;height:calc(100vh - 72px);max-height:calc(100vh - 72px);flex:0 0 232px;display:flex;flex-direction:column;overflow-y:auto;overscroll-behavior:contain;padding:28px 16px 20px;background:var(--sc-bg-surface);border-right:1px solid var(--sc-input-border)}
    .eyebrow{margin:0 0 18px 8px}
    nav{display:grid;gap:8px}
    nav a,.logout{min-height:48px;display:flex;align-items:center;padding:0 12px;border-radius:8px;color:var(--sc-green-900);font:500 13px Inter,sans-serif;text-decoration:none}
    nav a.active{background:var(--sc-nav-active)}
    nav a:hover,.logout:hover{background:var(--sc-nav-active)}
    .logout{width:100%;margin-top:auto;border:0;background:transparent;text-align:left;cursor:pointer}
    .main{flex:1;min-width:0;padding:32px}
    .content{max-width:1144px;margin:0 auto}
    .overlay{display:none}
    @media(max-width:1023px){
      .topbar{padding:0 24px}
      .right{gap:16px}
      .menu-button{display:block}
      .sidebar{position:fixed;z-index:20;inset:72px auto 0 0;height:auto;max-height:none;width:280px;overflow-y:auto;transform:translateX(-100%);transition:transform .18s ease}
      .sidebar.open{transform:translateX(0)}
      .overlay{position:fixed;z-index:19;inset:72px 0 0;border:0;background:rgb(23 63 53 / 24%)}
      .overlay.visible{display:block}
      .main{padding:28px 24px}
    }
    @media(max-width:767px){
      .topbar{padding:0 16px}
      .right{gap:12px}
      .workspace,.user{display:none}
      .main{padding:24px 16px}
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppShellComponent implements OnDestroy {
  protected readonly auth = inject(AuthStore);
  protected readonly workspace = inject(WorkspacesService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  protected readonly drawerOpen = signal(false);
  protected readonly isMobile = () => window.matchMedia('(max-width: 1023px)').matches;
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  private readonly sidebar = viewChild<ElementRef<HTMLElement>>('sidebar');
  private returnFocus = false;
  private previousScrollStyles: { bodyOverflow: string; documentOverflow: string } | null = null;
  protected readonly navItems = [
    { path: '/dashboard', label: 'Dashboard', exact: true },
    { path: '/upload', label: 'Upload dataset', exact: true },
    { path: '/datasets', label: 'Datasets', exact: false },
    { path: '/models', label: 'Model evaluation', exact: true },
    { path: '/cleaning', label: 'Cleaning recommendations', exact: false },
    { path: '/predictions', label: 'Predictions', exact: true },
    { path: '/loss-assessment', label: 'Loss assessment', exact: true },
    { path: '/forecast', label: 'Forecast', exact: true },
    { path: '/settings', label: 'Settings', exact: true },
  ];

  protected ariaCurrent(item: { path: string }): 'page' | 'location' | null {
    const url = this.router.url.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
    if (url === item.path) return 'page';
    if ((item.path === '/cleaning' || item.path === '/datasets') && url.startsWith(`${item.path}/`)) return 'location';
    return null;
  }

  constructor() {
    this.router.events.pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .pipe(takeUntilDestroyed()).subscribe(() => this.closeDrawer(false));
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
