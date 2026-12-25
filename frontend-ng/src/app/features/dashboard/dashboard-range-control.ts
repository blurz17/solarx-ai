import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { AnalyticsRange } from './dashboard-model';

@Component({
  selector: 'sc-dashboard-range-control',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="range-control" aria-label="Dashboard date range">
      <label>From <input aria-label="From date" type="date" [value]="range().from" (change)="fromChanged($event)" /></label>
      <span class="separator" aria-hidden="true">to</span>
      <label>To <input aria-label="To date" type="date" [value]="range().to" (change)="toChanged($event)" /></label>
      @if (showGranularity()) {
        <fieldset>
          <legend>Trend granularity</legend>
          <button type="button" [class.active]="granularity() === 'day'" [attr.aria-pressed]="granularity() === 'day'" (click)="granularityChange.emit('day')">Day</button>
          <button type="button" [class.active]="granularity() === 'week'" [attr.aria-pressed]="granularity() === 'week'" (click)="granularityChange.emit('week')">Week</button>
        </fieldset>
      }
    </div>
  `,
  styles: [`
    :host{display:block}
    .range-control{display:flex;align-items:end;gap:10px;flex-wrap:wrap}
    label{display:grid;gap:5px;color:#475569;font:600 11.5px var(--sx-font-body);text-transform:uppercase;letter-spacing:.03em}
    input{min-height:40px;padding:7px 11px;border:1.5px solid #CBD5E1;border-radius:10px;color:#0F172A;background:#FFFFFF;font:500 13.5px var(--sx-font-body)}
    input:focus{border-color:#F59E0B;outline:3px solid rgba(245,158,11,.16)}
    .separator{padding-bottom:11px;color:#64748B;font:600 12px var(--sx-font-body)}
    fieldset{display:inline-flex;gap:4px;margin:0 0 0 auto;padding:4px;border:1px solid #E2E8F0;border-radius:10px;background:#F1F5F9}
    legend{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
    button{min-height:32px;padding:0 12px;border:0;border-radius:7px;color:#475569;background:transparent;font:600 12px var(--sx-font-body);cursor:pointer}
    button.active{color:#0F172A;background:#FFFFFF;box-shadow:0 1px 3px rgba(15,23,42,.12)}
    @media(max-width:600px){.range-control{align-items:stretch}.range-control label{flex:1;min-width:130px}fieldset{margin-left:0}}
  `],
})
export class DashboardRangeControlComponent {
  private lastDomRange: AnalyticsRange | undefined;

  readonly range = input.required<AnalyticsRange>();
  readonly granularity = input<'day' | 'week'>('day');
  readonly showGranularity = input(false);
  readonly rangeChange = output<AnalyticsRange>();
  readonly granularityChange = output<'day' | 'week'>();

  constructor() {
    effect(() => {
      this.lastDomRange = { ...this.range() };
    });
  }

  fromChanged(event: Event): void {
    this.emit({ ...this.currentDomRange(), from: (event.target as HTMLInputElement).value });
  }

  toChanged(event: Event): void {
    this.emit({ ...this.currentDomRange(), to: (event.target as HTMLInputElement).value });
  }

  private currentDomRange(): AnalyticsRange {
    return this.lastDomRange ?? this.range();
  }

  private emit(range: AnalyticsRange): void {
    this.lastDomRange = range;
    this.rangeChange.emit(range);
  }
}
