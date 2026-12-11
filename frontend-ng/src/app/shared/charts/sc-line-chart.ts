import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { bandPath, chartGeometry, ChartPoint } from './chart-math';

export interface LineChartPoint { x: string | number; y: number; p90?: number; confidence?: number }

@Component({
  selector: 'sc-line-chart',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure class="chart" role="img" [attr.aria-label]="ariaLabel()">
      @if (points().length) {
        <svg viewBox="0 0 640 280" preserveAspectRatio="xMidYMid meet" (pointermove)="onPointerMove($event)" (pointerleave)="hovered.set(null)">
          @for (tick of yTicks(); track tick) {
            <line class="grid" x1="48" x2="624" [attr.y1]="tickY(tick)" [attr.y2]="tickY(tick)" />
            <text class="axis-label" x="40" [attr.y]="tickY(tick) + 4" text-anchor="end">{{ tick | number:'1.0-2' }}</text>
          }
          @if (bandD()) { <path class="band" [attr.d]="bandD()" /> }
          <path class="line" [attr.d]="lineD()" />
          @for (point of geometry().coordinates; track $index) {
            <circle class="dot" [attr.cx]="point.x" [attr.cy]="point.y" r="3" />
          }
          <text class="axis-title" x="12" y="18">{{ yLabel() }}</text>
          @if (hovered(); as active) {
            <line class="crosshair" [attr.x1]="active.x" [attr.x2]="active.x" y1="16" y2="250" />
            <circle class="active-dot" [attr.cx]="active.x" [attr.cy]="active.y" r="5" />
            <g class="tooltip" [attr.transform]="'translate(' + tooltipX(active.x) + ',24)'">
              <rect width="150" height="50" rx="6" />
              <text x="9" y="19">{{ active.label }}</text>
              <text x="9" y="38">{{ yLabel() }}: {{ active.value | number:'1.0-3' }}</text>
            </g>
          }
        </svg>
      } @else {
        <div class="empty">No trend points in this date range.</div>
      }
    </figure>
  `,
  styles: [`
    :host{display:block}.chart{margin:0;width:100%}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.axis-label,.axis-title{fill:var(--sc-chart-axis);font:11px Inter,system-ui,sans-serif}.band{fill:var(--sc-chart-1);opacity:.14}.line{fill:none;stroke:var(--sc-chart-1);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.dot{fill:var(--sc-chart-1);stroke:var(--sc-bg-surface);stroke-width:1.5}.crosshair{stroke:var(--sc-chart-axis);stroke-dasharray:3 4;opacity:.55}.active-dot{fill:var(--sc-chart-3);stroke:white;stroke-width:2}.tooltip rect{fill:var(--sc-green-900)}.tooltip text{fill:white;font:11px Inter,system-ui,sans-serif}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}
  `],
})
export class ScLineChartComponent {
  readonly points = input<LineChartPoint[]>([]);
  readonly yLabel = input('Value');
  readonly xType = input<'date' | 'hour'>('date');
  readonly ariaLabel = input('Line chart');
  readonly hovered = signal<{ index: number; x: number; y: number; label: string; value: number } | null>(null);
  readonly chartPoints = computed<ChartPoint[]>(() => this.points().map(point => ({ x: this.xValue(point.x), y: point.y })));
  readonly geometry = computed(() => chartGeometry(this.chartPoints(), 640, 280, { top: 24, right: 16, bottom: 30, left: 48 }));
  readonly lineD = computed(() => this.geometry().path);
  readonly yTicks = computed(() => {
    const [min, max] = this.geometry().yScale.domain;
    const step = (max - min) / 4;
    return Array.from({ length: 5 }, (_, i) => min + step * i);
  });
  readonly tickY = (value: number): number => this.geometry().yScale.map(value);
  readonly bandD = computed(() => {
    const pts = this.points().filter((point): point is LineChartPoint & { p90: number } => point.p90 !== undefined);
    if (!pts.length) return '';
    const { xScale, yScale } = this.geometry();
    return bandPath(pts.map(point => ({ x: this.xValue(point.x), lower: point.y, upper: point.p90 })), xScale, yScale);
  });

  onPointerMove(event: PointerEvent): void {
    const data = this.points();
    if (!data.length) return;
    const svg = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    if (!svg.width) return;
    const position = (event.clientX - svg.left) * 640 / svg.width;
    const coords = this.geometry().coordinates;
    const index = coords.reduce((best, point, candidate) => Math.abs(point.x - position) < Math.abs(coords[best].x - position) ? candidate : best, 0);
    const point = coords[index];
    this.hovered.set({ index, x: point.x, y: point.y, label: String(data[index].x), value: data[index].y });
  }

  private xValue(value: string | number): number { return this.xType() === 'hour' ? Number(value) : Date.parse(String(value)); }
  tooltipX(x: number): number { return x > 470 ? x - 158 : x + 8; }
}
