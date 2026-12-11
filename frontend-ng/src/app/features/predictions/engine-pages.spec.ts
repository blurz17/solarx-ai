import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Type } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/http/problem-details';
import { EngineStore } from './engine-store';
import { SimulatorPage } from './simulator-page';
import { LossAssessmentPage } from './loss-assessment-page';
import { LossStatus } from './engine-model';

function fixture<T>(component: Type<T>, store: object): ComponentFixture<T> {
  TestBed.configureTestingModule({ imports: [component] });
  TestBed.overrideComponent(component, { set: { providers: [{ provide: EngineStore, useValue: store }] } });
  return TestBed.createComponent(component);
}
const error = (status: number, detail: string | null, fieldErrors: Record<string, string[]> = {}, code = status === 503 ? 'upstream_unavailable' : 'validation_failed') => new ApiError({ status, code, detail, fieldErrors });

describe('SimulatorPage', () => {
  it('validates locally and sends all weather fields, inverter count and selected algorithm only when valid', () => {
    const predict = vi.fn(); const store = { prediction: () => null, loss: () => null, loading: () => false, error: () => null, predict };
    const page = fixture(SimulatorPage, store); page.detectChanges();
    const submit = page.nativeElement.querySelector('form') as HTMLFormElement;
    const irradiation = page.nativeElement.querySelector('input[type="number"]') as HTMLInputElement;
    irradiation.value = '2'; irradiation.dispatchEvent(new Event('input')); submit.dispatchEvent(new Event('submit'));
    expect(predict).not.toHaveBeenCalled();
    irradiation.value = '0.82'; irradiation.dispatchEvent(new Event('input'));
    const algorithm = page.nativeElement.querySelector('[formcontrolname="algorithm"]') as HTMLSelectElement;
    algorithm.value = 'xgboost'; algorithm.dispatchEvent(new Event('change'));
    submit.dispatchEvent(new Event('submit'));
    expect(predict).toHaveBeenCalledWith({ weather: { irradiation: 0.82, ambientTemperature: 31.5, moduleTemperature: 45.2, relativeHumidity: 42, cloudCover: 12, windSpeed: 3.4, hour: 12 }, inverterCount: 1, algorithm: 'xgboost' });
  });

  it('maps nested server field errors and shows exact 503 copy without presenting a result', () => {
    const store = { prediction: () => null, loss: () => null, loading: () => false, error: () => error(400, null, { 'weather.irradiation': ['Must be between 0 and 1.5.'] }) };
    const page = fixture(SimulatorPage, store); page.detectChanges();
    expect(page.nativeElement.textContent).toContain('Must be between 0 and 1.5.');
    expect(page.nativeElement.textContent).not.toContain('The prediction service is unavailable.');
    TestBed.resetTestingModule();
    const unavailable = fixture(SimulatorPage, { ...store, error: () => error(503, 'Upstream detail') }); unavailable.detectChanges();
    expect(unavailable.nativeElement.textContent).toContain('The prediction service is unavailable.');
    expect(unavailable.nativeElement.textContent).toContain('No result has been generated yet.');
  });

  it('associates nested weather and inverter errors with rendered simulator controls', () => {
    const store = { prediction: () => null, loss: () => null, loading: () => false, error: () => error(400, null, { 'weather.irradiation': ['Must be between 0 and 1.5.'], inverterCount: ['Must be positive.'] }) };
    const page = fixture(SimulatorPage, store); page.detectChanges();
    for (const expected of ['Must be between 0 and 1.5.', 'Must be positive.']) {
      const associated = [...page.nativeElement.querySelectorAll('input[aria-describedby]')].find((input: HTMLInputElement) => {
        const id = input.getAttribute('aria-describedby'); return page.nativeElement.querySelector(`#${id}`)?.textContent.includes(expected);
      }) as HTMLInputElement | undefined;
      expect(associated).toBeTruthy();
      expect(associated?.getAttribute('aria-invalid')).toBe('true');
    }
  });

  it('renders only the real prediction response values and model rows', () => {
    const result = { algorithm: 'gradient-boosting', perInverterKw: 18.42, stationTotalKw: 36.84, inverterCount: 2, models: [{ algorithm: 'xgboost', name: 'XGBoost', perInverterKw: 17.1 }], derived: { moduleTemperature: 45.2, tempDiff: 13.7, hourSin: 0, hourCos: -1 } };
    const page = fixture(SimulatorPage, { prediction: () => result, loss: () => null, loading: () => false, error: () => null, predict: vi.fn() }); page.detectChanges();
    expect(page.nativeElement.textContent).toContain('36.84 kW'); expect(page.nativeElement.textContent).toContain('XGBoost'); expect(page.nativeElement.textContent).toContain('13.7 °C');
  });
});

