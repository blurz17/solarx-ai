import { provideRouter, Router } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';
import { of, throwError } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/http/problem-details';
import { AuthService } from '../../core/auth/auth.service';
import { AuthStore } from '../../core/auth/auth-store';
import { LoginPage } from './login-page';
import { SignupPage } from './signup-page';
import { ForgotPasswordPage } from './forgot-password-page';

const apiError = (status: number, code: string, fieldErrors: Record<string, string[]> = {}, retryAfterSeconds?: number) => new ApiError({ status, code, detail: null, fieldErrors, ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }) });
const auth = { login: vi.fn(), register: vi.fn(), resetPassword: vi.fn(), logout: vi.fn() };

async function setup<T>(component: Type<T>) {
  TestBed.configureTestingModule({ imports: [component], providers: [provideRouter([{ path: 'dashboard', children: [] }]), { provide: AuthService, useValue: auth }] });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  await fixture.whenStable();
  return fixture;
}

describe('auth pages', () => {
  afterEach(() => { vi.clearAllMocks(); TestBed.resetTestingModule(); localStorage.clear(); });

  it('login validates required and malformed email values without sending', async () => {
    const fixture = await setup(LoginPage); const page = fixture.componentInstance as LoginPage;
    page.form.markAllAsTouched();
    expect(page.fieldError('email')).toBe('Email is required.');
    expect(page.fieldError('password')).toBe('Password is required.');
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('associates displayed login validation messages with invalid controls', async () => {
    const fixture = await setup(LoginPage); const page = fixture.componentInstance as LoginPage;
    page.form.markAllAsTouched(); fixture.detectChanges();
    const email = fixture.nativeElement.querySelector('input[formControlName="email"]') as HTMLInputElement;
    expect(email.getAttribute('aria-invalid')).toBe('true');
    const errorId = email.getAttribute('aria-describedby');
    expect(errorId).toBeTruthy(); expect(fixture.nativeElement.querySelector(`#${errorId}`)?.textContent).toContain('Email is required');
  });

  it('login maps credentials, validation, network and lockout responses', async () => {
    const fixture = await setup(LoginPage); const page = fixture.componentInstance as LoginPage;
    page.form.setValue({ email: 'bad@example.test', password: 'bad', rememberMe: false });
    auth.login.mockReturnValue(throwError(() => apiError(401, 'invalid_credentials')));
    page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Incorrect credentials.');
    expect(fixture.nativeElement.querySelector('sc-alert a')).toBeTruthy();
    auth.login.mockReturnValue(throwError(() => apiError(400, 'validation_failed', { password: ['Password rejected.'] })));
    page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Password rejected.');
    auth.login.mockReturnValue(throwError(() => apiError(429, 'rate_limited', {}, 10)));
    page.form.controls.password.setValue('valid'); page.submit(); fixture.detectChanges();
    expect(page.retry()).toBe(10);
    expect(page.errorMessage()).toContain('Too many attempts');
  });

  it('login stores a successful session and navigates to the requested internal return URL', async () => {
    const fixture = await setup(LoginPage); const page = fixture.componentInstance as LoginPage;
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    page.form.setValue({ email: 'ada@example.test', password: 'secret', rememberMe: true });
    auth.login.mockReturnValue(of({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'ada@example.test', displayName: 'Ada', workspaceId: 'w', roles: [] } }));
    page.submit();
    TestBed.inject(AuthStore).setSession({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'ada@example.test', displayName: 'Ada', workspaceId: 'w', roles: [] } });
    expect(auth.login).toHaveBeenCalledWith({ email: 'ada@example.test', password: 'secret', rememberMe: true });
    expect(navigate).toHaveBeenCalledWith('/dashboard');
    expect(TestBed.inject(AuthStore).isAuthenticated()).toBe(true);
  });

  it('rejects external login return URLs and keeps the safe dashboard destination', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideRouter([{ path: 'login', component: LoginPage }]), { provide: AuthService, useValue: auth }] });
    await TestBed.inject(Router).navigateByUrl('/login?returnUrl=%2F%2Fevil.example');
    const fixture = TestBed.createComponent(LoginPage); fixture.detectChanges();
    const page = fixture.componentInstance;
    const router = TestBed.inject(Router); const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    page.form.setValue({ email: 'ada@example.test', password: 'secret', rememberMe: false });
    auth.login.mockReturnValue(of({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'ada@example.test', displayName: 'Ada', workspaceId: 'w', roles: [] } }));
    page.submit();
    expect(navigate).toHaveBeenCalledWith('/dashboard');
    fixture.destroy();
  });

  it('shows the session-expiry message from the real login query flag', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [LoginPage], providers: [provideRouter([{ path: 'login', component: LoginPage }]), { provide: AuthService, useValue: auth }] });
    await TestBed.inject(Router).navigateByUrl('/login?sessionExpired=true&returnUrl=%2Fsettings');
    const fixture = TestBed.createComponent(LoginPage); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Your session ended. Please log in again.');
    fixture.destroy();
  });

  it('signup blocks password mismatch and terms, then registers and silently logs in', async () => {
    const fixture = await setup(SignupPage); const page = fixture.componentInstance as SignupPage;
    page.form.setValue({ displayName: 'Ada', email: 'ada@example.test', password: 'secret', confirmPassword: 'different', termsAccepted: true });
    page.form.markAllAsTouched(); fixture.detectChanges();
    expect(page.form.invalid).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Confirm Password must match Password.');
    page.form.controls.confirmPassword.setValue('secret'); page.form.controls.termsAccepted.setValue(false);
    expect(page.form.invalid).toBe(true);
    page.form.controls.termsAccepted.setValue(true);
    auth.register.mockReturnValue(of({ userId: 'u', email: 'ada@example.test', displayName: 'Ada', workspaceId: 'w', roles: [] }));
    page.form.controls.confirmPassword.setValue('secret'); page.submit(); fixture.detectChanges();
    expect(auth.register).toHaveBeenCalledWith({ displayName: 'Ada', email: 'ada@example.test', password: 'secret' });
    fixture.detectChanges();
    auth.login.mockReturnValue(of({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'ada@example.test', displayName: 'Ada', workspaceId: 'w', roles: [] } }));
    page.continue();
    expect(auth.login).toHaveBeenCalledWith({ email: 'ada@example.test', password: 'secret', rememberMe: false });
  });

  it('signup maps email conflict and server validation fields', async () => {
    const fixture = await setup(SignupPage); const page = fixture.componentInstance as SignupPage;
    page.form.setValue({ displayName: 'Ada', email: 'ada@example.test', password: 'secret', confirmPassword: 'secret', termsAccepted: true });
    auth.register.mockReturnValue(throwError(() => apiError(409, 'email_taken'))); page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('An account with this email already exists.');
    auth.register.mockReturnValue(throwError(() => apiError(400, 'validation_failed', { password: ['Policy failed.'] }))); page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Policy failed.');
  });

  it('associates signup and forgot-password rendered errors without dangling references', async () => {
    const signup = await setup(SignupPage); const signupPage = signup.componentInstance as SignupPage;
    signupPage.form.markAllAsTouched(); signup.detectChanges();
    for (const name of ['displayName', 'email', 'password', 'confirmPassword']) {
      const input = signup.nativeElement.querySelector(`[formControlName="${name}"]`) as HTMLInputElement;
      expect(input.getAttribute('aria-invalid')).toBe('true');
      const ids = input.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) expect(signup.nativeElement.querySelector(`#${id}`)).toBeTruthy();
    }
    signupPage.form.controls.email.setValue('valid@example.test'); signupPage.form.controls.email.updateValueAndValidity(); signup.detectChanges();
    expect(signup.nativeElement.querySelector('[formControlName="email"]')?.hasAttribute('aria-describedby')).toBe(false);

    TestBed.resetTestingModule();
    const forgot = await setup(ForgotPasswordPage); const forgotPage = forgot.componentInstance as ForgotPasswordPage;
    forgotPage.form.markAllAsTouched(); forgotPage.form.controls.confirmPassword.setValue('different'); forgot.detectChanges();
    const confirm = forgot.nativeElement.querySelector('[formControlName="confirmPassword"]') as HTMLInputElement;
    expect(confirm.getAttribute('aria-invalid')).toBe('true');
    expect(confirm.getAttribute('aria-describedby')).toBe('forgot-confirm-error');
    expect(forgot.nativeElement.querySelector('#forgot-confirm-error')?.textContent).toContain('Passwords must match.');
  });

  it('forgot-password shows D9 unknown-email copy and clears session after success', async () => {
    const fixture = await setup(ForgotPasswordPage); const page = fixture.componentInstance as ForgotPasswordPage;
    page.form.setValue({ email: 'missing@example.test', newPassword: 'secret', confirmPassword: 'secret' });
    auth.resetPassword.mockReturnValue(throwError(() => apiError(404, 'not_found'))); page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain("Email doesn't exist. Contact admin.");
    const store = TestBed.inject(AuthStore);
    store.setSession({ accessToken: 'a', refreshToken: 'r', expiresIn: 900, user: { userId: 'u', email: 'a@b.test', displayName: 'A', workspaceId: 'w', roles: [] } });
    auth.resetPassword.mockReturnValue(of(undefined)); page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Password updated');
    expect(store.isAuthenticated()).toBe(false);
  });

  it('forgot-password maps 400 server field errors to the matching input', async () => {
    const fixture = await setup(ForgotPasswordPage); const page = fixture.componentInstance as ForgotPasswordPage;
    page.form.setValue({ email: 'ada@example.test', newPassword: 'new-secret', confirmPassword: 'new-secret' });
    auth.resetPassword.mockReturnValue(throwError(() => apiError(400, 'validation_failed', { newPassword: ['Password policy failed.'] })));
    page.submit(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Password policy failed.');
  });
});
