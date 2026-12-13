import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '../../core/http/api-client';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { DashboardStore } from './dashboard-store';

describe('DashboardStore', () => {
  const requests: { path: string; options: unknown; result: Subject<unknown> }[] = [];
  const api = {
    get: vi.fn((path: string, options: unknown) => {
      const result = new Subject<unknown>();
      requests.push({ path, options, result });
      return result.asObservable();
    }),
  };

  beforeEach(() => {
    requests.length = 0;
    api.get.mockClear();
    TestBed.configureTestingModule({
      providers: [
        DashboardStore,
        { provide: ApiClient, useValue: api },
        { provide: WorkspacesService, useValue: { workspace: () => ({ panelCount: 44 }) } },
      ],
    });
    // Store tests exercise request behavior directly; the route calls reload on entry.
    TestBed.inject(DashboardStore).reload();
  });

  it('starts six independent requests with range and endpoint-specific defaults', () => {
    const store = TestBed.inject(DashboardStore);
    const range = store.range();
    expect(store.scatterAxes()).toEqual({ x: 'irradiation', y: 'moduleTemperature' });
    expect(api.get).toHaveBeenCalledTimes(6);
    expect(requests.map(request => request.path).sort()).toEqual([
      '/analytics/correlation', '/analytics/distribution', '/analytics/kpis', '/analytics/quartiles', '/analytics/scatter', '/analytics/soiling-trend',
    ]);
    for (const request of requests) expect(request.options).toMatchObject({ params: expect.objectContaining({ from: range.from, to: range.to }) });
    expect(requests.find(request => request.path.endsWith('distribution'))?.options).toMatchObject({ params: { bins: '20', feature: 'irradiation' } });
    expect(requests.find(request => request.path.endsWith('scatter'))?.options).toMatchObject({ params: { maxPoints: '1000', x: 'irradiation', y: 'moduleTemperature' } });
  });

  it('keeps endpoint failures isolated and exposes range validation', () => {
    const store = TestBed.inject(DashboardStore);
    const failing = requests.find(request => request.path.endsWith('distribution'))!;
    failing.result.error({ status: 400, title: 'bad_request' });
    expect(store.distribution().status).toBe('error');
    expect(store.distribution().error?.code).toBe('bad_request');
    expect(store.kpis().status).toBe('loading');
    store.setRange('1900-01-01', '2026-01-03');
    expect(store.rangeError()).toBe('The date range cannot exceed 100 years.');
    expect(api.get).toHaveBeenCalledTimes(6);
    store.setRange('2020-06-01', '2020-06-30');
    expect(store.range()).toEqual({ from: '2020-06-01', to: '2020-06-30' });
    expect(api.get).toHaveBeenCalledTimes(12);
  });

  it('uses day/week granularity and supports explicit reload', () => {
    const store = TestBed.inject(DashboardStore);
    const trend = requests.find(request => request.path.endsWith('soiling-trend'))!;
    trend.result.next({ granularity: 'day', points: [] });
    store.setGranularity('week');
    expect(store.granularity()).toBe('week');
    expect(requests.at(-1)?.path).toBe('/analytics/soiling-trend');
    expect(requests.at(-1)?.options).toMatchObject({ params: { granularity: 'week' } });
    store.reload();
    expect(api.get).toHaveBeenCalledTimes(13);
  });

  it('sets the date range to processed dataset bounds and reloads the analytics', () => {
    const store = TestBed.inject(DashboardStore);
    store.jumpToLatestDatasetDates();
    const dateRangeRequest = requests.find(request => request.path.endsWith('processed-dataset-date-range'))!;
    dateRangeRequest.result.next({ from: '2020-06-13', to: '2020-06-17' });

    expect(store.range()).toEqual({ from: '2020-06-13', to: '2020-06-17' });
    expect(requests.slice(-6).every(request => {
      const options = request.options as { params: Record<string, string> };
      return options.params['from'] === '2020-06-13' && options.params['to'] === '2020-06-17';
    })).toBe(true);
  });

  it('reports when no processed dataset readings are available', () => {
    const store = TestBed.inject(DashboardStore);
    store.jumpToLatestDatasetDates();
    requests.find(request => request.path.endsWith('processed-dataset-date-range'))!.result.next({ from: null, to: null });
    expect(store.latestDatesMessage()).toContain('No processed dataset readings');
  });

  it('uses the wire contract feature identifiers in feature query parameters', () => {
    const store = TestBed.inject(DashboardStore);
    expect(store.quartileFeature()).toBe('irradiation');
    expect(requests.find(request => request.path.endsWith('quartiles'))?.options).toMatchObject({ params: { features: 'irradiation' } });
    expect(requests.find(request => request.path.endsWith('correlation'))?.options).toMatchObject({ params: { features: 'irradiation,moduleTemperature,ambientTemperature,relativeHumidity,tempDiff,cloudCover,windSpeed,acPower' } });
    expect(requests.find(request => request.path.endsWith('scatter'))?.options).toMatchObject({ params: { x: 'irradiation', y: 'moduleTemperature' } });
    store.setQuartileFeature('relativeHumidity');
    expect(store.quartileFeature()).toBe('relativeHumidity');
    expect(requests.at(-1)?.options).toMatchObject({ params: { features: 'relativeHumidity' } });
  });

  it('debounces rapid scatter axis changes into one network request', () => {
    vi.useFakeTimers();
    try {
      const store = TestBed.inject(DashboardStore);
      store.setScatterAxes('moduleTemperature', 'ambientTemperature');
      store.setScatterAxes('irradiation', 'ambientTemperature');
      store.setScatterAxes('irradiation', 'moduleTemperature');
      expect(api.get).toHaveBeenCalledTimes(6);
      vi.advanceTimersByTime(299);
      expect(api.get).toHaveBeenCalledTimes(6);
      vi.advanceTimersByTime(1);
      expect(api.get).toHaveBeenCalledTimes(7);
      expect(requests.at(-1)?.options).toMatchObject({ params: { x: 'irradiation', y: 'moduleTemperature' } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('requests the relative humidity feature when selected for a scatter axis', () => {
    vi.useFakeTimers();
    try {
      const store = TestBed.inject(DashboardStore);
      store.setScatterAxes('irradiation', 'relativeHumidity');
      vi.advanceTimersByTime(300);
      expect(store.scatterAxes()).toEqual({ x: 'irradiation', y: 'relativeHumidity' });
      expect(requests.at(-1)?.path).toBe('/analytics/scatter');
      expect(requests.at(-1)?.options).toMatchObject({ params: { x: 'irradiation', y: 'relativeHumidity' } });
    } finally {
      vi.useRealTimers();
    }
  });
});
