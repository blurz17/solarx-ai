import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { EngineService } from './engine.service';
import { ForecastService } from '../forecast/forecast.service';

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

  it('sends forecast defaults as query params, omits server default algorithm, and includes a selected algorithm', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const service = TestBed.inject(ForecastService); const http = TestBed.inject(HttpTestingController);
    service.getForecast({ latitude: 12.97, longitude: 77.59, days: 3, inverterCount: 1 }).subscribe();
    const defaults = http.expectOne('http://solarx.test/api/v2/forecasts?latitude=12.97&longitude=77.59&days=3&inverterCount=1');
    expect(defaults.request.params.has('algorithm')).toBe(false);
    defaults.flush({});
    service.getForecast({ latitude: 40.7, longitude: -74, days: 7, inverterCount: 12, algorithm: 'xgboost' }).subscribe();
    const edited = http.expectOne(request => request.url === 'http://solarx.test/api/v2/forecasts');
    expect(edited.request.params.get('latitude')).toBe('40.7');
    expect(edited.request.params.get('longitude')).toBe('-74');
    expect(edited.request.params.get('days')).toBe('7');
    expect(edited.request.params.get('inverterCount')).toBe('12');
    expect(edited.request.params.get('algorithm')).toBe('xgboost');
    edited.flush({}); http.verify();
  });
});
