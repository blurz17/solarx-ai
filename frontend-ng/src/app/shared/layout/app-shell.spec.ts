import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthService } from '../../core/auth/auth.service';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { AppShellComponent } from './app-shell';

describe('AppShellComponent responsive drawer', () => {
  let fixture: ComponentFixture<AppShellComponent>;
  let width = 390;
  const events = new Subject<NavigationEnd>();
  const router = { events, navigateByUrl: vi.fn(), navigate: vi.fn() };
  const matchMedia = window.matchMedia;

  afterEach(() => {
    fixture?.destroy(); TestBed.resetTestingModule();
    Object.defineProperty(window, 'matchMedia', { configurable: true, value: matchMedia });
  });

  function setup() {
    width = 390;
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
  });

  it('closes on route navigation without stealing focus from the destination', () => {
    setup();
    const trigger = fixture.nativeElement.querySelector('.menu-button') as HTMLButtonElement;
    trigger.click(); fixture.detectChanges();
    const destination = document.createElement('button'); document.body.append(destination); destination.focus();
    events.next(new NavigationEnd(1, '/upload', '/upload')); fixture.detectChanges();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(destination);
    destination.remove();
  });
});
