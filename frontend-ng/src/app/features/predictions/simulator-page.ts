import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { AlgorithmId, ALGORITHMS, WEATHER_FIELDS, WeatherRequest } from './engine-model';
import { EngineStore } from './engine-store';

interface SimPreset {
  name: string;
  values: WeatherRequest;
}

const PRESETS: SimPreset[] = [
  { name: 'Clear Noon', values: { irradiation: 0.95, ambientTemperature: 31, moduleTemperature: 49, relativeHumidity: 35, cloudCover: 8, windSpeed: 10, hour: 12 } },
  { name: 'Hot Afternoon', values: { irradiation: 0.84, ambientTemperature: 38, moduleTemperature: 64, relativeHumidity: 24, cloudCover: 15, windSpeed: 6, hour: 14 } },
  { name: 'Partly Cloudy', values: { irradiation: 0.44, ambientTemperature: 28, moduleTemperature: 36, relativeHumidity: 62, cloudCover: 68, windSpeed: 14, hour: 11 } },
  { name: 'Early Morning', values: { irradiation: 0.28, ambientTemperature: 23, moduleTemperature: 26, relativeHumidity: 74, cloudCover: 20, windSpeed: 7, hour: 7 } },
];

const ALGO_LABELS: Record<string, string> = {
  'gradient-boosting': 'Gradient Boosting (Winner)',
  'xgboost': 'XGBoost',
  'random-forest': 'Random Forest',
  'linear-regression': 'Linear Regression',
};

