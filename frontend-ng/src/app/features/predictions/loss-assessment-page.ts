import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { AlgorithmId, ALGORITHMS, LossStatus, WEATHER_FIELDS, WeatherRequest } from './engine-model';
import { EngineStore } from './engine-store';

const STATUS_CODES: readonly LossStatus[] = ['HEALTHY', 'WARNING', 'CRITICAL', 'CRITICAL_OUTAGE', 'CRITICAL_UNDERPERFORMANCE', 'STANDBY'];

@Component({
  selector: 'sc-loss-assessment-page', standalone: true, imports: [DecimalPipe, PercentPipe, ReactiveFormsModule, PageHeadingComponent], providers: [EngineStore], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Loss assessment" subtitle="Compare actual AC output with weather-adjusted expected power." />
    <div class="layout"><section class="card"><h2>Assessment inputs</h2><form [formGroup]="form" (ngSubmit)="submit()">
      <label>Actual AC power (kW)<input type="number" min="0" step="0.01" formControlName="actualAcPowerKw" [attr.aria-invalid]="fieldError('actualAcPowerKw') ? 'true' : null" [attr.aria-describedby]="fieldError('actualAcPowerKw') ? 'loss-actual-error' : null" />@if (fieldError('actualAcPowerKw'); as error) { <small id="loss-actual-error" role="alert">{{ error }}</small> }</label>
      <div class="grid">@for (field of weatherFields; track field.key) { <label>{{ field.label }} <span>({{ field.unit }})</span><input type="number" [formControlName]="field.key" [min]="field.min" [max]="field.max" [step]="field.step" [attr.aria-invalid]="fieldError(field.key) ? 'true' : null" [attr.aria-describedby]="fieldError(field.key) ? 'loss-error-'+field.key : null" />@if (fieldError(field.key); as error) { <small [id]="'loss-error-'+field.key" role="alert">{{ error }}</small> }</label> }</div>
      @if (fieldError('weather'); as error) { <p id="loss-weather-error" class="field-error" role="alert">{{ error }}</p> }
      <label>Algorithm<select formControlName="algorithm" [attr.aria-invalid]="fieldError('algorithm') ? 'true' : null" [attr.aria-describedby]="fieldError('algorithm') ? 'loss-algorithm-error' : null"><option value="">Server/workspace default</option>@for (id of algorithms; track id) { <option [value]="id">{{ id }}</option> }</select></label>
      @if (fieldError('algorithm'); as error) { <p id="loss-algorithm-error" class="field-error" role="alert">{{ error }}</p> }
      @if (generalError(); as message) { <p class="notice" role="alert">{{ message }}</p> }
      <button class="primary" type="submit" [disabled]="store.loading()">{{ store.loading() ? 'Assessing…' : 'Assess loss' }}</button>
    </form></section>
    <section class="card result" aria-live="polite"><h2>Assessment result</h2>
      @if (store.loading()) { <p role="status">Waiting for the assessment response…</p> }
      @else if (store.loss(); as result) { <p class="status" [class.neutral]="result.status === 'STANDBY'" [attr.data-status]="result.status"><span>Status code: <code>{{ result.status }}</code></span><strong>{{ result.statusLabel }}</strong></p>
        <div class="metrics"><div><span>Actual power</span><strong>{{ result.actualKw | number:'1.0-3' }} kW</strong></div><div><span>Expected power</span><strong>{{ result.expectedKw | number:'1.0-3' }} kW</strong></div><div><span>Power loss</span><strong>{{ result.lossKw | number:'1.0-3' }} kW</strong></div><div><span>Loss percentage</span><strong>{{ result.lossPercent | number:'1.0-2' }}%</strong></div><div><span>Performance ratio</span><strong>{{ result.performanceRatio | percent:'1.0-2' }}</strong></div></div>
        <article class="text-block"><h3>Diagnosis</h3><p>{{ result.diagnosis }}</p></article><article class="text-block"><h3>Recommendation</h3><p>{{ result.recommendation }}</p></article>
      } @else { <p>Submit actual power and weather conditions to request an assessment. No result has been generated yet.</p> }
    </section></div>
  `,
  styles: [`.layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin-top:22px}.card{min-width:0;padding:22px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}h2{margin:0 0 18px;font:600 20px Inter,sans-serif;color:var(--sc-green-900)}form{display:grid;gap:15px}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}label{display:grid;gap:6px;color:var(--sc-text-primary);font-size:13px;font-weight:500}label span{color:var(--sc-text-secondary);font-weight:400}input,select{box-sizing:border-box;width:100%;height:40px;padding:8px 10px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:14px Inter,sans-serif}input[aria-invalid=true]{border-color:var(--sc-green-500)}small,.field-error{color:var(--sc-green-700);font-size:12px}.primary{min-height:44px;padding:0 16px;border:0;border-radius:10px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}.primary:disabled{opacity:.65}.notice{padding:10px 12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:13px}.status{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900);font-size:13px}.status strong{font-size:14px}.status code{font:600 12px ui-monospace,monospace}.status.neutral{background:var(--sc-bg-app);border-color:var(--sc-input-border);color:var(--sc-text-secondary)}.metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.metrics>div{display:grid;gap:8px;padding:15px;border:1px solid var(--sc-input-border);border-radius:10px}.metrics span{color:var(--sc-text-secondary);font-size:12px}.metrics strong{color:var(--sc-green-900);font-size:21px;overflow-wrap:anywhere}.text-block{margin-top:20px;padding-top:14px;border-top:1px solid var(--sc-input-border)}h3{margin:0;color:var(--sc-green-900);font-size:15px}.text-block p{margin:8px 0 0;color:var(--sc-text-secondary);font-size:14px;line-height:1.55}@media(max-width:1023px){.layout{grid-template-columns:1fr}}@media(max-width:767px){.card{padding:16px}.grid,.metrics{grid-template-columns:1fr}}`],
})
export class LossAssessmentPage {
  protected readonly store = inject(EngineStore);
  protected readonly weatherFields = WEATHER_FIELDS;
  protected readonly algorithms = ALGORITHMS;
  protected readonly supportedStatuses = STATUS_CODES;
  protected readonly form = new FormGroup({
    actualAcPowerKw: new FormControl(720, { nonNullable: true, validators: [Validators.required, Validators.min(0)] }),
    irradiation: new FormControl(0.82, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(1.5)] }),
    ambientTemperature: new FormControl(31.5, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(55)] }),
    moduleTemperature: new FormControl(45.2, { nonNullable: true, validators: [Validators.required, Validators.min(-10), Validators.max(85)] }),
    relativeHumidity: new FormControl(42, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    cloudCover: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(100)] }),
    windSpeed: new FormControl(3.4, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(60)] }),
    hour: new FormControl(12, { nonNullable: true, validators: [Validators.required, Validators.min(0), Validators.max(23), Validators.pattern(/^\d+$/)] }),
    algorithm: new FormControl(''),
  });
  protected submit(): void {
    this.form.markAllAsTouched(); if (this.form.invalid) return;
    const raw = this.form.getRawValue();
    const weather: WeatherRequest = { irradiation: raw.irradiation, ambientTemperature: raw.ambientTemperature, moduleTemperature: raw.moduleTemperature, relativeHumidity: raw.relativeHumidity, cloudCover: raw.cloudCover, windSpeed: raw.windSpeed, hour: raw.hour };
    this.store.assessLoss({ actualAcPowerKw: raw.actualAcPowerKw, weather, ...(raw.algorithm ? { algorithm: raw.algorithm as AlgorithmId } : {}) });
  }
  protected fieldError(field: string): string | null {
    const error = this.store.error(); if (error?.status !== 400) return null;
    const aliases = field === 'weather' ? ['weather'] : field === 'actualAcPowerKw' ? ['actualAcPowerKw'] : [`weather.${field}`, field];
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
      const mapped = Object.keys(error.fieldErrors).every(key => ['weather', 'actualAcPowerKw', 'algorithm', ...this.weatherFields.map(item => `weather.${item.key}`), ...this.weatherFields.map(item => item.key)].some(field => field.toLowerCase() === key.toLowerCase()));
      return mapped ? null : error.detail || 'The assessment request was rejected.';
    }
    return error.status === 0 ? "Can't reach the server. Check your connection." : error.detail || 'The assessment request failed. Please try again.';
  }
}
