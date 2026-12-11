import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { PageHeadingComponent } from '../shared/layout/page-heading';

@Component({
  selector: 'sc-stub-page',
  standalone: true,
  imports: [PageHeadingComponent],
  template: `<sc-page-heading [title]="title" /><section class="placeholder"><p>This screen is in progress.</p></section>`,
  styles: [`.placeholder{margin-top:24px;min-height:180px;padding:24px;display:grid;place-items:center;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;color:var(--sc-text-secondary)}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StubPageComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly title = this.route.snapshot.data['title'] as string;
}
