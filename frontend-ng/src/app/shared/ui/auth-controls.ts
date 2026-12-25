import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'sc-input',
  standalone: true,
  template: `<div class="label"><span [id]="labelId()">{{label()}}</span><ng-content /><ng-content select="[input-trailing]" /></div>@if(error()){<small [id]="errorId()" role="alert">{{error()}}</small>}`,
  styles: [`.label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:600}small{display:block;margin-top:4px;color:var(--sx-rose-text);font-size:12px;font-weight:500}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScInputComponent { readonly label = input.required<string>(); readonly labelId = input(''); readonly error = input(''); readonly errorId = input(''); }

@Component({
  selector: 'sc-toggle',
  standalone: true,
  template: `<label><input type="checkbox" [checked]="checked()" [disabled]="disabled()" (change)="changed.emit($any($event.target).checked)"/><span class="box" aria-hidden="true">@if(checked()){✓}</span><span><ng-content /></span></label>`,
  styles: [`label{display:inline-flex;align-items:center;gap:8px;min-height:40px;font-size:13px;color:var(--sc-text-primary);cursor:pointer}input{position:absolute;opacity:0;width:1px;height:1px}.box{display:grid;place-items:center;width:22px;height:22px;border:1.5px solid #CBD5E1;border-radius:6px;color:white;font-size:12px;font-weight:700;flex:none;background:#FFFFFF}input:checked+.box{background:linear-gradient(135deg,#F59E0B,#EA580C);border-color:#EA580C}input:focus-visible+.box{outline:2px solid #F59E0B;outline-offset:2px}input:disabled+.box{opacity:.6}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScToggleComponent { readonly checked = input(false); readonly disabled = input(false); readonly changed = output<boolean>(); }

@Component({
  selector: 'sc-button',
  standalone: true,
  template: `<button [type]="type()" [disabled]="disabled() || loading()" [class.secondary]="variant()==='secondary'" [class.small]="variant()==='small'" (click)="clicked.emit($event)"><ng-content /></button>`,
  styles: [`:host{display:block}button{width:100%;min-height:46px;border:0;border-radius:10px;background:linear-gradient(135deg,#F59E0B,#EA580C);color:#FFFFFF;font:700 14px var(--sx-font-body);box-shadow:var(--sx-shadow-btn);cursor:pointer}button:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 18px -4px rgba(234,88,12,.45)}button:disabled{opacity:.6;cursor:wait}button.secondary{background:#FFFFFF;color:#0F172A;border:1px solid #CBD5E1;box-shadow:none}button.secondary:hover:not(:disabled){background:#F8FAFC}button.small{width:auto;min-height:40px;padding:0 16px;border-radius:8px;font-size:13px}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScButtonComponent { readonly loading = input(false); readonly disabled = input(false); readonly variant = input<'primary'|'secondary'|'small'>('primary'); readonly type = input<'button'|'submit'>('button'); readonly clicked = output<MouseEvent>(); }

@Component({
  selector: 'sc-alert',
  standalone: true,
  template: `<div role="alert"><strong>{{ message() }}</strong>@if (sub()) { <span>{{ sub() }}</span> }<ng-content /></div>`,
  styles: [`div{padding:12px 14px;border:1px solid var(--sx-rose-border);border-left:4px solid var(--sx-rose);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);display:grid;gap:4px;font-size:13px}span{font-size:12.5px;color:#7F1D1D}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScAlertComponent { readonly message = input.required<string>(); readonly sub = input(''); }
