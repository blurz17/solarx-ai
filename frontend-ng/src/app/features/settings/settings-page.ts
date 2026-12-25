import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { SettingsStore } from './settings-store';

@Component({
  selector: 'sc-settings-page',
  standalone: true,
  imports: [DecimalPipe, DatePipe, PageHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading
      eyebrow="Workspace"
      title="Settings"
      subtitle="Manage your account details, password security, and SolarX workspace summary."
    />

    <div class="cards">
      <section class="card" aria-labelledby="profile-title">
        <h2 id="profile-title">Profile Information</h2>
        <p class="description">Update the name and email address linked to your account.</p>

        @if (store.loadStatus() === 'loading' && !store.profile()) {
          <p class="status-note" role="status">Loading profile…</p>
        } @else if (store.loadStatus() === 'error' && !store.profile()) {
          <div role="alert" class="alert alert-error">
            <div>
              <strong>Could not load your profile</strong>
              <p>{{ store.loadError()?.detail || store.loadError()?.code }}</p>
            </div>
            <button class="sx-btn sx-btn-secondary btn-sm" type="button" (click)="store.loadProfile()">Retry</button>
          </div>
        } @else if (store.profile(); as profile) {
          <form (submit)="saveProfile($event, name.value, email.value)">
            <label for="profile-name">Full name</label>
            <input
              id="profile-name"
              #name
              [value]="profile.displayName ?? ''"
              [disabled]="store.saving()"
              autocomplete="name"
              required
              [attr.aria-invalid]="fieldError('displayName') ? 'true' : null"
              [attr.aria-describedby]="fieldError('displayName') ? 'profile-name-error' : null"
            />
            @if (fieldError('displayName'); as error) {
              <p id="profile-name-error" class="field-error" role="alert">{{ error }}</p>
            }

            <label for="profile-email">Email address</label>
            <input
              id="profile-email"
              #email
              type="email"
              [value]="profile.email"
              [disabled]="store.saving()"
              autocomplete="email"
              required
              [attr.aria-invalid]="fieldError('email') ? 'true' : null"
              [attr.aria-describedby]="fieldError('email') ? 'profile-email-error' : null"
            />
            @if (fieldError('email'); as error) {
              <p id="profile-email-error" class="field-error" role="alert">{{ error }}</p>
            }

            @if (store.saveSuccess()) {
              <p class="alert alert-success" role="status">Profile changes saved.</p>
            }
            @if (store.saveError(); as error) {
              @if (error.status === 0 || error.status >= 500) {
                <p class="alert alert-error" role="alert">Could not save. Please try again.</p>
              } @else if (!fieldError('displayName') && !fieldError('email')) {
                <p class="alert alert-error" role="alert">{{ error.detail || error.code }}</p>
              }
            }

            <div class="form-actions">
              <button class="sx-btn sx-btn-primary" type="submit" [disabled]="store.saving()">
                {{ store.saving() ? 'Saving…' : 'Save Changes' }}
              </button>
            </div>
          </form>
        }
      </section>

      <section class="card" aria-labelledby="password-title">
        <h2 id="password-title">Change Password</h2>
        <p class="description">Leave these fields blank if you want to keep your current password.</p>
        <form (submit)="submitPassword($event, current.value, next.value, confirm.value)">
          <label for="current-password">Current password</label>
          <div class="password">
            <input
              id="current-password"
              #current
              [type]="visibleCurrent() ? 'text' : 'password'"
              autocomplete="current-password"
              [disabled]="store.passwordStatus() === 'saving'"
              [attr.aria-invalid]="passwordFieldError('currentPassword') || store.passwordError()?.code === 'invalid_current_password' ? 'true' : null"
              [attr.aria-describedby]="passwordFieldError('currentPassword') ? 'current-password-help current-password-error' : store.passwordError()?.code === 'invalid_current_password' ? 'current-password-help current-password-server-error' : 'current-password-help'"
            />
            <button type="button" class="sx-btn sx-btn-secondary show" (click)="visibleCurrent.update(v => !v)" [attr.aria-label]="visibleCurrent() ? 'Hide current password' : 'Show current password'">
              {{ visibleCurrent() ? 'Hide' : 'Show' }}
            </button>
          </div>
          <span id="current-password-help" class="sr-only">Required only when changing your password.</span>
          @if (passwordFieldError('currentPassword'); as error) {
            <p id="current-password-error" class="field-error" role="alert">{{ error }}</p>
          }

          <label for="new-password">New password</label>
          <div class="password">
            <input
              id="new-password"
              #next
              [type]="visibleNew() ? 'text' : 'password'"
              autocomplete="new-password"
              [disabled]="store.passwordStatus() === 'saving'"
              [attr.aria-invalid]="passwordFieldError('newPassword') ? 'true' : null"
              [attr.aria-describedby]="passwordFieldError('newPassword') ? 'new-password-error' : null"
            />
            <button type="button" class="sx-btn sx-btn-secondary show" (click)="visibleNew.update(v => !v)" [attr.aria-label]="visibleNew() ? 'Hide new password' : 'Show new password'">
              {{ visibleNew() ? 'Hide' : 'Show' }}
            </button>
          </div>
          @if (passwordFieldError('newPassword'); as error) {
            <p id="new-password-error" class="field-error" role="alert">{{ error }}</p>
          }

          <label for="confirm-password">Confirm password</label>
          <div class="password">
            <input
              id="confirm-password"
              #confirm
              [type]="visibleConfirm() ? 'text' : 'password'"
              autocomplete="new-password"
              [disabled]="store.passwordStatus() === 'saving'"
              [attr.aria-invalid]="mismatch() || passwordFieldError('confirmPassword') ? 'true' : null"
              [attr.aria-describedby]="mismatch() ? 'confirm-password-mismatch' : passwordFieldError('confirmPassword') ? 'confirm-password-error' : null"
            />
            <button type="button" class="sx-btn sx-btn-secondary show" (click)="visibleConfirm.update(v => !v)" [attr.aria-label]="visibleConfirm() ? 'Hide confirm password' : 'Show confirm password'">
              {{ visibleConfirm() ? 'Hide' : 'Show' }}
            </button>
          </div>
          @if (passwordFieldError('confirmPassword'); as error) {
            <p id="confirm-password-error" class="field-error" role="alert">{{ error }}</p>
          }
          @if (mismatch()) {
            <p id="confirm-password-mismatch" class="field-error" role="alert">Confirm password must match the new password.</p>
          }

          @if (store.passwordError()?.code === 'invalid_current_password') {
            <p id="current-password-server-error" class="alert alert-error" role="alert">Your current password is incorrect.</p>
          }
          @if (store.passwordError() && store.passwordError()?.code !== 'invalid_current_password' && !store.passwordError()?.fieldErrors?.['currentPassword'] && !store.passwordError()?.fieldErrors?.['newPassword'] && !store.passwordError()?.fieldErrors?.['confirmPassword']) {
            <p class="alert alert-error" role="alert">{{ store.passwordError()?.detail || store.passwordError()?.code }}</p>
          }
          @if (store.passwordStatus() === 'success') {
            <p class="alert alert-success" role="status">{{ passwordWasNoOp() ? 'No password change was made.' : 'Password updated successfully.' }}</p>
          }

          <div class="form-actions">
            <button class="sx-btn sx-btn-dark" type="submit" [disabled]="store.passwordStatus() === 'saving'">
              {{ store.passwordStatus() === 'saving' ? 'Updating…' : 'Update Password' }}
            </button>
          </div>
        </form>
      </section>

      <section class="card workspace" aria-labelledby="workspace-title">
        <div class="workspace-top">
          <div>
            <h2 id="workspace-title">Workspace Overview</h2>
            <p class="description ws-desc">Active plant environment connected to your SolarX account.</p>
          </div>
          @if (store.workspaces.current(); as workspace) {
            @if (workspace.isDemo) { <span class="demo-chip">DEMO WORKSPACE</span> }
          }
        </div>

        @if (store.workspaces.loading() && !store.workspaces.current()) {
          <p class="status-note" role="status">Loading workspace…</p>
        } @else if (store.workspaces.current(); as workspace) {
          <div class="ws-banner">
            <span class="ws-label">Active Workspace</span>
            <h3>{{ workspace.name }}</h3>
          </div>
          <dl class="ws-grid">
            <div data-tone="amber"><dt>Plan</dt><dd>{{ workspace.plan }}</dd></div>
            <div data-tone="sky"><dt>Monitored Units</dt><dd>{{ workspace.panelCount | number }}</dd></div>
            <div data-tone="emerald"><dt>Solar Plants</dt><dd>{{ workspace.plantCount | number }}</dd></div>
            <div data-tone="violet"><dt>Created</dt><dd>{{ workspace.createdAt | date:'mediumDate' }}</dd></div>
          </dl>
        } @else {
          <div class="alert alert-error">
            <div>
              <strong>Workspace details are unavailable</strong>
              @if (store.workspaces.error()) {
                <p>{{ store.workspaces.error()?.detail || store.workspaces.error()?.code }}</p>
              }
            </div>
            <button class="sx-btn sx-btn-secondary btn-sm" type="button" (click)="store.workspaces.retry()">Retry</button>
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    :host{display:grid;gap:20px;min-width:0}
    .cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .card{min-width:0;padding:24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card)}
    .workspace{grid-column:1/-1}
    h2{margin:0;color:#0F172A;font-size:19px;font-weight:700}
    .description{margin:6px 0 18px;color:#475569;font-size:13.5px}
    .ws-desc{margin-bottom:0}
    .status-note{color:#475569;font-size:13.5px}
    form{display:flex;flex-direction:column;align-items:stretch}
    label{margin:12px 0 6px;color:#334155;font-size:12.5px;font-weight:600}
    input{box-sizing:border-box;width:100%;height:42px;padding:9px 12px;border:1px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:14px}
    input:focus{border-color:#F59E0B}
    input[aria-invalid=true]{border-color:#EF4444;background:#FFFDFD}
    input:disabled{opacity:.65}
    .password{display:flex;gap:8px}
    .password input{flex:1;min-width:0}
    .show{min-height:42px;min-width:66px;padding:0 12px;font-size:12.5px}
    .form-actions{margin-top:18px;display:flex;justify-content:flex-start}
    .btn-sm{min-height:36px;padding:0 12px;font-size:12.5px}
    .alert{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:14px 0 0;padding:11px 14px;border-radius:10px;font-size:13px;font-weight:500}
    .alert p{margin:2px 0 0}
    .alert-error{background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C}
    .alert-success{background:#ECFDF5;border:1px solid #A7F3D0;color:#047857}
    .field-error{margin:5px 0 0;color:#DC2626;font-size:12px;font-weight:600}
    .workspace-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
    .demo-chip{padding:4px 10px;border-radius:999px;background:#FFFBEB;border:1px solid #FDE68A;color:#B45309;font-size:11px;font-weight:700;letter-spacing:.05em}
    .ws-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;border-radius:12px;background:linear-gradient(135deg,#0F172A,#1E293B);color:#F8FAFC;margin-bottom:16px}
    .ws-label{font-size:12px;color:#94A3B8;font-weight:600;text-transform:uppercase;letter-spacing:.05em}
    .ws-banner h3{margin:0;color:#FBBF24;font-size:17px;font-weight:700}
    .ws-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0}
    .ws-grid div{padding:14px 16px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-top:3px solid #94A3B8}
    .ws-grid div[data-tone="amber"]{border-top-color:#F59E0B}
    .ws-grid div[data-tone="sky"]{border-top-color:#0EA5E9}
    .ws-grid div[data-tone="emerald"]{border-top-color:#10B981}
    .ws-grid div[data-tone="violet"]{border-top-color:#6366F1}
    dt{color:#64748B;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
    dd{margin:6px 0 0;color:#0F172A;font-family:var(--sx-font-display);font-size:18px;font-weight:700;overflow-wrap:anywhere}
    @media(max-width:1023px){.cards{grid-template-columns:1fr}.workspace{grid-column:auto}.ws-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:767px){.card{padding:16px}}
  `],
})
export class SettingsPage {
  protected readonly store = inject(SettingsStore);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly visibleCurrent = signal(false);
  protected readonly visibleNew = signal(false);
  protected readonly visibleConfirm = signal(false);
  protected readonly mismatch = signal(false);
  private passwordNoOp = false;
  protected passwordWasNoOp(): boolean { return this.passwordNoOp; }

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    this.destroyRef.onDestroy(() => { if (timer) clearTimeout(timer); });
    effect(() => {
      if (this.store.saveSuccess()) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => this.store.clearSaveSuccess(), 4000);
      }
    });
    effect(() => {
      if (this.store.passwordStatus() === 'success' && !this.passwordNoOp) {
        for (const id of ['current-password', 'new-password', 'confirm-password']) {
          const input = document.getElementById(id) as HTMLInputElement | null;
          if (input) input.value = '';
        }
      }
    });
  }
  protected saveProfile(event: Event, name: string, email: string): void { event.preventDefault(); this.store.saveProfile(name, email); }
  protected submitPassword(event: Event, current: string, next: string, confirm: string): void {
    event.preventDefault();
    this.mismatch.set(false);
    if (next !== confirm) { this.mismatch.set(true); return; }
    this.passwordNoOp = !current && !next && !confirm;
    this.store.changePassword(current, next, confirm);
  }
  protected fieldError(field: string): string | null {
    const error = this.store.saveError();
    if (!error) return null;
    if (field === 'email' && error.code === 'email_taken') return 'This email is already in use.';
    const key = Object.keys(error.fieldErrors).find(candidate => candidate.toLowerCase() === field.toLowerCase());
    return key ? error.fieldErrors[key][0] ?? null : null;
  }
  protected passwordFieldError(field: string): string | null {
    const errors = this.store.passwordError()?.fieldErrors ?? {};
    const key = Object.keys(errors).find(candidate => candidate.toLowerCase() === field.toLowerCase());
    return key ? errors[key][0] ?? null : null;
  }
}
