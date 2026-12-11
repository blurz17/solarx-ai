import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AppComponent } from '../../app';
import { AppErrorHandler, GlobalErrorState } from './global-error-state';

describe('global error fallback', () => {
  it('captures an unhandled error and renders a dismissible inline alert', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [GlobalErrorState] });
    const fixture = TestBed.createComponent(AppComponent);
    const handler = TestBed.runInInjectionContext(() => new AppErrorHandler());
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    handler.handleError(new Error('private details'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Something went wrong');
    expect(fixture.nativeElement.textContent).not.toContain('private details');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    fixture.destroy(); TestBed.resetTestingModule(); vi.restoreAllMocks();
  });
});
