import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { DatasetsService } from './datasets.service';

describe('DatasetsService', () => {
  afterEach(() => TestBed.resetTestingModule());
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    return { service: TestBed.inject(DatasetsService), http: TestBed.inject(HttpTestingController) };
  }

  it('uploads multipart form data with the file field and browser-managed content type', () => {
    const { service, http } = setup();
    service.upload(new File(['csv'], 'panels.CSV', { type: 'text/csv' })).subscribe();
    const req = http.expectOne('http://solarx.test/api/v2/datasets');
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    expect((req.request.body as FormData).get('file')).toBeInstanceOf(File);
    expect(req.request.headers.has('Content-Type')).toBe(false);
    req.flush({ datasetId: 'd1', status: 'queued' }, { status: 202, statusText: 'Accepted' });
  });

  it('uses the controller page shape and query params', () => {
    const { service, http } = setup();
    service.list(3, 10).subscribe(result => expect(result.totalCount).toBe(27));
    const req = http.expectOne('http://solarx.test/api/v2/datasets?page=3&pageSize=10');
    req.flush({ items: [], totalCount: 27 });
  });

  it('calls detail, preview and audit with typed query parameters', () => {
    const { service, http } = setup();
    service.detail('d 1').subscribe();
    http.expectOne('http://solarx.test/api/v2/datasets/d%201').flush({});
    service.preview('d1', 20).subscribe();
    http.expectOne('http://solarx.test/api/v2/datasets/d1/preview?rows=20').flush({ columns: ['x'], rows: [[null, 1]] });
    service.audit('d1', 'xgboost', 'plant-a').subscribe();
    http.expectOne('http://solarx.test/api/v2/datasets/d1/audit?algorithm=xgboost&plantId=plant-a').flush({});
  });

  it('sends process and reprocess requests using the typed optional algorithm body', () => {
    const { service, http } = setup();
    service.process('d1').subscribe();
    const process = http.expectOne('http://solarx.test/api/v2/datasets/d1/process');
    expect(process.request.body).toEqual({});
    process.flush({ datasetId: 'd1', status: 'processing' }, { status: 202, statusText: 'Accepted' });
    service.reprocess('d1').subscribe();
    const retry = http.expectOne('http://solarx.test/api/v2/datasets/d1/reprocess');
    expect(retry.request.body).toEqual({ algorithm: null });
    retry.flush({ datasetId: 'd1', status: 'processing' }, { status: 202, statusText: 'Accepted' });
  });

  it('handles delete 204', () => {
    const { service, http } = setup();
    service.delete('d1').subscribe(value => expect(value).toBeNull());
    const req = http.expectOne('http://solarx.test/api/v2/datasets/d1');
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
