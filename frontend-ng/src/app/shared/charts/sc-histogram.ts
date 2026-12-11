import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { AnalyticsBin, AnalyticsStats } from '../../features/dashboard/dashboard-model';
import { niceTicks } from './chart-math';

@Component({
  selector: 'sc-histogram',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart" role="img" [attr.aria-label]="ariaLabel()">
      @if (bins().length) {
        <svg viewBox="0 0 640 280" preserveAspectRatio="xMidYMid meet">
          @for (tick of yTicks(); track tick) {
            <line class="grid" x1="48" x2="624" [attr.y1]="tickY(tick)" [attr.y2]="tickY(tick)" />
            <text class="axis-label" x="40" [attr.y]="tickY(tick) + 4" text-anchor="end">{{ tick }}</text>
          }
          @for (bin of bins(); track $index) {
            <rect class="bar" [attr.x]="barX($index)" [attr.y]="tickY(bin.count)" [attr.width]="barWidth" [attr.height]="barHeight(bin.count)" rx="2"><title>{{ bin.from | number:'1.0-2' }}–{{ bin.to | number:'1.0-2' }} {{ unit() }}: {{ bin.count }}</title></rect>
          }
          @if (bins().length <= 12) {
            @for (bin of bins(); track $index) { <text class="axis-label" [attr.x]="barX($index) + barWidth / 2" y="264" text-anchor="middle">{{ bin.from | number:'1.0-2' }}</text> }
          }
          <text class="axis-title" x="12" y="18">Count</text>
          <text class="axis-title" x="336" y="278" text-anchor="middle">{{ feature() }} ({{ unit() }})</text>
        </svg>
      } @else {
        <div class="empty">No distribution data in this date range.</div>
      }
      @if (stats(); as summary) { <figcaption>Min {{ summary.min | number:'1.0-2' }} · Max {{ summary.max | number:'1.0-2' }} · Mean {{ summary.mean | number:'1.0-2' }} · Median {{ summary.median | number:'1.0-2' }} · {{ summary.count }} readings</figcaption> }
    </figure>
  `,
  styles: [`
    :host{display:block}.chart{margin:0;width:100%}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.axis-label,.axis-title{fill:var(--sc-chart-axis);font:10px Inter,system-ui,sans-serif}.bar{fill:var(--sc-chart-1)}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}figcaption{margin-top:8px;color:var(--sc-text-secondary);font:12px Inter,system-ui,sans-serif}
  `],
})
export class ScHistogramComponent {
  readonly bins = input<AnalyticsBin[]>([]);
  readonly feature = input('');
  readonly unit = input('');
  readonly stats = input<AnalyticsStats | null>(null);
  readonly ariaLabel = input('Histogram');
  readonly yTicks = computed(() => niceTicks(0, Math.max(0, ...this.bins().map(bin => bin.count)), 4));
  tickY(value: number): number {
    const max = Math.max(1, ...this.bins().map(bin => bin.count));
    return 250 - value / max * 222;
  }
  barX(index: number): number { return 49 + index * 576 / Math.max(1, this.bins().length); }
  get barWidth(): number { return 576 / Math.max(1, this.bins().length) - 2; }
  barHeight(count: number): number { return count === 0 ? 0 : 250 - this.tickY(count); }
}
