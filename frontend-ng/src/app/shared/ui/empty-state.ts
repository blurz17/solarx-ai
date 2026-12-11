import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-empty-state',
  standalone: true,
  template: `<section class="empty-state"><div class="icon"><ng-content select="[empty-icon]" /></div><h2>{{ title() }}</h2>@if (subtitle()) { <p>{{ subtitle() }}</p> }<div class="cta"><ng-content select="[empty-cta]" /></div></section>`,
  styles: [`.empty-state{display:grid;justify-items:center;gap:12px;padding:48px 24px;text-align:center;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;color:var(--sc-text-primary)}.icon{color:var(--sc-green-500);font-size:28px}h2{margin:0;font-size:18px;font-weight:600}p{margin:0;color:var(--sc-text-secondary);font-size:14px}.cta:empty{display:none}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScEmptyStateComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
