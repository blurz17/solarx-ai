import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { chartGeometry, ChartPoint, dateTicks, linePath } from './chart-math';

export interface LineChartPoint { x: string | number; y: number; p90?: number; confidence?: number }
export interface LineChartGap { x: string | number; y: null; p90?: null; confidence?: number }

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
          @for (tick of xTicks(); track tick.label) { <text class="axis-label x-tick" [attr.x]="tick.position" y="270" [attr.text-anchor]="tick.anchor">{{ tick.label }}</text> }
          @for (path of seriesPaths(); track $index) { <path class="line" [attr.d]="path" /> }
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
    :host{display:block}.chart{margin:0;width:100%}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.axis-label,.axis-title{fill:var(--sc-chart-axis);font:11px Inter,system-ui,sans-serif}.line{fill:none;stroke:var(--sc-chart-1);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}.dot{fill:var(--sc-chart-1);stroke:var(--sc-bg-surface);stroke-width:1.5}.crosshair{stroke:var(--sc-chart-axis);stroke-dasharray:3 4;opacity:.55}.active-dot{fill:var(--sc-chart-3);stroke:white;stroke-width:2}.tooltip rect{fill:var(--sc-green-900)}.tooltip text{fill:white;font:11px Inter,system-ui,sans-serif}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}
  `],
})
export class ScLineChartComponent {
  readonly points = input<(LineChartPoint | LineChartGap)[]>([]);
  readonly yLabel = input('Value');
  readonly xType = input<'date' | 'hour'>('date');
  readonly xDomain = input<[string | number, string | number] | null>(null);
  readonly ariaLabel = input('Line chart');
  readonly hovered = signal<{ index: number; x: number; y: number; label: string; value: number } | null>(null);
  readonly chartPoints = computed<ChartPoint[]>(() => this.points().filter((point): point is LineChartPoint => point.y !== null).map(point => ({ x: this.xValue(point.x), y: point.y })));
  readonly xDomainValue = computed(() => {
    const domain = this.xDomain();
    return domain ? [this.xValue(domain[0]), this.xValue(domain[1])] as [number, number] : undefined;
  });
  readonly geometry = computed(() => chartGeometry(this.chartPoints(), 640, 280, { top: 24, right: 16, bottom: 30, left: 48 }, undefined, this.xDomainValue()));
  readonly seriesPaths = computed(() => {
    const groups: ChartPoint[][] = [];
    for (const point of this.points()) {
      if (point.y === null) { if (groups.length && groups[groups.length - 1].length) groups.push([]); continue; }
      if (!groups.length) groups.push([]);
      groups[groups.length - 1].push({ x: this.xValue(point.x), y: point.y });
    }
    const { xScale, yScale } = this.geometry();
    return groups.filter(group => group.length).map(group => linePath(group, xScale, yScale));
  });
  readonly xScale = computed(() => this.geometry().xScale);
  readonly lineD = computed(() => this.geometry().path);
  readonly xTicks = computed(() => {
    const domain = this.xDomain();
    if (this.xType() !== 'date' || !domain) return [] as { label: string; position: number; anchor: 'start' | 'middle' | 'end' }[];
    const startRaw = String(domain[0]);
    const endRaw = String(domain[1]);
    const scale = this.xScale();
    if (startRaw.includes('T') || endRaw.includes('T')) {
      const sMs = this.xValue(startRaw);
      const eMs = this.xValue(endRaw);
      const fmt = (ms: number) => {
        const d = new Date(ms);
        return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}h`;
      };
      const steps = 4;
      return Array.from({ length: steps + 1 }, (_, i) => {
        const ms = sMs + ((eMs - sMs) * i) / steps;
        const anchor: 'start' | 'middle' | 'end' = i === 0 ? 'start' : i === steps ? 'end' : 'middle';
        return { label: fmt(ms), position: scale.map(ms), anchor };
      });
    }
    const [start, end] = [startRaw, endRaw].sort();
    const interior = dateTicks([start, end], 5)
      .filter(date => date > start && date < end)
      .map(label => ({ label, position: scale.map(this.xValue(label)), anchor: 'middle' as const }))
      .filter(tick => tick.position - 35 > 48 && tick.position + 35 < 624);
    return [
      { label: start, position: scale.map(this.xValue(start)), anchor: 'start' as const },
      ...interior,
      { label: end, position: scale.map(this.xValue(end)), anchor: 'end' as const },
    ];
  });
  readonly yTicks = computed(() => {
    const [min, max] = this.geometry().yScale.domain;
    const step = (max - min) / 4;
    return Array.from({ length: 5 }, (_, i) => min + step * i);
  });
  readonly tickY = (value: number): number => this.geometry().yScale.map(value);
  readonly bandD = computed(() => '');

  onPointerMove(event: PointerEvent): void {
    const data = this.points().filter((point): point is LineChartPoint => point.y !== null);
    if (!data.length) return;
    const svg = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
    if (!svg.width) return;
    const position = (event.clientX - svg.left) * 640 / svg.width;
    const coords = this.geometry().coordinates;
    if (!data.length) return;
    const selected = coords.reduce((best, point, candidate) => Math.abs(point.x - position) < Math.abs(coords[best].x - position) ? candidate : best, 0);
    const point = coords[selected];
    this.hovered.set({ index: selected, x: point.x, y: point.y, label: String(data[selected].x), value: data[selected].y });
  }

  private xValue(value: string | number): number { return this.xType() === 'hour' ? Number(value) : Date.parse(String(value)); }
  tooltipX(x: number): number { return x > 470 ? x - 158 : x + 8; }
}
