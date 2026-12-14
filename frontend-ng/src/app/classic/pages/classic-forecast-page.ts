import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SolarxApiService } from '../../core/solarx/solarx-api.service';
import { ThemeService } from '../../core/theme/theme.service';
import { ForecastResponse, HourlyForecast } from '../../features/forecast/forecast-model';
import { ApiError } from '../../core/http/problem-details';

interface CityPreset {
  name: string;
  lat: number;
  lon: number;
}

const CITY_PRESETS: readonly CityPreset[] = [
  { name: 'Bangalore', lat: 12.97, lon: 77.59 },
  { name: 'Cairo', lat: 30.04, lon: 31.24 },
  { name: 'Aswan', lat: 24.09, lon: 32.90 },
  { name: 'Riyadh', lat: 24.71, lon: 46.68 },
  { name: 'Dubai', lat: 25.20, lon: 55.27 },
  { name: 'Madrid', lat: 40.42, lon: -3.70 },
];

const ALGORITHMS = [
  { id: 'gradient-boosting', name: 'Gradient Boosting' },
  { id: 'xgboost', name: 'XGBoost' },
  { id: 'random-forest', name: 'Random Forest' },
  { id: 'linear-regression', name: 'Linear Regression' },
] as const;

@Component({
  selector: 'sx-classic-forecast-page',
  standalone: true,
  imports: [DecimalPipe, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-page">
      <div class="sx-page-hd">
        <div>
          <h2>Solar Forecast</h2>
          <p>Live meteorological weather forecast converted into hourly &amp; daily solar AC generation.</p>
        </div>

        <div class="sx-pills" role="group" aria-label="City presets">
          @for (c of cities; track c.name) {
            <button type="button" class="sx-pill-btn" [class.active]="cityLabel() === c.name" (click)="selectCity(c)">
              {{ c.name }}
            </button>
          }
          <button type="button" class="sx-pill-btn gps-btn" (click)="useMyGps()">My GPS</button>
        </div>
      </div>

      <section class="sx-card">
        <div class="param-row">
          <div>
            <label for="fc-lat">Latitude (-90..90)</label>
            <input id="fc-lat" type="number" step="0.01" class="sx-input" [class.invalid]="!!fieldErrors()['lat']" [ngModel]="lat()" (ngModelChange)="onCoordChange('lat', +$event)" />
            @if (fieldErrors()['lat']; as e) { <small class="sx-field-err">{{ e }}</small> }
          </div>

          <div>
            <label for="fc-lon">Longitude (-180..180)</label>
            <input id="fc-lon" type="number" step="0.01" class="sx-input" [class.invalid]="!!fieldErrors()['lon']" [ngModel]="lon()" (ngModelChange)="onCoordChange('lon', +$event)" />
            @if (fieldErrors()['lon']; as e) { <small class="sx-field-err">{{ e }}</small> }
          </div>

          <div>
            <label for="fc-inv">Inverters (1..500)</label>
            <input id="fc-inv" type="number" min="1" max="500" class="sx-input" [class.invalid]="!!fieldErrors()['inv']" [ngModel]="inverterCount()" (ngModelChange)="inverterCount.set(+$event)" />
            @if (fieldErrors()['inv']; as e) { <small class="sx-field-err">{{ e }}</small> }
          </div>

          <div>
            <label for="fc-days">Days</label>
            <select id="fc-days" class="sx-input" [ngModel]="days()" (ngModelChange)="days.set(+$event)">
              <option [ngValue]="1">1 Day</option>
              <option [ngValue]="3">3 Days</option>
              <option [ngValue]="5">5 Days</option>
              <option [ngValue]="7">7 Days</option>
            </select>
          </div>

          <div>
            <label for="fc-algo">Model</label>
            <select id="fc-algo" class="sx-input" [ngModel]="algorithm()" (ngModelChange)="algorithm.set($event)">
              @for (a of algorithms; track a.id) {
                <option [value]="a.id">{{ a.name }}</option>
              }
            </select>
          </div>

          <button type="button" class="sx-btn sx-btn-primary upd-btn" [disabled]="loading()" (click)="loadForecast()">
            {{ loading() ? 'Loading…' : 'Update' }}
          </button>
        </div>
      </section>

      @if (error(); as err) {
        <div class="sx-alert error" role="alert">
          <span>{{ err }}</span>
          <button type="button" class="sx-pill-btn" (click)="loadForecast()">Retry</button>
        </div>
      }

      @if (data(); as fc) {
        @if (fc.source !== 'open-meteo' && fc.source !== 'met-no') {
          <div class="sx-alert info" role="status">
            Live weather API unreachable — displaying a labeled clear-sky solar geometry estimate.
          </div>
        }

        <div class="day-grid">
          @for (d of fc.daily; track d.date) {
            <div class="sx-card sx-card-hover day-card" [class.sel]="d.date === selectedDate()" (click)="selectedDate.set(d.date)">
              <div class="d-date">{{ d.date }}</div>
              <div class="font-mono d-kwh" [class.sel]="d.date === selectedDate()">
                {{ d.totalEnergyKwh | number:'1.0-1' }} <span>kWh</span>
              </div>
              <div class="d-sub">Peak {{ d.peakStationKw | number:'1.0-1' }} kW ({{ d.peakHour }})</div>
              <div class="d-sub">Clouds {{ d.averageCloudCover | number:'1.0-0' }}% · Max {{ d.maxTemperatureC | number:'1.0-1' }}°C</div>
            </div>
          }
        </div>

        @if (dayExplanation(); as exp) {
          <div class="sx-explain">
            <strong>Forecast summary ({{ selectedDate() }}):</strong> {{ exp }}
          </div>
        }

        <section class="sx-card">
          <div class="chart-hd">
            <span>24-Hour Curve ({{ selectedDate() }})</span>
            <span class="chart-meta">{{ cityLabel() }} &bull; {{ fc.inverterCount }}x inverters &bull; Source: {{ sourceLabel(fc.source) }}</span>
          </div>

          @if (activeDayRows().length > 0) {
            <svg viewBox="0 0 780 235" class="fc-svg" role="img" aria-label="24-hour solar power forecast curve">
              <defs>
                <linearGradient id="forecastArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#0ea5e9" stop-opacity="0.32" />
                  <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0.01" />
                </linearGradient>
              </defs>

              @for (tick of yTicks(); track tick.label) {
                <g>
                  <line x1="58" [attr.y1]="tick.y" x2="760" [attr.y2]="tick.y" [attr.stroke]="theme.isDark() ? 'rgba(255,255,255,0.08)' : '#e2e8f0'" stroke-dasharray="4 4" />
                  <text x="48" [attr.y]="tick.y + 4" text-anchor="end" font-size="11" font-family="JetBrains Mono, monospace" fill="#64748b">{{ tick.label }}</text>
                </g>
              }

              <polygon [attr.points]="areaPoints()" fill="url(#forecastArea)" />
              <polyline fill="none" stroke="#0ea5e9" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" [attr.points]="linePoints()" />

              @for (pt of chartPoints(); track pt.hour) {
                <g>
                  <circle [attr.cx]="pt.x" [attr.cy]="pt.y" r="3.6" [attr.fill]="pt.kw > 0 ? '#f59e0b' : '#0ea5e9'">
                    <title>{{ pt.hourLabel }} — {{ pt.kw | number:'1.0-1' }} kW ({{ pt.temp }}°C, Clouds {{ pt.clouds }}%)</title>
                  </circle>
                  @if (pt.showLabel) {
                    <text [attr.x]="pt.x" y="226" text-anchor="middle" font-size="11" font-family="JetBrains Mono, monospace" [attr.fill]="theme.isDark() ? '#94a3b8' : '#475569'">{{ pt.hourLabel }}</text>
                  }
                </g>
              }
            </svg>
          }
        </section>

        <section class="sx-card">
          <div class="sec-title">Daylight Schedule ({{ selectedDate() }})</div>
          <div class="sx-table-wrap">
            <table class="sx-table">
              <thead>
                <tr>
                  <th>Hour</th>
                  <th>Radiation</th>
                  <th>Temp</th>
                  <th>Clouds</th>
                  <th>Wind</th>
                  <th>Per Inverter</th>
                  <th>Plant Total</th>
                </tr>
              </thead>
              <tbody>
                @for (r of daylightRows(); track r.time) {
                  <tr>
                    <td class="font-mono" style="font-weight:600">{{ padHour(r.hour) }}</td>
                    <td class="font-mono">{{ r.shortwaveRadiationWm2 | number:'1.0-0' }} W/m²</td>
                    <td class="font-mono">{{ r.ambientTemperatureC | number:'1.0-1' }}°C</td>
                    <td class="font-mono">{{ r.cloudCover | number:'1.0-0' }}%</td>
                    <td class="font-mono">{{ r.windSpeed | number:'1.0-1' }} km/h</td>
                    <td class="font-mono">{{ r.predictedPerInverterKw | number:'1.0-2' }} kW</td>
                    <td class="font-mono" style="font-weight:700;color:var(--sx-sky)">{{ r.predictedStationTotalKw | number:'1.0-1' }} kW</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .gps-btn{background:var(--sx-bg-card);color:var(--sx-text-primary)}
    .param-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;align-items:start}
    .param-row label{display:block;margin-bottom:4px;font-size:11.5px;font-weight:600;color:var(--sx-text-secondary)}
    .upd-btn{align-self:end;height:40px}
    .day-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
    .day-card.sel{border:1.5px solid var(--sx-sky)}
    .d-date{font-size:12px;font-weight:600;color:var(--sx-text-secondary)}
    .d-kwh{font-size:24px;font-weight:800;margin-top:6px;color:var(--sx-text-primary)}
    .d-kwh.sel{color:var(--sx-sky)}
    .d-kwh span{font-size:13px;font-weight:600}
    .d-sub{font-size:12px;color:var(--sx-text-secondary);margin-top:4px}
    .chart-hd{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;font-size:14.5px;font-weight:700}
    .chart-meta{font-size:12px;font-weight:500;color:var(--sx-text-secondary)}
    .fc-svg{width:100%;height:auto;display:block}
    .sec-title{font-size:14.5px;font-weight:700;margin-bottom:10px}
  `],
})
export class ClassicForecastPage implements OnInit {
  private readonly api = inject(SolarxApiService);
  protected readonly theme = inject(ThemeService);

  protected readonly cities = CITY_PRESETS;
  protected readonly algorithms = ALGORITHMS;

  protected readonly lat = signal(12.97);
  protected readonly lon = signal(77.59);
  protected readonly cityLabel = signal('Bangalore');
  protected readonly days = signal(3);
  protected readonly inverterCount = signal(22);
  protected readonly algorithm = signal('gradient-boosting');

  protected readonly fieldErrors = signal<Record<string, string>>({});
  protected readonly data = signal<ForecastResponse | null>(null);
  protected readonly selectedDate = signal('');
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly activeDayRows = computed<HourlyForecast[]>(() => {
    const fc = this.data();
    if (!fc) return [];
    const dt = this.selectedDate();
    return fc.hourly.filter(r => r.date === dt);
  });

  protected readonly daylightRows = computed(() => this.activeDayRows().filter(r => r.shortwaveRadiationWm2 > 0 || r.predictedStationTotalKw > 0));

  protected readonly dayExplanation = computed(() => {
    const fc = this.data();
    if (!fc) return '';
    const d = fc.daily.find(item => item.date === this.selectedDate()) ?? fc.daily[0];
    if (!d) return '';
    return `Expected daily yield is ${d.totalEnergyKwh.toLocaleString(undefined, { maximumFractionDigits: 1 })} kWh across ${fc.inverterCount} inverters, peaking at ${d.peakStationKw.toLocaleString(undefined, { maximumFractionDigits: 1 })} kW around ${d.peakHour} (avg cloud cover ${d.averageCloudCover.toFixed(0)}%, max ambient temperature ${d.maxTemperatureC.toFixed(1)}°C).`;
  });

  private readonly maxPower = computed(() => Math.max(100, ...this.activeDayRows().map(r => r.predictedStationTotalKw)));

  protected readonly chartPoints = computed(() => {
    const rows = this.activeDayRows();
    const maxP = this.maxPower();
    const padL = 58, plotW = 702, padT = 18, plotH = 185;
    return rows.map((r, i) => ({
      x: padL + (i / Math.max(1, rows.length - 1)) * plotW,
      y: padT + plotH - (r.predictedStationTotalKw / maxP) * plotH,
      kw: r.predictedStationTotalKw,
      hour: r.hour,
      hourLabel: this.padHour(r.hour),
      showLabel: i % 3 === 0,
      temp: r.ambientTemperatureC,
      clouds: r.cloudCover,
    }));
  });

  protected readonly linePoints = computed(() => this.chartPoints().map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '));

  protected readonly areaPoints = computed(() => {
    const pts = this.chartPoints();
    if (!pts.length) return '';
    const base = 18 + 185;
    return `58,${base} ${this.linePoints()} ${pts[pts.length - 1].x.toFixed(1)},${base}`;
  });

  protected readonly yTicks = computed(() => {
    const maxP = this.maxPower();
    const padT = 18, plotH = 185;
    return [0, 0.5, 1].map(t => {
      const val = Math.round(maxP * t);
      return { y: padT + plotH - t * plotH, label: val.toLocaleString() };
    });
  });

  ngOnInit(): void {
    void this.loadForecast();
  }

  protected selectCity(c: CityPreset): void {
    this.lat.set(c.lat);
    this.lon.set(c.lon);
    this.cityLabel.set(c.name);
    this.fieldErrors.set({});
    void this.loadForecast();
  }

  protected onCoordChange(which: 'lat' | 'lon', val: number): void {
    if (which === 'lat') this.lat.set(val);
    else this.lon.set(val);
    this.cityLabel.set('Custom');
  }

  protected useMyGps(): void {
    if (!globalThis.navigator?.geolocation) {
      this.error.set('Browser geolocation is unavailable on this device.');
      return;
    }
    globalThis.navigator.geolocation.getCurrentPosition(
      pos => {
        this.lat.set(Number(pos.coords.latitude.toFixed(4)));
        this.lon.set(Number(pos.coords.longitude.toFixed(4)));
        this.cityLabel.set('My GPS');
        void this.loadForecast();
      },
      () => this.error.set('Location permission denied — select a city preset or enter coordinates manually.'),
    );
  }

  protected validate(): boolean {
    const errs: Record<string, string> = {};
    if (!Number.isFinite(this.lat()) || this.lat() < -90 || this.lat() > 90) errs['lat'] = 'Latitude must be -90 to 90.';
    if (!Number.isFinite(this.lon()) || this.lon() < -180 || this.lon() > 180) errs['lon'] = 'Longitude must be -180 to 180.';
    if (!Number.isFinite(this.inverterCount()) || !Number.isInteger(this.inverterCount()) || this.inverterCount() < 1 || this.inverterCount() > 500) {
      errs['inv'] = 'Enter 1 to 500 inverters.';
    }
    this.fieldErrors.set(errs);
    return Object.keys(errs).length === 0;
  }

  protected async loadForecast(): Promise<void> {
    if (!this.validate()) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      const res = await this.api.fetchForecast(this.lat(), this.lon(), this.days(), this.inverterCount(), this.algorithm());
      this.data.set(res);
      if (res.daily.length > 0) {
        this.selectedDate.set(res.daily[0].date);
      }
    } catch (err: unknown) {
      this.error.set(err instanceof ApiError ? err.detail || err.message : 'Forecast request failed.');
    } finally {
      this.loading.set(false);
    }
  }

  protected padHour(h: number): string {
    return `${String(h).padStart(2, '0')}:00`;
  }

  protected sourceLabel(src: string): string {
    if (src === 'open-meteo') return 'Open-Meteo Live';
    if (src === 'met-no') return 'MET Norway Live';
    return 'Clear-Sky Estimate';
  }
}
