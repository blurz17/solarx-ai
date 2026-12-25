import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'sc-page-heading',
  standalone: true,
  template: `
    <header class="page-heading">
      <div>
        @if (eyebrow()) { <p class="eyebrow">{{ eyebrow() }}</p> }
        <h1>{{ title() }}</h1>
        @if (subtitle()) { <p class="sub">{{ subtitle() }}</p> }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: [`
    :host{display:block}
    .page-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;padding-bottom:18px;border-bottom:1px solid #E2E8F0}
    .eyebrow{margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#D97706}
    h1{margin:0;color:#0F172A;font-family:var(--sx-font-display);font-size:30px;font-weight:800;line-height:1.15}
    .sub{margin:6px 0 0;color:#475569;font-size:14px}
    .actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .actions:empty{display:none}
    @media(max-width:720px){.page-heading{flex-direction:column;align-items:flex-start}h1{font-size:25px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeadingComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly eyebrow = input('');
}
