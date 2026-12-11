import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AuthStore } from '../core/auth/auth-store';
import { NotFoundPage } from './not-found-page';

describe('NotFoundPage', () => {
  it.each([false, true])('offers the correct destination for authenticated=%s', authenticated => {
    TestBed.configureTestingModule({ imports: [NotFoundPage], providers: [provideRouter([]), { provide: AuthStore, useValue: { isAuthenticated: () => authenticated } }] });
    const fixture = TestBed.createComponent(NotFoundPage); fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe(authenticated ? '/dashboard' : '/login');
    expect(fixture.nativeElement.textContent).toContain('Page not found');
    fixture.destroy(); TestBed.resetTestingModule();
  });
});
