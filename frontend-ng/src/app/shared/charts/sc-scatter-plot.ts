import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ScatterPoint } from '../../features/dashboard/dashboard-model';
import { niceTicks, scaleLinear, scatterSample } from './chart-math';

const WIDTH = 640;
const HEIGHT = 320;
const PLOT = { left: 54, right: 16, top: 20, bottom: 46 };

@Component({
  selector: 'sc-scatter-plot', standalone: true, imports: [DecimalPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure role="img" [attr.aria-label]="ariaLabel()">
      @if (points().length) {
        <svg viewBox="0 0 640 320" preserveAspectRatio="xMidYMid meet" (pointermove)="onPointerMove($event)" (pointerleave)="hovered.set(null)">
          @for (tick of yTicks(); track tick) { <line class="grid" [attr.x1]="PLOT.left" [attr.x2]="WIDTH - PLOT.right" [attr.y1]="yScale().map(tick)" [attr.y2]="yScale().map(tick)" /><text class="axis-label" [attr.x]="PLOT.left - 7" [attr.y]="yScale().map(tick) + 4" text-anchor="end">{{ tick | number:'1.0-1' }}</text> }
          @for (tick of xTicks(); track tick) { <text class="axis-label" [attr.x]="xScale().map(tick)" [attr.y]="HEIGHT - 18" text-anchor="middle">{{ tick | number:'1.0-1' }}</text> }
          @for (point of sampledPoints(); track $index) { <circle class="point" [attr.cx]="xScale().map(point.x)" [attr.cy]="yScale().map(point.y)" r="2.3"><title>{{ point.panelId }} · {{ point.timestamp }} · {{ point.x }}, {{ point.y }}</title></circle> }
          <text class="axis-title" x="336" y="315" text-anchor="middle">{{ xLabel() }}</text><text class="axis-title" transform="translate(13 170) rotate(-90)" text-anchor="middle">{{ yLabel() }}</text>
          @if (hovered(); as active) { <circle class="active-point" [attr.cx]="active.cx" [attr.cy]="active.cy" r="5" /><g class="tooltip" [attr.transform]="'translate(' + tooltipX(active.cx) + ',' + tooltipY(active.cy) + ')'" ><rect width="210" height="55" rx="6"/><text x="8" y="18">{{ active.point.panelId }}</text><text x="8" y="37">{{ active.point.timestamp }}</text><text x="8" y="50">{{ active.point.x | number:'1.0-3' }}, {{ active.point.y | number:'1.0-2' }}</text></g> }
        </svg>
      } @else { <p class="empty">No scatter points in this date range.</p> }
      @if (sampled()) { <figcaption>Showing {{ sampledPoints().length | number }} of {{ totalPoints() | number }} points (sampled)</figcaption> }
    </figure>
  `,
  styles: [`:host{display:block}figure{margin:0}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.axis-label,.axis-title{fill:var(--sc-chart-axis);font:10px Inter,system-ui,sans-serif}.point{fill:var(--sc-chart-1);opacity:.62}.active-point{fill:var(--sc-chart-3);stroke:white;stroke-width:2}.tooltip rect{fill:var(--sc-green-900)}.tooltip text{fill:white;font:9px Inter,system-ui,sans-serif}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}figcaption{margin-top:7px;text-align:right;color:var(--sc-text-secondary);font:11px Inter,system-ui,sans-serif}`],
})
export class ScScatterPlotComponent {
  readonly points = input<ScatterPoint[]>([]);
  readonly totalPoints = input(0);
  readonly sampled = input(false);
  readonly xLabel = input('X');
  readonly yLabel = input('Y');
  readonly ariaLabel = input('Scatter plot');
  readonly hovered = signal<{ point: ScatterPoint; cx: number; cy: number } | null>(null);
  readonly sampledPoints = computed(() => scatterSample(this.points(), 2000));
  readonly xScale = computed(() => scaleLinear(this.sampledPoints().map(point => point.x), [PLOT.left, WIDTH - PLOT.right], 0.05));
  readonly yScale = computed(() => scaleLinear(this.sampledPoints().map(point => point.y), [HEIGHT - PLOT.bottom, PLOT.top], 0.05));
  readonly xTicks = computed(() => niceTicks(...this.xScale().domain, 5));
  readonly yTicks = computed(() => niceTicks(...this.yScale().domain, 5));
  protected readonly PLOT = PLOT;
  protected readonly WIDTH = WIDTH;
  protected readonly HEIGHT = HEIGHT;

  onPointerMove(event: PointerEvent): void {
    const svg = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    if (!svg.width) return;
    const x = (event.clientX - svg.left) * WIDTH / svg.width;
    const y = (event.clientY - svg.top) * HEIGHT / svg.height;
    let best: { point: ScatterPoint; cx: number; cy: number; distance: number } | null = null;
    for (const point of this.sampledPoints()) {
      const cx = this.xScale().map(point.x); const cy = this.yScale().map(point.y);
      const distance = (cx - x) ** 2 + (cy - y) ** 2;
      if (!best || distance < best.distance) best = { point, cx, cy, distance };
    }
    this.hovered.set(best && best.distance < 400 ? best : null);
  }

  tooltipX(x: number): number { return x > WIDTH - 220 ? x - 218 : x + 8; }
  tooltipY(y: number): number { return y > HEIGHT - 70 ? y - 64 : y + 8; }
}
