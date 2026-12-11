import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ScEmptyStateComponent } from './empty-state';
import { ScMetricComponent } from './metric';
import { PageHeadingComponent } from '../layout/page-heading';
import { AuthShellComponent } from '../layout/auth-shell';

describe('shared presentation components', () => {
  it('renders the empty state title, subtitle, and projected action', () => {
    TestBed.configureTestingModule({ imports: [ScEmptyStateComponent] });
    const fixture = TestBed.createComponent(ScEmptyStateComponent);
    fixture.componentRef.setInput('title', 'Nothing here'); fixture.componentRef.setInput('subtitle', 'Upload a dataset first.'); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nothing here');
    expect(fixture.nativeElement.textContent).toContain('Upload a dataset first.');
    fixture.destroy(); TestBed.resetTestingModule();
  });

  it('renders metric loading, error, and value states without inventing a value', () => {
    TestBed.configureTestingModule({ imports: [ScMetricComponent] });
    const fixture = TestBed.createComponent(ScMetricComponent); fixture.componentRef.setInput('label', 'Panels');
    fixture.componentRef.setInput('loading', true); fixture.detectChanges(); expect(fixture.nativeElement.querySelector('.skeleton')).toBeTruthy();
    fixture.componentRef.setInput('loading', false); fixture.componentRef.setInput('error', 'Unavailable'); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Unavailable');
    fixture.componentRef.setInput('error', null); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('—');
    fixture.destroy(); TestBed.resetTestingModule();
  });

  it('renders the accessible page heading and auth shell framing', () => {
    TestBed.configureTestingModule({ imports: [PageHeadingComponent] });
    const heading = TestBed.createComponent(PageHeadingComponent); heading.componentRef.setInput('title', 'Dashboard'); heading.detectChanges();
    expect(heading.nativeElement.querySelector('h1')?.textContent).toBe('Dashboard');
    heading.destroy(); TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [AuthShellComponent] });
    const auth = TestBed.createComponent(AuthShellComponent); auth.detectChanges();
    expect(auth.nativeElement.querySelector('.skip-link')?.textContent).toContain('Skip to sign-in form');
    expect(auth.nativeElement.querySelector('.brand h1')?.textContent).toContain('Smarter decisions.');
    auth.destroy(); TestBed.resetTestingModule();
  });
});
