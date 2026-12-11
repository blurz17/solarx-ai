import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { EngineService } from './engine.service';

describe('EngineService', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('posts the complete prediction weather payload and required inverter count; omits server default algorithm', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const service = TestBed.inject(EngineService); const http = TestBed.inject(HttpTestingController);
    const weather = { irradiation: 0.82, ambientTemperature: 31.5, moduleTemperature: 45.2, relativeHumidity: 42, cloudCover: 12, windSpeed: 3.4, hour: 12 };
    service.predict({ weather, inverterCount: 1 }).subscribe();
    const request = http.expectOne('http://solarx.test/api/v2/predictions');
    expect(request.request.body).toEqual({ weather, inverterCount: 1 });
    expect(Object.keys(request.request.body.weather)).toEqual(['irradiation', 'ambientTemperature', 'moduleTemperature', 'relativeHumidity', 'cloudCover', 'windSpeed', 'hour']);
    request.flush({}); http.verify();
  });
  it('sends a selected supported algorithm and posts loss assessments to the frozen route', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const service = TestBed.inject(EngineService); const http = TestBed.inject(HttpTestingController);
    const weather = { irradiation: 0, ambientTemperature: 0, moduleTemperature: 0, relativeHumidity: 0, cloudCover: 0, windSpeed: 0, hour: 0 };
    service.predict({ weather, inverterCount: 3, algorithm: 'xgboost' }).subscribe();
    http.expectOne('http://solarx.test/api/v2/predictions').flush({});
    service.assessLoss({ actualAcPowerKw: 10, weather, algorithm: 'linear-regression' }).subscribe();
    const request = http.expectOne('http://solarx.test/api/v2/loss-assessments');
    expect(request.request.body).toEqual({ actualAcPowerKw: 10, weather, algorithm: 'linear-regression' });
    request.flush({}); http.verify();
  });
});
