import { ChangeDetectionStrategy, Component, inject, Injectable, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ApiError } from '../../core/http/problem-details';

@Injectable({ providedIn: 'root' })
export class AuthModalService {
  private readonly openState = signal(false);
  private readonly promptState = signal<string | null>(null);
  readonly isOpen = this.openState.asReadonly();
  readonly prompt = this.promptState.asReadonly();

  open(promptMessage: string | null = null): void {
    this.promptState.set(promptMessage);
    this.openState.set(true);
  }

  close(): void {
    this.openState.set(false);
    this.promptState.set(null);
  }
}

@Component({
  selector: 'sx-auth-modal',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (modal.isOpen()) {
      <div class="backdrop" (click)="modal.close()" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <div class="dialog sx-card" (click)="$event.stopPropagation()">
          <h2 id="auth-modal-title">{{ mode() === 'login' ? 'Sign in to SolarX' : 'Create your SolarX account' }}</h2>
          <p class="sub">
            {{ modal.prompt() || (mode() === 'login'
              ? 'Sign in to upload and audit custom plant CSV datasets.'
              : 'Create an account to manage custom plant datasets and workspace audits.') }}
          </p>

          @if (infoMsg(); as info) {
            <div class="sx-alert info" style="margin-bottom:12px">{{ info }}</div>
          }
          @if (errorMsg(); as err) {
            <div class="sx-alert error" style="margin-bottom:12px">{{ err }}</div>
          }

          <form (ngSubmit)="submit()" novalidate class="form">
            <div>
              <label for="sx-email">Email address</label>
              <input id="sx-email" name="email" type="email" class="sx-input" [(ngModel)]="email" placeholder="operator@solarx.ai" required />
            </div>

            <div>
              <label for="sx-pass">Password</label>
              <input id="sx-pass" name="password" type="password" class="sx-input" [(ngModel)]="password" placeholder="At least 8 characters" required />
            </div>

            @if (mode() === 'register') {
              <div>
                <label for="sx-pass2">Confirm password</label>
                <input id="sx-pass2" name="confirmPassword" type="password" class="sx-input" [(ngModel)]="confirmPassword" placeholder="Repeat password" required />
              </div>
              <div>
                <label for="sx-name">Display name</label>
                <input id="sx-name" name="displayName" type="text" class="sx-input" [(ngModel)]="displayName" placeholder="Plant Operator" />
              </div>
            }

            <button type="submit" class="sx-btn sx-btn-primary submit-btn" [disabled]="submitting()">
              {{ submitting() ? 'Working…' : (mode() === 'login' ? 'Sign in' : 'Create account') }}
            </button>
          </form>

          <p class="switch">
            @if (mode() === 'login') {
              Don't have an account?
              <button type="button" class="link-btn" (click)="switchMode('register')">Create one</button>
            } @else {
              Already have an account?
              <button type="button" class="link-btn" (click)="switchMode('login')">Sign in</button>
            }
          </p>
          <button type="button" class="cancel-btn" (click)="modal.close()">Cancel</button>
        </div>
      </div>
    }
  `,
  styles: [`
    .backdrop{position:fixed;inset:0;z-index:200;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(7,11,20,.58);backdrop-filter:blur(4px)}
    .dialog{width:min(410px,100%);padding:26px 28px}
    h2{margin:0 0 4px;font-size:20px;font-weight:800}
    .sub{margin:0 0 16px;font-size:13px;color:var(--sx-text-secondary);line-height:1.45}
    .form{display:flex;flex-direction:column;gap:12px}
    label{display:block;margin-bottom:4px;font-size:12px;font-weight:600;color:var(--sx-text-secondary)}
    .submit-btn{margin-top:4px;width:100%;padding:11px;font-size:14px}
    .switch{margin:14px 0 0;font-size:13px;color:var(--sx-text-secondary);text-align:center}
    .link-btn{border:none;background:none;color:var(--sx-sky);font-weight:700;cursor:pointer;text-decoration:underline;padding:0 4px}
    .cancel-btn{display:block;margin:8px auto 0;border:none;background:none;color:var(--sx-text-muted);font-size:12px;cursor:pointer;text-decoration:underline}
  `],
})
export class AuthModalComponent {
  protected readonly modal = inject(AuthModalService);
  private readonly auth = inject(AuthService);

  protected readonly mode = signal<'login' | 'register'>('login');
  protected readonly submitting = signal(false);
  protected readonly errorMsg = signal<string | null>(null);
  protected readonly infoMsg = signal<string | null>(null);

  protected email = '';
  protected password = '';
  protected confirmPassword = '';
  protected displayName = '';

  protected switchMode(next: 'login' | 'register'): void {
    this.mode.set(next);
    this.errorMsg.set(null);
    this.infoMsg.set(null);
  }

  protected async submit(): Promise<void> {
    this.errorMsg.set(null);
    this.infoMsg.set(null);

    const trimmedEmail = this.email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      this.errorMsg.set('Please enter a valid email address.');
      return;
    }
    if (this.password.length < 8) {
      this.errorMsg.set('Password must be at least 8 characters long.');
      return;
    }
    if (this.mode() === 'register' && this.password !== this.confirmPassword) {
      this.errorMsg.set('Passwords do not match.');
      return;
    }

    this.submitting.set(true);
    try {
      if (this.mode() === 'login') {
        await firstValueFrom(this.auth.login({ email: trimmedEmail, password: this.password, rememberMe: true }));
        this.modal.close();
      } else {
        await firstValueFrom(
          this.auth.register({
            email: trimmedEmail,
            password: this.password,
            displayName: this.displayName.trim() || trimmedEmail.split('@')[0],
          }),
        );
        this.mode.set('login');
        this.password = '';
        this.confirmPassword = '';
        this.infoMsg.set('Account created! Sign in with your new credentials.');
      }
    } catch (err: unknown) {
      this.errorMsg.set(err instanceof ApiError ? err.detail || err.message : 'Authentication request failed.');
    } finally {
      this.submitting.set(false);
    }
  }
}
