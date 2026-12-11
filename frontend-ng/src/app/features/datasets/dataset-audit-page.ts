import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { debounceTime, Subject } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { AuditResponse, DATASET_ALGORITHMS, InverterAudit } from './dataset-model';
import { DatasetsService } from './datasets.service';
import { ScVirtualTableComponent, VirtualTableColumn } from '../../shared/ui/virtual-table/virtual-table';
import { LineChartPoint } from '../../shared/charts/sc-line-chart';
import { ScDualLineChartComponent } from './sc-dual-line-chart';

@Component({
  selector: 'sc-dataset-audit-page', standalone: true, imports: [CommonModule, RouterLink, ScVirtualTableComponent, ScDualLineChartComponent],
  template: `
    @if (loading()) { <section class="card" role="status">Loading dataset audit…</section> }
    @if (error()?.status === 409 && error()?.code === 'dataset_not_processed') {
      <section class="card empty"><h1>Dataset not processed</h1><p>Audit results are available after processing is complete.</p><a class="primary" [routerLink]="['/datasets', datasetId]">Process this dataset first</a></section>
    } @else if (error(); as issue) { <section class="card message" role="alert"><h1>Could not load dataset audit</h1><p>{{ issue.detail || issue.code }}</p><button class="secondary" type="button" (click)="load()">Try again</button></section> }
    @if (audit(); as result) {
      <header class="heading"><p class="eyebrow">DATASET AUDIT</p><h1>Fleet audit</h1><p>Audit results for dataset {{ datasetId }}.</p></header>
      <section class="filters card" aria-label="Audit filters">
        <label>Algorithm<select [value]="algorithm()" (change)="changeAlgorithm($event)">@for (option of algorithms; track option.id) { <option [value]="option.id">{{ option.label }}</option> }</select></label>
        @if (result.availablePlants.length) { <label>Plant<select [value]="plantId()" (change)="changePlant($event)"><option value="">All plants</option>@for (plant of result.availablePlants; track plant) { <option [value]="plant">{{ plant }}</option> }</select></label> }
      </section>
      <section class="metrics" aria-label="Audit summary">
        @for (metric of summaryMetrics(); track metric.label) { <article class="card metric"><span>{{ metric.label }}</span><strong>{{ metric.value }}</strong></article> }
      </section>
      <section class="card"><h2>Daily power trend</h2><p class="help">Actual and expected power, in kW, by day.</p>
        @if (result.dailyTrend.length) {
          <div class="legend"><span><i class="actual"></i>Actual power (kW)</span><span><i class="expected"></i>Expected power (kW)</span></div>
          <sc-dual-line-chart [actual]="actualTrend()" [expected]="expectedTrend()" ariaLabel="Daily actual and expected power trend in kilowatts" />
        } @else { <p>No daily trend points were returned.</p> }
      </section>
      <section class="card"><h2>Inverters</h2><sc-virtual-table [rows]="result.inverters" [columns]="columns" caption="Dataset audit inverter results" ariaLabel="Scrollable inverter audit results" [height]="440" /></section>
      <a class="back-link" [routerLink]="['/datasets', datasetId]">Back to dataset details</a>
    }
  `,
  styles: [`:host{display:grid;min-width:0;gap:20px;color:var(--sc-text-primary)}.heading h1{font-size:30px;margin:4px 0 8px;overflow-wrap:anywhere}.heading p:last-child,.help{color:var(--sc-text-secondary);font-size:14px}.eyebrow{font-size:11px;color:var(--sc-green-500);font-weight:600;letter-spacing:.04em}.card{background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;padding:24px;min-width:0}.card h2{font-size:20px;margin:0 0 12px}.filters{display:flex;flex-wrap:wrap;gap:18px}.filters label{display:grid;gap:6px;min-width:200px;font-size:13px;font-weight:500}.filters select{padding:10px;border:1px solid var(--sc-input-border);border-radius:8px;background:white;color:var(--sc-green-900);font:14px Inter,sans-serif}.metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px}.metric{display:grid;gap:8px}.metric span{font-size:12px;color:var(--sc-text-secondary)}.metric strong{font-size:22px}.legend{display:flex;gap:18px;flex-wrap:wrap;font-size:12px;margin:12px 0}.legend span{display:flex;align-items:center;gap:7px}.legend i{display:inline-block;width:18px;height:0;border-top:3px solid transparent}.legend .actual{border-top-style:solid;border-top-color:var(--sc-chart-1)}.legend .expected{border-top-style:dashed;border-top-color:var(--sc-chart-3)}.primary,.secondary{display:inline-block;border-radius:8px;padding:10px 14px;font:600 14px Inter,sans-serif;cursor:pointer}.primary{background:var(--sc-green-900);color:white;border:1px solid var(--sc-green-900);text-decoration:none}.secondary{background:white;color:var(--sc-green-900);border:1px solid var(--sc-input-border)}.message,.empty{background:var(--sc-nav-active)}.back-link{color:var(--sc-green-900)}@media(max-width:767px){.card{padding:16px}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.metric strong{font-size:18px}}`],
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
    { key: 'plantId', label: 'Plant' }, { key: 'sourceKey', label: 'Inverter' }, { key: 'statusLabel', label: 'Status', render: row => `${row.statusLabel} (${row.status})` },
    { key: 'readings', label: 'Readings' }, { key: 'actualKw', label: 'Actual kW', render: row => this.formatNumber(row.actualKw) },
    { key: 'expectedKw', label: 'Expected kW', render: row => this.formatNumber(row.expectedKw) }, { key: 'lossKw', label: 'Loss kW', render: row => this.formatNumber(row.lossKw) },
    { key: 'performanceRatio', label: 'Performance ratio', render: row => `${(row.performanceRatio * 100).toFixed(1)}%` },
    { key: 'outageCount', label: 'Outages' }, { key: 'recommendation', label: 'Recommendation' },
  ];
  private readonly trend = computed(() => this.audit()?.dailyTrend ?? []);
  readonly actualTrend = computed<LineChartPoint[]>(() => this.trend().map(point => ({ x: point.date, y: point.actualKw })));
  readonly expectedTrend = computed<LineChartPoint[]>(() => this.trend().map(point => ({ x: point.date, y: point.expectedKw })));
  readonly summaryMetrics = computed(() => {
    const summary = this.audit()?.summary;
    if (!summary) return [];
    return [
      { label: 'Active readings', value: this.formatNumber(summary.activeReadings) },
      { label: 'Inverters', value: this.formatNumber(summary.inverterCount) },
      { label: 'Average actual power', value: `${this.formatNumber(summary.averageActualKw)} kW` },
      { label: 'Average expected power', value: `${this.formatNumber(summary.averageExpectedKw)} kW` },
      { label: 'Average loss', value: `${this.formatNumber(summary.averageLossKw)} kW` },
      { label: 'Fleet performance ratio', value: `${(summary.fleetPerformanceRatio * 100).toFixed(1)}%` },
      { label: 'Healthy inverters', value: this.formatNumber(summary.healthyInverters) },
      { label: 'Warning inverters', value: this.formatNumber(summary.warningInverters) },
      { label: 'Critical inverters', value: this.formatNumber(summary.criticalInverters) },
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
