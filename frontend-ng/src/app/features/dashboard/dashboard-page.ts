import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ScMetricComponent } from '../../shared/ui/metric';
import { ScEmptyStateComponent } from '../../shared/ui/empty-state';
import { ScLineChartComponent, LineChartGap, LineChartPoint } from '../../shared/charts/sc-line-chart';
import { ScHistogramComponent } from '../../shared/charts/sc-histogram';
import { ScBoxPlotComponent } from '../../shared/charts/sc-box-plot';
import { ScHeatmapComponent } from '../../shared/charts/sc-heatmap';
import { ScScatterPlotComponent } from '../../shared/charts/sc-scatter-plot';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { DashboardRangeControlComponent } from './dashboard-range-control';
import { DashboardStore } from './dashboard-store';
import { QuartileSeries, SoilingTrendPoint } from './dashboard-model';

const FEATURES = [
  ['irradiation', 'Irradiation'], ['moduleTemperature', 'Module temperature'], ['ambientTemperature', 'Ambient temperature'],
  ['relativeHumidity', 'Relative humidity'], ['cloudCover', 'Cloud cover'], ['windSpeed', 'Wind speed'], ['hour', 'Hour of day'],
];

@Component({
  selector: 'sc-dashboard-page',
  standalone: true,
  imports: [DecimalPipe, PercentPipe, RouterLink, PageHeadingComponent, DashboardRangeControlComponent, ScLineChartComponent, ScHistogramComponent, ScBoxPlotComponent, ScHeatmapComponent, ScScatterPlotComponent, ScMetricComponent, ScEmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Dashboard" subtitle="A clear view of your solar operation." />
    <div class="toolbar">
      <sc-dashboard-range-control [range]="store.range()" (rangeChange)="store.setRange($event.from, $event.to)" />
      <button class="latest-dates" type="button" [disabled]="store.latestDatesLoading()" (click)="store.jumpToLatestDatasetDates()">
        {{ store.latestDatesLoading() ? 'Finding dataset dates…' : 'Jump to latest dataset dates' }}
      </button>
      @if (store.rangeError(); as rangeError) { <p class="range-error" role="alert">{{ rangeError }}</p> }
      @if (store.latestDatesMessage(); as message) { <p class="range-error" role="status">{{ message }}</p> }
    </div>

    <section class="kpis" aria-label="Solar performance indicators">
      @if (store.kpis().data; as kpi) {
        <sc-metric label="Total solar panels" [value]="kpi.totalPanels | number:'1.0-0'" subLabel="Across your workspace" />
        <sc-metric label="Average soiling ratio" [value]="kpi.averageSoilingRatio | percent:'1.1-1'" subLabel="Derived from performance ratio, weather-corrected" [delta]="absolute(kpi.deltas.averageSoilingRatio, true)" [deltaNegative]="kpi.deltas.averageSoilingRatio < 0" [periodDays]="kpi.deltas.periodDays" />
        <sc-metric label="Panels requiring cleaning" [value]="kpi.panelsRequiringCleaning | number:'1.0-0'" [delta]="absolute(kpi.deltas.panelsRequiringCleaning, false)" [deltaNegative]="kpi.deltas.panelsRequiringCleaning < 0" [periodDays]="kpi.deltas.periodDays" />
        <sc-metric label="Fleet performance ratio" [value]="kpi.fleetPerformanceRatio | percent:'1.1-1'" subLabel="Selected date range" />
        <sc-metric label="Energy lost" [value]="(kpi.energyLostKwh | number:'1.0-1') + ' kWh'" subLabel="Selected date range" />
      } @else if (store.kpis().status === 'loading') {
        @for (_ of [1,2,3,4,5]; track $index) { <sc-metric label="Loading" [loading]="true" /> }
      } @else if (store.kpis().status === 'error') {
        @for (label of kpiLabels; track label) { <sc-metric [label]="label" [error]="'Could not load this KPI.'" /> }
      }
    </section>

    @if (store.kpis().data?.totalPanels === 0) {
      <div class="cards">
        @for (card of chartTitles; track card) {
          <article class="card"><h2>{{ card }}</h2><sc-empty-state [title]="'Upload a dataset to see ' + card.toLowerCase()" subtitle="No analytics are available for this date range."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state></article>
        }
      </div>
    } @else {
      @if (isRangeEmpty()) { <sc-empty-state title="No analytics in this date range" subtitle="KPIs are currently zero and the soiling trend has no points. Choose another date range to explore available readings."></sc-empty-state> }
      <div class="cards">
        <article class="card">
          <header><div><h2>Soiling over time</h2><p>Average soiling ratio and 90th percentile</p></div><sc-dashboard-range-control [range]="store.range()" [granularity]="store.granularity()" [showGranularity]="true" (rangeChange)="store.setRange($event.from, $event.to)" (granularityChange)="store.setGranularity($event)" /></header>
          @if (store.trend().data; as trend) {
            @if (hasConfidentTrend(trend.points)) {
              <sc-line-chart [points]="trendPoints(trend.points)" [xDomain]="[store.range().from, store.range().to]" yLabel="Soiling ratio" xType="date" [ariaLabel]="'Soiling ratio trend, ' + trend.points.length + ' observed ' + trend.granularity + ' data points from ' + store.range().from + ' to ' + store.range().to" />
              <p class="chart-note">Showing every {{ trend.granularity }} bucket across {{ store.range().from }}–{{ store.range().to }}; buckets without confident readings are left blank.</p>
              <div class="confidence"><span>Data confidence</span><strong>{{ meanConfidence(trend.points) | percent:'1.0-0' }} average</strong><span class="confidence-track">@for (point of trend.points; track point.date) { <i [style.opacity]="0.25 + 0.75 * point.confidence" [title]="point.date + ': ' + (point.confidence | percent:'1.0-0')"></i> }</span></div>
            } @else { <sc-empty-state title="No confident soiling data in this date range" subtitle="Readings were found, but none met the minimum confidence needed for a reliable soiling estimate. Try another date range or dataset."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state> }
          } @else if (store.trend().status === 'loading') { <div class="chart-loading">Loading soiling trend…</div> } @else if (store.trend().status === 'error') { <p class="card-error" role="alert">Could not load the soiling trend. <button (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header><div><h2>Distribution</h2><p>Reading frequency across the selected range</p></div><label class="select-label">Feature<select [value]="store.distributionFeature()" (change)="store.setDistributionFeature($any($event.target).value)">@for (feature of distributionFeatures; track feature.value) { <option [value]="feature.value">{{ feature.label }}</option> }</select></label></header>
          @if (store.distribution().data; as distribution) { @if (distribution.stats.count) { <sc-histogram [bins]="distribution.bins" [feature]="distribution.feature" [unit]="distribution.unit" [stats]="distribution.stats" [ariaLabel]="distribution.feature + ' distribution histogram'" /> } @else { <sc-empty-state title="No distribution data in this date range" subtitle="Choose another date range or upload a dataset."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state> } }
          @else if (store.distribution().status === 'loading') { <div class="chart-loading">Loading distribution…</div> }
          @else if (store.distribution().status === 'error') { <p class="card-error" role="alert">Could not load distribution. <button (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header><div><h2>Box plot</h2><p>Quartiles, non-outlier whiskers, and outlying readings</p></div><label class="select-label">Feature<select [value]="store.quartileFeature()" (change)="setQuartileFeature($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value">{{ feature.label }}</option> }</select></label></header>
          @if (store.quartiles().data; as result) { @if (result.series.length) { <sc-box-plot [series]="boxPlotSeries(result.series)" ariaLabel="Quartile box plot for selected feature" /> } @else { <sc-empty-state title="No quartiles in this date range" subtitle="Choose another date range or upload a dataset."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state> } }
          @else if (store.quartilesStatus() === 'loading') { <div class="chart-loading">Loading quartiles…</div> } @else if (store.quartilesStatus() === 'error') { <p class="card-error" role="alert">Could not load quartiles. <button (click)="store.reload()">Retry</button></p> }
        </article>

          <article class="card"><header><div><h2>Correlation heatmap</h2><p>Pearson relationships across all available features</p></div></header>
          @if (store.correlation().data; as result) { @if (result.features.length) { <sc-heatmap [features]="result.features" [matrix]="result.matrix" ariaLabel="Feature correlation heatmap" /> } @else { <sc-empty-state title="No correlation data in this date range" subtitle="Choose another date range or upload a dataset."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state> } }
          @else if (store.correlationStatus() === 'loading') { <div class="chart-loading">Loading correlations…</div> } @else if (store.correlationStatus() === 'error') { <p class="card-error" role="alert">Could not load correlations. <button (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header><div><h2>Scatter plot</h2><p>Compare two reading features</p></div><div class="axis-selects"><label class="select-label">X<select [value]="store.scatterAxes().x" (change)="setScatterX($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value" [selected]="store.scatterAxes().x === feature.value">{{ feature.label }}</option> }</select></label><label class="select-label">Y<select [value]="store.scatterAxes().y" (change)="setScatterY($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value" [selected]="store.scatterAxes().y === feature.value">{{ feature.label }}</option> }</select></label></div></header>
          @if (store.scatter().data; as result) { @if (result.points.length) { <sc-scatter-plot [points]="result.points" [sampled]="result.sampled" [totalPoints]="result.totalPoints" [xLabel]="labelFor(result.x)" [yLabel]="labelFor(result.y)" [ariaLabel]="labelFor(result.x) + ' by ' + labelFor(result.y) + ' scatter plot'" /> } @else { <sc-empty-state title="No scatter points in this date range" subtitle="Choose another date range or upload a dataset."><a empty-cta routerLink="/upload">Upload a dataset</a></sc-empty-state> } }
          @else if (store.scatterStatus() === 'loading') { <div class="chart-loading">Loading scatter points…</div> } @else if (store.scatterStatus() === 'error') { <p class="card-error" role="alert">Could not load scatter data. <button (click)="store.reload()">Retry</button></p> }
        </article>
      </div>
    }
  `,
  styles: [`
      :host{display:block;min-width:0}.toolbar{display:flex;align-items:end;gap:16px;flex-wrap:wrap;margin:22px 0 20px}.range-error,.card-error{margin:10px 0;color:var(--sc-green-900);font:13px Inter,system-ui,sans-serif}.range-error{padding:10px 12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-mint)}.latest-dates{min-height:38px;padding:8px 16px;border:1px solid var(--sc-green-900);border-radius:10px;background:var(--sc-mint);color:var(--sc-green-900);font:600 13px Inter,system-ui,sans-serif;cursor:pointer}.latest-dates:disabled{opacity:.65;cursor:wait}.latest-dates:focus-visible{outline:2px solid var(--sc-green-500);outline-offset:2px}.kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px;margin-bottom:24px}.cards{display:grid;gap:24px}.card{min-width:0;padding:20px 24px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;overflow:hidden}.card header{display:flex;justify-content:space-between;align-items:start;gap:16px;margin-bottom:14px}h2{margin:0;color:var(--sc-text-primary);font:600 18px Inter,system-ui,sans-serif}.card header p{margin:5px 0 0;color:var(--sc-text-secondary);font:12px Inter,system-ui,sans-serif}.select-label{display:flex;align-items:center;gap:8px;color:var(--sc-text-secondary);font:500 12px Inter,system-ui,sans-serif}select{max-width:210px;min-height:36px;padding:6px 26px 6px 9px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:13px Inter,system-ui,sans-serif}.axis-selects{display:flex;gap:10px}.confidence{display:flex;align-items:center;gap:10px;margin:6px 48px 0;color:var(--sc-text-secondary);font:11px Inter,system-ui,sans-serif}.confidence strong{color:var(--sc-green-700);font-weight:600}.confidence-track{display:flex;flex:1;height:6px;gap:2px;overflow:hidden;border-radius:6px;background:var(--sc-chart-grid)}.confidence-track i{flex:1;height:100%;background:var(--sc-chart-1)}.chart-note{margin:8px 48px 0;color:var(--sc-text-secondary);font:11px Inter,system-ui,sans-serif}.chart-loading{min-height:180px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif;background:linear-gradient(90deg,transparent,var(--sc-bg-app),transparent);animation:pulse 1.4s ease-in-out infinite}a[empty-cta]{display:inline-flex;padding:10px 16px;border-radius:8px;background:var(--sc-green-900);color:white;text-decoration:none;font:600 13px Inter,system-ui,sans-serif}button{padding:4px 8px;border:1px solid var(--sc-input-border);border-radius:6px;background:var(--sc-bg-surface);color:var(--sc-green-900);cursor:pointer}@keyframes pulse{50%{opacity:.55}}@media(max-width:1200px){.kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:767px){.kpis{grid-template-columns:1fr}.card{padding:16px}.card header{flex-direction:column}.axis-selects{width:100%;flex-wrap:wrap}.confidence{margin-right:0;margin-left:0}.chart-note{margin-right:0;margin-left:0}}
  `],
})
export class DashboardPageComponent {
  protected readonly store = inject(DashboardStore);
  protected readonly kpiLabels = ['Total solar panels', 'Average soiling ratio', 'Panels requiring cleaning', 'Fleet performance ratio', 'Energy lost'];
  protected readonly chartTitles = ['Soiling over time', 'Distribution', 'Box plot', 'Correlation heatmap', 'Scatter plot'];
  protected readonly metricFeatures = FEATURES.filter(([key]) => key !== 'hour').map(([value, label]) => ({ value, label }));
  protected readonly distributionFeatures = FEATURES.map(([value, label]) => ({ value, label }));

  constructor() {
    // The store is app-scoped and can outlive this route. Refresh whenever the
    // dashboard page is created so returning after processing a dataset shows
    // the latest analytics for the still-selected range.
    this.store.reload();
  }

  protected isRangeEmpty(): boolean {
    const kpis = this.store.kpis().data;
    const trend = this.store.trend().data;
    return !!kpis && kpis.totalPanels > 0 && kpis.averageSoilingRatio === 0 && kpis.panelsRequiringCleaning === 0 && kpis.fleetPerformanceRatio === 0 && kpis.energyLostKwh === 0 && !!trend && trend.points.length === 0;
  }

  protected trendPoints(points: SoilingTrendPoint[]): (LineChartPoint | LineChartGap)[] {
    return points.map(point => point.averageSoilingRatio === null
      ? { x: point.date, y: null, p90: null, confidence: point.confidence }
      : { x: point.date, y: point.averageSoilingRatio, p90: point.p90SoilingRatio ?? undefined, confidence: point.confidence });
  }

  protected hasConfidentTrend(points: SoilingTrendPoint[]): boolean {
    return points.some(point => point.averageSoilingRatio !== null);
  }

  protected boxPlotSeries(series: QuartileSeries[]): QuartileSeries[] {
    return series.map(item => ({ ...item, displayName: this.labelFor(item.feature) }));
  }

  protected absolute(value: number, ratio: boolean): string {
    return ratio ? `${(Math.abs(value) * 100).toFixed(2)}%` : new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.abs(value));
  }

  protected meanConfidence(points: SoilingTrendPoint[]): number {
    return points.length ? points.reduce((sum, point) => sum + point.confidence, 0) / points.length : 0;
  }

  protected setQuartileFeature(event: Event): void { this.store.setQuartileFeature((event.target as HTMLSelectElement).value); }

  protected setScatterX(event: Event): void { this.store.setScatterAxes((event.target as HTMLSelectElement).value, this.store.scatterAxes().y); }
  protected setScatterY(event: Event): void { this.store.setScatterAxes(this.store.scatterAxes().x, (event.target as HTMLSelectElement).value); }
  protected labelFor(value: string): string { return FEATURES.find(([key]) => key === value)?.[1] ?? value; }
}
