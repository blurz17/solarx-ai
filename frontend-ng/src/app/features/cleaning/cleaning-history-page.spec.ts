import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { CleaningHistoryPage } from './cleaning-history-page';

describe('CleaningHistoryPage', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('loads nullable history honestly and passes selected opaque panel filter unchanged', () => {
    TestBed.configureTestingModule({ imports: [CleaningHistoryPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const fixture = TestBed.createComponent(CleaningHistoryPage); const http = TestBed.inject(HttpTestingController); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Loading cleaning history');
    http.expectOne('http://solarx.test/api/v2/recommendations/cleaning/history').flush({ items: [{ panelId: 'string:panel', cleanedAt: '2026-03-04', note: null, by: null, soilingRatioBefore: null }] }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('string:panel'); expect(fixture.nativeElement.textContent).toContain('2026-03-04');
    expect(fixture.nativeElement.textContent.match(/—/g)?.length).toBe(3);
    fixture.componentInstance.store.setHistoryPanelId('opaque:abc-123'); fixture.componentInstance.store.loadHistory();
    const request = http.expectOne(item => item.url.endsWith('/cleaning/history'));
    expect(request.request.params.get('panelId')).toBe('opaque:abc-123'); request.flush({ items: [] }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No cleaning history returned');
  });
  it('shows and retries the actual history API error', () => {
    TestBed.configureTestingModule({ imports: [CleaningHistoryPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const fixture = TestBed.createComponent(CleaningHistoryPage); const http = TestBed.inject(HttpTestingController); fixture.detectChanges();
    http.expectOne(item => item.url.endsWith('/cleaning/history')).flush({ title: 'history_error', status: 503, detail: 'History unavailable.' }, { status: 503, statusText: 'Unavailable' }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('History unavailable.');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    http.expectOne(item => item.url.endsWith('/cleaning/history')).flush({ items: [] }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No cleaning history returned');
  });
});
