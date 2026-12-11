import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiError } from '../../core/http/problem-details';
import { AuthService } from '../../core/auth/auth.service';
import { ScAlertComponent, ScButtonComponent } from '../../shared/ui/auth-controls';

@Component({ selector: 'sc-login-page', standalone: true, imports: [ReactiveFormsModule, RouterLink, ScButtonComponent, ScAlertComponent], templateUrl: './login-page.html', styleUrl: './auth-page.scss', changeDetection: ChangeDetectionStrategy.OnPush })
export class LoginPage {
  private readonly auth = inject(AuthService); private readonly router = inject(Router); private readonly route = inject(ActivatedRoute);
  readonly pending = signal(false); readonly errorMessage = signal(''); readonly errorSub = signal(''); readonly retry = signal(0); readonly showPassword = signal(false);
  readonly form = new FormGroup({ email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }), password: new FormControl('', { nonNullable: true, validators: [Validators.required] }), rememberMe: new FormControl(false, { nonNullable: true }) });
  constructor() {
    const email = this.route.snapshot.queryParamMap.get('email'); if (email) this.form.controls.email.setValue(email);
    if (this.route.snapshot.queryParamMap.get('sessionExpired') === 'true') this.errorMessage.set('Your session ended. Please log in again.');
  }
  submit(): void {
    this.errorMessage.set(''); this.form.markAllAsTouched(); if (this.form.invalid) return;
    this.pending.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({ next: () => { const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl'); void this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/dashboard'); }, error: (error: unknown) => {
      this.pending.set(false); const api = error instanceof ApiError ? error : null;
      if (api?.status === 401) { this.errorMessage.set('Invalid email or password.'); this.errorSub.set('Check your details and try again, or reset your password.'); }
      else if (api?.status === 429) { this.errorMessage.set('Too many attempts. Please try again in a moment.'); this.retry.set(api.retryAfterSeconds ?? 0); }
      else if (api?.status === 400) this.applyFieldErrors(api);
      else if (api?.status === 0) this.errorMessage.set("Can't reach the server. Check your connection.");
      else this.errorMessage.set('Something went wrong. Please try again.');
    }});
  }
  private applyFieldErrors(error: ApiError): void { for (const [field, messages] of Object.entries(error.fieldErrors)) { const control = this.form.get(field); if (control) control.setErrors({ server: messages.join(' ') }); } }
  fieldError(name: 'email'|'password'): string { const c = this.form.controls[name]; if (!c.touched) return ''; if (c.hasError('required')) return name === 'email' ? 'Email is required.' : 'Password is required.'; if (c.hasError('email')) return 'Please enter a valid email address.'; return c.getError('server') ?? ''; }
}
