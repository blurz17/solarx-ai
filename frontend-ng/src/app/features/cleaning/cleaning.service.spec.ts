import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { CleaningService } from './cleaning.service';

describe('CleaningService', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('sends list limit and optional filters, acknowledges opaque panel ids, and filters history without coercion', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const service = TestBed.inject(CleaningService); const http = TestBed.inject(HttpTestingController);
    service.recommendations().subscribe();
    const list = http.expectOne('http://solarx.test/api/v2/recommendations/cleaning?limit=200');
    expect(list.request.method).toBe('GET'); list.flush({ generatedAt: '', summary: { urgent: 0, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 0 }, items: [] });
    service.recommendations({ plantId: 'farm A', limit: 12, band: 'urgent' }).subscribe();
    const filtered = http.expectOne(request => request.url.endsWith('/recommendations/cleaning') && request.params.get('plantId') === 'farm A');
    expect(filtered.request.params.get('limit')).toBe('12'); expect(filtered.request.params.get('band')).toBe('urgent'); filtered.flush({ generatedAt: '', summary: { urgent: 0, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 0 }, items: [] });
    service.acknowledge('opaque-panel-id', { cleanedAt: '2026-12-11', note: 'Washed' }).subscribe();
    const post = http.expectOne(request => request.url.endsWith('/cleaning/opaque-panel-id/acknowledge'));
    expect(post.request.method).toBe('POST'); expect(post.request.body).toEqual({ cleanedAt: '2026-12-11', note: 'Washed' }); post.flush({ panelId: 'opaque-panel-id', lastCleanedAt: '2026-12-11' });
    service.history({ panelId: '00000000-0000-0000-0000-000000000001', page: 2 }).subscribe();
    const history = http.expectOne(request => request.url.endsWith('/cleaning/history'));
    expect(history.request.params.get('panelId')).toBe('00000000-0000-0000-0000-000000000001'); expect(history.request.params.get('page')).toBe('2'); history.flush({ items: [] });
    http.verify();
  });
});
