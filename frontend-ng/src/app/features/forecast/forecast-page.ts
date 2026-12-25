import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { ScLineChartComponent } from '../../shared/charts/sc-line-chart';
import { ALGORITHMS, AlgorithmId } from '../predictions/engine-model';
import { ForecastStore } from './forecast-store';

interface CityPreset {
  name: string;
  lat: number;
  lon: number;
}

const CITIES: CityPreset[] = [
  { name: 'Cairo', lat: 30.0444, lon: 31.2357 },
  { name: 'Aswan (Benban)', lat: 24.456, lon: 32.739 },
  { name: 'Riyadh', lat: 24.7136, lon: 46.6753 },
  { name: 'Dubai', lat: 25.2048, lon: 55.2708 },
  { name: 'Bangalore', lat: 12.9716, lon: 77.5946 },
];

@Component({
  selector: 'sc-forecast-page',
  standalone: true,
  imports: [DecimalPipe, ReactiveFormsModule, PageHeadingComponent, ScLineChartComponent],
  providers: [ForecastStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading eyebrow="LIVE SOLAR FORECASTING" title="7-Day Solar Forecast" subtitle="Live meteorological forecasts (Open-Meteo & MET Norway) combined with NOCT thermal physics and ML prediction." />

    <div class="layout">
      <section class="card">
        <div class="card-head">
          <h2>Location &amp; plant</h2>
        </div>

        <div class="sx-preset-bar" style="margin-bottom:16px" aria-label="Quick city presets">
          @for (city of cities; track city.name) {
            <button type="button" class="sx-preset" [class.active]="activeCity() === city.name" (click)="pickCity(city)">{{ city.name }}</button>
          }
          <button type="button" class="sx-preset gps-btn" (click)="useGps()">My GPS</button>
        </div>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <div class="grid">
            <label>Latitude (−90..90)<input type="number" min="-90" max="90" step="any" formControlName="latitude" (input)="activeCity.set('')" [attr.aria-invalid]="fieldError('latitude') ? 'true' : null" />@if (fieldError('latitude'); as error) { <small role="alert">{{ error }}</small> }</label>
            <label>Longitude (−180..180)<input type="number" min="-180" max="180" step="any" formControlName="longitude" (input)="activeCity.set('')" [attr.aria-invalid]="fieldError('longitude') ? 'true' : null" />@if (fieldError('longitude'); as error) { <small role="alert">{{ error }}</small> }</label>
            <label>Forecast Days (1–7)<input type="number" min="1" max="7" step="1" formControlName="days" [attr.aria-invalid]="fieldError('days') ? 'true' : null" />@if (fieldError('days'); as error) { <small role="alert">{{ error }}</small> }</label>
            <label>Inverters (1–500)<input type="number" min="1" max="500" step="1" formControlName="inverterCount" [attr.aria-invalid]="fieldError('inverterCount') ? 'true' : null" />@if (fieldError('inverterCount'); as error) { <small role="alert">{{ error }}</small> }</label>
          </div>
          <label>
            ML Algorithm
            <select formControlName="algorithm">
              <option value="">Workspace default (Gradient Boosting)</option>
              @for (id of algorithms; track id) { <option [value]="id">{{ id }}</option> }
            </select>
          </label>
          @if (gpsMessage()) { <p class="info-note">{{ gpsMessage() }}</p> }
          @if (generalError(); as message) { <p class="alert-error" role="alert">{{ message }}</p> }
          <button class="sx-btn sx-btn-primary" type="submit" [disabled]="store.loading()">
            {{ store.loading() ? 'Fetching live forecast…' : 'Generate Solar Forecast' }}
          </button>
        </form>
      </section>

      <section class="card result" aria-live="polite">
        <div class="card-head">
          <h2>Forecast Results</h2>
          @if (store.result(); as res) {
            <span class="source-badge" [class.live]="isLive(res.source)">
              <i class="dot"></i>
              {{ sourceLabel(res.source) }}
            </span>
          }
        </div>

        @if (store.loading()) {
          <p class="loading-box" role="status">Fetching hourly irradiance &amp; weather data…</p>
        } @else if (store.result(); as result) {
          <p class="meta">{{ activeCity() || (result.location.latitude + ', ' + result.location.longitude) }} · {{ result.timezone }} · {{ result.algorithm }} · {{ result.inverterCount }} inverters</p>

          @if (summaryText()) {
            <div class="sx-explain-box" style="margin:14px 0 18px">
              <strong>Forecast Summary</strong>
              <span>{{ summaryText() }}</span>
            </div>
          }

          <h3>Daily Energy Outlook</h3>
          @if (result.daily.length) {
            <div class="daily" aria-label="Daily forecast cards">
              @for (day of result.daily; track day.date) {
                <article class="day">
                  <h4>{{ day.date }}</h4>
                  <div class="day-kwh">{{ day.totalEnergyKwh | number:'1.0-0' }} <span>kWh</span></div>
                  <dl>
                    <div><dt>Peak Power</dt><dd>{{ day.peakStationKw | number:'1.0-1' }} kW</dd></div>
                    <div><dt>Peak Hour</dt><dd>{{ day.peakHour }}</dd></div>
                    <div><dt>Cloud Cover</dt><dd>{{ day.averageCloudCover | number:'1.0-0' }}%</dd></div>
                    <div><dt>Max Temp</dt><dd>{{ day.maxTemperatureC | number:'1.0-1' }} °C</dd></div>
                  </dl>
                </article>
              }
            </div>
          }

          <h3>Hourly Station Power Curve (kW)</h3>
          <sc-line-chart
            [points]="store.hourlyChart()"
            [xDomain]="hourlyDomain()"
            yLabel="Station kW"
            xType="date"
            ariaLabel="Hourly forecast of predicted station total power in kilowatts"
          />
        } @else {
          <p class="empty-msg">Pick a city preset or enter coordinates to forecast solar generation.</p>
        }
      </section>
    </div>
  `,
  styles: [`
    .layout{display:grid;grid-template-columns:minmax(0,.82fr) minmax(0,1.45fr);gap:22px;margin-top:22px}
    .card{min-width:0;padding:24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card)}
    .card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
    h2{margin:0;font-size:19px;font-weight:700;color:#0F172A}
    h3{margin:20px 0 12px;font-size:13.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#475569}
    form{display:grid;gap:14px}
    .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    label{display:grid;gap:6px;color:#0F172A;font-size:12.5px;font-weight:600}
    input,select{box-sizing:border-box;width:100%;height:42px;padding:8px 11px;border:1.5px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:13.5px}
    input[aria-invalid=true]{border-color:#EF4444;background:#FEF2F2}
    small{color:#B91C1C;font-size:11.5px;font-weight:600}
    .gps-btn{border-color:#BAE6FD;background:#F0F9FF;color:#0369A1}
    .info-note{margin:0;padding:9px 12px;border-radius:9px;background:#F0F9FF;border:1px solid #BAE6FD;color:#0369A1;font-size:12.5px}
    .alert-error{margin:0;padding:11px 14px;border:1px solid var(--sx-rose-border);border-left:4px solid var(--sx-rose);border-radius:10px;background:var(--sx-rose-soft);color:var(--sx-rose-text);font-size:13px}
    .source-badge{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:999px;background:#FFFBEB;border:1px solid #FDE68A;color:#B45309;font-size:12px;font-weight:700}
    .source-badge .dot{width:8px;height:8px;border-radius:50%;background:#F59E0B}
    .source-badge.live{background:#ECFDF5;border-color:#A7F3D0;color:#047857}
    .source-badge.live .dot{background:#10B981}
    .meta{margin:0;color:#64748B;font-size:13px;font-weight:500}
    .loading-box{padding:36px;text-align:center;color:#64748B;background:#F8FAFC;border-radius:12px;font-weight:600}
    .daily{display:flex;gap:12px;max-width:100%;overflow-x:auto;padding:2px 2px 10px}
    .day{flex:0 0 198px;padding:15px;border:1px solid #E2E8F0;border-top:4px solid #F59E0B;border-radius:13px;background:#F8FAFC}
    .day h4{margin:0 0 6px;color:#475569;font-size:12.5px;font-weight:700}
    .day-kwh{font-family:var(--sx-font-mono);font-size:22px;font-weight:800;color:#0F172A;margin-bottom:12px}
    .day-kwh span{font-size:12.5px;font-weight:600;color:#64748B}
    .day dl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0}
    .day dt{color:#64748B;font-size:10.5px;font-weight:600;text-transform:uppercase}
    .day dd{margin:2px 0 0;color:#0F172A;font-family:var(--sx-font-mono);font-size:12.5px;font-weight:700}
    .empty-msg{color:#64748B;font-size:14px}
    @media(max-width:1023px){.layout{grid-template-columns:1fr}}
    @media(max-width:767px){.card{padding:16px}.grid{grid-template-columns:1fr}}
  `],
})
export class ForecastPage implements OnInit {
  protected readonly store = inject(ForecastStore);
  protected readonly algorithms = ALGORITHMS;
  protected readonly cities = CITIES;
  protected readonly activeCity = signal('Cairo');
  protected readonly gpsMessage = signal('');

  protected readonly form = new FormGroup({
    latitude: new FormControl(30.0444, { nonNullable: true, validators: [Validators.required, Validators.min(-90), Validators.max(90)] }),
    longitude: new FormControl(31.2357, { nonNullable: true, validators: [Validators.required, Validators.min(-180), Validators.max(180)] }),
    days: new FormControl(3, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(7), Validators.pattern(/^\d+$/)] }),
    inverterCount: new FormControl(22, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(500), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
  });

  protected readonly hourlyDomain = computed<[string, string] | null>(() => {
    const pts = this.store.hourlyChart();
    if (pts.length < 2) return null;
    return [String(pts[0].x), String(pts[pts.length - 1].x)];
  });

  protected readonly summaryText = computed(() => {
    const res = this.store.result();
    if (!res || !res.daily.length) return '';
    const totalKwh = res.daily.reduce((s, d) => s + d.totalEnergyKwh, 0);
    const best = res.daily.reduce((a, b) => (b.totalEnergyKwh > a.totalEnergyKwh ? b : a), res.daily[0]);
    const avgClouds = res.daily.reduce((s, d) => s + d.averageCloudCover, 0) / res.daily.length;
    return `Projected ${Math.round(totalKwh).toLocaleString()} kWh over ${res.daily.length} day(s) across ${res.inverterCount} inverters (average cloud cover ${avgClouds.toFixed(0)}%). Best day is ${best.date} with ${Math.round(best.totalEnergyKwh).toLocaleString()} kWh and peak output of ${best.peakStationKw.toFixed(1)} kW at ${best.peakHour}.`;
  });

  ngOnInit(): void {
    this.submit();
  }

  protected isLive(source: string): boolean {
    return source === 'open-meteo' || source === 'met-no';
  }

  protected sourceLabel(source: string): string {
    if (source === 'open-meteo') return 'Live Weather · Open-Meteo';
    if (source === 'met-no') return 'Live Weather · MET Norway';
    return 'Clear-Sky Physics Estimate';
  }

  protected pickCity(city: CityPreset): void {
    this.activeCity.set(city.name);
    this.gpsMessage.set('');
    this.form.patchValue({ latitude: city.lat, longitude: city.lon });
    this.submit();
  }

  protected useGps(): void {
    if (!navigator.geolocation) {
      this.gpsMessage.set('Geolocation is not supported in this browser.');
      return;
    }
    this.gpsMessage.set('Locating your coordinates…');
    navigator.geolocation.getCurrentPosition(
      pos => {
        this.activeCity.set('My Location');
        this.gpsMessage.set('');
        this.form.patchValue({
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
        });
        this.submit();
      },
      () => this.gpsMessage.set('Location permission denied — pick a city preset or enter coordinates manually.')
    );
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    this.store.load({
      latitude: raw.latitude,
      longitude: raw.longitude,
      days: raw.days,
      inverterCount: raw.inverterCount,
      ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}),
    });
  }

  protected fieldError(field: string): string | null {
    const error = this.store.error();
    if (error?.status === 400) {
      const key = Object.keys(error.fieldErrors).find(name => name.toLowerCase() === field.toLowerCase());
      if (key) return error.fieldErrors[key][0] ?? null;
    }
    const control = this.form.get(field);
    return control?.touched && control.invalid ? 'Enter a value within the allowed range.' : null;
  }

  protected generalError(): string | null {
    const error = this.store.error();
    if (!error) return null;
    if (error.status === 400) {
      const known = ['latitude', 'longitude', 'days', 'inverterCount', 'algorithm'];
      return Object.keys(error.fieldErrors).every(key => known.includes(key)) ? null : error.detail || 'The forecast request was rejected.';
    }
    return error.status === 0 ? "Can't reach the server. Check your connection." : error.detail || 'The forecast request failed. Please try again.';
  }
}
