import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { DatasetAuditPage } from './dataset-audit-page';

const audit = {
  algorithm: 'gradient-boosting', availablePlants: ['plant-1', 'plant-2'],
  summary: { activeReadings: 50, inverterCount: 2, averageActualKw: 10, averageExpectedKw: 12, averageLossKw: 2, fleetPerformanceRatio: .8, daytimeOutageReadings: 1, healthyInverters: 1, warningInverters: 0, criticalInverters: 1 },
  inverters: [{ plantId: 'plant-1', sourceKey: 'inv-1', readings: 25, actualKw: 10, expectedKw: 12, lossKw: 2, performanceRatio: .8, outageCount: 1, status: 'WARNING', statusLabel: 'Warning', recommendation: 'Inspect array' }],
  dailyTrend: [{ date: '2026-01-01', actualKw: 10, expectedKw: 12, lossKw: 2, performanceRatio: .8 }, { date: '2026-01-02', actualKw: 11, expectedKw: 13, lossKw: 2, performanceRatio: .84 }],
};

describe('DatasetAuditPage', () => {
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });
  function setup() {
    TestBed.configureTestingModule({ imports: [DatasetAuditPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }, { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'a' } } } }] });
    const fixture = TestBed.createComponent(DatasetAuditPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    return { fixture, http, page: fixture.componentInstance };
  }

  it('renders typed summary, status labels and independent actual/expected trend series', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting').flush(audit);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Active readings'); expect(text).toContain('50'); expect(text).toContain('Warning (WARNING)');
    expect(text).toContain('Actual power (kW)'); expect(text).toContain('Expected power (kW)');
    expect(fixture.nativeElement.querySelector('sc-dual-line-chart')).toBeTruthy();
    expect(getComputedStyle(fixture.nativeElement.querySelector('.legend .actual')).borderTopStyle).toBe('solid');
    expect(getComputedStyle(fixture.nativeElement.querySelector('.legend .expected')).borderTopStyle).toBe('dashed');
    expect(fixture.nativeElement.querySelector('.expected-line').getAttribute('d')).not.toBe(fixture.nativeElement.querySelector('.actual-line').getAttribute('d'));
  });

  it('re-queries for algorithm and debounces plant string filter', () => {
    vi.useFakeTimers();
    const { fixture, http, page } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting').flush(audit);
    page.changeAlgorithm({ target: { value: 'xgboost' } } as unknown as Event);
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=xgboost').flush({ ...audit, algorithm: 'xgboost' });
    page.changePlant({ target: { value: 'plant-2' } } as unknown as Event);
    vi.advanceTimersByTime(299);
    http.expectNone(request => request.url.includes('/audit') && request.urlWithParams.includes('plantId'));
    vi.advanceTimersByTime(1);
    const filtered = http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=xgboost&plantId=plant-2');
    expect(filtered.request.params.get('plantId')).toBe('plant-2');
    filtered.flush({ ...audit, availablePlants: ['plant-2'], inverters: [] });
    fixture.detectChanges();
  });

  it('shows the specific not-processed state and links to the dataset detail page', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting').flush({ title: 'dataset_not_processed', detail: 'Not processed' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Process this dataset first');
    expect(fixture.nativeElement.querySelector('a[href="/datasets/a"]')).toBeTruthy();
  });

  it('uses the debounce for both filtering and clearing a plant selection', () => {
    vi.useFakeTimers();
    const { http, page } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting').flush(audit);
    page.changePlant({ target: { value: 'plant-1' } } as unknown as Event);
    expect(page.plantId()).toBe('plant-1');
    vi.advanceTimersByTime(299);
    http.expectNone(request => request.url.includes('/audit') && request.urlWithParams.includes('plantId'));
    vi.advanceTimersByTime(1);
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting&plantId=plant-1').flush(audit);
    page.changePlant({ target: { value: '' } } as unknown as Event);
    expect(page.plantId()).toBe('');
    vi.advanceTimersByTime(300);
    http.expectOne('http://solarx.test/api/v2/datasets/a/audit?algorithm=gradient-boosting').flush(audit);
  });
});
