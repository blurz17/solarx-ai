import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { AuditResponse, DATASET_ALGORITHMS, InverterAudit } from '../datasets/dataset-model';
import { ScDualLineChartComponent } from '../datasets/sc-dual-line-chart';
import { LineChartPoint } from '../../shared/charts/sc-line-chart';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { AlgorithmId, ALGORITHMS, WEATHER_FIELDS, WeatherRequest } from './engine-model';
import { EngineService } from './engine.service';
import { EngineStore } from './engine-store';

interface CheckPreset {
  name: string;
  actualAcPowerKw: number;
  weather: WeatherRequest;
}

const CHECK_PRESETS: CheckPreset[] = [
  { name: 'Healthy Array', actualAcPowerKw: 760, weather: { irradiation: 0.90, ambientTemperature: 31, moduleTemperature: 48, relativeHumidity: 36, cloudCover: 10, windSpeed: 9, hour: 12 } },
  { name: 'Thermal / Efficiency Loss', actualAcPowerKw: 540, weather: { irradiation: 0.90, ambientTemperature: 33, moduleTemperature: 60, relativeHumidity: 30, cloudCover: 10, windSpeed: 4, hour: 13 } },
  { name: 'Daytime 0-kW Trip', actualAcPowerKw: 0, weather: { irradiation: 0.85, ambientTemperature: 32, moduleTemperature: 49, relativeHumidity: 38, cloudCover: 12, windSpeed: 8, hour: 12 } },
];

