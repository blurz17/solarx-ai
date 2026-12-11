import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { LineChartPoint } from '../../shared/charts/sc-line-chart';
import { chartGeometry, ChartPoint } from '../../shared/charts/chart-math';

/** A two-series date chart sharing one power scale; no confidence band is implied. */
@Component({
  selector: 'sc-dual-line-chart', standalone: true, imports: [DecimalPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure role="img" [attr.aria-label]="ariaLabel()">
      <svg viewBox="0 0 640 280" preserveAspectRatio="xMidYMid meet">
        @for (tick of yTicks(); track tick) { <line class="grid" x1="48" x2="624" [attr.y1]="tickY(tick)" [attr.y2]="tickY(tick)"/><text class="axis-label" x="40" [attr.y]="tickY(tick)+4" text-anchor="end">{{ tick | number:'1.0-2' }}</text> }
        <path class="actual-line" [attr.d]="actualGeometry().path"/><path class="expected-line" [attr.d]="expectedGeometry().path"/>
        @for (point of actualGeometry().coordinates; track $index) { <circle class="actual-dot" [attr.cx]="point.x" [attr.cy]="point.y" r="3"><title>{{ actual()[$index].x }} actual: {{ actual()[$index].y }} kW</title></circle> }
        @for (point of expectedGeometry().coordinates; track $index) { <circle class="expected-dot" [attr.cx]="point.x" [attr.cy]="point.y" r="3"><title>{{ expected()[$index].x }} expected: {{ expected()[$index].y }} kW</title></circle> }
      </svg>
    </figure>`,
  styles: [`:host,figure{display:block;width:100%;margin:0}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid)}.axis-label{fill:var(--sc-chart-axis);font:11px Inter,system-ui,sans-serif}.actual-line,.expected-line{fill:none;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.actual-line{stroke:var(--sc-chart-1)}.expected-line{stroke:var(--sc-chart-3);stroke-dasharray:7 5}.actual-dot{fill:var(--sc-chart-1)}.expected-dot{fill:var(--sc-chart-3)}`],
})
export class ScDualLineChartComponent {
  readonly actual = input<LineChartPoint[]>([]);
  readonly expected = input<LineChartPoint[]>([]);
  readonly ariaLabel = input('Actual and expected power by date');
  private readonly xDates = computed(() => [...new Set([...this.actual(), ...this.expected()].map(point => String(point.x)))].sort());
  private readonly xDomain = computed<[number, number]>(() => {
    const values = this.xDates().map(date => Date.parse(date));
    if (!values.length) return [0, 1];
    if (values.length === 1) return [values[0] - 43_200_000, values[0] + 43_200_000];
    return [values[0], values[values.length - 1]];
  });
  private readonly geometry = computed(() => {
    const series = [...this.actual(), ...this.expected()];
    const values = series.map(point => point.y);
    let min = values.length ? Math.min(...values) : 0;
    let max = values.length ? Math.max(...values) : 1;
    if (min === max) { min -= 1; max += 1; }
    const padding = (max - min) * .08;
    const points: ChartPoint[] = series.map(point => ({ x: Date.parse(String(point.x)), y: point.y }));
    return chartGeometry(points, 640, 280, { top: 24, right: 16, bottom: 30, left: 48 }, [min - padding, max + padding], this.xDomain());
  });
  readonly actualGeometry = computed(() => chartGeometry(this.actual().map(point => ({ x: Date.parse(String(point.x)), y: point.y })), 640, 280, { top: 24, right: 16, bottom: 30, left: 48 }, this.geometry().yScale.domain, this.xDomain()));
  readonly expectedGeometry = computed(() => chartGeometry(this.expected().map(point => ({ x: Date.parse(String(point.x)), y: point.y })), 640, 280, { top: 24, right: 16, bottom: 30, left: 48 }, this.geometry().yScale.domain, this.xDomain()));
  readonly yTicks = computed(() => { const [min, max] = this.geometry().yScale.domain; return Array.from({ length: 5 }, (_, i) => min + (max - min) * i / 4); });
  tickY(value: number): number { return this.geometry().yScale.map(value); }
}
