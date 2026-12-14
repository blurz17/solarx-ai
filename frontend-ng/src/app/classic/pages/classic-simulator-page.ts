import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SolarxApiService } from '../../core/solarx/solarx-api.service';
import { SolarVisualTwinComponent } from '../components/solar-visual-twin';
import { PredictionResponse, WeatherRequest } from '../../features/predictions/engine-model';
import { ApiError } from '../../core/http/problem-details';

interface WeatherPreset {
  name: string;
  values: WeatherRequest;
}

const PRESETS: readonly WeatherPreset[] = [
  { name: 'Clear Noon', values: { irradiation: 0.95, ambientTemperature: 32, moduleTemperature: 54, relativeHumidity: 30, cloudCover: 10, windSpeed: 12, hour: 12 } },
  { name: 'Hot Afternoon', values: { irradiation: 0.78, ambientTemperature: 38, moduleTemperature: 63, relativeHumidity: 24, cloudCover: 15, windSpeed: 6, hour: 14 } },
  { name: 'Cloudy', values: { irradiation: 0.45, ambientTemperature: 28, moduleTemperature: 39, relativeHumidity: 62, cloudCover: 70, windSpeed: 15, hour: 11 } },
  { name: 'Morning', values: { irradiation: 0.28, ambientTemperature: 23, moduleTemperature: 29, relativeHumidity: 74, cloudCover: 25, windSpeed: 8, hour: 8 } },
];

const ALGORITHMS = [
  { id: 'gradient-boosting', name: 'Gradient Boosting' },
  { id: 'xgboost', name: 'XGBoost' },
  { id: 'random-forest', name: 'Random Forest' },
  { id: 'linear-regression', name: 'Linear Regression' },
] as const;

const SLIDERS: readonly { key: keyof WeatherRequest; label: string; min: number; max: number; step: number; unit: string }[] = [
  { key: 'irradiation', label: 'Irradiation', min: 0, max: 1.25, step: 0.01, unit: ' kW/m²' },
  { key: 'ambientTemperature', label: 'Air Temp', min: 15, max: 45, step: 0.5, unit: '°C' },
  { key: 'moduleTemperature', label: 'Panel Temp', min: 15, max: 75, step: 0.5, unit: '°C' },
  { key: 'cloudCover', label: 'Cloud Cover', min: 0, max: 100, step: 1, unit: '%' },
  { key: 'relativeHumidity', label: 'Humidity', min: 10, max: 100, step: 1, unit: '%' },
  { key: 'windSpeed', label: 'Wind Speed', min: 0, max: 35, step: 0.5, unit: ' km/h' },
  { key: 'hour', label: 'Hour', min: 5, max: 19, step: 1, unit: ':00' },
];

