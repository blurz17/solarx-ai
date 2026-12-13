import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import { DashboardPageComponent } from './dashboard-page';

const kpis = {
  totalPanels: 44,
  averageSoilingRatio: 0.12,
  panelsRequiringCleaning: 5,
  fleetPerformanceRatio: 0.81,
  energyLostKwh: 128.4,
  lastUpdated: '2020-06-30T00:00:00Z',
  deltas: { averageSoilingRatio: 0.02, panelsRequiringCleaning: -2, periodDays: 30 },
};

function setup(panelCount: number) {
  TestBed.configureTestingModule({
    imports: [DashboardPageComponent],
    providers: [
      provideRouter([]), provideHttpClient(), provideHttpClientTesting(),
      { provide: API_BASE_URL, useValue: 'http://solarx.test' },
      { provide: WorkspacesService, useValue: { workspace: () => ({ panelCount }) } },
    ],
  });
  const fixture = TestBed.createComponent(DashboardPageComponent);
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  return { fixture, http };
}

function flushAnalytics(http: HttpTestingController, panelKpis: typeof kpis): void {
  const requests = http.match(request => request.url.includes('/api/v2/analytics/'));
  expect(requests).toHaveLength(6);
  for (const request of requests) {
    if (request.request.url.endsWith('/kpis')) request.flush(panelKpis);
    else if (request.request.url.endsWith('/soiling-trend')) request.flush({ granularity: 'day', points: [] });
    else if (request.request.url.endsWith('/distribution')) request.flush({ feature: 'irradiation', unit: 'kW/m²', bins: [{ from: 0, to: 1, count: 10 }], stats: { min: 0, max: 1, mean: 0.5, median: 0.5, count: 10 } });
    else if (request.request.url.endsWith('/quartiles')) request.flush({ series: [{ feature: 'irradiation', min: 0, whiskerMin: 0.05, q1: 0.2, median: 0.4, q3: 0.6, whiskerMax: 0.95, max: 1, outliers: [] }] });
    else if (request.request.url.endsWith('/correlation')) request.flush({ features: ['irradiation'], matrix: [[1]] });
    else request.flush({ x: 'irradiation', y: 'moduleTemperature', totalPoints: 1, sampled: false, points: [{ x: 0.5, y: 30, panelId: 'p-1', timestamp: '2020-06-01T10:00:00Z' }] });
  }
}

