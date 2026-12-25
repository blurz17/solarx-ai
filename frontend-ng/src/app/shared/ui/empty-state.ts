import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-empty-state',
  standalone: true,
  template: `
    <section class="empty-state">
      <div class="icon" aria-hidden="true">
        <ng-content select="[empty-icon]" />
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/></svg>
      </div>
      <h2>{{ title() }}</h2>
      @if (subtitle()) { <p>{{ subtitle() }}</p> }
      <div class="cta"><ng-content select="[empty-cta]" /></div>
    </section>
  `,
  styles: [`
    .empty-state{display:grid;justify-items:center;gap:10px;padding:42px 24px;text-align:center;background:#F8FAFC;border:1.5px dashed #CBD5E1;border-radius:14px;color:#0F172A}
    .icon{width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:#FFFBEB;color:#D97706;border:1px solid #FDE68A}
    h2{margin:2px 0 0;font-size:17px;font-weight:700;color:#0F172A}
    p{margin:0;max-width:440px;color:#64748B;font-size:13.5px;line-height:1.5}
    .cta{margin-top:6px}
    .cta:empty{display:none}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScEmptyStateComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
