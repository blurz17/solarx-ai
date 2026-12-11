import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-page-heading',
  standalone: true,
  template: `<header class="page-heading"><div><h1>{{ title() }}</h1>@if (subtitle()) { <p>{{ subtitle() }}</p> }</div><div class="actions"><ng-content /></div></header>`,
  styles: [`:host{display:block}.page-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:24px}h1{margin:0;color:var(--sc-green-900);font-size:30px;font-weight:600;line-height:1.2}p{margin:8px 0 0;color:var(--sc-text-secondary);font-size:14px}.actions:empty{display:none}@media(max-width:600px){.page-heading{display:block}h1{font-size:26px}.actions:not(:empty){margin-top:16px}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeadingComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
}
