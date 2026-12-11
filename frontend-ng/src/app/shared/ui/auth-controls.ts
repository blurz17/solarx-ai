import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({ selector: 'sc-input', standalone: true, template: `<div class="label">{{label()}}<ng-content /><ng-content select="[input-trailing]" /></div>@if(error()){<small>{{error()}}</small>}`,
  styles: [`label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:500}small{color:var(--sc-green-700);font-size:12px}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScInputComponent { readonly label = input.required<string>(); readonly error = input(''); }

@Component({ selector: 'sc-toggle', standalone: true, template: `<label><input type="checkbox" [checked]="checked()" (change)="changed.emit($any($event.target).checked)"/><ng-content /></label>`,
  styles: [`label{display:inline-flex;align-items:center;gap:8px;font-size:13px}input{accent-color:var(--sc-green-900)}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScToggleComponent { readonly checked = input(false); readonly changed = output<boolean>(); }

@Component({ selector: 'sc-button', standalone: true, template: `<ng-content />`,
  styles: [`:host{display:block}:host ::ng-deep button{width:100%;min-height:48px;border:0;border-radius:12px;background:var(--sc-green-900);color:white;font:600 14px Inter,sans-serif;cursor:pointer}:host ::ng-deep button:disabled{opacity:.65;cursor:wait}:host ::ng-deep button.secondary{background:transparent;color:var(--sc-green-500);border:1px solid var(--sc-input-border)}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScButtonComponent { readonly loading = input(false); readonly disabled = input(false); readonly variant = input<'primary'|'secondary'>('primary'); }

@Component({ selector: 'sc-alert', standalone: true, template: `<div role="alert"><strong>{{ message() }}</strong>@if (sub()) { <span>{{ sub() }}</span> }<ng-content /></div>`,
  styles: [`div{padding:12px 14px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-mint);color:var(--sc-green-900);display:grid;gap:4px}span{font-size:13px}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScAlertComponent { readonly message = input.required<string>(); readonly sub = input(''); }