@Component({
  selector: 'sc-loss-assessment-page',
  standalone: true,
  imports: [DecimalPipe, PercentPipe, ReactiveFormsModule, RouterLink, PageHeadingComponent, ScDualLineChartComponent],
  providers: [EngineStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading eyebrow="LOSS & HEALTH DIAGNOSTICS" title="Loss & Fleet Audit" subtitle="Compare actual AC output against the ML weather-adjusted baseline across an entire fleet or a single inverter.">
      <div class="sx-pill-tabs" role="tablist" aria-label="Audit mode">
        <button type="button" role="tab" class="sx-pill-tab" [class.active]="mode() === 'fleet'" [attr.aria-selected]="mode() === 'fleet'" (click)="setMode('fleet')">Fleet Loss Audit</button>
        <button type="button" role="tab" class="sx-pill-tab" [class.active]="mode() === 'single'" [attr.aria-selected]="mode() === 'single'" (click)="setMode('single')">Single Inverter Check</button>
      </div>
    </sc-page-heading>

    @if (mode() === 'fleet') {
      <section class="card filter-bar">
        <div class="filters-left">
          <label>
            ML Model
            <select [value]="fleetAlgo()" (change)="onFleetAlgo($event)">
              @for (a of datasetAlgorithms; track a.id) { <option [value]="a.id">{{ a.label }}</option> }
            </select>
          </label>
          <label>
            Solar Plant
            <select [value]="fleetPlant()" (change)="onFleetPlant($event)">
              <option value="">All Plants</option>
              @for (p of fleetAudit()?.availablePlants ?? []; track p) { <option [value]="p">Plant {{ p }}</option> }
            </select>
          </label>
          <div class="status-pills" aria-label="Filter inverters by health status">
            <button type="button" class="sx-preset" [class.active]="statusFilter() === 'all'" (click)="statusFilter.set('all')">All ({{ fleetAudit()?.summary?.inverterCount ?? 0 }})</button>
            <button type="button" class="sx-preset pill-ok" [class.active]="statusFilter() === 'healthy'" (click)="statusFilter.set('healthy')">Healthy ({{ fleetAudit()?.summary?.healthyInverters ?? 0 }})</button>
            <button type="button" class="sx-preset pill-warn" [class.active]="statusFilter() === 'warning'" (click)="statusFilter.set('warning')">Warning ({{ fleetAudit()?.summary?.warningInverters ?? 0 }})</button>
            <button type="button" class="sx-preset pill-crit" [class.active]="statusFilter() === 'critical'" (click)="statusFilter.set('critical')">Critical ({{ fleetAudit()?.summary?.criticalInverters ?? 0 }})</button>
          </div>
        </div>
        <a class="sx-btn sx-btn-primary" routerLink="/upload">Audit Your Own CSV</a>
      </section>

      @if (fleetLoading()) {
        <section class="card loading-box" role="status">Scoring unseen test fleet against ML baseline…</section>
      } @else if (fleetError(); as err) {
        <section class="card alert-error" role="alert">
          <span>{{ err.detail || 'Could not load fleet demo audit.' }}</span>
          <button type="button" class="sx-btn sx-btn-secondary" (click)="loadFleetAudit()">Retry</button>
        </section>
      } @else if (fleetAudit(); as audit) {
        <section class="fleet-kpis">
          <article class="kpi-tile tone-sky"><span>Active Readings</span><strong>{{ audit.summary.activeReadings | number }}</strong></article>
          <article class="kpi-tile tone-emerald"><span>Fleet Performance Ratio</span><strong>{{ audit.summary.fleetPerformanceRatio | percent:'1.1-1' }}</strong></article>
          <article class="kpi-tile tone-amber"><span>Avg Expected vs Actual</span><strong>{{ audit.summary.averageExpectedKw | number:'1.0-1' }} / {{ audit.summary.averageActualKw | number:'1.0-1' }} kW</strong></article>
          <article class="kpi-tile tone-rose"><span>Daytime 0-kW Outages</span><strong>{{ audit.summary.daytimeOutageReadings | number }}</strong></article>
        </section>

        <div class="sx-explain-box" style="margin-bottom:20px">
          <strong>Fleet Audit Interpretation</strong>
          <span>Across <strong>{{ audit.summary.inverterCount }} inverters</strong> ({{ audit.summary.activeReadings | number }} daylight intervals), the fleet operates at <strong>{{ audit.summary.fleetPerformanceRatio | percent:'1.1-1' }}</strong> of its weather-adjusted ML baseline, losing an average of <strong>{{ audit.summary.averageLossKw | number:'1.1-1' }} kW</strong> per inverter with <strong>{{ audit.summary.daytimeOutageReadings | number }}</strong> daytime zero-power outage intervals flagged.</span>
        </div>

        @if (audit.dailyTrend.length) {
          <section class="card" style="margin-bottom:20px">
            <div class="card-head">
              <div>
                <h2>Daily Actual vs. Expected Power Trend</h2>
                <p class="sub">Solid sky-blue shows actual station output; dashed amber shows the ML weather-adjusted baseline.</p>
              </div>
              <div class="legend">
                <span><i class="leg-actual"></i>Actual kW</span>
                <span><i class="leg-expected"></i>Expected kW (ML)</span>
              </div>
            </div>
            <sc-dual-line-chart [actual]="actualTrend()" [expected]="expectedTrend()" ariaLabel="Daily actual vs expected power trend" />
          </section>
        }

        <section class="card">
          <div class="card-head">
            <h2>Inverter Health Diagnostics ({{ filteredInverters().length }})</h2>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Plant</th>
                  <th>Inverter Key</th>
                  <th>Actual kW</th>
                  <th>Expected kW</th>
                  <th>Loss kW</th>
                  <th>PR</th>
                  <th>Outages</th>
                  <th>Recommended Action</th>
                </tr>
              </thead>
              <tbody>
                @for (inv of filteredInverters(); track inv.sourceKey + inv.plantId) {
                  <tr>
                    <td><span class="status-badge" [class]="'status-badge st-' + bucket(inv)">{{ inv.statusLabel }}</span></td>
                    <td>{{ inv.plantId }}</td>
                    <td><code>{{ inv.sourceKey }}</code></td>
                    <td class="mono">{{ inv.actualKw | number:'1.1-1' }}</td>
                    <td class="mono">{{ inv.expectedKw | number:'1.1-1' }}</td>
                    <td class="mono loss-cell">{{ inv.lossKw | number:'1.1-1' }}</td>
                    <td class="mono">{{ inv.performanceRatio | percent:'1.1-1' }}</td>
                    <td class="mono">{{ inv.outageCount }}</td>
                    <td class="rec-cell">{{ inv.recommendation }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    } @else {
      <div class="layout">
        <section class="card">
          <div class="card-head">
            <h2>Single reading inputs</h2>
            <div class="sx-preset-bar">
              @for (p of checkPresets; track p.name) {
                <button type="button" class="sx-preset" [class.active]="activeCheckPreset() === p.name" (click)="applyCheckPreset(p)">{{ p.name }}</button>
              }
            </div>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()">
            <label class="field-label actual-field">
              Measured Actual AC Power (kW)
              <input type="number" min="0" step="0.1" formControlName="actualAcPowerKw" (input)="activeCheckPreset.set('')" [attr.aria-invalid]="fieldError('actualAcPowerKw') ? 'true' : null" />
              @if (fieldError('actualAcPowerKw'); as error) { <small class="field-error" role="alert">{{ error }}</small> }
            </label>

            <div class="grid">
              @for (field of weatherFields; track field.key) {
                <label class="field-label">
                  {{ field.label }} <span>({{ field.unit }})</span>
                  <input type="number" [formControlName]="field.key" [min]="field.min" [max]="field.max" [step]="field.step" (input)="activeCheckPreset.set('')" [attr.aria-invalid]="fieldError(field.key) ? 'true' : null" />
                  @if (fieldError(field.key); as error) { <small class="field-error" role="alert">{{ error }}</small> }
                </label>
              }
              <label class="field-label">
                ML Model
                <select formControlName="algorithm">
                  <option value="">Workspace default</option>
                  @for (id of algorithms; track id) { <option [value]="id">{{ id }}</option> }
                </select>
              </label>
            </div>

            @if (generalError(); as message) { <p class="alert-error" role="alert">{{ message }}</p> }

            <button class="sx-btn sx-btn-primary" type="submit" [disabled]="store.loading()">
              {{ store.loading() ? 'Diagnosing…' : 'Run Loss Assessment' }}
            </button>
          </form>
        </section>

        <section class="card result" aria-live="polite">
          <h2>Diagnostic Result</h2>
          @if (store.loading()) {
            <p class="loading-box" role="status">Comparing actual reading against ML weather baseline…</p>
          } @else if (store.loss(); as result) {
            <div class="status-banner" [class]="'status-banner st-' + singleTone(result.status)">
              <div>
                <span class="st-code">{{ result.status }}</span>
                <strong>{{ result.statusLabel }}</strong>
              </div>
              <span class="pr-big">{{ result.performanceRatio | percent:'1.1-1' }} PR</span>
            </div>

            <div class="single-metrics">
              <div><span>Actual Power</span><strong>{{ result.actualKw | number:'1.1-2' }} kW</strong></div>
              <div><span>ML Expected Power</span><strong>{{ result.expectedKw | number:'1.1-2' }} kW</strong></div>
              <div><span>Power Loss Gap</span><strong>{{ result.lossKw | number:'1.1-2' }} kW</strong></div>
              <div><span>Loss Percentage</span><strong>{{ result.lossPercent | number:'1.1-1' }}%</strong></div>
            </div>

            <div class="diag-card">
              <h3>Root-Cause Diagnosis</h3>
              <p>{{ result.diagnosis }}</p>
            </div>
            <div class="diag-card rec">
              <h3>Recommended Action</h3>
              <p>{{ result.recommendation }}</p>
            </div>
          } @else {
            <p class="sub">Pick a preset scenario or enter actual kW and weather conditions to diagnose performance loss.</p>
          }
        </section>
      </div>
    }
  `,
  styles: [`
    .card{min-width:0;padding:22px 24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card)}
    .filter-bar{display:flex;align-items:end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:20px 0}
    .filters-left{display:flex;align-items:end;gap:14px;flex-wrap:wrap}
    .filters-left label{display:grid;gap:5px;font-size:11.5px;font-weight:700;text-transform:uppercase;color:#475569}
    .filters-left select{min-width:170px;height:40px;padding:6px 10px;border:1.5px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:13px;font-weight:600}
    .status-pills{display:flex;flex-wrap:wrap;gap:6px}
    .pill-ok.active{background:#ECFDF5;border-color:#10B981;color:#047857}
    .pill-warn.active{background:#FFFBEB;border-color:#F59E0B;color:#B45309}
    .pill-crit.active{background:#FEF2F2;border-color:#EF4444;color:#B91C1C}
    .fleet-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px;margin-bottom:20px}
    .kpi-tile{display:grid;gap:6px;padding:16px 18px;background:#FFFFFF;border:1px solid #E2E8F0;border-top:4px solid #0EA5E9;border-radius:14px;box-shadow:var(--sx-shadow-card)}
    .kpi-tile.tone-emerald{border-top-color:#10B981}.kpi-tile.tone-amber{border-top-color:#F59E0B}.kpi-tile.tone-rose{border-top-color:#EF4444}
    .kpi-tile span{font-size:11.5px;font-weight:700;color:#64748B;text-transform:uppercase}
    .kpi-tile strong{font-family:var(--sx-font-mono);font-size:22px;font-weight:700;color:#0F172A}
    .card-head{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;margin-bottom:14px}
    h2{margin:0;font-size:18px;font-weight:700;color:#0F172A}
    .sub{margin:4px 0 0;color:#64748B;font-size:13px}
    .legend{display:flex;gap:16px;font-size:12.5px;font-weight:600;color:#334155}
    .legend span{display:inline-flex;align-items:center;gap:7px}
    .legend i{display:inline-block;width:18px;height:0;border-top:3px solid transparent}
    .leg-actual{border-top-color:#0284C7!important}.leg-expected{border-top-color:#F59E0B!important;border-top-style:dashed!important}
    .table-wrap{overflow-x:auto}
    table{width:100%;border-collapse:collapse;font-size:13px;text-align:left}
    th{padding:11px 10px;background:#F8FAFC;color:#475569;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.03em;border-bottom:1px solid #E2E8F0;white-space:nowrap}
    td{padding:11px 10px;border-bottom:1px solid #F1F5F9;vertical-align:middle;color:#0F172A}
    tbody tr:hover{background:#F8FAFC}
    code{font-family:var(--sx-font-mono);font-size:12px;background:#F1F5F9;padding:3px 7px;border-radius:6px}
    .mono{font-family:var(--sx-font-mono);font-weight:600}
    .loss-cell{color:#B45309}
    .rec-cell{max-width:280px;color:#475569;font-size:12.5px;line-height:1.45}
    .status-badge{display:inline-flex;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:700;white-space:nowrap}
    .st-healthy{background:#ECFDF5;color:#047857;border:1px solid #A7F3D0}
    .st-warning{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}
    .st-critical{background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA}
    .st-standby{background:#F1F5F9;color:#475569;border:1px solid #CBD5E1}
    .layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px;margin-top:20px}
    form{display:grid;gap:14px}
    .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .field-label{display:grid;gap:6px;font-size:12.5px;font-weight:600;color:#0F172A}
    .field-label span{color:#64748B;font-weight:400}
    .field-label input,.field-label select{box-sizing:border-box;width:100%;height:42px;padding:8px 11px;border:1.5px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:13.5px}
    .actual-field input{border-color:#F59E0B;background:#FFFDF7;font-family:var(--sx-font-mono);font-weight:700;font-size:15px}
    input[aria-invalid=true]{border-color:#EF4444!important;background:#FEF2F2!important}
    .field-error{color:#B91C1C;font-size:11.5px;font-weight:600}
    .alert-error{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0;padding:12px 14px;border:1px solid var(--sx-rose-border);border-left:4px solid var(--sx-rose);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);font-size:13px;font-weight:500}
    .loading-box{padding:36px;text-align:center;color:#64748B;font-weight:600}
    .status-banner{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-radius:12px;margin:14px 0 16px}
    .status-banner strong{display:block;font-size:16px;margin-top:2px}
    .st-code{font-family:var(--sx-font-mono);font-size:11px;font-weight:700;opacity:.85}
    .pr-big{font-family:var(--sx-font-mono);font-size:22px;font-weight:800}
    .single-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-bottom:16px}
    .single-metrics div{display:grid;gap:5px;padding:14px;border:1px solid #E2E8F0;border-radius:12px;background:#F8FAFC}
    .single-metrics span{font-size:11.5px;font-weight:600;color:#64748B;text-transform:uppercase}
    .single-metrics strong{font-family:var(--sx-font-mono);font-size:20px;color:#0F172A}
    .diag-card{padding:14px 16px;border-radius:12px;border:1px solid #E2E8F0;background:#F8FAFC;margin-top:12px}
    .diag-card.rec{background:#FFFBEB;border-color:#FDE68A}
    .diag-card h3{margin:0 0 6px;font-size:12.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#0F172A}
    .diag-card p{margin:0;color:#334155;font-size:13.5px;line-height:1.55}
    @media(max-width:1100px){.fleet-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.layout{grid-template-columns:1fr}}
    @media(max-width:767px){.fleet-kpis,.grid,.single-metrics{grid-template-columns:1fr}.card{padding:16px}}
  `],
})
export class LossAssessmentPage implements OnInit {
  protected readonly store = inject(EngineStore);
  private readonly service = inject(EngineService);
  protected readonly weatherFields = WEATHER_FIELDS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly datasetAlgorithms = DATASET_ALGORITHMS;
  protected readonly checkPresets = CHECK_PRESETS;

  protected readonly mode = signal<'fleet' | 'single'>('fleet');
  protected readonly fleetAlgo = signal('gradient-boosting');
  protected readonly fleetPlant = signal('');
  protected readonly statusFilter = signal<'all' | 'healthy' | 'warning' | 'critical'>('all');
  protected readonly fleetLoading = signal(false);
  protected readonly fleetError = signal<ApiError | null>(null);
  protected readonly fleetAudit = signal<AuditResponse | null>(null);
  protected readonly activeCheckPreset = signal('Thermal / Efficiency Loss');

  protected readonly actualTrend = computed<LineChartPoint[]>(() =>
    (this.fleetAudit()?.dailyTrend ?? []).map(p => ({ x: p.date, y: p.actualKw }))
  );
  protected readonly expectedTrend = computed<LineChartPoint[]>(() =>
    (this.fleetAudit()?.dailyTrend ?? []).map(p => ({ x: p.date, y: p.expectedKw }))
  );
  protected readonly filteredInverters = computed<InverterAudit[]>(() => {
    const list = this.fleetAudit()?.inverters ?? [];
    const f = this.statusFilter();
    if (f === 'all') return list;
    return list.filter(inv => this.bucket(inv) === f);
  });

  protected readonly form = new FormGroup({
    actualAcPowerKw: new FormControl(540, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    irradiation: new FormControl(0.90, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(1.5)] }),
    ambientTemperature: new FormControl(33, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(55)] }),
    moduleTemperature: new FormControl(60, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(85)] }),
    relativeHumidity: new FormControl(30, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    cloudCover: new FormControl(10, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    windSpeed: new FormControl(4, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(60)] }),
    hour: new FormControl(13, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(23), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
  });

  ngOnInit(): void {
    void this.loadFleetAudit();
  }

  protected setMode(next: 'fleet' | 'single'): void {
    this.mode.set(next);
    if (next === 'single' && !this.store.loss() && !this.store.loading()) {
      this.submit();
    }
  }

  protected onFleetAlgo(event: Event): void {
    this.fleetAlgo.set((event.target as HTMLSelectElement).value);
    void this.loadFleetAudit();
  }

  protected onFleetPlant(event: Event): void {
    this.fleetPlant.set((event.target as HTMLSelectElement).value);
    void this.loadFleetAudit();
  }

  protected async loadFleetAudit(): Promise<void> {
    this.fleetLoading.set(true);
    this.fleetError.set(null);
    try {
      const data = await firstValueFrom(this.service.demoAudit(this.fleetAlgo(), this.fleetPlant() || undefined));
      this.fleetAudit.set(data);
    } catch (err) {
      this.fleetError.set(err instanceof ApiError ? err : parseProblemDetails(err));
    } finally {
      this.fleetLoading.set(false);
    }
  }

  protected bucket(inv: InverterAudit): 'healthy' | 'warning' | 'critical' | 'standby' {
    const s = inv.status.toUpperCase();
    if (s.includes('CRITICAL')) return 'critical';
    if (s.includes('WARNING')) return 'warning';
    if (s.includes('STANDBY')) return 'standby';
    return 'healthy';
  }

  protected singleTone(status: string): 'healthy' | 'warning' | 'critical' | 'standby' {
    const s = status.toUpperCase();
    if (s.includes('CRITICAL')) return 'critical';
    if (s.includes('WARNING')) return 'warning';
    if (s.includes('STANDBY')) return 'standby';
    return 'healthy';
  }

  protected applyCheckPreset(preset: CheckPreset): void {
    this.activeCheckPreset.set(preset.name);
    this.form.patchValue({ actualAcPowerKw: preset.actualAcPowerKw, ...preset.weather });
    this.submit();
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const weather: WeatherRequest = {
      irradiation: raw.irradiation,
      ambientTemperature: raw.ambientTemperature,
      moduleTemperature: raw.moduleTemperature,
      relativeHumidity: raw.relativeHumidity,
      cloudCover: raw.cloudCover,
      windSpeed: raw.windSpeed,
      hour: raw.hour,
    };
    this.store.assessLoss({ actualAcPowerKw: raw.actualAcPowerKw, weather, ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}) });
  }

  protected fieldError(field: string): string | null {
    const error = this.store.error();
    if (error?.status === 400) {
      const aliases = field === 'weather' ? ['weather'] : field === 'actualAcPowerKw' ? ['actualAcPowerKw'] : [`weather.${field}`, field];
      const key = Object.keys(error.fieldErrors).find(k => aliases.some(alias => k.toLowerCase() === alias.toLowerCase()));
      if (key) return error.fieldErrors[key][0] ?? null;
    }
    const control = this.form.get(field);
    if (control?.touched && control.invalid) {
      const meta = this.weatherFields.find(f => f.key === field);
      if (meta) return `Range: ${meta.min} to ${meta.max} ${meta.unit}.`;
      return 'Enter a value of 0 kW or higher.';
    }
    return null;
  }

  protected generalError(): string | null {
    const error = this.store.error();
    if (!error) return null;
    if (error.status === 503 || error.code === 'upstream_unavailable') return 'The ML service is starting up or unavailable. Please retry.';
    if (error.status === 400) {
      const mapped = Object.keys(error.fieldErrors).every(key => ['weather', 'actualAcPowerKw', 'algorithm', ...this.weatherFields.map(item => `weather.${item.key}`), ...this.weatherFields.map(item => item.key)].some(field => field.toLowerCase() === key.toLowerCase()));
      return mapped ? null : error.detail || 'The assessment request was rejected.';
    }
    return error.status === 0 ? "Can't reach the server. Check your connection." : error.detail || 'The assessment request failed. Please try again.';
  }
}
