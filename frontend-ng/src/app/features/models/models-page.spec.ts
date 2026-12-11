import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { ModelsPage } from './models-page';

const catalogue = {
  defaultAlgorithm: 'gradient-boosting', target: 'AC_POWER', totalModels: 2, loadedAlgorithms: ['gradient-boosting'],
  algorithms: [
    { id: 'gradient-boosting', name: 'Gradient Boosting', pythonName: 'GradientBoostingRegressor', isDefault: true, isLoaded: true },
    { id: 'xgboost', name: 'XGBoost', pythonName: 'XGBRegressor', isDefault: false, isLoaded: true },
    { id: 'random-forest', name: 'Random Forest', pythonName: 'RandomForestRegressor', isDefault: false, isLoaded: false },
  ], features: ['IRRADIATION'],
  benchmarks: [{ algorithm: 'gradient-boosting', name: 'Gradient Boosting', isWinner: true, trainMae: 1, valMae: 2, testMae: 3, trainRmse: 4, valRmse: 5, testRmse: 6, trainR2: 0.9, valR2: 0.8, testR2: 0.7, notes: 'API notes here' }],
  featureImportances: [{ feature: 'IRRADIATION', label: 'Irradiation', importance: 0.65 }],
};
const evaluation = {
  activeModelId: 'gradient-boosting', dataset: { datasetId: 'dataset-1', rows: 22, from: '2026-01-01', to: '2026-01-02' },
  metrics: { mae: 1.2, rmse: null, r2: 0.92, mape: 4.3, samples: 22 },
  benchmarks: [{ algorithm: 'gradient-boosting', name: 'Gradient Boosting', isWinner: true, isActive: true, testMae: 3, testR2: 0.7 }],
  featureImportances: [{ feature: 'IRRADIATION', label: 'Irradiation', importance: 0.65 }],
};
const model = { activeModelId: 'gradient-boosting', configured: true, updatedAt: null };

function setup() {
  TestBed.configureTestingModule({ imports: [ModelsPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
  const fixture = TestBed.createComponent(ModelsPage);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, http };
}
function flushInitial(http: HttpTestingController, metrics: typeof evaluation.metrics | null = evaluation.metrics, featureImportances: typeof evaluation.featureImportances = evaluation.featureImportances) {
  const requests = http.match(request => ['/models', '/workspaces/current/evaluation', '/workspaces/current/model'].some(path => request.url.endsWith(path)));
  expect(requests).toHaveLength(3);
  for (const request of requests) {
    if (request.request.url.endsWith('/models')) request.flush(catalogue);
    else if (request.request.url.endsWith('/evaluation')) request.flush({ ...evaluation, metrics, featureImportances });
    else request.flush(model);
  }
}

describe('ModelsPage', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('renders evaluation metrics, null metric honestly, dataset metadata and server-derived benchmark flags', () => {
    const { fixture, http } = setup();
    flushInitial(http);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('MAE');
    expect(text).toContain('1.2');
    expect(text).toContain('RMSE');
    expect(text).not.toContain('0.0000');
    expect(text).toContain('22 rows · 2026-01-01 → 2026-01-02');
    expect(text).toContain('Winner');
    expect(text).toContain('Active');
    expect(text).toContain('API notes here');
    expect(fixture.nativeElement.querySelector('details')).toBeTruthy();
    const bar = fixture.nativeElement.querySelector('.track span') as HTMLElement;
    expect(bar.style.width).toBe('65%');
    const unavailable = fixture.nativeElement.querySelector('option[value="random-forest"]') as HTMLOptionElement;
    expect(unavailable.disabled).toBe(true);
    expect(unavailable.textContent).toContain('not loaded');
  });

  it('shows planned empty metrics and honest empty feature importances', () => {
    const { fixture, http } = setup();
    flushInitial(http, null, []);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Awaiting your first processed dataset');
    expect(fixture.nativeElement.textContent).toContain('No feature importance values were returned.');
  });

  it('keeps API error details visible for initial loading failure', () => {
    const { fixture, http } = setup();
    const request = http.expectOne(item => item.url.endsWith('/workspaces/current/evaluation'));
    request.flush({ title: 'evaluation_failed', status: 503, detail: 'Evaluation service unavailable.' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Evaluation service unavailable.');
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeTruthy();
  });

  it('shows unknown_model detail from the server and does not update active-model state', () => {
    const { fixture, http } = setup();
    flushInitial(http);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector('#model-choice') as HTMLSelectElement;
    select.value = 'xgboost';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const save = fixture.nativeElement.querySelector('button.primary') as HTMLButtonElement;
    expect(save.disabled).toBe(false);
    save.click();
    const request = http.expectOne(item => item.url.endsWith('/workspaces/current/model') && item.method === 'PUT');
    expect(request.request.body).toEqual({ modelId: 'xgboost' });
    request.flush({ title: 'unknown_model', status: 400, detail: 'Valid ids: gradient-boosting, random-forest.' }, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Valid ids: gradient-boosting, random-forest.');
    expect(fixture.nativeElement.textContent).toContain('Current model: Gradient Boosting');
  });
});
