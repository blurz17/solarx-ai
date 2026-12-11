import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';
import { By } from '@angular/platform-browser';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';
import { ApiError } from '../../core/http/problem-details';
import { ScLineChartComponent } from '../../shared/charts/sc-line-chart';
import { ForecastPage } from './forecast-page';
import { ForecastStore } from './forecast-store';
import { ForecastService } from './forecast.service';

const apiError = (status: number, detail: string | null, fieldErrors: Record<string, string[]> = {}) => new ApiError({ status, code: status === 400 ? 'validation_failed' : 'server_error', detail, fieldErrors });
function fixture<T>(component: Type<T>, store: object): ComponentFixture<T> {
  TestBed.configureTestingModule({ imports: [component] });
  TestBed.overrideComponent(component, { set: { providers: [{ provide: ForecastStore, useValue: store }] } });
  return TestBed.createComponent(component);
}
const hourly = [
  { time: '2026-12-11T01:00:00+00:00', date: '2026-12-11', hour: 1, irradiation: .2, shortwaveRadiationWm2: 100, ambientTemperatureC: 21, cloudCover: 10, humidity: 50, windSpeed: 2, predictedPerInverterKw: 2, predictedStationTotalKw: 20 },
  { time: '2026-12-10T23:00:00+00:00', date: '2026-12-10', hour: 23, irradiation: .1, shortwaveRadiationWm2: 50, ambientTemperatureC: 20, cloudCover: 15, humidity: 55, windSpeed: 3, predictedPerInverterKw: 1, predictedStationTotalKw: 10 },
];
const daily = [{ date: '2026-12-10', peakStationKw: 20, totalEnergyKwh: 100, peakHour: '12:00', averageCloudCover: 18, maxTemperatureC: 31.2 }];
const response = (source = 'open-meteo') => ({ source, timezone: 'Asia/Kolkata', location: { latitude: 12.97, longitude: 77.59 }, inverterCount: 1, algorithm: 'gradient-boosting', daily, hourly });

describe('ForecastPage', () => {
  it('submits API defaults, then edited coordinates/days/inverters and selected algorithm', () => {
    const load = vi.fn();
    const page = fixture(ForecastPage, { result: () => null, loading: () => false, error: () => null, hourlyChart: () => [], load });
    page.detectChanges();
    const form = page.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    expect(load).toHaveBeenLastCalledWith({ latitude: 12.97, longitude: 77.59, days: 3, inverterCount: 1 });
    (page.componentInstance as unknown as { form: ForecastPage['form'] }).form.patchValue({ latitude: -80, longitude: 170, days: 7, inverterCount: 500, algorithm: 'random-forest' });
    form.dispatchEvent(new Event('submit'));
    expect(load).toHaveBeenLastCalledWith({ latitude: -80, longitude: 170, days: 7, inverterCount: 500, algorithm: 'random-forest' });
  });

  it('blocks invalid API ranges locally and maps actual server validation errors', () => {
    const load = vi.fn();
    const page = fixture(ForecastPage, { result: () => null, loading: () => false, error: () => null, hourlyChart: () => [], load });
    page.detectChanges();
    (page.componentInstance as unknown as { form: ForecastPage['form'] }).form.patchValue({ latitude: 91, days: 8, inverterCount: 501 });
    page.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
    expect(load).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    const invalid = fixture(ForecastPage, { result: () => null, loading: () => false, error: () => apiError(400, null, { latitude: ['Latitude must be within range.'] }), hourlyChart: () => [], load });
    invalid.detectChanges();
    expect(invalid.nativeElement.textContent).toContain('Latitude must be within range.');
    expect(invalid.nativeElement.textContent).toContain('No result has been generated yet.');
    const latitude = invalid.nativeElement.querySelector('[formControlName="latitude"]') as HTMLInputElement;
    expect(latitude.getAttribute('aria-invalid')).toBe('true');
    expect(invalid.nativeElement.querySelector(`#${latitude.getAttribute('aria-describedby')}`)?.textContent).toContain('Latitude must be within range.');
  });

  it('renders daily API values, empty daily series message, chronological time points and exact source-driven banner', () => {
    const chart = [
      { x: hourly[1].time, y: 10 }, { x: hourly[0].time, y: 20 },
    ];
    const live = fixture(ForecastPage, { result: () => response(), loading: () => false, error: () => null, hourlyChart: () => chart, load: vi.fn() });
    live.detectChanges();
    expect(live.nativeElement.textContent).toContain('2026-12-10');
    expect(live.nativeElement.textContent).toContain('100 kWh');
    expect(live.nativeElement.textContent).toContain('18%');
    expect(live.nativeElement.textContent).not.toContain('Live weather unavailable — showing a clear-sky estimate.');
    const liveChart = live.debugElement.query(By.directive(ScLineChartComponent)).componentInstance as ScLineChartComponent;
    expect(liveChart.ariaLabel()).toContain('ordered by date and time');
    expect(liveChart.points()).toEqual(chart);
    TestBed.resetTestingModule();
    const fallback = fixture(ForecastPage, { result: () => ({ ...response('clear-sky'), daily: [], hourly: [] }), loading: () => false, error: () => null, hourlyChart: () => [], load: vi.fn() });
    fallback.detectChanges();
    expect(fallback.nativeElement.textContent).toContain('Live weather unavailable — showing a clear-sky estimate.');
    expect(fallback.nativeElement.textContent).toContain('No daily forecast entries were returned.');
    const fallbackChart = fallback.debugElement.query(By.directive(ScLineChartComponent)).componentInstance as ScLineChartComponent;
    expect(fallbackChart.ariaLabel()).toContain('kilowatts');
  });

  it('shows real API errors and loading state without fabricating a forecast result', () => {
    const loading = fixture(ForecastPage, { result: () => null, loading: () => true, error: () => null, hourlyChart: () => [], load: vi.fn() });
    loading.detectChanges();
    expect(loading.nativeElement.textContent).toContain('Waiting for the forecast response');
    expect(loading.nativeElement.textContent).not.toContain('Live weather unavailable');
    TestBed.resetTestingModule();
    const failed = fixture(ForecastPage, { result: () => null, loading: () => false, error: () => apiError(503, 'Weather provider unavailable.'), hourlyChart: () => [], load: vi.fn() });
    failed.detectChanges();
    expect(failed.nativeElement.textContent).toContain('Weather provider unavailable.');
    expect(failed.nativeElement.textContent).toContain('No result has been generated yet.');
  });
});

describe('ForecastStore', () => {
  it('keeps API hourly values in chronological order using returned time, not hour-of-day', () => {
    TestBed.configureTestingModule({ providers: [ForecastStore, { provide: ForecastService, useValue: { getForecast: () => of(response()) } }] });
    const store = TestBed.inject(ForecastStore);
    store.load({ latitude: 12.97, longitude: 77.59, days: 3, inverterCount: 1 });
    expect(store.hourlyChart()).toEqual([
      { x: hourly[1].time, y: 10 },
      { x: hourly[0].time, y: 20 },
    ]);
    expect(store.hourlyChart().map(point => point.x)).not.toEqual(['23', '1']);
  });
});