describe('DashboardPageComponent', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('renders fixture KPI values and positive/negative deltas', () => {
    const { fixture, http } = setup(44);
    flushAnalytics(http, kpis);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Total solar panels');
    expect(text).toContain('44');
    expect(text).toContain('Average soiling ratio');
    expect(text).toContain('Derived from performance ratio, weather-corrected');
    expect(text).toContain('▲ 2.00% vs previous 30 days');
    expect(text).toContain('▼ 2 vs previous 30 days');
    expect(fixture.nativeElement.querySelectorAll('sc-box-plot')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('sc-heatmap')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('sc-scatter-plot')).toHaveLength(1);
    const scatterCard = Array.from(fixture.nativeElement.querySelectorAll('.card') as NodeListOf<Element>)
      .find((card: Element) => card.querySelector('h2')?.textContent?.includes('Scatter plot'))!;
    const scatterAxes = scatterCard.querySelectorAll('select');
    expect((scatterAxes[0] as HTMLSelectElement).value).toBe('irradiation');
    expect((scatterAxes[1] as HTMLSelectElement).value).toBe('moduleTemperature');
    expect(fixture.nativeElement.querySelector('h1').textContent).toContain('Dashboard');
    expect(fixture.nativeElement.textContent).toContain('Box plot');
    expect(fixture.nativeElement.querySelector('sc-box-plot .feature')?.textContent.trim()).toBe('Irradiation');
    expect(fixture.nativeElement.querySelector('sc-heatmap .legend')).toBeTruthy();
    const distributionSelect = Array.from(fixture.nativeElement.querySelectorAll('.card') as NodeListOf<Element>)
      .find((card: Element) => card.querySelector('h2')?.textContent?.includes('Distribution'))
      ?.querySelector('select') as HTMLSelectElement;
    expect(Array.from(distributionSelect.options).map(option => option.value)).toEqual([
      'irradiation', 'moduleTemperature', 'ambientTemperature', 'relativeHumidity', 'cloudCover', 'windSpeed', 'hour',
    ]);
    const boxFeatureSelect = Array.from(fixture.nativeElement.querySelectorAll('.card') as NodeListOf<Element>)
      .find((card: Element) => card.querySelector('h2')?.textContent?.includes('Box plot'))
      ?.querySelector('select');
    expect(boxFeatureSelect?.hasAttribute('multiple')).toBe(false);
  });

  it('reloads analytics when the selected date range changes', () => {
    const { fixture, http } = setup(44);
    flushAnalytics(http, kpis);
    fixture.detectChanges();

    const from = fixture.nativeElement.querySelector('input[aria-label="From date"]') as HTMLInputElement;
    const nextFrom = new Date(`${from.value}T00:00:00Z`);
    nextFrom.setDate(nextFrom.getDate() - 1);
    const changedFrom = nextFrom.toISOString().slice(0, 10);
    from.value = changedFrom;
    from.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const requests = http.match(request => request.url.includes('/api/v2/analytics/'));
    expect(requests).toHaveLength(6);
    for (const request of requests) {
      expect(request.request.params.get('from')).toBe(changedFrom);
      expect(request.request.params.get('to')).toBeTruthy();
    }
    for (const request of requests) {
      if (request.request.url.endsWith('/kpis')) request.flush({ ...kpis, averageSoilingRatio: 0.08 });
      else if (request.request.url.endsWith('/soiling-trend')) request.flush({ granularity: 'day', points: [] });
      else if (request.request.url.endsWith('/distribution')) request.flush({ feature: 'irradiation', unit: 'kW/m²', bins: [], stats: { min: 0, max: 1, mean: 0.5, median: 0.5, count: 0 } });
      else if (request.request.url.endsWith('/quartiles')) request.flush({ series: [] });
      else if (request.request.url.endsWith('/correlation')) request.flush({ features: [], matrix: [] });
      else request.flush({ x: 'irradiation', y: 'moduleTemperature', totalPoints: 0, sampled: false, points: [] });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('8.0%');
  });

  it('jumps to the overall dates covered by processed workspace datasets', () => {
    const { fixture, http } = setup(44);
    flushAnalytics(http, kpis);
    fixture.detectChanges();

    const button = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find(element => element.textContent?.includes('Jump to latest dataset dates'))!;
    button.click();
    const dateRequest = http.expectOne(request => request.url.endsWith('/api/v2/analytics/processed-dataset-date-range'));
    dateRequest.flush({ from: '2020-06-13', to: '2020-06-17' });

    const requests = http.match(request => request.url.includes('/api/v2/analytics/'));
    expect(requests).toHaveLength(6);
    for (const request of requests) {
      expect(request.request.params.get('from')).toBe('2020-06-13');
      expect(request.request.params.get('to')).toBe('2020-06-17');
    }
    for (const request of requests) {
      if (request.request.url.endsWith('/kpis')) request.flush(kpis);
      else if (request.request.url.endsWith('/soiling-trend')) request.flush({ granularity: 'day', points: [] });
      else if (request.request.url.endsWith('/distribution')) request.flush({ feature: 'irradiation', unit: 'kW/m²', bins: [], stats: { min: 0, max: 1, mean: 0.5, median: 0.5, count: 0 } });
      else if (request.request.url.endsWith('/quartiles')) request.flush({ series: [] });
      else if (request.request.url.endsWith('/correlation')) request.flush({ features: [], matrix: [] });
      else request.flush({ x: 'irradiation', y: 'moduleTemperature', totalPoints: 0, sampled: false, points: [] });
    }
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('input[aria-label="From date"]') as HTMLInputElement).value).toBe('2020-06-13');
    expect((fixture.nativeElement.querySelector('input[aria-label="To date"]') as HTMLInputElement).value).toBe('2020-06-17');
  });

  it('renders the upload empty-state CTA when KPI totalPanels is zero', () => {
    const { fixture, http } = setup(0);
    flushAnalytics(http, { ...kpis, totalPanels: 0, averageSoilingRatio: 0, panelsRequiringCleaning: 0, fleetPerformanceRatio: 0, energyLostKwh: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Upload a dataset to see soiling over time');
    expect(fixture.nativeElement.querySelector('a[href="/upload"]')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('sc-empty-state')).toHaveLength(5);
  });

  it('renders a distinct honest-empty message for zero KPIs and empty trend in a populated workspace', () => {
    const { fixture, http } = setup(44);
    flushAnalytics(http, { ...kpis, averageSoilingRatio: 0, panelsRequiringCleaning: 0, fleetPerformanceRatio: 0, energyLostKwh: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No analytics in this date range');
    expect(fixture.nativeElement.querySelectorAll('sc-empty-state')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('sc-histogram')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).not.toContain('Could not load');
  });

  it('shows a confidence empty state when trend buckets exist but all estimates are null', () => {
    const { fixture, http } = setup(44);
    const requests = http.match(request => request.url.includes('/api/v2/analytics/'));
    for (const request of requests) {
      if (request.request.url.endsWith('/kpis')) request.flush(kpis);
      else if (request.request.url.endsWith('/soiling-trend')) request.flush({ granularity: 'day', points: [
        { date: '2020-06-13', averageSoilingRatio: null, p90SoilingRatio: null, panelsRequiringCleaning: 0, confidence: 0 },
        { date: '2020-06-14', averageSoilingRatio: null, p90SoilingRatio: null, panelsRequiringCleaning: 0, confidence: 0.167 },
      ] });
      else if (request.request.url.endsWith('/distribution')) request.flush({ feature: 'irradiation', unit: 'kW/m²', bins: [], stats: { min: 0, max: 1, mean: 0.5, median: 0.5, count: 0 } });
      else if (request.request.url.endsWith('/quartiles')) request.flush({ series: [] });
      else if (request.request.url.endsWith('/correlation')) request.flush({ features: [], matrix: [] });
      else request.flush({ x: 'irradiation', y: 'moduleTemperature', totalPoints: 0, sampled: false, points: [] });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No confident soiling data in this date range');
    expect(fixture.nativeElement.textContent).toContain('none met the minimum confidence');
    expect(fixture.nativeElement.querySelector('sc-line-chart')).toBeNull();
  });

  it('displays all returned daily buckets and no confidence shadow in the trend chart', () => {
    const { fixture, http } = setup(44);
    const requests = http.match(request => request.url.includes('/api/v2/analytics/'));
    for (const request of requests) {
      if (request.request.url.endsWith('/kpis')) request.flush(kpis);
      else if (request.request.url.endsWith('/soiling-trend')) request.flush({ granularity: 'day', points: [
        { date: '2020-06-01', averageSoilingRatio: 0.1, p90SoilingRatio: 0.2, panelsRequiringCleaning: 0, confidence: 0.8 },
        { date: '2020-06-02', averageSoilingRatio: null, p90SoilingRatio: null, panelsRequiringCleaning: 0, confidence: 0 },
        { date: '2020-06-03', averageSoilingRatio: 0.3, p90SoilingRatio: 0.4, panelsRequiringCleaning: 0, confidence: 0.9 },
      ] });
      else if (request.request.url.endsWith('/distribution')) request.flush({ feature: 'irradiation', unit: 'kW/m²', bins: [], stats: { min: 0, max: 1, mean: 0.5, median: 0.5, count: 0 } });
      else if (request.request.url.endsWith('/quartiles')) request.flush({ series: [] });
      else if (request.request.url.endsWith('/correlation')) request.flush({ features: [], matrix: [] });
      else request.flush({ x: 'irradiation', y: 'moduleTemperature', totalPoints: 0, sampled: false, points: [] });
    }
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('sc-line-chart circle.dot')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('sc-line-chart path.line')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('sc-line-chart .band')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('every day bucket');
  });
});
