import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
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
    :host{display:block}.range-control{display:flex;align-items:end;gap:12px;flex-wrap:wrap}label{display:grid;gap:5px;color:var(--sc-text-secondary);font:500 12px Inter,system-ui,sans-serif}input{min-height:38px;padding:7px 10px;border:1px solid var(--sc-input-border);border-radius:8px;color:var(--sc-text-primary);background:var(--sc-bg-surface);font:14px Inter,system-ui,sans-serif}.separator{padding-bottom:10px;color:var(--sc-text-secondary);font:12px Inter,system-ui,sans-serif}fieldset{display:flex;gap:4px;margin:0 0 0 auto;padding:3px;border:1px solid var(--sc-input-border);border-radius:9px}legend{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}button{padding:7px 12px;border:0;border-radius:6px;color:var(--sc-text-secondary);background:transparent;font:500 12px Inter,system-ui,sans-serif;cursor:pointer}button.active{color:var(--sc-green-900);background:var(--sc-nav-active)}button:focus-visible,input:focus-visible{outline:2px solid var(--sc-green-500);outline-offset:2px}@media(max-width:600px){.range-control{align-items:stretch}.range-control label{flex:1;min-width:130px}fieldset{margin-left:0}}
  `],
})
export class DashboardRangeControlComponent {
  readonly range = input.required<AnalyticsRange>();
  readonly granularity = input<'day' | 'week'>('day');
  readonly showGranularity = input(false);
  readonly rangeChange = output<AnalyticsRange>();
  readonly granularityChange = output<'day' | 'week'>();

  fromChanged(event: Event): void {
    this.rangeChange.emit({ ...this.range(), from: (event.target as HTMLInputElement).value });
  }

  toChanged(event: Event): void {
    this.rangeChange.emit({ ...this.range(), to: (event.target as HTMLInputElement).value });
  }
}
