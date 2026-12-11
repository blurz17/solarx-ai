import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({ selector: 'sc-input', standalone: true, template: `<div class="label"><span [id]="labelId()">{{label()}}</span><ng-content /><ng-content select="[input-trailing]" /></div>@if(error()){<small [id]="errorId()">{{error()}}</small>}`,
  styles: [`.label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:500}small{color:var(--sc-green-700);font-size:12px}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScInputComponent { readonly label = input.required<string>(); readonly labelId = input(''); readonly error = input(''); readonly errorId = input(''); }

@Component({ selector: 'sc-toggle', standalone: true, template: `<label><input type="checkbox" [checked]="checked()" [disabled]="disabled()" (change)="changed.emit($any($event.target).checked)"/><span class="box" aria-hidden="true">@if(checked()){✓}</span><span><ng-content /></span></label>`,
  styles: [`label{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-size:13px;cursor:pointer}input{position:absolute;opacity:0;width:1px;height:1px}.box{display:grid;place-items:center;width:24px;height:24px;border:1px solid var(--sc-input-border);border-radius:3px;color:white;font-size:12px;flex:none}input:checked+.box{background:var(--sc-green-900);border-color:var(--sc-green-900)}input:focus-visible+.box{outline:2px solid var(--sc-green-500);outline-offset:2px}input:disabled+.box{opacity:.6}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScToggleComponent { readonly checked = input(false); readonly disabled = input(false); readonly changed = output<boolean>(); }

@Component({ selector: 'sc-button', standalone: true, template: `<button [type]="type()" [disabled]="disabled() || loading()" [class.secondary]="variant()==='secondary'" [class.small]="variant()==='small'" (click)="clicked.emit($event)"><ng-content /></button>`,
  styles: [`:host{display:block}button{width:100%;min-height:48px;border:0;border-radius:12px;background:var(--sc-green-900);color:white;font:600 14px Inter,sans-serif;cursor:pointer}button:disabled{opacity:.65;cursor:wait}button.secondary{background:transparent;color:var(--sc-green-500);border:1px solid var(--sc-input-border)}button.small{width:auto;min-height:44px;padding:0 14px;border-radius:8px;font-size:13px}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScButtonComponent { readonly loading = input(false); readonly disabled = input(false); readonly variant = input<'primary'|'secondary'|'small'>('primary'); readonly type = input<'button'|'submit'>('button'); readonly clicked = output<MouseEvent>(); }

@Component({ selector: 'sc-alert', standalone: true, template: `<div role="alert"><strong>{{ message() }}</strong>@if (sub()) { <span>{{ sub() }}</span> }<ng-content /></div>`,
  styles: [`div{padding:12px 14px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-mint);color:var(--sc-green-900);display:grid;gap:4px}span{font-size:13px}`], changeDetection: ChangeDetectionStrategy.OnPush })
export class ScAlertComponent { readonly message = input.required<string>(); readonly sub = input(''); }
