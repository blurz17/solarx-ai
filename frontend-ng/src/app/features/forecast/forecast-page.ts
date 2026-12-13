import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { ScLineChartComponent } from '../../shared/charts/sc-line-chart';
import { ALGORITHMS, AlgorithmId } from '../predictions/engine-model';
import { ForecastStore } from './forecast-store';

@Component({
  selector: 'sc-forecast-page', standalone: true,
  imports: [DecimalPipe, ReactiveFormsModule, PageHeadingComponent, ScLineChartComponent],
  providers: [ForecastStore], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Forecast" subtitle="Explore the weather-based solar power forecast for a location." />
    <div class="layout">
      <section class="card"><h2>Forecast inputs</h2><form [formGroup]="form" (ngSubmit)="submit()">
        <div class="grid">
          <label>Latitude<input type="number" min="-90" max="90" step="any" formControlName="latitude" [attr.aria-invalid]="fieldError('latitude') ? 'true' : null" [attr.aria-describedby]="fieldError('latitude') ? 'forecast-latitude-error' : null" />@if (fieldError('latitude'); as error) { <small id="forecast-latitude-error" role="alert">{{ error }}</small> }</label>
          <label>Longitude<input type="number" min="-180" max="180" step="any" formControlName="longitude" [attr.aria-invalid]="fieldError('longitude') ? 'true' : null" [attr.aria-describedby]="fieldError('longitude') ? 'forecast-longitude-error' : null" />@if (fieldError('longitude'); as error) { <small id="forecast-longitude-error" role="alert">{{ error }}</small> }</label>
          <label>Days<input type="number" min="1" max="7" step="1" formControlName="days" [attr.aria-invalid]="fieldError('days') ? 'true' : null" [attr.aria-describedby]="fieldError('days') ? 'forecast-days-error' : null" />@if (fieldError('days'); as error) { <small id="forecast-days-error" role="alert">{{ error }}</small> }</label>
          <label>Inverter count<input type="number" min="1" max="500" step="1" formControlName="inverterCount" [attr.aria-invalid]="fieldError('inverterCount') ? 'true' : null" [attr.aria-describedby]="fieldError('inverterCount') ? 'forecast-inverters-error' : null" />@if (fieldError('inverterCount'); as error) { <small id="forecast-inverters-error" role="alert">{{ error }}</small> }</label>
        </div>
        <label>Algorithm<select formControlName="algorithm" [attr.aria-invalid]="fieldError('algorithm') ? 'true' : null" [attr.aria-describedby]="fieldError('algorithm') ? 'forecast-algorithm-error' : null"><option value="">Server default</option>@for (id of algorithms; track id) { <option [value]="id">{{ id }}</option> }</select>@if (fieldError('algorithm'); as error) { <small id="forecast-algorithm-error" role="alert">{{ error }}</small> }</label>
        @if (generalError(); as message) { <p class="notice" role="alert">{{ message }}</p> }
        <button class="primary" type="submit" [disabled]="store.loading()">{{ store.loading() ? 'Loading forecast…' : 'Get forecast' }}</button>
      </form></section>
      <section class="card result" aria-live="polite"><h2>Forecast results</h2>
        @if (store.loading()) { <p role="status">Waiting for the forecast response…</p> }
        @else if (store.result(); as result) {
          @if (result.source !== 'open-meteo' && result.source !== 'met-no') { <p class="notice fallback">Live weather unavailable — showing a clear-sky estimate.</p> }
          <p class="meta">{{ result.timezone }} · {{ result.algorithm }} · {{ result.inverterCount }} inverters</p>
          <h3>Daily forecast</h3>
          @if (result.daily.length) { <div class="daily" aria-label="Daily forecast cards">@for (day of result.daily; track day.date) {
            <article class="day"><h4>{{ day.date }}</h4><dl><div><dt>Peak station power</dt><dd>{{ day.peakStationKw | number:'1.0-2' }} kW</dd></div><div><dt>Total energy</dt><dd>{{ day.totalEnergyKwh | number:'1.0-2' }} kWh</dd></div><div><dt>Peak hour</dt><dd>{{ day.peakHour }}</dd></div><div><dt>Average cloud cover</dt><dd>{{ day.averageCloudCover | number:'1.0-1' }}%</dd></div><div><dt>Maximum temperature</dt><dd>{{ day.maxTemperatureC | number:'1.0-1' }} °C</dd></div></dl></article>
          }</div> } @else { <p>No daily forecast entries were returned.</p> }
          <h3>Hourly station power</h3><sc-line-chart [points]="store.hourlyChart()" yLabel="Station power (kW)" xType="date" ariaLabel="Hourly forecast of predicted station total power in kilowatts, ordered by date and time" />
        } @else { <p>Submit a location to request a forecast. No result has been generated yet.</p> }
      </section>
    </div>
  `,
  styles: [`.layout{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.4fr);gap:20px;margin-top:22px}.card{min-width:0;padding:22px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}h2{margin:0 0 18px;font:600 20px Inter,sans-serif;color:var(--sc-green-900)}h3{margin:22px 0 12px;color:var(--sc-green-900);font-size:16px}form{display:grid;gap:15px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:500}input,select{box-sizing:border-box;width:100%;height:40px;padding:8px 10px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:14px Inter,sans-serif}input[aria-invalid=true]{border-color:var(--sc-green-500)}small{color:var(--sc-green-700);font-size:12px}.primary{min-height:44px;padding:0 16px;border:0;border-radius:10px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}.primary:disabled{opacity:.65}.notice{padding:10px 12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:13px}.fallback{font-weight:600}.meta{color:var(--sc-text-secondary);font-size:13px;overflow-wrap:anywhere}.daily{display:flex;gap:12px;max-width:100%;overflow-x:auto;overscroll-behavior-x:contain;padding:2px 2px 12px;scroll-snap-type:x proximity}.day{box-sizing:border-box;flex:0 0 min(210px,82vw);padding:15px;border:1px solid var(--sc-input-border);border-radius:10px;scroll-snap-align:start}.day h4{margin:0 0 13px;color:var(--sc-green-900);font-size:15px}.day dl{display:grid;gap:10px;margin:0}.day dt{color:var(--sc-text-secondary);font-size:11px}.day dd{margin:3px 0 0;color:var(--sc-text-primary);font-size:13px;font-weight:600;overflow-wrap:anywhere}@media(max-width:1023px){.layout{grid-template-columns:1fr}}@media(max-width:767px){.card{padding:16px}.grid{grid-template-columns:1fr}}`],
})
export class ForecastPage {
  protected readonly store = inject(ForecastStore);
  protected readonly algorithms = ALGORITHMS;
  protected readonly form = new FormGroup({
    latitude: new FormControl(12.97, { nonNullable: true, validators: [Validators.required, Validators.min(-90), Validators.max(90)] }),
    longitude: new FormControl(77.59, { nonNullable: true, validators: [Validators.required, Validators.min(-180), Validators.max(180)] }),
    days: new FormControl(3, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(7), Validators.pattern(/^\d+$/)] }),
    inverterCount: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(500), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
  });

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    this.store.load({ latitude: raw.latitude, longitude: raw.longitude, days: raw.days, inverterCount: raw.inverterCount, ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}) });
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
