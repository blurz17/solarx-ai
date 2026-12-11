import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { QuartileSeries } from '../../features/dashboard/dashboard-model';
import { boxPlotGeometry, niceTicks, scaleLinear } from './chart-math';

@Component({
  selector: 'sc-box-plot', standalone: true, imports: [DecimalPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure role="img" [attr.aria-label]="ariaLabel()">
      @if (series().length) {
        <svg [attr.viewBox]="'0 0 640 ' + viewHeight()" preserveAspectRatio="xMidYMid meet">
          @for (tick of ticks(); track tick) { <line class="grid" x1="150" x2="624" [attr.y1]="axisY" [attr.y2]="axisY" [attr.x1]="scale().map(tick)" [attr.x2]="scale().map(tick)" /><text class="label" [attr.x]="scale().map(tick)" [attr.y]="axisY + 18" text-anchor="middle">{{ tick | number:'1.0-2' }}</text> }
          @for (item of series(); track item.feature; let i = $index) {
            @let y = rowY(i);
            @let geom = geometry()[i];
            <text class="label feature" x="140" [attr.y]="y + 4" text-anchor="end">{{ item.displayName ?? item.feature }}</text>
            <line class="whisker" [attr.x1]="geom.minX" [attr.x2]="geom.maxX" [attr.y1]="y" [attr.y2]="y" />
            <line class="whisker" [attr.x1]="geom.minX" [attr.x2]="geom.minX" [attr.y1]="y - 7" [attr.y2]="y + 7" />
            <line class="whisker" [attr.x1]="geom.maxX" [attr.x2]="geom.maxX" [attr.y1]="y - 7" [attr.y2]="y + 7" />
            <rect class="box" [attr.x]="geom.q1X" [attr.y]="y - 10" [attr.width]="boxWidth(geom.q1X, geom.q3X)" height="20" rx="3"><title>{{ item.feature }}: Q1 {{ item.q1 }}, median {{ item.median }}, Q3 {{ item.q3 }}</title></rect>
            <line class="median" [attr.x1]="geom.medianX" [attr.x2]="geom.medianX" [attr.y1]="y - 10" [attr.y2]="y + 10" />
            @for (label of valueLabels(item, geom); track label.value) { <text class="value-label" [attr.x]="label.x" [attr.y]="y + 26" [attr.text-anchor]="label.anchor"><title>{{ label.roles.join(' and ') }}: {{ label.value }}</title>{{ label.value | number:'1.0-2' }}</text> }
            @for (x of geom.outlierXs; track $index) { <circle class="outlier" [attr.cx]="x" [attr.cy]="y" r="4"><title>{{ outlierLabel(item, item.outliers[$index]) }}</title></circle> }
          }
        </svg>
        <figcaption class="legend"><span><i class="box-key"></i>Box: Q1–Q3; center line: median</span><span><i class="whisker-key"></i>Whiskers: lowest/highest non-outlier values</span><span><i class="outlier-key"></i>Outlier: reading beyond 1.5×IQR (hover a dot for its value)</span></figcaption>
      } @else { <p class="empty">No quartile data in this date range.</p> }
    </figure>
  `,
  styles: [`:host{display:block}figure{margin:0}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.label{fill:var(--sc-chart-axis);font:10px Inter,system-ui,sans-serif}.feature{font-size:11px}.value-label{fill:var(--sc-text-secondary);font:9px Inter,system-ui,sans-serif}.whisker{stroke:var(--sc-chart-2);stroke-width:2}.box{fill:var(--sc-chart-1);fill-opacity:.28;stroke:var(--sc-chart-1);stroke-width:2}.median{stroke:var(--sc-green-900);stroke-width:2.5}.outlier{fill:var(--sc-chart-3);stroke:var(--sc-bg-surface);stroke-width:1}.legend{display:flex;flex-wrap:wrap;gap:8px 18px;margin:6px 0 0 150px;color:var(--sc-text-secondary);font:10px Inter,system-ui,sans-serif}.legend span{display:inline-flex;align-items:center;gap:5px}.legend i{display:inline-block;flex:none;width:14px;height:8px}.box-key{border:1px solid var(--sc-chart-1);background:var(--sc-chart-1);opacity:.5}.whisker-key{height:2px!important;background:var(--sc-chart-2)}.outlier-key{width:8px!important;height:8px!important;border-radius:50%;background:var(--sc-chart-3)}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}@media(max-width:600px){.legend{margin-left:0}}`],
})
export class ScBoxPlotComponent {
  readonly series = input<QuartileSeries[]>([]);
  readonly ariaLabel = input('Quartile box plot');
  readonly axisY = 36;
  readonly scale = computed(() => {
    const values = this.series().flatMap(item => [item.whiskerMin ?? item.min, item.q1, item.median, item.q3, item.whiskerMax ?? item.max, ...item.outliers]);
    return scaleLinear(values, [156, 620], 0.04);
  });
  readonly geometry = computed(() => boxPlotGeometry(this.series(), [156, 620]));
  readonly ticks = computed(() => niceTicks(...this.scale().domain, 5));
  readonly viewHeight = computed(() => Math.max(132, 108 + this.series().length * 72));
  rowY(index: number): number { return 68 + index * 72; }
  boxWidth(q1: number, q3: number): number { return Math.max(1, q3 - q1); }
  valueLabels(item: QuartileSeries, geometry: ReturnType<typeof boxPlotGeometry>[number]): { value: number; roles: string[]; x: number; anchor: 'start' | 'middle' | 'end' }[] {
    const stats = [
      { value: item.whiskerMin ?? item.min, role: 'Lower whisker', x: geometry.minX },
      { value: item.q1, role: 'Q1', x: geometry.q1X },
      { value: item.median, role: 'Median', x: geometry.medianX },
      { value: item.q3, role: 'Q3', x: geometry.q3X },
      { value: item.whiskerMax ?? item.max, role: 'Upper whisker', x: geometry.maxX },
    ];
    const grouped = new Map<number, { value: number; roles: string[]; x: number }>();
    for (const stat of stats) {
      const current = grouped.get(stat.value);
      if (current) current.roles.push(stat.role);
      else grouped.set(stat.value, { value: stat.value, roles: [stat.role], x: stat.x });
    }
    return [...grouped.values()].map(label => ({
      ...label,
      anchor: label.x <= 170 ? 'start' : label.x >= 606 ? 'end' : 'middle',
    }));
  }
  outlierLabel(item: QuartileSeries, value: number): string {
    const iqr = item.q3 - item.q1;
    const side = value < item.q1 - 1.5 * iqr ? 'below the lower' : 'above the upper';
    return `${item.displayName ?? item.feature} outlier value ${value}; ${side} 1.5×IQR boundary`;
  }
}
