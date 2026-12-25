import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, Subject } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { AuditResponse, DATASET_ALGORITHMS, InverterAudit } from './dataset-model';
import { DatasetsService } from './datasets.service';
import { ScVirtualTableComponent, VirtualTableColumn } from '../../shared/ui/virtual-table/virtual-table';
import { LineChartPoint } from '../../shared/charts/sc-line-chart';
import { ScDualLineChartComponent } from './sc-dual-line-chart';

@Component({
  selector: 'sc-dataset-audit-page',
  standalone: true,
  imports: [CommonModule, RouterLink, PageHeadingComponent, ScVirtualTableComponent, ScDualLineChartComponent],
  template: `
    @if (loading()) {
      <section class="card loading-state" role="status">Running fleet audit diagnostics…</section>
    }

    @if (error()?.status === 409 && error()?.code === 'dataset_not_processed') {
      <section class="card empty-card">
        <h2>Dataset Not Processed Yet</h2>
        <p>Audit results become available as soon as ML processing completes on this dataset.</p>
        <a class="sx-btn sx-btn-primary" [routerLink]="['/datasets', datasetId]">Process This Dataset</a>
      </section>
    } @else if (error(); as issue) {
      <section class="card error-card" role="alert">
        <div>
          <h2>Could Not Load Dataset Audit</h2>
          <p>{{ issue.detail || issue.code }}</p>
        </div>
        <button class="sx-btn sx-btn-secondary" type="button" (click)="load()">Try Again</button>
      </section>
    }

    @if (audit(); as result) {
      <sc-page-heading
        eyebrow="Dataset Audit"
        title="Fleet Loss Audit"
        subtitle="Comparing measured inverter AC output against ML-expected power to quantify energy gaps."
      >
        <a class="sx-btn sx-btn-secondary" [routerLink]="['/datasets', datasetId]">← Dataset Details</a>
      </sc-page-heading>

      <section class="card filters" aria-label="Audit filters">
        <label>
          <span>ML Algorithm</span>
          <select [value]="algorithm()" (change)="changeAlgorithm($event)">
            @for (option of algorithms; track option.id) {
              <option [value]="option.id">{{ option.label }}</option>
            }
          </select>
        </label>
        @if (result.availablePlants.length) {
          <label>
            <span>Plant Filter</span>
            <select [value]="plantId()" (change)="changePlant($event)">
              <option value="">All Plants</option>
              @for (plant of result.availablePlants; track plant) {
                <option [value]="plant">{{ plant }}</option>
              }
            </select>
          </label>
        }
      </section>

      <section class="metrics" aria-label="Audit summary">
        @for (metric of summaryMetrics(); track metric.label) {
          <article class="metric" [attr.data-tone]="metric.tone">
            <span>{{ metric.label }}</span>
            <strong>{{ metric.value }}</strong>
          </article>
        }
      </section>

      <section class="card">
        <div class="chart-head">
          <div>
            <h2>Daily Actual vs. Expected Power</h2>
            <p class="help">Measured output compared against the weather-adjusted ML baseline in kilowatts (kW).</p>
          </div>
          <div class="legend">
            <span><i class="actual"></i>Actual AC Power (kW)</span>
            <span><i class="expected"></i>Expected Power (ML · kW)</span>
          </div>
        </div>
        @if (result.dailyTrend.length) {
          <sc-dual-line-chart
            [actual]="actualTrend()"
            [expected]="expectedTrend()"
            ariaLabel="Daily actual and expected power trend in kilowatts"
          />
        } @else {
          <p class="help">No daily trend points were returned for this selection.</p>
        }
      </section>

      <section class="card">
        <h2>Inverter Breakdown</h2>
        <p class="help">Per-inverter power gap, performance ratio, outage count, and diagnostic recommendation.</p>
        <sc-virtual-table
          [rows]="result.inverters"
          [columns]="columns"
          caption="Dataset audit inverter results"
          ariaLabel="Scrollable inverter audit results"
          [height]="440"
        />
      </section>
    }
  `,
  styles: [`
    :host{display:grid;min-width:0;gap:20px;color:var(--sc-text-primary)}
    .card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:22px 24px;box-shadow:var(--sx-shadow-card);min-width:0}
    .card h2{margin:0 0 6px;font-size:19px;font-weight:700;color:#0F172A}
    .help{margin:0 0 14px;color:#475569;font-size:13.5px}
    .loading-state{color:#475569;font-weight:500}
    .empty-card{display:grid;justify-items:start;gap:10px;background:#FFFBEB;border-color:#FDE68A}
    .empty-card p{margin:0 0 6px;color:#92400E;font-size:14px}
    .error-card{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:#FEF2F2;border-color:#FECACA;color:#B91C1C}
    .error-card p{margin:4px 0 0;font-size:13.5px}
    .filters{display:flex;flex-wrap:wrap;gap:18px;padding:18px 22px}
    .filters label{display:grid;gap:6px;min-width:210px}
    .filters label span{font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em}
    .filters select{min-height:42px;padding:8px 12px;border:1px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:14px;font-weight:500}
    .metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px}
    .metric{background:#FFFFFF;border:1px solid #E2E8F0;border-top:3px solid #94A3B8;border-radius:14px;padding:15px 16px;box-shadow:var(--sx-shadow-sm);display:grid;gap:6px}
    .metric[data-tone="sky"]{border-top-color:#0EA5E9}
    .metric[data-tone="amber"]{border-top-color:#F59E0B}
    .metric[data-tone="emerald"]{border-top-color:#10B981}
    .metric[data-tone="rose"]{border-top-color:#EF4444}
    .metric[data-tone="violet"]{border-top-color:#6366F1}
    .metric span{font-size:11.5px;font-weight:600;color:#64748B;text-transform:uppercase;letter-spacing:.04em}
    .metric strong{font-family:var(--sx-font-display);font-size:21px;font-weight:800;color:#0F172A}
    .chart-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:8px}
    .legend{display:flex;gap:18px;flex-wrap:wrap;font-size:12.5px;font-weight:600;color:#334155}
    .legend span{display:flex;align-items:center;gap:8px}
    .legend i{display:inline-block;width:20px;height:0;border-top:3px solid transparent}
    .legend .actual{border-top-style:solid;border-top-color:var(--sc-chart-1)}
    .legend .expected{border-top-style:dashed;border-top-color:var(--sc-chart-3)}
    @media(max-width:767px){.card{padding:16px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.metric strong{font-size:18px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetAuditPage implements OnInit {
  private readonly datasets = inject(DatasetsService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly plantChanges = new Subject<string>();
  readonly algorithms = DATASET_ALGORITHMS;
  readonly datasetId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly audit = signal<AuditResponse | null>(null);
  readonly error = signal<ApiError | null>(null);
  readonly loading = signal(false);
  readonly algorithm = signal('gradient-boosting');
  readonly plantId = signal('');
  readonly columns: VirtualTableColumn<InverterAudit>[] = [
    { key: 'plantId', label: 'Plant' },
    { key: 'sourceKey', label: 'Inverter' },
    { key: 'statusLabel', label: 'Status', render: row => `${row.statusLabel} (${row.status})` },
    { key: 'readings', label: 'Readings' },
    { key: 'actualKw', label: 'Actual kW', render: row => this.formatNumber(row.actualKw) },
    { key: 'expectedKw', label: 'Expected kW', render: row => this.formatNumber(row.expectedKw) },
    { key: 'lossKw', label: 'Loss kW', render: row => this.formatNumber(row.lossKw) },
    { key: 'performanceRatio', label: 'Performance Ratio', render: row => `${(row.performanceRatio * 100).toFixed(1)}%` },
    { key: 'outageCount', label: 'Outages' },
    { key: 'recommendation', label: 'Recommendation' },
  ];
  private readonly trend = computed(() => this.audit()?.dailyTrend ?? []);
  readonly actualTrend = computed<LineChartPoint[]>(() => this.trend().map(point => ({ x: point.date, y: point.actualKw })));
  readonly expectedTrend = computed<LineChartPoint[]>(() => this.trend().map(point => ({ x: point.date, y: point.expectedKw })));
  readonly summaryMetrics = computed(() => {
    const summary = this.audit()?.summary;
    if (!summary) return [];
    return [
      { label: 'Active Readings', value: this.formatNumber(summary.activeReadings), tone: 'violet' },
      { label: 'Inverters', value: this.formatNumber(summary.inverterCount), tone: 'sky' },
      { label: 'Avg Actual Power', value: `${this.formatNumber(summary.averageActualKw)} kW`, tone: 'sky' },
      { label: 'Avg Expected Power', value: `${this.formatNumber(summary.averageExpectedKw)} kW`, tone: 'amber' },
      { label: 'Avg Loss Gap', value: `${this.formatNumber(summary.averageLossKw)} kW`, tone: 'rose' },
      { label: 'Fleet Performance Ratio', value: `${(summary.fleetPerformanceRatio * 100).toFixed(1)}%`, tone: 'emerald' },
      { label: 'Healthy Inverters', value: this.formatNumber(summary.healthyInverters), tone: 'emerald' },
      { label: 'Warning Inverters', value: this.formatNumber(summary.warningInverters), tone: 'amber' },
      { label: 'Critical Inverters', value: this.formatNumber(summary.criticalInverters), tone: 'rose' },
    ];
  });

  ngOnInit(): void {
    this.plantChanges.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.load());
    this.load();
  }
  changeAlgorithm(event: Event): void { this.algorithm.set((event.target as HTMLSelectElement).value); this.load(); }
  changePlant(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.plantChanges.next(value);
    this.plantId.set(value);
  }
  load(): void {
    if (!this.datasetId) return;
    this.loading.set(true); this.error.set(null);
    this.audit.set(null);
    this.datasets.audit(this.datasetId, this.algorithm(), this.plantId() || undefined).subscribe({
      next: result => { this.audit.set(result); this.loading.set(false); },
      error: err => { this.audit.set(null); this.error.set(err instanceof ApiError ? err : parseProblemDetails(err)); this.loading.set(false); },
    });
  }
  private formatNumber(value: number): string { return new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(value); }
}
