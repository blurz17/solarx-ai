import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from './api-config';
import { PollingService } from './polling.service';

describe('PollingService', () => {
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });

  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }, PollingService] });
    return { poller: TestBed.inject(PollingService), http: TestBed.inject(HttpTestingController) };
  }

  it('polls until a terminal response, then stops', () => {
    vi.useFakeTimers();
    const { poller, http } = setup();
    poller.poll('/datasets/a', { interval: 2000, capMs: 300000, isTerminal: (d: { status: string }) => ['validated', 'invalid', 'failed'].includes(d.status) });
    vi.advanceTimersByTime(0);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush({ status: 'validating' });
    vi.advanceTimersByTime(2000);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush({ status: 'validated' });
    vi.advanceTimersByTime(6000);
    http.expectNone('http://solarx.test/api/v2/datasets/a');
    expect(poller.latest()?.status).toBe('validated');
    http.verify();
  });

  it('manual cancellation stops further polling', () => {
    vi.useFakeTimers();
    const { poller, http } = setup();
    poller.poll('/datasets/a', { interval: 2000, isTerminal: () => false });
    vi.advanceTimersByTime(0);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush({ status: 'validating' });
    poller.cancel();
    vi.advanceTimersByTime(10000);
    http.expectNone('http://solarx.test/api/v2/datasets/a');
    http.verify();
  });

  it('marks a capped poll as slow and stops', () => {
    vi.useFakeTimers();
    const { poller, http } = setup();
    poller.poll('/datasets/a', { interval: 2000, capMs: 5000, isTerminal: () => false });
    vi.advanceTimersByTime(0);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush({ status: 'validating' });
    vi.advanceTimersByTime(2000);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush({ status: 'validating' });
    vi.advanceTimersByTime(3000);
    expect(poller.slow()).toBe(true);
    expect(http.match('http://solarx.test/api/v2/datasets/a').every(request => request.cancelled)).toBe(true);
    http.verify();
  });

  it('cancels its in-flight request when its owning injector is destroyed', () => {
    vi.useFakeTimers();
    const { poller, http } = setup();
    poller.poll('/datasets/a', { interval: 2000, isTerminal: () => false });
    vi.advanceTimersByTime(0);
    const request = http.expectOne('http://solarx.test/api/v2/datasets/a');
    TestBed.resetTestingModule();
    expect(request.cancelled).toBe(true);
    http.verify({ ignoreCancelled: true });
  });
});