describe('LossAssessmentPage', () => {
  it('renders response power, diagnosis, recommendation and the API-provided status label', () => {
    const result = { algorithm: 'gradient-boosting', actualKw: 720, expectedKw: 812.62, lossKw: 92.62, lossPercent: 11.4, performanceRatio: 0.886, status: 'WARNING' as LossStatus, statusLabel: 'Warning (soiling / thermal)', diagnosis: 'Actual diagnosis.', recommendation: 'Actual recommendation.' };
    const page = fixture(LossAssessmentPage, { prediction: () => null, loss: () => result, loading: () => false, error: () => null, assessLoss: vi.fn() }); page.detectChanges();
    expect(page.nativeElement.textContent).toContain('Warning (soiling / thermal)'); expect(page.nativeElement.textContent).toContain('Actual diagnosis.'); expect(page.nativeElement.textContent).toContain('Actual recommendation.'); expect(page.nativeElement.textContent).toContain('92.62 kW');
  });

  it('maps actual AC/weather validation errors and displays service unavailable errors', () => {
    const page = fixture(LossAssessmentPage, { prediction: () => null, loss: () => null, loading: () => false, error: () => error(400, null, { actualAcPowerKw: ['Must be non-negative.'], 'weather.hour': ['Must be between 0 and 23.'] }) }); page.detectChanges();
    expect(page.nativeElement.textContent).toContain('Must be non-negative.'); expect(page.nativeElement.textContent).toContain('Must be between 0 and 23.');
    TestBed.resetTestingModule();
    const unavailable = fixture(LossAssessmentPage, { prediction: () => null, loss: () => null, loading: () => false, error: () => error(503, null) }); unavailable.detectChanges();
    expect(unavailable.nativeElement.textContent).toContain('The prediction service is unavailable.');
  });

  it('associates nested weather and actual-power errors with loss assessment controls', () => {
    const page = fixture(LossAssessmentPage, { prediction: () => null, loss: () => null, loading: () => false, error: () => error(400, null, { actualAcPowerKw: ['Must be non-negative.'], 'weather.hour': ['Must be between 0 and 23.'] }) }); page.detectChanges();
    for (const expected of ['Must be non-negative.', 'Must be between 0 and 23.']) {
      const associated = [...page.nativeElement.querySelectorAll('input[aria-describedby]')].find((input: HTMLInputElement) => {
        const id = input.getAttribute('aria-describedby'); return page.nativeElement.querySelector(`#${id}`)?.textContent.includes(expected);
      }) as HTMLInputElement | undefined;
      expect(associated).toBeTruthy();
      expect(associated?.getAttribute('aria-invalid')).toBe('true');
    }
  });

  it.each([
    ['HEALTHY', 'API healthy label'], ['WARNING', 'API warning label'], ['CRITICAL', 'API critical label'],
    ['CRITICAL_OUTAGE', 'API outage label'], ['CRITICAL_UNDERPERFORMANCE', 'API underperformance label'], ['STANDBY', 'API standby label'],
  ] as const)('shows code and truthful API label for %s with only green/neutral status styling', (status, statusLabel) => {
    const result = { algorithm: 'gradient-boosting', actualKw: 0, expectedKw: 0, lossKw: 0, lossPercent: 0, performanceRatio: 0, status, statusLabel, diagnosis: 'Diagnosis from API.', recommendation: 'Recommendation from API.' };
    const page = fixture(LossAssessmentPage, { prediction: () => null, loss: () => result, loading: () => false, error: () => null, assessLoss: vi.fn() }); page.detectChanges();
    const badge = page.nativeElement.querySelector('.status') as HTMLElement;
    expect(badge.textContent).toContain(status); expect(badge.textContent).toContain(statusLabel);
    expect(badge.className).toContain(status === 'STANDBY' ? 'neutral' : 'status');
    expect(badge.className).not.toContain('red'); expect(badge.className).not.toContain('orange');
    expect(getComputedStyle(badge).backgroundColor).not.toBe('rgb(255, 0, 0)');
  });
});
