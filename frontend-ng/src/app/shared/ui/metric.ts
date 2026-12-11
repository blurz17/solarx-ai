import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-metric', standalone: true, changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="metric" [class.loading]="loading()" [attr.aria-busy]="loading()">
      @if (loading()) { <span class="skeleton label"></span><strong class="skeleton value"></strong><span class="skeleton sub"></span> }
      @else if (error()) { <span class="error" role="alert">{{ error() }}</span> }
      @else { <span class="label">{{ label() }}</span><strong class="value">{{ value() }}</strong>@if (subLabel()) { <small class="sub">{{ subLabel() }}</small> }@if (delta() !== null) { <small class="delta" [class.negative]="deltaNegative()">{{ deltaNegative() ? '▼' : '▲' }} {{ delta() }} vs previous {{ periodDays() }} days</small> } }
    </article>
  `,
  styles: [`:host{display:block;min-width:0}.metric{display:flex;flex-direction:column;gap:8px;height:100%;min-height:110px;padding:16px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}.label{color:var(--sc-text-secondary);font:500 12px Inter,system-ui,sans-serif}.value{color:var(--sc-green-900);font:600 clamp(20px,2vw,28px) Inter,system-ui,sans-serif;overflow-wrap:anywhere}.sub,.delta{color:var(--sc-text-secondary);font:11px/1.5 Inter,system-ui,sans-serif}.delta{color:var(--sc-green-700)}.delta.negative{color:var(--sc-text-secondary)}.error{color:var(--sc-green-900);font:12px/1.5 Inter,system-ui,sans-serif}.skeleton{display:block;border-radius:4px;background:var(--sc-bg-app);animation:pulse 1.4s ease-in-out infinite}.skeleton.label{height:12px;width:62%}.skeleton.value{height:28px;width:70%}.skeleton.sub{height:11px;width:90%}@keyframes pulse{50%{opacity:.55}}`],
})
export class ScMetricComponent {
  readonly label = input.required<string>();
  readonly value = input<string | null>('—');
  readonly subLabel = input('');
  readonly delta = input<string | null>(null);
  readonly deltaNegative = input(false);
  readonly periodDays = input(0);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
}
