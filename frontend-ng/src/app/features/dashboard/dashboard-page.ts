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
    <sc-page-heading eyebrow="WORKSPACE ANALYTICS" title="Solar Performance Dashboard" subtitle="Weather-normalized fleet performance, loss trends, and exploratory telemetry distributions.">
      <a class="sx-btn sx-btn-secondary" routerLink="/predictions">Power Simulator</a>
      <a class="sx-btn sx-btn-dark" routerLink="/loss-assessment">Fleet Loss Audit</a>
    </sc-page-heading>

    <div class="toolbar">
      <sc-dashboard-range-control [range]="store.range()" (rangeChange)="store.setRange($event.from, $event.to)" />
      @if (store.kpis().data?.totalPanels === 0 || isRangeEmpty()) {
        <button type="button" class="sx-btn sx-btn-primary" (click)="store.snapToLatestDataset()">Jump to latest dataset dates</button>
      }
      @if (store.rangeError(); as rangeError) { <p class="range-error" role="alert">{{ rangeError }}</p> }
    </div>

    <section class="kpis" aria-label="Solar performance indicators">
      @if (store.kpis().data; as kpi) {
        <sc-metric tone="sky" label="Monitored units" [value]="kpi.totalPanels | number:'1.0-0'" subLabel="Active inverters across workspace" />
        <sc-metric tone="amber" label="Avg efficiency loss" [value]="kpi.averageSoilingRatio | percent:'1.1-1'" subLabel="Weather-adjusted performance gap" [delta]="absolute(kpi.deltas.averageSoilingRatio, true)" [deltaNegative]="kpi.deltas.averageSoilingRatio > 0" [periodDays]="kpi.deltas.periodDays" />
        <sc-metric tone="rose" label="Underperforming units" [value]="kpi.panelsRequiringCleaning | number:'1.0-0'" subLabel="Flagged below target efficiency" [delta]="absolute(kpi.deltas.panelsRequiringCleaning, false)" [deltaNegative]="kpi.deltas.panelsRequiringCleaning > 0" [periodDays]="kpi.deltas.periodDays" />
        <sc-metric tone="emerald" label="Fleet performance ratio" [value]="kpi.fleetPerformanceRatio | percent:'1.1-1'" subLabel="Actual ÷ ML-expected AC power" />
        <sc-metric tone="violet" label="Estimated energy lost" [value]="(kpi.energyLostKwh | number:'1.0-1') + ' kWh'" subLabel="Selected date window" />
      } @else if (store.kpis().status === 'loading') {
        @for (_ of [1,2,3,4,5]; track $index) { <sc-metric label="Loading" [loading]="true" /> }
      } @else if (store.kpis().status === 'error') {
        @for (label of kpiLabels; track label) { <sc-metric [label]="label" tone="rose" [error]="'Could not load this KPI.'" /> }
      }
    </section>

    @if (store.kpis().data?.totalPanels === 0) {
      <div class="cards-grid">
        @for (card of chartTitles; track card; let i = $index) {
          <article class="card" [class.span-full]="i === 0">
            <h2>{{ card }}</h2>
            <sc-empty-state [title]="'Upload a dataset to see ' + card.toLowerCase()" subtitle="Or explore instant ML predictions and the bundled 44-inverter demo audit right now.">
              <div empty-cta class="empty-actions">
                <a class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV dataset</a>
                <a class="sx-btn sx-btn-secondary" routerLink="/loss-assessment">Open Demo Fleet Audit</a>
              </div>
            </sc-empty-state>
          </article>
        }
      </div>
    } @else {
      @if (isRangeEmpty()) {
        <sc-empty-state title="No telemetry readings in this date range" subtitle="KPIs are zero for the current window. Click 'Jump to latest dataset dates' above or adjust the From/To dates."></sc-empty-state>
      }
      <div class="cards-grid">
        <article class="card span-full">
          <header>
            <div>
              <h2>Performance loss gap over time</h2>
              <p>Weather-normalized average loss ratio and 90th-percentile peak gap across your fleet</p>
            </div>
            <sc-dashboard-range-control [range]="store.range()" [granularity]="store.granularity()" [showGranularity]="true" (rangeChange)="store.setRange($event.from, $event.to)" (granularityChange)="store.setGranularity($event)" />
          </header>
          @if (store.trend().data; as trend) {
            @if (trend.points.length) {
              <sc-line-chart [points]="trendPoints(trend.points)" [xDomain]="[store.range().from, store.range().to]" yLabel="Loss ratio" xType="date" [ariaLabel]="'Performance loss ratio trend from ' + store.range().from + ' to ' + store.range().to" />
              <p class="chart-note">Showing every {{ trend.granularity }} bucket across {{ store.range().from }} – {{ store.range().to }}; buckets without confident daylight readings are left blank.</p>
              <div class="confidence">
                <span>Telemetry confidence</span>
                <strong>{{ meanConfidence(trend.points) | percent:'1.0-0' }} average</strong>
                <span class="confidence-track">@for (point of trend.points; track point.date) { <i [style.opacity]="0.25 + 0.75 * point.confidence" [title]="point.date + ': ' + (point.confidence | percent:'1.0-0')"></i> }</span>
              </div>
            } @else {
              <sc-empty-state title="No loss trend points in this range" subtitle="Select another date range or upload a new CSV dataset.">
                <a empty-cta class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV dataset</a>
              </sc-empty-state>
            }
          } @else if (store.trend().status === 'loading') { <div class="chart-loading">Loading loss trend…</div> }
          @else if (store.trend().status === 'error') { <p class="card-error" role="alert">Could not load the loss trend. <button class="sx-btn sx-btn-secondary" type="button" (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header>
            <div><h2>Feature distribution</h2><p>Reading frequency across selected dates</p></div>
            <label class="select-label">Feature<select [value]="store.distributionFeature()" (change)="store.setDistributionFeature($any($event.target).value)">@for (feature of distributionFeatures; track feature.value) { <option [value]="feature.value">{{ feature.label }}</option> }</select></label>
          </header>
          @if (store.distribution().data; as distribution) {
            @if (distribution.stats.count) { <sc-histogram [bins]="distribution.bins" [feature]="distribution.feature" [unit]="distribution.unit" [stats]="distribution.stats" [ariaLabel]="distribution.feature + ' distribution histogram'" /> }
            @else { <sc-empty-state title="No distribution data" subtitle="Choose another date range or upload a dataset."><a empty-cta class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV</a></sc-empty-state> }
          } @else if (store.distribution().status === 'loading') { <div class="chart-loading">Loading distribution…</div> }
          @else if (store.distribution().status === 'error') { <p class="card-error" role="alert">Could not load distribution. <button class="sx-btn sx-btn-secondary" type="button" (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header>
            <div><h2>Quartile box plot</h2><p>IQR spread, whiskers, and outliers</p></div>
            <label class="select-label">Feature<select [value]="store.quartileFeature()" (change)="setQuartileFeature($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value">{{ feature.label }}</option> }</select></label>
          </header>
          @if (store.quartiles().data; as result) {
            @if (result.series.length) { <sc-box-plot [series]="boxPlotSeries(result.series)" ariaLabel="Quartile box plot for selected feature" /> }
            @else { <sc-empty-state title="No quartiles in this range" subtitle="Choose another date range or upload a dataset."><a empty-cta class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV</a></sc-empty-state> }
          } @else if (store.quartilesStatus() === 'loading') { <div class="chart-loading">Loading quartiles…</div> }
          @else if (store.quartilesStatus() === 'error') { <p class="card-error" role="alert">Could not load quartiles. <button class="sx-btn sx-btn-secondary" type="button" (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header><div><h2>Correlation heatmap</h2><p>Pearson relationships across weather &amp; power features</p></div></header>
          @if (store.correlation().data; as result) {
            @if (result.features.length) { <sc-heatmap [features]="result.features" [matrix]="result.matrix" ariaLabel="Feature correlation heatmap" /> }
            @else { <sc-empty-state title="No correlation data" subtitle="Choose another date range or upload a dataset."><a empty-cta class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV</a></sc-empty-state> }
          } @else if (store.correlationStatus() === 'loading') { <div class="chart-loading">Loading correlations…</div> }
          @else if (store.correlationStatus() === 'error') { <p class="card-error" role="alert">Could not load correlations. <button class="sx-btn sx-btn-secondary" type="button" (click)="store.reload()">Retry</button></p> }
        </article>

        <article class="card">
          <header>
            <div><h2>Telemetry scatter plot</h2><p>Compare any two sensor &amp; weather axes</p></div>
            <div class="axis-selects">
              <label class="select-label">X<select [value]="store.scatterAxes().x" (change)="setScatterX($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value" [selected]="store.scatterAxes().x === feature.value">{{ feature.label }}</option> }</select></label>
              <label class="select-label">Y<select [value]="store.scatterAxes().y" (change)="setScatterY($event)">@for (feature of metricFeatures; track feature.value) { <option [value]="feature.value" [selected]="store.scatterAxes().y === feature.value">{{ feature.label }}</option> }</select></label>
            </div>
          </header>
          @if (store.scatter().data; as result) {
            @if (result.points.length) { <sc-scatter-plot [points]="result.points" [sampled]="result.sampled" [totalPoints]="result.totalPoints" [xLabel]="labelFor(result.x)" [yLabel]="labelFor(result.y)" [ariaLabel]="labelFor(result.x) + ' by ' + labelFor(result.y) + ' scatter plot'" /> }
            @else { <sc-empty-state title="No scatter points" subtitle="Choose another date range or upload a dataset."><a empty-cta class="sx-btn sx-btn-primary" routerLink="/upload">Upload CSV</a></sc-empty-state> }
          } @else if (store.scatterStatus() === 'loading') { <div class="chart-loading">Loading scatter points…</div> }
          @else if (store.scatterStatus() === 'error') { <p class="card-error" role="alert">Could not load scatter data. <button class="sx-btn sx-btn-secondary" type="button" (click)="store.reload()">Retry</button></p> }
        </article>
      </div>
    }
  `,
  styles: [`
    :host{display:block;min-width:0}
    .toolbar{display:flex;align-items:end;gap:12px;flex-wrap:wrap;margin:20px 0 22px}
    .range-error{margin:0;padding:10px 14px;border:1px solid var(--sx-rose-border);border-left:4px solid var(--sx-rose);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);font-size:13px;font-weight:500}
    .card-error{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:10px 0;padding:12px 14px;border:1px solid var(--sx-rose-border);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);font-size:13px;font-weight:500}
    .kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:16px;margin-bottom:24px}
    .cards-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:16px}
    .span-full{grid-column:1 / -1}
    .card{min-width:0;padding:22px 24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card);overflow:hidden}
    .card header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-bottom:16px}
    h2{margin:0;color:#0F172A;font-size:18px;font-weight:700}
    .card header p{margin:4px 0 0;color:#64748B;font-size:12.5px}
    .select-label{display:flex;align-items:center;gap:8px;color:#475569;font-size:12px;font-weight:600}
    select{max-width:190px;min-height:36px;padding:6px 10px;border:1.5px solid #CBD5E1;border-radius:9px;background:#FFFFFF;color:#0F172A;font-size:13px;font-weight:500}
    .axis-selects{display:flex;gap:10px;flex-wrap:wrap}
    .confidence{display:flex;align-items:center;gap:10px;margin:10px 44px 0;color:#64748B;font-size:11.5px}
    .confidence strong{color:#0284C7;font-weight:700}
    .confidence-track{display:flex;flex:1;height:6px;gap:2px;overflow:hidden;border-radius:6px;background:#E2E8F0}
    .confidence-track i{flex:1;height:100%;background:#0EA5E9}
    .chart-note{margin:8px 44px 0;color:#64748B;font-size:11.5px}
    .chart-loading{min-height:200px;display:grid;place-items:center;color:#64748B;font-size:13.5px;font-weight:500;border-radius:10px;background:linear-gradient(90deg,#F8FAFC,#EEF2F6,#F8FAFC);animation:pulse 1.4s ease-in-out infinite}
    .empty-actions{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
    @keyframes pulse{50%{opacity:.55}}
    @media(max-width:1200px){.kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.cards-grid{grid-template-columns:1fr}.span-full{grid-column:auto}}
    @media(max-width:767px){.kpis{grid-template-columns:1fr}.card{padding:16px}.card header{flex-direction:column}.confidence,.chart-note{margin-left:0;margin-right:0}}
  `],
})
export class DashboardPageComponent {
  protected readonly store = inject(DashboardStore);
  protected readonly kpiLabels = ['Monitored units', 'Avg efficiency loss', 'Underperforming units', 'Fleet performance ratio', 'Estimated energy lost'];
  protected readonly chartTitles = ['Performance loss gap over time', 'Feature distribution', 'Quartile box plot', 'Correlation heatmap', 'Telemetry scatter plot'];
  protected readonly metricFeatures = FEATURES.filter(([key]) => key !== 'hour').map(([value, label]) => ({ value, label }));
  protected readonly distributionFeatures = FEATURES.filter(([key]) => ['irradiation', 'moduleTemperature', 'hour'].includes(key)).map(([value, label]) => ({ value, label }));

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
