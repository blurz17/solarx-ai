import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { CleaningStore } from './cleaning-store';

const item = (panelId: string, priority: number, soilingRatio: number, recoverableKwh: number, band = 'urgent') => ({ panelId, inverterKey: 'inv-1', plantName: 'Farm', soilingRatio, lossPercent: 4, trend: 0.1, priority, band, reason: 'Reason', recoverableKwh, estimatedSaving: null, currency: null, lastCleanedAt: null, confidence: 0.9 });
const payload = { generatedAt: 'now', summary: { urgent: 2, soon: 1, monitor: 0, ok: 0, totalRecoverableKwh: 24 }, items: [item('p1', 90, .3, 10), item('p2', 70, .5, 14), item('p3', 40, .1, 2, 'soon')] };
function setup() { TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] }); const store = TestBed.inject(CleaningStore); const http = TestBed.inject(HttpTestingController); return { store, http }; }
function flushList(http: HttpTestingController, value = payload) { http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush(value); }

describe('CleaningStore', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('starts loading, retains real summary, filters by band, and sorts descending stably', () => {
    const { store, http } = setup(); store.load(); expect(store.loading()).toBe(true); flushList(http);
    expect(store.response()?.summary).toEqual(payload.summary); expect(store.items().map(x => x.panelId)).toEqual(['p1', 'p2', 'p3']);
    store.setBand('soon'); expect(store.items().map(x => x.panelId)).toEqual(['p3']); expect(store.response()?.summary).toEqual(payload.summary);
    store.setBand('all'); store.setSort('soilingRatio'); expect(store.items().map(x => x.panelId)).toEqual(['p2', 'p1', 'p3']);
    store.setSort('recoverableKwh'); expect(store.items().map(x => x.panelId)).toEqual(['p2', 'p1', 'p3']);
  });
  it('preserves actual API error and restores optimistic row on failed acknowledge', () => {
    const { store, http } = setup(); store.load(); flushList(http); store.acknowledge('p1', { cleanedAt: '2026-12-11' });
    expect(store.items().map(x => x.panelId)).not.toContain('p1'); expect(store.saving()).toBe(true);
    http.expectOne(request => request.method === 'POST').flush({ title: 'not_found', status: 404, detail: 'Panel was not found.' }, { status: 404, statusText: 'Not Found' });
    expect(store.items().map(x => x.panelId)).toContain('p1'); expect(store.saving()).toBe(false); expect(store.acknowledgeError()).toMatchObject({ code: 'not_found', status: 404, detail: 'Panel was not found.' });
  });
  it('refreshes authoritatively after acknowledgement success and retains server-returned rows', () => {
    const { store, http } = setup(); store.load(); flushList(http); store.acknowledge('p1', { cleanedAt: '2026-12-11' });
    http.expectOne(request => request.method === 'POST').flush({ panelId: 'p1', lastCleanedAt: '2026-12-11' });
    expect(store.success()).toBe(true); http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush(payload);
    expect(store.items().map(x => x.panelId)).toContain('p1'); expect(store.response()?.summary).toEqual(payload.summary);
  });
  it('represents a successful empty response as empty, not an error, and history preserves nullable fields', () => {
    const { store, http } = setup(); store.load(); flushList(http, { generatedAt: 'now', summary: { urgent: 0, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 0 }, items: [] });
    expect(store.response()?.items).toEqual([]); expect(store.error()).toBeNull();
    store.setHistoryPanelId('opaque-panel'); store.loadHistory();
    const req = http.expectOne(request => request.url.endsWith('/cleaning/history')); expect(req.request.params.get('panelId')).toBe('opaque-panel');
    req.flush({ items: [{ panelId: 'opaque-panel', cleanedAt: '2026-01-02', note: null, by: null, soilingRatioBefore: null }] });
    expect(store.historyResponse()?.items[0]).toEqual({ panelId: 'opaque-panel', cleanedAt: '2026-01-02', note: null, by: null, soilingRatioBefore: null });
  });
});
