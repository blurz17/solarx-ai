import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { ApiError } from '../../core/http/problem-details';
import { ModelsStore } from './models-store';

const catalogue = {
  defaultAlgorithm: 'gradient-boosting', target: 'AC_POWER', totalModels: 2, loadedAlgorithms: ['gradient-boosting'],
  algorithms: [
    { id: 'gradient-boosting', name: 'Gradient Boosting', pythonName: 'GradientBoostingRegressor', isDefault: true, isLoaded: true },
    { id: 'xgboost', name: 'XGBoost', pythonName: 'XGBRegressor', isDefault: false, isLoaded: false },
  ], features: ['IRRADIATION'], benchmarks: [{ algorithm: 'gradient-boosting', name: 'Gradient Boosting', isWinner: true, trainMae: 1, valMae: 2, testMae: 3, trainRmse: 1, valRmse: 2, testRmse: 3, trainR2: 0.9, valR2: 0.8, testR2: 0.7, notes: 'API note' }],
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
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
  const store = TestBed.inject(ModelsStore);
  const http = TestBed.inject(HttpTestingController);
  return { store, http };
}
function flushInitial(http: HttpTestingController, evalValue: typeof evaluation | null = evaluation, modelValue: { activeModelId: string; configured: boolean; updatedAt: string | null } = model) {
  const requests = http.match(request => ['/models', '/workspaces/current/evaluation', '/workspaces/current/model'].some(path => request.url.endsWith(path)));
  expect(requests).toHaveLength(3);
  for (const request of requests) {
    if (request.request.url.endsWith('/models')) request.flush(catalogue);
    else if (request.request.url.endsWith('/evaluation')) request.flush(evalValue ? evalValue : { ...evaluation, metrics: null });
    else request.flush(modelValue);
  }
}

describe('ModelsStore', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('loads evaluation, catalogue and workspace model concurrently with typed API paths', () => {
    const { store, http } = setup();
    expect(store.status()).toBe('loading');
    flushInitial(http);
    expect(store.status()).toBe('ready');
    expect(store.catalogue()?.benchmarks[0].notes).toBe('API note');
    expect(store.evaluation()?.benchmarks[0].isActive).toBe(true);
    expect(store.workspaceModel()?.activeModelId).toBe('gradient-boosting');
  });

  it('preserves the server ProblemDetails title, status and detail on load failure', () => {
    const { store, http } = setup();
    const request = http.expectOne(request => request.url.endsWith('/workspaces/current/evaluation'));
    request.flush({ title: 'server_problem', status: 503, detail: 'Evaluation unavailable.' }, { status: 503, statusText: 'Unavailable' });
    expect(store.status()).toBe('error');
    expect(store.error()).toMatchObject({ code: 'server_problem', status: 503, detail: 'Evaluation unavailable.' });
  });

  it('saves selected model then refreshes all server data; failed unknown_model does not claim success', () => {
    const { store, http } = setup();
    flushInitial(http);
    store.selectModel('xgboost');
    store.setActiveModel('xgboost');
    const put = http.expectOne(request => request.url.endsWith('/workspaces/current/model') && request.method === 'PUT');
    expect(put.request.body).toEqual({ modelId: 'xgboost' });
    expect(store.saving()).toBe(true);
    put.flush({ activeModelId: 'xgboost', configured: true, updatedAt: null });
    expect(store.saving()).toBe(false);
    flushInitial(http, { ...evaluation, activeModelId: 'xgboost', benchmarks: [{ ...evaluation.benchmarks[0], isActive: false }, { ...evaluation.benchmarks[0], algorithm: 'xgboost', isActive: true }] }, { activeModelId: 'xgboost', configured: true, updatedAt: '2026-01-03T00:00:00Z' });
    expect(store.workspaceModel()?.activeModelId).toBe('xgboost');
    expect(store.status()).toBe('ready');

    store.selectModel('xgboost');
    store.setActiveModel('xgboost');
    http.expectOne(request => request.url.endsWith('/workspaces/current/model') && request.method === 'PUT')
      .flush({ title: 'unknown_model', status: 400, detail: 'Valid model ids: gradient-boosting, random-forest.' }, { status: 400, statusText: 'Bad Request' });
    expect(store.workspaceModel()?.activeModelId).toBe('xgboost');
    expect(store.saveError()).toBeInstanceOf(ApiError);
    expect(store.saveError()).toMatchObject({ code: 'unknown_model', status: 400, detail: 'Valid model ids: gradient-boosting, random-forest.' });
  });
});
