import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { DecimalPipe, DatePipe } from '@angular/common';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { SettingsStore } from './settings-store';

@Component({
  selector: 'sc-settings-page', standalone: true, imports: [DecimalPipe, DatePipe, PageHeadingComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Settings" subtitle="Manage your account and workspace details." />
    <div class="cards">
      <section class="card" aria-labelledby="profile-title">
        <h2 id="profile-title">Profile information</h2><p class="description">Your account details.</p>
        @if (store.loadStatus() === 'loading' && !store.profile()) { <p role="status">Loading profile…</p> }
        @else if (store.loadStatus() === 'error' && !store.profile()) { <div role="alert" class="message"><p>Could not load your profile.</p><p>{{ store.loadError()?.detail || store.loadError()?.code }}</p><button type="button" (click)="store.loadProfile()">Retry</button></div> }
        @else if (store.profile(); as profile) {
          <form (submit)="saveProfile($event, name.value, email.value)">
            <label for="profile-name">Full name</label><input id="profile-name" #name [value]="profile.displayName ?? ''" [disabled]="store.saving()" autocomplete="name" required [attr.aria-invalid]="fieldError('displayName') ? 'true' : null" [attr.aria-describedby]="fieldError('displayName') ? 'profile-name-error' : null" />
            @if (fieldError('displayName'); as error) { <p id="profile-name-error" class="field-error" role="alert">{{ error }}</p> }
            <label for="profile-email">Email</label><input id="profile-email" #email type="email" [value]="profile.email" [disabled]="store.saving()" autocomplete="email" required [attr.aria-invalid]="fieldError('email') ? 'true' : null" [attr.aria-describedby]="fieldError('email') ? 'profile-email-error' : null" />
            @if (fieldError('email'); as error) { <p id="profile-email-error" class="field-error" role="alert">{{ error }}</p> }
            @if (store.saveSuccess()) { <p class="message success" role="status">Changes saved.</p> }
            @if (store.saveError(); as error) {
              @if (error.status === 0 || error.status >= 500) { <p class="message" role="alert">Could not save. Please try again.</p> }
              @else if (!fieldError('displayName') && !fieldError('email')) { <p class="message" role="alert">{{ error.detail || error.code }}</p> }
            }
            <button class="primary" type="submit" [disabled]="store.saving()">{{ store.saving() ? 'Saving…' : 'Save changes' }}</button>
          </form>
        }
      </section>

      <section class="card" aria-labelledby="password-title">
        <h2 id="password-title">Change password</h2><p class="description">Leave these fields empty to keep your current password.</p>
        <form (submit)="submitPassword($event, current.value, next.value, confirm.value)">
          <label for="current-password">Current password</label><div class="password"><input id="current-password" #current [type]="visibleCurrent() ? 'text' : 'password'" autocomplete="current-password" [disabled]="store.passwordStatus() === 'saving'" [attr.aria-invalid]="passwordFieldError('currentPassword') || store.passwordError()?.code === 'invalid_current_password' ? 'true' : null" [attr.aria-describedby]="passwordFieldError('currentPassword') ? 'current-password-help current-password-error' : store.passwordError()?.code === 'invalid_current_password' ? 'current-password-help current-password-server-error' : 'current-password-help'" /><button type="button" class="show" (click)="visibleCurrent.update(v => !v)" [attr.aria-label]="visibleCurrent() ? 'Hide current password' : 'Show current password'">{{ visibleCurrent() ? 'Hide' : 'Show' }}</button></div><span id="current-password-help" class="sr-only">Required only when changing your password.</span>
          @if (passwordFieldError('currentPassword'); as error) { <p id="current-password-error" class="field-error" role="alert">{{ error }}</p> }
          <label for="new-password">New password</label><div class="password"><input id="new-password" #next [type]="visibleNew() ? 'text' : 'password'" autocomplete="new-password" [disabled]="store.passwordStatus() === 'saving'" [attr.aria-invalid]="passwordFieldError('newPassword') ? 'true' : null" [attr.aria-describedby]="passwordFieldError('newPassword') ? 'new-password-error' : null" /><button type="button" class="show" (click)="visibleNew.update(v => !v)" [attr.aria-label]="visibleNew() ? 'Hide new password' : 'Show new password'">{{ visibleNew() ? 'Hide' : 'Show' }}</button></div>
          @if (passwordFieldError('newPassword'); as error) { <p id="new-password-error" class="field-error" role="alert">{{ error }}</p> }
          <label for="confirm-password">Confirm password</label><div class="password"><input id="confirm-password" #confirm [type]="visibleConfirm() ? 'text' : 'password'" autocomplete="new-password" [disabled]="store.passwordStatus() === 'saving'" [attr.aria-invalid]="mismatch() || passwordFieldError('confirmPassword') ? 'true' : null" [attr.aria-describedby]="mismatch() ? 'confirm-password-mismatch' : passwordFieldError('confirmPassword') ? 'confirm-password-error' : null" /><button type="button" class="show" (click)="visibleConfirm.update(v => !v)" [attr.aria-label]="visibleConfirm() ? 'Hide confirm password' : 'Show confirm password'">{{ visibleConfirm() ? 'Hide' : 'Show' }}</button></div>
          @if (passwordFieldError('confirmPassword'); as error) { <p id="confirm-password-error" class="field-error" role="alert">{{ error }}</p> }
          @if (mismatch()) { <p id="confirm-password-mismatch" class="field-error" role="alert">Confirm password must match the new password.</p> }
           @if (store.passwordError()?.code === 'invalid_current_password') { <p id="current-password-server-error" class="message" role="alert">Your current password is incorrect.</p> }
          @if (store.passwordError() && store.passwordError()?.code !== 'invalid_current_password' && !store.passwordError()?.fieldErrors?.['currentPassword'] && !store.passwordError()?.fieldErrors?.['newPassword'] && !store.passwordError()?.fieldErrors?.['confirmPassword']) { <p class="message" role="alert">{{ store.passwordError()?.detail || store.passwordError()?.code }}</p> }
          @if (store.passwordStatus() === 'success') { <p class="message success" role="status">{{ passwordWasNoOp() ? 'No password change was made.' : 'Password updated.' }}</p> }
          <button class="primary" type="submit" [disabled]="store.passwordStatus() === 'saving'">{{ store.passwordStatus() === 'saving' ? 'Saving…' : 'Update password' }}</button>
        </form>
      </section>

      <section class="card workspace" aria-labelledby="workspace-title">
        <h2 id="workspace-title">Workspace</h2>
        @if (store.workspaces.loading() && !store.workspaces.current()) { <p role="status">Loading workspace…</p> }
        @else if (store.workspaces.current(); as workspace) {
          <div class="workspace-heading"><h3>{{ workspace.name }}</h3>@if (workspace.isDemo) { <span class="chip">DEMO</span> }</div>
          <dl><div><dt>Plan</dt><dd>{{ workspace.plan }}</dd></div><div><dt>Panels</dt><dd>{{ workspace.panelCount | number }}</dd></div><div><dt>Plants</dt><dd>{{ workspace.plantCount | number }}</dd></div><div><dt>Created</dt><dd>{{ workspace.createdAt | date:'mediumDate' }}</dd></div></dl>
        } @else { <p class="description">Workspace details are unavailable.</p>@if (store.workspaces.error()) { <p class="message" role="alert">{{ store.workspaces.error()?.detail || store.workspaces.error()?.code }}</p> }<button type="button" (click)="store.workspaces.retry()">Retry</button> }
      </section>
    </div>
  `,
  styles: [`
    :host{display:block;min-width:0}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:22px}.card{min-width:0;padding:22px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}.workspace{grid-column:1/-1}h2{margin:0;color:var(--sc-text-primary);font:600 20px Inter,system-ui,sans-serif}.description{margin:6px 0 20px;color:var(--sc-text-secondary);font-size:13px}form{display:flex;flex-direction:column;align-items:stretch}label{margin:14px 0 7px;color:var(--sc-text-primary);font-size:13px;font-weight:500}input{box-sizing:border-box;width:100%;height:42px;padding:9px 11px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:14px Inter,system-ui,sans-serif}input:focus-visible,button:focus-visible{outline:2px solid var(--sc-green-500);outline-offset:2px}input[aria-invalid=true]{border-color:var(--sc-green-500)}input:disabled{opacity:.65}.password{display:flex;gap:8px}.password input{flex:1;min-width:0}.show{min-width:52px;padding:0 10px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-green-700);font-size:12px;font-weight:600;cursor:pointer}.primary,button:not(.show){min-height:44px;margin-top:18px;padding:0 15px;border:1px solid var(--sc-green-900);border-radius:8px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}.primary:disabled{opacity:.6;cursor:not-allowed}.message{margin:12px 0;padding:10px 12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:13px}.message p{margin:2px 0}.success{background:var(--sc-mint)}.field-error{margin:5px 0 0;color:var(--sc-green-700);font-size:12px}.workspace-heading{display:flex;align-items:center;gap:12px;margin-top:16px}.workspace-heading h3{margin:0;color:var(--sc-green-900);font-size:16px}.chip{padding:4px 9px;border-radius:20px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:11px;font-weight:600}.workspace dl{display:flex;flex-wrap:wrap;gap:30px;margin:22px 0 0}.workspace dl div{min-width:90px}dt{color:var(--sc-text-secondary);font-size:12px}dd{margin:5px 0 0;color:var(--sc-text-primary);font-size:14px;font-weight:600;overflow-wrap:anywhere}@media(max-width:1023px){.cards{grid-template-columns:1fr}.workspace{grid-column:auto}.card{padding:18px}}@media(max-width:767px){.card{padding:16px}}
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
