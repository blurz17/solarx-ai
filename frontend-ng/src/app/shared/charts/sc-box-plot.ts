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
            <text class="label feature" x="140" [attr.y]="y + 4" text-anchor="end">{{ item.feature }}</text>
            <line class="whisker" [attr.x1]="geom.minX" [attr.x2]="geom.maxX" [attr.y1]="y" [attr.y2]="y" />
            <line class="whisker" [attr.x1]="geom.minX" [attr.x2]="geom.minX" [attr.y1]="y - 7" [attr.y2]="y + 7" />
            <line class="whisker" [attr.x1]="geom.maxX" [attr.x2]="geom.maxX" [attr.y1]="y - 7" [attr.y2]="y + 7" />
            <rect class="box" [attr.x]="geom.q1X" [attr.y]="y - 10" [attr.width]="boxWidth(geom.q1X, geom.q3X)" height="20" rx="3"><title>{{ item.feature }}: Q1 {{ item.q1 }}, median {{ item.median }}, Q3 {{ item.q3 }}</title></rect>
            <line class="median" [attr.x1]="geom.medianX" [attr.x2]="geom.medianX" [attr.y1]="y - 10" [attr.y2]="y + 10" />
            @for (x of geom.outlierXs; track $index) { <circle class="outlier" [attr.cx]="x" [attr.cy]="y" r="3"><title>{{ item.feature }} outlier: {{ item.outliers[$index] }}</title></circle> }
          }
        </svg>
      } @else { <p class="empty">No quartile data in this date range.</p> }
    </figure>
  `,
  styles: [`:host{display:block}figure{margin:0}svg{display:block;width:100%;height:auto;overflow:visible}.grid{stroke:var(--sc-chart-grid);stroke-width:1}.label{fill:var(--sc-chart-axis);font:10px Inter,system-ui,sans-serif}.feature{font-size:11px}.whisker{stroke:var(--sc-chart-2);stroke-width:2}.box{fill:var(--sc-chart-1);fill-opacity:.28;stroke:var(--sc-chart-1);stroke-width:2}.median{stroke:var(--sc-green-900);stroke-width:2.5}.outlier{fill:var(--sc-chart-3)}.empty{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}`],
})
export class ScBoxPlotComponent {
  readonly series = input<QuartileSeries[]>([]);
  readonly ariaLabel = input('Quartile box plot');
  readonly axisY = 36;
  readonly scale = computed(() => {
    const values = this.series().flatMap(item => [item.min, item.max, ...item.outliers]);
    return scaleLinear(values, [156, 620], 0.04);
  });
  readonly geometry = computed(() => boxPlotGeometry(this.series(), [156, 620]));
  readonly ticks = computed(() => niceTicks(...this.scale().domain, 5));
  readonly viewHeight = computed(() => Math.max(100, 72 + this.series().length * 48));
  rowY(index: number): number { return 68 + index * 48; }
  boxWidth(q1: number, q3: number): number { return Math.max(1, q3 - q1); }
}
