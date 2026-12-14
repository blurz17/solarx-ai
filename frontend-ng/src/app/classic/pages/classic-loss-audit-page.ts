import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, OnInit, signal, ViewChild } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SolarxApiService } from '../../core/solarx/solarx-api.service';
import { AuthStore } from '../../core/auth/auth-store';
import { AuthModalService } from '../components/auth-modal';
import { AuditResponse, DatasetCheck, InverterAudit } from '../../features/datasets/dataset-model';
import { LossAssessmentResponse, WeatherRequest } from '../../features/predictions/engine-model';
import { ApiError } from '../../core/http/problem-details';

const ALGORITHMS = [
  { id: 'gradient-boosting', name: 'Gradient Boosting' },
  { id: 'xgboost', name: 'XGBoost' },
  { id: 'random-forest', name: 'Random Forest' },
  { id: 'linear-regression', name: 'Linear Regression' },
] as const;

const MAX_CSV_BYTES = 20 * 1024 * 1024;

@Component({
  selector: 'sx-classic-loss-audit-page',
  standalone: true,
  imports: [DecimalPipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-page">
      <div class="sx-page-hd">
        <div>
          <h2>Loss &amp; Health Audit</h2>
          <p>Compare actual output against ML-expected power to spot underperformance, thermal derating, or outages.</p>
        </div>

        <div class="mode-switch" role="tablist">
          <button type="button" class="sx-btn" [class.active]="mode() === 'batch'" (click)="mode.set('batch')">Plant Fleet</button>
          <button type="button" class="sx-btn" [class.active]="mode() === 'quick'" (click)="openQuickMode()">Single Check</button>
        </div>
      </div>

      @if (error(); as err) {
        <div class="sx-alert error" role="alert">
          <span>{{ err }}</span>
          <button type="button" class="sx-pill-btn" (click)="error.set(null)">Dismiss</button>
        </div>
      }

      @if (uploadStatus(); as upMsg) {
        <div class="sx-alert info" role="status">{{ upMsg }}</div>
      }

      <!-- ================= PLANT FLEET MODE ================= -->
      @if (mode() === 'batch') {
        <div class="toolbar">
          <div class="sx-pills">
            @for (btn of plantButtons; track btn.id) {
              <button type="button" class="sx-pill-btn" [class.active]="plantFilter() === btn.id" (click)="selectPlant(btn.id)">
                {{ btn.label }}
              </button>
            }

            <input #csvInput type="file" accept=".csv,text/csv" style="display:none" (change)="onFileSelected($event)" />
            <button type="button" class="sx-pill-btn upload-btn" [disabled]="loading()" (click)="triggerCsvUpload()">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              <span>Upload CSV</span>
            </button>
          </div>

          <select class="sx-input algo-select" [ngModel]="algorithm()" (ngModelChange)="onAlgorithmChange($event)" aria-label="ML Algorithm">
            @for (a of algorithms; track a.id) {
              <option [value]="a.id">{{ a.name }}</option>
            }
          </select>
        </div>

        @if (csvChecks().length > 0) {
          <div class="sx-card">
            <div class="sec-title">CSV Validation Checks</div>
            <div class="checks-list">
              @for (c of csvChecks(); track c.code) {
                <div class="check-row" [attr.data-sev]="c.severity">
                  <strong>[{{ c.severity.toUpperCase() }}]</strong> {{ c.message }}
                  @if (c.fixHint) { <span class="hint">— Fix: {{ c.fixHint }}</span> }
                </div>
              }
            </div>
          </div>
        }

        @if (auditData(); as audit) {
          <div class="kpi-grid">
            <div class="sx-card">
              <div class="kpi-lbl">Performance Ratio</div>
              <div class="font-mono kpi-big">{{ (audit.summary.fleetPerformanceRatio * 100) | number:'1.1-1' }}%</div>
            </div>

            <div class="sx-card">
              <div class="kpi-lbl">Inverters</div>
              <div class="font-mono inv-counts">
                <span class="c-ok">{{ audit.summary.healthyInverters }} OK</span>
                <span class="c-warn">{{ audit.summary.warningInverters }} Warn</span>
                <span class="c-crit">{{ audit.summary.criticalInverters }} Crit</span>
              </div>
            </div>

            <div class="sx-card">
              <div class="kpi-lbl">Actual / Expected</div>
              <div class="font-mono kpi-mid">
                {{ audit.summary.averageActualKw | number:'1.1-2' }}
                <span>/ {{ audit.summary.averageExpectedKw | number:'1.1-2' }} kW</span>
              </div>
            </div>

            <div class="sx-card">
              <div class="kpi-lbl">Daytime Outages</div>
              <div class="font-mono kpi-big" [class.c-crit]="audit.summary.daytimeOutageReadings > 0" [class.c-ok]="audit.summary.daytimeOutageReadings === 0">
                {{ audit.summary.daytimeOutageReadings }}
              </div>
            </div>
          </div>

          <div class="sx-explain">
            <strong>Fleet audit interpretation:</strong> {{ fleetExplanation() }}
          </div>

          <div class="sx-card">
            <div class="tbl-hd">
              <span class="sec-title" style="margin:0">Inverter Diagnostics</span>
              <div class="status-filters">
                @for (st of statusTabs; track st) {
                  <button type="button" class="st-btn sx-btn" [class.active]="statusFilter() === st" (click)="statusFilter.set(st)">
                    {{ st === 'ALL' ? 'All' : st === 'CRITICAL' ? 'Critical' : st === 'WARNING' ? 'Warning' : 'Healthy' }}
                  </button>
                }
              </div>
            </div>

            <div class="sx-table-wrap">
              <table class="sx-table">
                <thead>
                  <tr>
                    <th>Plant</th>
                    <th>Inverter</th>
                    <th>Actual</th>
                    <th>Expected</th>
                    <th>Gap</th>
                    <th>Ratio</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  @for (inv of filteredInverters(); track inv.plantId + '-' + inv.sourceKey) {
                    <tr>
                      <td>{{ inv.plantId }}</td>
                      <td class="font-mono" style="font-weight:600">{{ inv.sourceKey }}</td>
                      <td class="font-mono">{{ inv.actualKw | number:'1.1-2' }}</td>
                      <td class="font-mono">{{ inv.expectedKw | number:'1.1-2' }}</td>
                      <td class="font-mono" [class.c-crit]="inv.lossKw > 25" style="font-weight:600">
                        {{ inv.lossKw > 0 ? '-' + (inv.lossKw | number:'1.1-2') : '+' + ((inv.lossKw * -1) | number:'1.1-1') }}
                      </td>
                      <td class="font-mono">{{ (inv.performanceRatio * 100) | number:'1.1-1' }}%</td>
                      <td><span class="st-tag" [attr.data-st]="statusClass(inv)">{{ (inv.statusLabel || inv.status).toUpperCase() }}</span></td>
                      <td class="act-cell">{{ inv.recommendation }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      }

      <!-- ================= SINGLE CHECK MODE ================= -->
      @if (mode() === 'quick') {
        <div class="quick-grid">
          <section class="sx-card">
            <div class="quick-form">
              <div>
                <label for="q-actual">Measured Actual Power (kW)</label>
                <input id="q-actual" type="number" min="0" step="1" class="sx-input" [class.invalid]="!!quickErrors()['actual']" [ngModel]="actualPower()" (ngModelChange)="actualPower.set(+$event)" />
                @if (quickErrors()['actual']; as e) { <small class="sx-field-err">{{ e }}</small> }
              </div>

              <div class="two-col">
                <div>
                  <label for="q-irr">Irradiation (0–1.5 kW/m²)</label>
                  <input id="q-irr" type="number" step="0.05" class="sx-input" [class.invalid]="!!quickErrors()['irradiation']" [ngModel]="quickWeather().irradiation" (ngModelChange)="setQuickField('irradiation', +$event)" />
                  @if (quickErrors()['irradiation']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
                <div>
                  <label for="q-hr">Hour (0–23)</label>
                  <input id="q-hr" type="number" step="1" class="sx-input" [class.invalid]="!!quickErrors()['hour']" [ngModel]="quickWeather().hour" (ngModelChange)="setQuickField('hour', +$event)" />
                  @if (quickErrors()['hour']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
                <div>
                  <label for="q-air">Air Temp (-10–55 °C)</label>
                  <input id="q-air" type="number" step="1" class="sx-input" [class.invalid]="!!quickErrors()['ambientTemperature']" [ngModel]="quickWeather().ambientTemperature" (ngModelChange)="setQuickField('ambientTemperature', +$event)" />
                  @if (quickErrors()['ambientTemperature']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
                <div>
                  <label for="q-mod">Panel Temp (-10–85 °C)</label>
                  <input id="q-mod" type="number" step="1" class="sx-input" [class.invalid]="!!quickErrors()['moduleTemperature']" [ngModel]="quickWeather().moduleTemperature" (ngModelChange)="setQuickField('moduleTemperature', +$event)" />
                  @if (quickErrors()['moduleTemperature']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
                <div>
                  <label for="q-cld">Clouds (0–100%)</label>
                  <input id="q-cld" type="number" step="5" class="sx-input" [class.invalid]="!!quickErrors()['cloudCover']" [ngModel]="quickWeather().cloudCover" (ngModelChange)="setQuickField('cloudCover', +$event)" />
                  @if (quickErrors()['cloudCover']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
                <div>
                  <label for="q-hum">Humidity (0–100%)</label>
                  <input id="q-hum" type="number" step="5" class="sx-input" [class.invalid]="!!quickErrors()['relativeHumidity']" [ngModel]="quickWeather().relativeHumidity" (ngModelChange)="setQuickField('relativeHumidity', +$event)" />
                  @if (quickErrors()['relativeHumidity']; as e) { <small class="sx-field-err">{{ e }}</small> }
                </div>
              </div>

              <button type="button" class="sx-btn sx-btn-primary" [disabled]="loading()" (click)="runQuickCheck()">
                {{ loading() ? 'Checking…' : 'Check Health' }}
              </button>
            </div>
          </section>

          @if (quickResult(); as qr) {
            <section class="sx-card quick-res">
              <div class="qr-top">
                <span class="kpi-lbl">Diagnostic Status</span>
                <span class="st-tag" [attr.data-st]="quickStatusClass(qr.status)">{{ qr.statusLabel || qr.status }}</span>
              </div>

              <div class="qr-metrics">
                <div>
                  <div class="kpi-lbl">Actual</div>
                  <div class="font-mono qr-val">{{ qr.actualKw | number:'1.0-2' }} kW</div>
                </div>
                <div>
                  <div class="kpi-lbl">Expected</div>
                  <div class="font-mono qr-val" style="color:var(--sx-amber)">{{ qr.expectedKw | number:'1.0-2' }} kW</div>
                </div>
                <div>
                  <div class="kpi-lbl">Loss Gap</div>
                  <div class="font-mono qr-val" [class.c-crit]="qr.lossPercent >= 10">{{ qr.lossKw | number:'1.0-1' }} kW ({{ qr.lossPercent | number:'1.0-1' }}%)</div>
                </div>
                <div>
                  <div class="kpi-lbl">Performance Ratio</div>
                  <div class="font-mono qr-val">{{ (qr.performanceRatio * 100) | number:'1.1-1' }}%</div>
                </div>
              </div>

              <div class="sx-explain">
                <strong>Diagnosis:</strong> {{ qr.diagnosis }}<br />
                <strong>Recommended action:</strong> {{ qr.recommendation }}
              </div>
            </section>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .mode-switch{display:flex;padding:3px;border-radius:10px;background:var(--sx-bg-elevated);gap:2px}
    .mode-switch button{padding:7px 14px;border-radius:8px;border:none;font-size:12.5px;font-weight:500;background:transparent;color:var(--sx-text-secondary)}
    .mode-switch button.active{font-weight:700;background:var(--sx-bg-card);color:var(--sx-text-primary);box-shadow:0 1px 4px rgba(0,0,0,.06)}
    .toolbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px}
    .upload-btn{display:inline-flex;align-items:center;gap:6px;background:var(--sx-bg-card);color:var(--sx-text-primary)}
    .algo-select{width:190px;padding:7px 11px}
    .kpi-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}
    .kpi-lbl{font-size:12px;font-weight:600;color:var(--sx-text-secondary)}
    .kpi-big{font-size:26px;font-weight:800;margin-top:6px}
    .kpi-mid{font-size:22px;font-weight:800;margin-top:6px}
    .kpi-mid span{font-size:14px;font-weight:600;color:var(--sx-text-secondary)}
    .inv-counts{display:flex;gap:12px;margin-top:8px;font-size:16px;font-weight:700}
    .c-ok{color:var(--sx-emerald)}.c-warn{color:var(--sx-amber)}.c-crit{color:var(--sx-rose)}
    .sec-title{font-size:14.5px;font-weight:700;margin-bottom:10px}
    .tbl-hd{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px}
    .status-filters{display:flex;gap:4px}
    .st-btn{padding:4px 10px;border-radius:6px;border:none;font-size:11.5px;font-weight:600;background:transparent;color:var(--sx-text-secondary)}
    .st-btn.active{background:var(--sx-bg-elevated);color:var(--sx-text-primary)}
    .st-tag{font-size:12px;font-weight:700;color:var(--sx-emerald)}
    .st-tag[data-st='CRITICAL']{color:var(--sx-rose)}
    .st-tag[data-st='WARNING']{color:#d97706}
    .st-tag[data-st='STANDBY']{color:var(--sx-text-muted)}
    .act-cell{color:var(--sx-text-secondary);font-size:12.5px}
    .checks-list{display:flex;flex-direction:column;gap:6px;font-size:12.5px}
    .check-row{padding:8px 10px;border-radius:8px;background:var(--sx-bg-subtle)}
    .check-row[data-sev='error']{color:var(--sx-rose)}
    .hint{color:var(--sx-text-secondary)}
    .quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:20px;align-items:start}
    .quick-form{display:flex;flex-direction:column;gap:13px}
    .quick-form label{display:block;margin-bottom:4px;font-size:11.5px;font-weight:600;color:var(--sx-text-secondary)}
    .two-col{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .quick-res{display:flex;flex-direction:column;gap:16px}
    .qr-top{display:flex;justify-content:space-between;align-items:center}
    .qr-metrics{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    .qr-val{font-size:20px;font-weight:800;margin-top:4px}
    @media(max-width:520px){.quick-grid,.two-col,.qr-metrics{grid-template-columns:1fr}}
  `],
})
export class ClassicLossAuditPage implements OnInit {
  @ViewChild('csvInput') private csvInput?: ElementRef<HTMLInputElement>;

  private readonly api = inject(SolarxApiService);
  private readonly authStore = inject(AuthStore);
  private readonly authModal = inject(AuthModalService);

  protected readonly algorithms = ALGORITHMS;
  protected readonly plantButtons = [
    { id: 'all', label: 'All Plants' },
    { id: '4135001', label: 'Plant 1' },
    { id: '4136001', label: 'Plant 2' },
  ];
  protected readonly statusTabs = ['ALL', 'CRITICAL', 'WARNING', 'HEALTHY'] as const;

  protected readonly mode = signal<'batch' | 'quick'>('batch');
  protected readonly algorithm = signal('gradient-boosting');
  protected readonly plantFilter = signal('all');
  protected readonly statusFilter = signal<'ALL' | 'CRITICAL' | 'WARNING' | 'HEALTHY'>('ALL');
  protected readonly customDatasetId = signal<string | null>(null);

  protected readonly auditData = signal<AuditResponse | null>(null);
  protected readonly csvChecks = signal<DatasetCheck[]>([]);
  protected readonly uploadStatus = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly actualPower = signal<number>(560);
  protected readonly quickWeather = signal<WeatherRequest>({
    irradiation: 0.85,
    ambientTemperature: 32,
    moduleTemperature: 53,
    relativeHumidity: 35,
    cloudCover: 20,
    windSpeed: 10,
    hour: 12,
  });
  protected readonly quickErrors = signal<Record<string, string>>({});
  protected readonly quickResult = signal<LossAssessmentResponse | null>(null);

  protected readonly filteredInverters = computed(() => {
    const list = this.auditData()?.inverters ?? [];
    const f = this.statusFilter();
    if (f === 'ALL') return list;
    return list.filter(i => this.statusClass(i) === f);
  });

  protected readonly fleetExplanation = computed(() => {
    const a = this.auditData();
    if (!a) return '';
    const s = a.summary;
    const pr = (s.fleetPerformanceRatio * 100).toFixed(1);
    return `Evaluated ${s.activeReadings.toLocaleString()} active sunlight readings across ${s.inverterCount} inverters (Fleet PR ${pr}%). ${s.healthyInverters} inverters match weather expectations, while ${s.criticalInverters} Critical and ${s.warningInverters} Warning units show non-weather production gaps and ${s.daytimeOutageReadings} daytime 0-kW outage intervals.`;
  });

  ngOnInit(): void {
    void this.loadDemo();
  }

  protected openQuickMode(): void {
    this.mode.set('quick');
    if (!this.quickResult()) {
      void this.runQuickCheck();
    }
  }

  protected selectPlant(id: string): void {
    this.plantFilter.set(id);
    this.customDatasetId.set(null);
    this.csvChecks.set([]);
    this.uploadStatus.set(null);
    void this.loadDemo(this.algorithm(), id);
  }

  protected onAlgorithmChange(algo: string): void {
    this.algorithm.set(algo);
    const dsId = this.customDatasetId();
    if (dsId) {
      void this.loadCustomAudit(dsId, algo);
    } else {
      void this.loadDemo(algo, this.plantFilter());
    }
  }

  protected triggerCsvUpload(): void {
    if (!this.authStore.isAuthenticated()) {
      this.authModal.open('Sign in or create an account to upload and validate custom plant CSV files.');
      return;
    }
    this.csvInput?.nativeElement.click();
  }

  protected async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.csv')) {
      this.error.set('Invalid file format: please choose a .csv telemetry file.');
      return;
    }
    if (file.size === 0) {
      this.error.set('Selected CSV file is empty.');
      return;
    }
    if (file.size > MAX_CSV_BYTES) {
      this.error.set('File exceeds the 20 MB demo upload limit. Trim the date range and try again.');
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.csvChecks.set([]);
    try {
      this.uploadStatus.set(`Uploading & validating ${file.name}…`);
      const { datasetId } = await this.api.uploadDataset(file, this.algorithm());
      const detail = await this.pollStatus(datasetId);
      this.csvChecks.set(detail.checks ?? []);
      if (detail.status === 'invalid' || detail.status === 'failed') {
        this.uploadStatus.set(null);
        this.error.set(detail.errorMessage || 'CSV failed validation checks. Review the issues listed below.');
        return;
      }

      if (detail.status === 'validated') {
        this.uploadStatus.set(`Validation passed (${detail.counts.rowsAccepted.toLocaleString()} rows). Running ML batch inference…`);
        await this.api.processDataset(datasetId);
        const proc = await this.pollStatus(datasetId);
        if (proc.status !== 'processed') {
          this.uploadStatus.set(null);
          this.error.set(proc.errorMessage || 'Dataset processing did not complete.');
          return;
        }
      }

      this.customDatasetId.set(datasetId);
      this.plantFilter.set('custom');
      await this.loadCustomAudit(datasetId, this.algorithm());
      this.uploadStatus.set(`Processed ${file.name} successfully.`);
    } catch (err: unknown) {
      this.uploadStatus.set(null);
      this.error.set(err instanceof ApiError ? err.detail || err.message : 'CSV upload failed.');
    } finally {
      this.loading.set(false);
    }
  }

  private async pollStatus(datasetId: string) {
    const deadline = Date.now() + 60000;
    while (Date.now() < deadline) {
      const d = await this.api.getDataset(datasetId);
      if (['validated', 'processed', 'invalid', 'failed'].includes(d.status)) return d;
      await new Promise(r => setTimeout(r, 1500));
    }
    throw new ApiError({ code: 'timeout', status: 408, detail: 'Dataset validation timed out.', fieldErrors: {} });
  }

  private async loadCustomAudit(datasetId: string, algo: string): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.fetchDatasetAudit(datasetId, algo);
      this.auditData.set(res);
    } finally {
      this.loading.set(false);
    }
  }

  private async loadDemo(algo = this.algorithm(), plant = this.plantFilter()): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchDemoAudit(algo, plant);
      this.auditData.set(res);
    } catch (err: unknown) {
      this.error.set(err instanceof ApiError ? err.detail || err.message : 'Could not load fleet audit.');
    } finally {
      this.loading.set(false);
    }
  }

  protected setQuickField(key: keyof WeatherRequest, value: number): void {
    this.quickWeather.update(w => ({ ...w, [key]: value }));
  }

  protected validateQuickInputs(): boolean {
    const errs: Record<string, string> = {};
    const act = this.actualPower();
    const w = this.quickWeather();
    if (!Number.isFinite(act) || act < 0 || act > 5000) errs['actual'] = 'Enter actual AC power between 0 and 5,000 kW.';
    if (!Number.isFinite(w.irradiation) || w.irradiation < 0 || w.irradiation > 1.5) errs['irradiation'] = 'Range: 0 to 1.5 kW/m².';
    if (!Number.isFinite(w.hour) || !Number.isInteger(w.hour) || w.hour < 0 || w.hour > 23) errs['hour'] = 'Whole hour 0–23.';
    if (!Number.isFinite(w.ambientTemperature) || w.ambientTemperature < -10 || w.ambientTemperature > 55) errs['ambientTemperature'] = 'Range: -10 to 55 °C.';
    if (!Number.isFinite(w.moduleTemperature) || w.moduleTemperature < -10 || w.moduleTemperature > 85) errs['moduleTemperature'] = 'Range: -10 to 85 °C.';
    if (!Number.isFinite(w.cloudCover) || w.cloudCover < 0 || w.cloudCover > 100) errs['cloudCover'] = 'Range: 0 to 100%.';
    if (!Number.isFinite(w.relativeHumidity) || w.relativeHumidity < 0 || w.relativeHumidity > 100) errs['relativeHumidity'] = 'Range: 0 to 100%.';
    this.quickErrors.set(errs);
    return Object.keys(errs).length === 0;
  }

  protected async runQuickCheck(): Promise<void> {
    if (!this.validateQuickInputs()) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.assessLoss(this.actualPower(), this.quickWeather(), this.algorithm());
      this.quickResult.set(res);
    } catch (err: unknown) {
      this.error.set(err instanceof ApiError ? err.detail || err.message : 'Loss check failed.');
    } finally {
      this.loading.set(false);
    }
  }

  protected statusClass(inv: InverterAudit): 'CRITICAL' | 'WARNING' | 'HEALTHY' {
    const s = (inv.status || inv.statusLabel || '').toUpperCase();
    if (s.includes('CRIT')) return 'CRITICAL';
    if (s.includes('WARN')) return 'WARNING';
    return 'HEALTHY';
  }

  protected quickStatusClass(status: string): string {
    const s = (status || '').toUpperCase();
    if (s.includes('CRIT') || s.includes('OUTAGE')) return 'CRITICAL';
    if (s.includes('WARN')) return 'WARNING';
    if (s.includes('STANDBY')) return 'STANDBY';
    return 'HEALTHY';
  }
}
