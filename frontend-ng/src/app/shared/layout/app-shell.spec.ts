import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { routes } from '../../app.routes';
import { AppShellComponent } from './app-shell';

describe('AppShellComponent responsive drawer', () => {
  let fixture: ComponentFixture<AppShellComponent>;
  let width = 390;
  const events = new Subject<NavigationEnd>();
  const router = { url: '/dashboard', events, navigateByUrl: vi.fn(), navigate: vi.fn() };
  const matchMedia = window.matchMedia;

  afterEach(() => {
    fixture?.destroy(); TestBed.resetTestingModule();
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia });
  });

  function setup(viewportWidth = 390, currentUrl = '/dashboard') {
    width = viewportWidth;
    router.url = currentUrl;
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: (query: string) => ({ matches: query.includes('1023px') && width <= 1023, media: query, onchange: null, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn(), dispatchEvent: vi.fn() }) });
    TestBed.configureTestingModule({ imports: [AppShellComponent], providers: [
      { provide: Router, useValue: router }, { provide: ActivatedRoute, useValue: {} }, { provide: AuthStore, useValue: { user: () => ({ displayName: 'Mai' }) } },
      { provide: AuthService, useValue: { logoutAndClear: vi.fn() } }, { provide: WorkspacesService, useValue: { workspace: () => ({ name: 'Demo' }) } },
    ] });
    fixture = TestBed.createComponent(AppShellComponent); fixture.detectChanges();
    (fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement).style.display = 'block';
    fixture.nativeElement.querySelectorAll('nav a').forEach((link: HTMLAnchorElement, index: number) => link.href = `/route-${index}`);
  }

  it('starts closed and inert on mobile; opens into modal navigation, contains Tab and Escape restores trigger focus', async () => {
    document.body.style.overflow = 'clip';
    document.documentElement.style.overflow = 'auto';
    setup();
    const trigger = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
    const sidebar = fixture.nativeElement.querySelector('#app-navigation') as HTMLElement;
    expect(sidebar.getAttribute('inert')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#app-main').getAttribute('inert')).toBeNull();
    trigger.click(); fixture.detectChanges(); await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(sidebar.getAttribute('aria-modal')).toBe('true');
    expect(sidebar.getAttribute('inert')).toBeNull();
    expect(fixture.nativeElement.querySelector('#app-main').hasAttribute('inert')).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');

    const links = [...sidebar.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)')];
    expect(links.length).toBeGreaterThan(0);
    expect(document.activeElement).toBe(links[0]);
    links[0].focus();
    expect(sidebar.contains(document.activeElement)).toBe(true);
    links.at(-1)?.focus();
    const forward = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); sidebar.dispatchEvent(forward);
    expect(forward.defaultPrevented).toBe(true); expect(document.activeElement).toBe(links[0]);
    links[0].focus();
    const backwards = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }); sidebar.dispatchEvent(backwards);
    expect(backwards.defaultPrevented).toBe(true); expect(document.activeElement).toBe(links.at(-1));

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); fixture.detectChanges(); await fixture.whenStable();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar.getAttribute('inert')).not.toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe('clip');
    expect(document.documentElement.style.overflow).toBe('auto');
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  });

  it('closes on route navigation without stealing focus from the destination', () => {
    setup();
    const trigger = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
    trigger.click(); fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
    const destination = document.createElement('button'); document.body.append(destination); destination.focus();
    events.next(new NavigationEnd(1, '/upload', '/upload')); fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.body.style.overflow).toBe('');
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.activeElement).toBe(destination);
    destination.remove();
  });

  it('shows every primary workspace destination on desktop and in the opened mobile drawer', () => {
    const expected = [
      ['/dashboard', 'Dashboard'],
      ['/upload', 'Upload dataset'],
      ['/datasets', 'Datasets'],
      ['/models', 'Model evaluation'],
      ['/cleaning', 'Cleaning recommendations'],
      ['/predictions', 'Predictions'],
      ['/loss-assessment', 'Loss assessment'],
      ['/forecast', 'Forecast'],
      ['/settings', 'Settings'],
    ] as const;
    const workspaceRoutes = routes.find(route => route.component === AppShellComponent)?.children ?? [];
    const registeredPaths = new Set(workspaceRoutes.map(route => `/${route.path}`));

    setup(1440);
    const desktopLinks = [...fixture.nativeElement.querySelectorAll('#app-navigation nav a')] as HTMLAnchorElement[];
    const topbar = fixture.nativeElement.querySelector('.topbar') as HTMLElement;
    const desktopSidebar = fixture.nativeElement.querySelector('#app-navigation') as HTMLElement;
    const configuredItems = (fixture.componentInstance as unknown as { navItems: readonly { path: string; label: string }[] }).navItems;
    expect(getComputedStyle(topbar).position).toBe('sticky');
    expect(getComputedStyle(desktopSidebar).position).toBe('sticky');
    expect(desktopLinks.map(link => link.textContent?.trim())).toEqual(expected.map(([, label]) => label));
    expect(configuredItems.map(item => [item.path, item.label])).toEqual(expected);
    expect(expected.every(([path]) => registeredPaths.has(path))).toBe(true);
    expect(fixture.nativeElement.querySelector('#app-navigation').getAttribute('aria-hidden')).toBeNull();
    fixture.destroy();
    TestBed.resetTestingModule();

    for (const viewportWidth of [834, 390]) {
      setup(viewportWidth, '/datasets/example/audit');
      const sidebar = fixture.nativeElement.querySelector('#app-navigation') as HTMLElement;
      const trigger = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
      expect(sidebar.getAttribute('aria-hidden')).toBe('true');
      expect(sidebar.hasAttribute('inert')).toBe(true);
      trigger.click();
      fixture.detectChanges();
      const drawerLinks = [...sidebar.querySelectorAll('nav a')] as HTMLAnchorElement[];
      expect(drawerLinks.map(link => link.textContent?.trim())).toEqual(expected.map(([, label]) => label));
      expect(sidebar.getAttribute('aria-hidden')).toBeNull();
      expect(drawerLinks.find(link => link.textContent?.trim() === 'Datasets')?.getAttribute('aria-current')).toBe('location');
      fixture.destroy();
      TestBed.resetTestingModule();
    }
  });
});
