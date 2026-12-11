import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { API_BASE_URL } from '../../core/http/api-config';
import { SettingsPage } from './settings-page';

const profile = { displayName: 'Mai Ebrahim', email: 'mai@example.test', timezone: 'Asia/Kolkata', locale: 'en-IN' };
const workspace = { id: 'ws-1', name: 'Solar workspace', isDemo: true, plan: 'Free', panelCount: 45, plantCount: 2, createdAt: '2026-01-02T00:00:00Z' };

function setup(workspaceValue: typeof workspace | null = workspace, workspaceError: { detail: string; code: string } | null = null) {
  const ws = {
    current: vi.fn(() => workspaceValue),
    loading: signal(false).asReadonly(),
    error: signal(workspaceError).asReadonly(),
    retry: vi.fn(),
  };
  TestBed.configureTestingModule({
    imports: [SettingsPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }, { provide: WorkspacesService, useValue: ws }],
  });
  const fixture = TestBed.createComponent(SettingsPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  http.expectOne('http://solarx.test/api/v2/settings/profile').flush(profile);
  fixture.detectChanges();
  return { fixture, http, ws };
}

describe('SettingsPage', () => {
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

  it('loads live profile and workspace fields, with DEMO only when isDemo is true', () => {
    const { fixture } = setup();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Profile information');
    expect((fixture.nativeElement.querySelector('#profile-name') as HTMLInputElement).value).toBe('Mai Ebrahim');
    expect((fixture.nativeElement.querySelector('#profile-email') as HTMLInputElement).value).toBe('mai@example.test');
    expect(text).toContain('Solar workspace');
    expect(text).toContain('45');
    expect(text).toContain('2');
    expect(text).toContain('Jan 2, 2026');
    expect(text).toContain('DEMO');
    expect(text).not.toContain('Notification preferences');
    expect(text).not.toContain('Preview save error');
    expect(text).not.toContain('Preview input validation');
    expect(text).not.toContain('D7');
    expect(text).not.toContain('D8');
  });

  it('keeps initial profile loading and load failures honest with retry', () => {
    TestBed.configureTestingModule({ imports: [SettingsPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }, { provide: WorkspacesService, useValue: { current: () => workspace, loading: signal(false), error: signal(null), retry: vi.fn() } }] });
    const fixture = TestBed.createComponent(SettingsPage); const http = TestBed.inject(HttpTestingController); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading profile');
    http.expectOne('http://solarx.test/api/v2/settings/profile').flush({ title: 'unavailable', status: 503, detail: 'Profile service unavailable.' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Could not load your profile.');
    expect(fixture.nativeElement.textContent).toContain('Profile service unavailable.');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    http.expectOne('http://solarx.test/api/v2/settings/profile').flush(profile);
  });

  it('disables profile controls while saving and only reports success after response, then dismisses at four seconds', () => {
    vi.useFakeTimers();
    const { fixture, http } = setup();
    const name = fixture.nativeElement.querySelector('#profile-name') as HTMLInputElement;
    name.value = 'Updated Name';
    const save = fixture.nativeElement.querySelector('button.primary') as HTMLButtonElement;
    save.click(); fixture.detectChanges();
    const request = http.expectOne('http://solarx.test/api/v2/settings/profile');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ displayName: 'Updated Name', email: profile.email, timezone: 'Asia/Kolkata', locale: 'en-IN' });
    expect((fixture.nativeElement.querySelector('#profile-name') as HTMLInputElement).disabled).toBe(true);
    expect(fixture.nativeElement.textContent).not.toContain('Changes saved.');
    request.flush({ ...profile, displayName: 'Updated Name' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Changes saved.');
    vi.advanceTimersByTime(3999); fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Changes saved.');
    vi.advanceTimersByTime(1); fixture.detectChanges(); expect(fixture.nativeElement.textContent).not.toContain('Changes saved.');
  });

  it('maps profile field errors and email_taken to their controls', () => {
    const { fixture, http } = setup();
    (fixture.nativeElement.querySelector('button.primary') as HTMLButtonElement).click();
    http.expectOne(item => item.method === 'PUT').flush({ title: 'validation_failed', status: 400, errors: { DisplayName: ['Name is required.'], email: ['Invalid email.'] } }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Name is required.');
    expect(fixture.nativeElement.textContent).toContain('Invalid email.');
    (fixture.nativeElement.querySelector('button.primary') as HTMLButtonElement).click();
    http.expectOne(item => item.method === 'PUT').flush({ title: 'email_taken', status: 409, detail: 'Email is already used.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('This email is already in use.');
    const email = fixture.nativeElement.querySelector('#profile-email') as HTMLInputElement;
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toBe('profile-email-error');
    expect(fixture.nativeElement.querySelector('#profile-email-error')?.textContent).toContain('This email is already in use.');
  });

  it.each([0, 503])('shows green-only retry copy for network/5xx profile errors (status %i)', status => {
    const { fixture, http } = setup();
    (fixture.nativeElement.querySelector('button.primary') as HTMLButtonElement).click();
    const request = http.expectOne(item => item.method === 'PUT');
    if (status === 0) request.error(new ProgressEvent('error'));
    else request.flush({ title: 'server_error', status, detail: 'Internal failure.' }, { status, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Could not save. Please try again.');
    expect(getComputedStyle(fixture.nativeElement.querySelector('[role="alert"]')).color).not.toMatch(/red|orange/i);
  });

  it('rejects password mismatch without a request and submits all-empty as an explicit no-op', () => {
    const { fixture, http } = setup();
    const next = fixture.nativeElement.querySelector('#new-password') as HTMLInputElement;
    const confirm = fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement;
    next.value = 'abc'; confirm.value = 'other';
    (fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement).form?.requestSubmit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Confirm password must match the new password.');
    expect(confirm.getAttribute('aria-invalid')).toBe('true');
    expect(confirm.getAttribute('aria-describedby')).toBe('confirm-password-mismatch');
    http.expectNone(item => item.url.endsWith('/auth/change-password'));
    next.value = ''; confirm.value = '';
    (fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement).form?.requestSubmit();
    const request = http.expectOne('http://solarx.test/api/v2/auth/change-password');
    expect(request.request.body).toEqual({ currentPassword: '', newPassword: '', confirmPassword: '' });
    request.flush(null, { status: 204, statusText: 'No Content' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No password change was made.');
    expect(fixture.nativeElement.textContent).not.toContain('Password updated.');
  });

  it('shows invalid current password copy and maps other real password field errors', () => {
    const { fixture, http } = setup();
    (fixture.nativeElement.querySelector('#current-password') as HTMLInputElement).value = 'bad';
    (fixture.nativeElement.querySelector('#new-password') as HTMLInputElement).value = 'valid';
    (fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement).value = 'valid';
    (fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement).form?.requestSubmit();
    http.expectOne(item => item.url.endsWith('/auth/change-password')).flush({ title: 'invalid_current_password', status: 400 }, { status: 400, statusText: 'Bad Request' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Your current password is incorrect.');
    const current = fixture.nativeElement.querySelector('#current-password') as HTMLInputElement;
    expect(current.getAttribute('aria-invalid')).toBe('true');
    expect(current.getAttribute('aria-describedby')).toContain('current-password-server-error');
    expect(fixture.nativeElement.querySelector(`#${current.getAttribute('aria-describedby')?.split(' ')[0]}`)).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#current-password-server-error')).toBeTruthy();
    (fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement).form?.requestSubmit();
    http.expectOne(item => item.url.endsWith('/auth/change-password')).flush({ title: 'validation_failed', status: 400, errors: { newPassword: ['Password policy failed.'] } }, { status: 400, statusText: 'Bad Request' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Password policy failed.');
  });

  it('clears password fields after successful 204 and provides accessible show/hide controls', () => {
    const { fixture, http } = setup();
    const current = fixture.nativeElement.querySelector('#current-password') as HTMLInputElement;
    const next = fixture.nativeElement.querySelector('#new-password') as HTMLInputElement;
    const confirm = fixture.nativeElement.querySelector('#confirm-password') as HTMLInputElement;
    current.value = 'old'; next.value = 'new'; confirm.value = 'new';
    expect(fixture.nativeElement.querySelector('[aria-label="Show current password"]')).toBeTruthy();
    (confirm.form as HTMLFormElement).requestSubmit();
    const request = http.expectOne(item => item.url.endsWith('/auth/change-password'));
    expect(current.value).toBe('old');
    request.flush(null, { status: 204, statusText: 'No Content' }); fixture.detectChanges();
    expect(current.value).toBe(''); expect(next.value).toBe(''); expect(confirm.value).toBe('');
    expect(fixture.nativeElement.textContent).toContain('Password updated.');
  });

  it('renders workspace unavailable state without inventing workspace values', () => {
    const { fixture, ws } = setup(null, { detail: 'Workspace request failed.', code: 'server_error' });
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Workspace details are unavailable.');
    expect(text).toContain('Workspace request failed.');
    expect(text).not.toContain('Solar workspace');
    expect(text).not.toContain('DEMO');
    (fixture.nativeElement.querySelector('.workspace button') as HTMLButtonElement).click();
    expect(ws.retry).toHaveBeenCalledOnce();
  });

  it('does not render a DEMO chip for a non-demo workspace', () => {
    const { fixture } = setup({ ...workspace, isDemo: false });
    expect(fixture.nativeElement.textContent).not.toContain('DEMO');
  });
});