@Component({
  selector: 'sc-simulator-page',
  standalone: true,
  imports: [DecimalPipe, ReactiveFormsModule, PageHeadingComponent],
  providers: [EngineStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading eyebrow="PERFORMANCE ESTIMATION" title="Power Simulator" subtitle="Estimate weather-adjusted expected AC power per inverter and across your entire solar plant." />

    <div class="layout">
      <section class="card">
        <div class="card-head">
          <h2>Weather &amp; plant inputs</h2>
          <div class="sx-preset-bar" aria-label="Quick weather presets">
            @for (p of presets; track p.name) {
              <button type="button" class="sx-preset" [class.active]="activePreset() === p.name" (click)="applyPreset(p)">{{ p.name }}</button>
            }
          </div>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="sliders">
            @for (field of weatherFields; track field.key) {
              <div class="slider-row">
                <div class="slider-top">
                  <label [for]="'sim-' + field.key">{{ field.label }} <span>({{ field.unit }})</span></label>
                  <input
                    [id]="'sim-' + field.key"
                    class="num-input"
                    type="number"
                    [formControlName]="field.key"
                    [min]="field.min"
                    [max]="field.max"
                    [step]="field.step"
                    (input)="activePreset.set('')"
                    [attr.aria-invalid]="fieldError(field.key) ? 'true' : null"
                  />
                </div>
                <input
                  class="sx-slider"
                  type="range"
                  [min]="field.min"
                  [max]="field.max"
                  [step]="field.step"
                  [value]="form.get(field.key)?.value ?? 0"
                  (input)="onSlider(field.key, $event)"
                  [attr.aria-label]="field.label + ' slider'"
                />
                @if (fieldError(field.key); as error) { <small class="field-error" role="alert">{{ error }}</small> }
              </div>
            }
          </div>

          <div class="grid-two">
            <label class="field-label">
              Inverter count (1–500)
              <input type="number" min="1" max="500" step="1" formControlName="inverterCount" [attr.aria-invalid]="fieldError('inverterCount') ? 'true' : null" />
              @if (fieldError('inverterCount'); as error) { <small class="field-error" role="alert">{{ error }}</small> }
            </label>
            <label class="field-label">
              ML Model
              <select formControlName="algorithm">
                <option value="">Auto (Gradient Boosting)</option>
                @for (id of algorithms; track id) { <option [value]="id">{{ algoLabel(id) }}</option> }
              </select>
            </label>
          </div>

          @if (generalError(); as message) { <p class="alert-error" role="alert">{{ message }}</p> }

          <div class="form-actions">
            <button class="sx-btn sx-btn-primary" type="submit" [disabled]="store.loading()">
              {{ store.loading() ? 'Estimating AC power…' : 'Estimate Expected Power' }}
            </button>
          </div>
        </form>
      </section>

      <section class="card result" aria-live="polite">
        <div class="card-head">
          <h2>Expected AC output</h2>
          @if (store.prediction(); as res) {
            <span class="algo-pill">{{ algoLabel(res.algorithm) }}</span>
          }
        </div>

        @if (store.loading()) {
          <p class="loading-box" role="status">Running 4 calibrated ML models…</p>
        } @else if (store.prediction(); as result) {
          <div class="metrics">
            <div class="kpi kpi-amber">
              <span>Per Inverter Baseline</span>
              <strong>{{ result.perInverterKw | number:'1.1-2' }} <small>kW</small></strong>
            </div>
            <div class="kpi kpi-sky">
              <span>Station Total · {{ result.inverterCount }} Inverters</span>
              <strong>{{ result.stationTotalKw | number:'1.1-2' }} <small>kW</small></strong>
            </div>
          </div>

          <div class="sx-explain-box">
            <strong>Plain-English Explanation</strong>
            <span>{{ explanationText() }}</span>
          </div>

          <h3>4-Model Comparison</h3>
          <div class="bars">
            @for (model of result.models; track model.algorithm) {
              <button
                type="button"
                class="bar-item"
                [class.selected]="model.algorithm === result.algorithm"
                (click)="selectModel(model.algorithm)"
              >
                <div class="bar-top">
                  <span>{{ model.name }}</span>
                  <strong>{{ model.perInverterKw | number:'1.1-2' }} kW</strong>
                </div>
                <div class="bar-track">
                  <div class="bar-fill" [style.width.%]="barPercent(model.perInverterKw)"></div>
                </div>
              </button>
            }
          </div>

          <h3>Engineered Physical Features</h3>
          <dl class="derived-grid">
            <div><dt>Module Temp</dt><dd>{{ result.derived.moduleTemperature | number:'1.1-1' }} °C</dd></div>
            <div><dt>Thermal Rise (ΔT)</dt><dd>+{{ result.derived.tempDiff | number:'1.1-1' }} °C</dd></div>
            <div><dt>Hour sin(θ)</dt><dd>{{ result.derived.hourSin | number:'1.3-3' }}</dd></div>
            <div><dt>Hour cos(θ)</dt><dd>{{ result.derived.hourCos | number:'1.3-3' }}</dd></div>
          </dl>
        } @else {
          <p class="empty-msg">Choose a weather preset or adjust sliders and click <strong>Estimate Expected Power</strong>.</p>
        }
      </section>
    </div>
  `,
  styles: [`
    .layout{display:grid;grid-template-columns:minmax(0,1.02fr) minmax(0,1fr);gap:22px;margin-top:22px}
    .card{min-width:0;padding:24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card)}
    .card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
    h2{margin:0;font-size:19px;font-weight:700;color:#0F172A}
    h3{margin:22px 0 12px;font-size:14px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#475569}
    form{display:grid;gap:16px}
    .sliders{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 18px}
    .slider-row{display:grid;gap:7px;padding:10px 12px;border:1px solid #F1F5F9;border-radius:12px;background:#F8FAFC}
    .slider-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .slider-top label{font-size:12.5px;font-weight:600;color:#0F172A}
    .slider-top label span{color:#64748B;font-weight:400}
    .num-input{width:76px;height:32px;padding:4px 8px;border:1.5px solid #CBD5E1;border-radius:8px;background:#FFFFFF;color:#0F172A;font-family:var(--sx-font-mono);font-size:13px;font-weight:600;text-align:right}
    .grid-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    .field-label{display:grid;gap:6px;font-size:12.5px;font-weight:600;color:#0F172A}
    .field-label input,.field-label select{box-sizing:border-box;width:100%;height:42px;padding:8px 12px;border:1.5px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:13.5px}
    input[aria-invalid=true]{border-color:#EF4444;background:#FEF2F2}
    .field-error{color:#B91C1C;font-size:11.5px;font-weight:600}
    .alert-error{margin:0;padding:11px 14px;border:1px solid var(--sx-rose-border);border-left:4px solid var(--sx-rose);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);font-size:13px;font-weight:500}
    .form-actions{display:flex;justify-content:flex-end}
    .form-actions .sx-btn{width:100%}
    .algo-pill{padding:5px 11px;border-radius:999px;background:#FFFBEB;border:1px solid #FDE68A;color:#B45309;font-size:12px;font-weight:700}
    .loading-box{padding:28px;text-align:center;color:#64748B;background:#F8FAFC;border-radius:12px;font-weight:600}
    .metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:16px}
    .kpi{display:grid;gap:6px;padding:16px 18px;border-radius:14px;border:1px solid #E2E8F0}
    .kpi-amber{background:linear-gradient(135deg,#FFFBEB,#FEF3C7);border-color:#FDE68A}
    .kpi-sky{background:linear-gradient(135deg,#F0F9FF,#E0F2FE);border-color:#BAE6FD}
    .kpi span{font-size:12px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.03em}
    .kpi strong{font-family:var(--sx-font-mono);font-size:28px;font-weight:700;color:#0F172A}
    .kpi strong small{font-size:14px;font-weight:600;color:#475569}
    .bars{display:grid;gap:8px}
    .bar-item{width:100%;display:grid;gap:7px;padding:10px 12px;border:1px solid #E2E8F0;border-radius:11px;background:#FFFFFF;text-align:left;cursor:pointer}
    .bar-item:hover{border-color:#F59E0B;background:#FFFDF7}
    .bar-item.selected{border-color:#F59E0B;background:#FFFBEB;box-shadow:0 0 0 1px rgba(245,158,11,.25)}
    .bar-top{display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#0F172A;font-weight:600}
    .bar-top strong{font-family:var(--sx-font-mono);color:#0F172A}
    .bar-track{height:8px;border-radius:999px;background:#E2E8F0;overflow:hidden}
    .bar-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#0EA5E9,#38BDF8)}
    .bar-item.selected .bar-fill{background:linear-gradient(90deg,#F59E0B,#EA580C)}
    .derived-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin:0}
    .derived-grid div{padding:10px 12px;border-radius:10px;background:#F8FAFC;border:1px solid #E2E8F0}
    dt{font-size:11px;font-weight:600;color:#64748B;text-transform:uppercase}
    dd{margin:4px 0 0;font-family:var(--sx-font-mono);font-size:14px;font-weight:700;color:#0F172A}
    .empty-msg{color:#64748B;font-size:14px}
    @media(max-width:1100px){.layout{grid-template-columns:1fr}}
    @media(max-width:767px){.card{padding:16px}.sliders,.grid-two,.metrics{grid-template-columns:1fr}.derived-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
  `],
})
export class SimulatorPage implements OnInit {
  protected readonly store = inject(EngineStore);
  protected readonly weatherFields = WEATHER_FIELDS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly presets = PRESETS;
  protected readonly activePreset = signal('Clear Noon');

  protected readonly form = new FormGroup({
    irradiation: new FormControl(0.95, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(1.5)] }),
    ambientTemperature: new FormControl(31, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(55)] }),
    moduleTemperature: new FormControl(49, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(85)] }),
    relativeHumidity: new FormControl(35, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    cloudCover: new FormControl(8, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    windSpeed: new FormControl(10, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(60)] }),
    hour: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(23), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
    inverterCount: new FormControl(22, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(500), Validators.pattern(/^\d+$/)] }),
  });

  protected readonly maxModelKw = computed(() => {
    const models = this.store.prediction()?.models ?? [];
    return Math.max(100, ...models.map(m => m.perInverterKw));
  });

  protected readonly explanationText = computed(() => {
    const res = this.store.prediction();
    if (!res) return '';
    const w = this.form.getRawValue();
    const sunDesc = w.irradiation >= 0.75 ? 'Strong sunlight' : w.irradiation >= 0.35 ? 'Moderate sunlight' : 'Low sunlight';
    const heatDesc = res.derived.tempDiff >= 24 ? `elevated thermal rise (+${res.derived.tempDiff.toFixed(1)} °C — mild thermal derating)` : `healthy thermal rise (+${res.derived.tempDiff.toFixed(1)} °C)`;
    return `${sunDesc} (${w.irradiation} kW/m² at ${w.hour}:00) with ${w.cloudCover}% cloud cover and ${heatDesc} yields an expected ${res.perInverterKw.toFixed(1)} kW per inverter (${res.stationTotalKw.toFixed(1)} kW across ${res.inverterCount} inverters).`;
  });

  ngOnInit(): void {
    this.submit();
  }

  protected algoLabel(id: string): string {
    return ALGO_LABELS[id] ?? id;
  }

  protected applyPreset(preset: SimPreset): void {
    this.activePreset.set(preset.name);
    this.form.patchValue(preset.values);
    this.submit();
  }

  protected onSlider(key: keyof WeatherRequest, event: Event): void {
    this.activePreset.set('');
    const num = Number((event.target as HTMLInputElement).value);
    this.form.get(key)?.setValue(num);
    this.form.get(key)?.markAsTouched();
  }

  protected selectModel(algoId: string): void {
    this.form.controls.algorithm.setValue(algoId);
    this.submit();
  }

  protected barPercent(kw: number): number {
    return Math.min(100, Math.max(4, (kw / this.maxModelKw()) * 100));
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
    this.store.predict({ weather, inverterCount: raw.inverterCount, ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}) });
  }

  protected fieldError(field: string): string | null {
    const error = this.store.error();
    if (error?.status === 400) {
      const aliases = field === 'weather' ? ['weather'] : field === 'inverterCount' ? ['inverterCount'] : [`weather.${field}`, field];
      const key = Object.keys(error.fieldErrors).find(k => aliases.some(alias => k.toLowerCase() === alias.toLowerCase()));
      if (key) return error.fieldErrors[key][0] ?? null;
    }
    const control = this.form.get(field);
    if (control?.touched && control.invalid) {
      const meta = this.weatherFields.find(f => f.key === field);
      if (meta) return `Must be between ${meta.min} and ${meta.max} ${meta.unit}.`;
      if (field === 'inverterCount') return 'Enter a whole number between 1 and 500.';
      return 'Enter a valid value within range.';
    }
    return null;
  }

  protected generalError(): string | null {
    const error = this.store.error();
    if (!error) return null;
    if (error.status === 503 || error.code === 'upstream_unavailable') return 'The ML prediction service is currently starting up or unavailable. Please retry in a few seconds.';
    if (error.status === 400) {
      const mapped = Object.keys(error.fieldErrors).every(key => ['weather', 'inverterCount', 'algorithm', ...this.weatherFields.map(item => `weather.${item.key}`), ...this.weatherFields.map(item => item.key)].some(field => field.toLowerCase() === key.toLowerCase()));
      return mapped ? null : error.detail || 'The prediction request was rejected.';
    }
    return error.status === 0 ? "Can't reach the server. Check your connection." : error.detail || 'The prediction request failed. Please try again.';
  }
}
