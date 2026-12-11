import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { AlgorithmId, ALGORITHMS, WEATHER_FIELDS, WeatherRequest } from './engine-model';
import { EngineStore } from './engine-store';

@Component({
  selector: 'sc-simulator-page', standalone: true, imports: [DecimalPipe, ReactiveFormsModule, PageHeadingComponent], providers: [EngineStore], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Power simulator" subtitle="Estimate AC power from weather conditions." />
    <div class="layout"><section class="card"><h2>Simulation inputs</h2><form [formGroup]="form" (ngSubmit)="submit()">
      <div class="grid">@for (field of weatherFields; track field.key) { <label>{{ field.label }} <span>({{ field.unit }})</span><input type="number" [formControlName]="field.key" [min]="field.min" [max]="field.max" [step]="field.step" [attr.aria-invalid]="fieldError(field.key) ? 'true' : null" [attr.aria-describedby]="fieldError(field.key) ? 'simulator-error-'+field.key : null" />@if (fieldError(field.key); as error) { <small [id]="'simulator-error-'+field.key" role="alert">{{ error }}</small> }</label> }</div>
      @if (fieldError('weather'); as error) { <p id="simulator-weather-error" class="field-error" role="alert">{{ error }}</p> }
      <label>Algorithm<select formControlName="algorithm" [attr.aria-invalid]="fieldError('algorithm') ? 'true' : null" [attr.aria-describedby]="fieldError('algorithm') ? 'simulator-algorithm-error' : null"><option value="">Server/workspace default</option>@for (id of algorithms; track id) { <option [value]="id">{{ id }}</option> }</select></label>
      @if (fieldError('algorithm'); as error) { <p id="simulator-algorithm-error" class="field-error" role="alert">{{ error }}</p> }
      <label>Inverter count<input type="number" min="1" max="500" step="1" formControlName="inverterCount" [attr.aria-invalid]="fieldError('inverterCount') ? 'true' : null" [attr.aria-describedby]="fieldError('inverterCount') ? 'simulator-inverters-error' : null" />@if (fieldError('inverterCount'); as error) { <small id="simulator-inverters-error" role="alert">{{ error }}</small> }</label>
      @if (generalError(); as message) { <p class="notice" role="alert">{{ message }}</p> }
      <button class="primary" type="submit" [disabled]="store.loading()">{{ store.loading() ? 'Calculating…' : 'Estimate power' }}</button>
    </form></section>
    <section class="card result" aria-live="polite"><h2>Simulation result</h2>
      @if (store.loading()) { <p role="status">Waiting for the prediction service…</p> }
      @else if (store.prediction(); as result) { <div class="metrics"><div><span>Per inverter</span><strong>{{ result.perInverterKw | number:'1.0-3' }} kW</strong></div><div><span>Station total · {{ result.inverterCount }} inverters</span><strong>{{ result.stationTotalKw | number:'1.0-3' }} kW</strong></div></div>
        <h3>Model comparison</h3><div class="table-wrap"><table><thead><tr><th>Algorithm</th><th>Model</th><th>Per inverter</th></tr></thead><tbody>@for (model of result.models; track model.algorithm) { <tr><td>{{ model.algorithm }}</td><td>{{ model.name }}</td><td>{{ model.perInverterKw | number:'1.0-3' }} kW</td></tr> }</tbody></table></div>
        <h3>Derived features</h3><dl><div><dt>Module temperature</dt><dd>{{ result.derived.moduleTemperature | number:'1.0-2' }} °C</dd></div><div><dt>Temperature difference</dt><dd>{{ result.derived.tempDiff | number:'1.0-2' }} °C</dd></div><div><dt>Hour sine</dt><dd>{{ result.derived.hourSin | number:'1.0-4' }}</dd></div><div><dt>Hour cosine</dt><dd>{{ result.derived.hourCos | number:'1.0-4' }}</dd></div></dl>
      } @else { <p>Submit weather conditions to request a prediction. No result has been generated yet.</p> }
    </section></div>
  `,
  styles: [`.layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:22px}.card{min-width:0;padding:22px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}h2{margin:0 0 18px;font:600 20px Inter,sans-serif;color:var(--sc-green-900)}h3{margin:22px 0 10px;font-size:15px;color:var(--sc-green-900)}form{display:grid;gap:15px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:500}label span{color:var(--sc-text-secondary);font-weight:400}input,select{box-sizing:border-box;width:100%;height:40px;padding:8px 10px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:14px Inter,sans-serif}input[aria-invalid=true]{border-color:var(--sc-green-500)}small,.field-error{color:var(--sc-green-700);font-size:12px}.primary{min-height:44px;padding:0 16px;border:0;border-radius:10px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}.primary:disabled{opacity:.65}.notice{padding:10px 12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:13px}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.metrics>div{display:grid;gap:8px;padding:16px;border:1px solid var(--sc-input-border);border-radius:10px}.metrics span,dt{color:var(--sc-text-secondary);font-size:12px}.metrics strong{color:var(--sc-green-900);font-size:24px}.table-wrap{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}table{width:100%;border-collapse:collapse;font-size:13px}th,td{text-align:left;padding:10px;border-bottom:1px solid var(--sc-input-border)}dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}dd{margin:5px 0 0;color:var(--sc-green-900);font-weight:600}@media(max-width:1023px){.layout{grid-template-columns:1fr}}@media(max-width:767px){.card{padding:16px}.grid,.metrics{grid-template-columns:1fr}}`],
})
export class SimulatorPage {
  protected readonly store = inject(EngineStore);
  protected readonly weatherFields = WEATHER_FIELDS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly form = new FormGroup({
    irradiation: new FormControl(0.82, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(1.5)] }),
    ambientTemperature: new FormControl(31.5, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(55)] }),
    moduleTemperature: new FormControl(45.2, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(85)] }),
    relativeHumidity: new FormControl(42, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    cloudCover: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    windSpeed: new FormControl(3.4, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(60)] }),
    hour: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(23), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
    inverterCount: new FormControl(1, { nonNullable: true, validators: [Validators.required, Validators.min(1), Validators.max(500), Validators.pattern(/^\d+$/)] }),
  });
  protected submit(): void {
    this.form.markAllAsTouched(); if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const weather: WeatherRequest = { irradiation: raw.irradiation, ambientTemperature: raw.ambientTemperature, moduleTemperature: raw.moduleTemperature, relativeHumidity: raw.relativeHumidity, cloudCover: raw.cloudCover, windSpeed: raw.windSpeed, hour: raw.hour };
    this.store.predict({ weather, inverterCount: raw.inverterCount, ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}) });
  }
  protected fieldError(field: string): string | null {
    const error = this.store.error(); if (error?.status !== 400) return null;
    const aliases = field === 'weather' ? ['weather'] : field === 'inverterCount' ? ['inverterCount'] : [`weather.${field}`, field];
    const key = Object.keys(error.fieldErrors).find(k => aliases.some(alias => k.toLowerCase() === alias.toLowerCase()));
    if (key) return error.fieldErrors[key][0] ?? null;
    const control = this.form.get(field);
    if (control?.touched && control.invalid) return 'Enter a value within the allowed range.';
    return null;
  }
  protected generalError(): string | null {
    const error = this.store.error(); if (!error) return null;
    if (error.status === 503 || error.code === 'upstream_unavailable') return 'The prediction service is unavailable.';
    if (error.status === 400) {
      const mapped = Object.keys(error.fieldErrors).every(key => ['weather', 'inverterCount', 'algorithm', ...this.weatherFields.map(item => `weather.${item.key}`), ...this.weatherFields.map(item => item.key)].some(field => field.toLowerCase() === key.toLowerCase()));
      return mapped ? null : error.detail || 'The prediction request was rejected.';
    }
    return error.status === 0 ? "Can't reach the server. Check your connection." : error.detail || 'The prediction request failed. Please try again.';
  }
}