@Component({
  selector: 'sx-classic-simulator-page',
  standalone: true,
  imports: [DecimalPipe, FormsModule, SolarVisualTwinComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-page">
      <div class="sx-page-hd">
        <div>
          <h2>Power Simulator</h2>
          <p>Adjust weather conditions to estimate expected solar AC output.</p>
        </div>

        <div class="sx-pills" role="group" aria-label="Weather presets">
          @for (p of presets; track p.name) {
            <button type="button" class="sx-pill-btn" [class.active]="activePreset() === p.name" (click)="applyPreset(p)">
              {{ p.name }}
            </button>
          }
        </div>
      </div>

      @if (error(); as err) {
        <div class="sx-alert error" role="alert">
          <span>{{ err }}</span>
          <button type="button" class="sx-pill-btn" (click)="runPrediction()">Retry</button>
        </div>
      }

      <div class="sim-grid">
        <section class="sx-card">
          <div class="sliders">
            @for (s of sliders; track s.key) {
              <div>
                <div class="slider-row">
                  <span class="s-lbl">{{ s.label }}</span>
                  <span class="font-mono s-val">{{ features()[s.key] }}{{ s.unit }}</span>
                </div>
                <input
                  type="range"
                  class="sx-slider"
                  [min]="s.min"
                  [max]="s.max"
                  [step]="s.step"
                  [ngModel]="features()[s.key]"
                  (ngModelChange)="updateFeature(s.key, $event)"
                  [attr.aria-label]="s.label"
                />
              </div>
            }
          </div>

          <div class="bottom-controls">
            <div>
              <label for="sim-inv">Inverters (1–500)</label>
              <input
                id="sim-inv"
                type="number"
                min="1"
                max="500"
                class="sx-input"
                [class.invalid]="!!inverterError()"
                [ngModel]="inverterInput()"
                (ngModelChange)="onInverterChange($event)"
              />
              @if (inverterError(); as invErr) {
                <small class="sx-field-err" role="alert">{{ invErr }}</small>
              }
            </div>

            <div>
              <label for="sim-algo">Model</label>
              <select id="sim-algo" class="sx-input" [ngModel]="algorithm()" (ngModelChange)="onAlgorithmChange($event)">
                @for (a of algorithms; track a.id) {
                  <option [value]="a.id">{{ a.name }}</option>
                }
              </select>
            </div>
          </div>
        </section>

        <section class="right-col">
          <sx-visual-twin
            [irradiation]="features().irradiation"
            [cloudCover]="features().cloudCover"
            [hour]="features().hour"
            [powerKw]="result()?.perInverterKw ?? 0"
            [totalKw]="result()?.stationTotalKw ?? 0"
            [inverterCount]="validInverterCount()"
          />

          <div class="kpi-pair">
            <div class="sx-card">
              <div class="kpi-lbl">Per Inverter</div>
              <div class="font-mono kpi-num amber">
                {{ result() ? (result()!.perInverterKw | number:'1.0-2') : '—' }} <span>kW</span>
              </div>
            </div>

            <div class="sx-card">
              <div class="kpi-lbl">Plant Total ({{ validInverterCount() }}x)</div>
              <div class="font-mono kpi-num sky">
                {{ result() ? (result()!.stationTotalKw | number:'1.0-2') : '—' }} <span>kW</span>
              </div>
            </div>
          </div>

          @if (result(); as res) {
            <div class="sx-explain">
              <strong>Result explanation:</strong> {{ explanation() }}
            </div>
          }

          <div class="sx-card">
            <div class="cmp-title">Model Comparison</div>
            <div class="bars">
              @for (m of models(); track m.algorithm) {
                <div class="bar-item" (click)="onAlgorithmChange(m.algorithm)">
                  <div class="bar-hd" [class.sel]="m.algorithm === algorithm()">
                    <span>{{ m.name }}</span>
                    <span class="font-mono">{{ m.perInverterKw | number:'1.0-2' }} kW</span>
                  </div>
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      [class.sel]="m.algorithm === algorithm()"
                      [style.width.%]="barWidth(m.perInverterKw)"
                    ></div>
                  </div>
                </div>
              }
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .sim-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(350px,1fr));gap:20px;align-items:start}
    .sliders{display:flex;flex-direction:column;gap:15px}
    .slider-row{display:flex;justify-content:space-between;font-size:13px;font-weight:600;margin-bottom:6px}
    .s-lbl{color:var(--sx-text-secondary)}
    .s-val{font-weight:700;color:var(--sx-text-primary)}
    .bottom-controls{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid var(--sx-border-subtle)}
    .bottom-controls label{display:block;margin-bottom:4px;font-size:11.5px;font-weight:600;color:var(--sx-text-secondary)}
    .right-col{display:flex;flex-direction:column;gap:16px}
    .kpi-pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
    .kpi-lbl{font-size:12px;font-weight:600;color:var(--sx-text-secondary)}
    .kpi-num{font-size:28px;font-weight:800;margin-top:6px}
    .kpi-num span{font-size:14px;font-weight:600}
    .kpi-num.amber{color:var(--sx-amber)}
    .kpi-num.sky{color:var(--sx-sky)}
    .cmp-title{font-size:13.5px;font-weight:700;margin-bottom:12px}
    .bars{display:flex;flex-direction:column;gap:10px}
    .bar-item{cursor:pointer}
    .bar-hd{display:flex;justify-content:space-between;font-size:12.5px;font-weight:500;color:var(--sx-text-secondary);margin-bottom:4px}
    .bar-hd.sel{font-weight:700;color:var(--sx-text-primary)}
    .bar-track{height:7px;border-radius:999px;background:var(--sx-bg-elevated);overflow:hidden}
    .bar-fill{height:100%;background:var(--sx-grad-sky);transition:width .2s ease}
    .bar-fill.sel{background:var(--sx-grad-solar)}
    @media(max-width:520px){.sim-grid{grid-template-columns:1fr}.kpi-pair,.bottom-controls{grid-template-columns:1fr}}
  `],
})
export class ClassicSimulatorPage implements OnInit {
  private readonly api = inject(SolarxApiService);

  protected readonly presets = PRESETS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly sliders = SLIDERS;

  protected readonly features = signal<WeatherRequest>({ ...PRESETS[0].values });
  protected readonly activePreset = signal<string>(PRESETS[0].name);
  protected readonly algorithm = signal<string>('gradient-boosting');
  protected readonly inverterInput = signal<number>(22);
  protected readonly validInverterCount = signal<number>(22);
  protected readonly inverterError = signal<string | null>(null);
  protected readonly result = signal<PredictionResponse | null>(null);
  protected readonly error = signal<string | null>(null);

  private reqSeq = 0;

  protected readonly models = computed(() => this.result()?.models ?? []);
  protected readonly maxModelKw = computed(() => Math.max(100, ...this.models().map(m => m.perInverterKw)));

  protected readonly explanation = computed(() => {
    const f = this.features();
    const res = this.result();
    if (!res) return '';
    const tempDiff = (f.moduleTemperature - f.ambientTemperature).toFixed(1);
    if (f.irradiation < 0.05) {
      return `Irradiation (${f.irradiation} kW/m²) is below inverter cut-in threshold, so expected AC generation is near standby (0 kW).`;
    }
    const sunBand = f.irradiation >= 0.75 ? 'Strong irradiance' : f.irradiation >= 0.4 ? 'Moderate irradiance' : 'Low irradiance';
    const heatNote =
      f.moduleTemperature - f.ambientTemperature > 24
        ? `elevated panel thermal buildup (+${tempDiff}°C above air)`
        : `normal module temperature delta (+${tempDiff}°C)`;
    return `${sunBand} (${f.irradiation} kW/m² at ${f.hour}:00) with ${f.cloudCover}% cloud cover and ${heatNote} yields ${res.perInverterKw.toFixed(1)} kW per healthy inverter.`;
  });

  ngOnInit(): void {
    this.runPrediction();
  }

  protected applyPreset(p: WeatherPreset): void {
    this.activePreset.set(p.name);
    this.features.set({ ...p.values });
    this.runPrediction();
  }

  protected updateFeature(key: keyof WeatherRequest, value: number): void {
    this.activePreset.set('Custom');
    this.features.update(curr => ({ ...curr, [key]: Number(value) }));
    this.runPrediction();
  }

  protected onInverterChange(val: number): void {
    const n = Number(val);
    this.inverterInput.set(n);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 500) {
      this.inverterError.set('Enter a whole number between 1 and 500 inverters.');
      return;
    }
    this.inverterError.set(null);
    this.validInverterCount.set(n);
    this.runPrediction();
  }

  protected onAlgorithmChange(algo: string): void {
    this.algorithm.set(algo);
    this.runPrediction();
  }

  protected barWidth(kw: number): number {
    return Math.min(100, (kw / this.maxModelKw()) * 100);
  }

  protected runPrediction(): void {
    if (this.inverterError()) return;
    const seq = ++this.reqSeq;
    this.api
      .predictPower(this.features(), this.algorithm(), this.validInverterCount())
      .then(res => {
        if (seq === this.reqSeq) {
          this.result.set(res);
          this.error.set(null);
        }
      })
      .catch((err: unknown) => {
        if (seq === this.reqSeq) {
          this.error.set(err instanceof ApiError ? err.detail || err.message : 'Could not reach the prediction API.');
        }
      });
  }
}
