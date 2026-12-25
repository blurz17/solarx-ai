import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-metric',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="metric" [class]="'metric tone-' + tone()" [class.loading]="loading()" [attr.aria-busy]="loading()">
      @if (loading()) {
        <span class="skeleton label"></span>
        <strong class="skeleton value"></strong>
        <span class="skeleton sub"></span>
      } @else if (error()) {
        <span class="error" role="alert">{{ error() }}</span>
      } @else {
        <span class="label">{{ label() }}</span>
        <strong class="value">{{ value() }}</strong>
        @if (subLabel()) { <small class="sub">{{ subLabel() }}</small> }
        @if (delta() !== null) {
          <small class="delta" [class.negative]="deltaNegative()">
            {{ deltaNegative() ? '▼' : '▲' }} {{ delta() }} vs prev {{ periodDays() }}d
          </small>
        }
      }
    </article>
  `,
  styles: [`
    :host{display:block;min-width:0}
    .metric{position:relative;display:flex;flex-direction:column;gap:7px;height:100%;min-height:118px;padding:18px 18px 16px;background:#FFFFFF;border:1px solid #E2E8F0;border-top:4px solid #0EA5E9;border-radius:14px;box-shadow:var(--sx-shadow-card)}
    .metric.tone-amber{border-top-color:#F59E0B}
    .metric.tone-emerald{border-top-color:#10B981}
    .metric.tone-rose{border-top-color:#EF4444}
    .metric.tone-violet{border-top-color:#6366F1}
    .metric.tone-sky{border-top-color:#0EA5E9}
    .label{color:#64748B;font-size:12px;font-weight:700;letter-spacing:.02em;text-transform:uppercase}
    .value{color:#0F172A;font-family:var(--sx-font-mono);font-size:clamp(19px,1.55vw,24px);font-weight:700;letter-spacing:-.025em;line-height:1.2;white-space:nowrap}
    .sub{color:#64748B;font-size:11.5px;line-height:1.45}
    .delta{display:inline-flex;align-self:flex-start;padding:2px 8px;border-radius:999px;background:#ECFDF5;color:#047857;font-size:11px;font-weight:700}
    .delta.negative{background:#FEF2F2;color:#B91C1C}
    .error{color:#B91C1C;font-size:12.5px;font-weight:600}
    .skeleton{display:block;border-radius:6px;background:#E2E8F0;animation:pulse 1.4s ease-in-out infinite}
    .skeleton.label{height:12px;width:62%}
    .skeleton.value{height:28px;width:72%}
    .skeleton.sub{height:11px;width:88%}
    @keyframes pulse{50%{opacity:.45}}
  `],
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
  readonly tone = input<'sky' | 'amber' | 'emerald' | 'rose' | 'violet'>('sky');
}
