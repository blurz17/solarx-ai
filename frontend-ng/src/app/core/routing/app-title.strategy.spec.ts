import { provideRouter, Router, TitleStrategy } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { AppTitleStrategy } from './app-title.strategy';

describe('AppTitleStrategy', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('resolves explicit route titles and uses a consistent brand suffix', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), { provide: TitleStrategy, useClass: AppTitleStrategy }] });
    await TestBed.inject(Router).navigateByUrl('/login');
    expect(document.title).toBe('Login · SolarClean AI');
    await TestBed.inject(Router).navigateByUrl('/missing-route');
    expect(document.title).toBe('Page not found · SolarClean AI');
  });

  it('uses the brand title when a matched route has no title metadata', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'untitled', component: class {} }]), { provide: TitleStrategy, useClass: AppTitleStrategy }] });
    await TestBed.inject(Router).navigateByUrl('/untitled');
    expect(document.title).toBe('SolarClean AI');
  });
});
