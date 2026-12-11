import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { DatasetsListPage } from './datasets-list-page';

describe('DatasetsListPage', () => {
  afterEach(() => TestBed.resetTestingModule());
  function setup() {
    TestBed.configureTestingModule({ imports: [DatasetsListPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
    const fixture = TestBed.createComponent(DatasetsListPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    return { fixture, http, page: fixture.componentInstance };
  }

  it('renders the empty state with an upload link', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [], totalCount: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No datasets yet');
    expect(fixture.nativeElement.querySelector('a[href="/upload"]')).toBeTruthy();
  });

  it('renders real success rows, status, timestamps and allowed actions', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [{ id: 'a', originalFilename: 'field.csv', status: 'processed', createdAt: '2026-02-01T10:00:00Z', processedAt: '2026-02-01T10:02:00Z' }], totalCount: 1 });
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('field.csv');
    expect(text).toContain('processed');
    expect(text).toContain('Reprocess');
    expect(text).toContain('Delete');
    expect(fixture.nativeElement.querySelector('a[href="/datasets/a"]')).toBeTruthy();
  });

  it('uses API-backed pagination values and prevents moving beyond available pages', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: Array.from({ length: 20 }, (_, index) => ({ id: `d${index}`, originalFilename: `${index}.csv`, status: 'queued', createdAt: '2026-02-01T10:00:00Z', processedAt: null })), totalCount: 21 });
    fixture.detectChanges();
    const next = [...fixture.nativeElement.querySelectorAll('button')].find(button => button.textContent.includes('Next')) as HTMLButtonElement;
    expect(next.disabled).toBe(false);
    fixture.componentInstance.changePage(2);
    http.expectOne('http://solarx.test/api/v2/datasets?page=2&pageSize=20').flush({ items: [{ id: 'd20', originalFilename: '20.csv', status: 'queued', createdAt: '2026-02-01T10:00:00Z', processedAt: null }], totalCount: 21 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Page 2');
    expect([...fixture.nativeElement.querySelectorAll('button')].find(button => button.textContent.includes('Next')).disabled).toBe(true);
  });

  it('shows a real list error and retries the request', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ title: 'server_error', detail: 'List unavailable' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('List unavailable');
    fixture.componentInstance.load();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [], totalCount: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No datasets yet');
  });

  it('confirms delete and refreshes the list after a successful mutation', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [{ id: 'a', originalFilename: 'field.csv', status: 'failed', createdAt: '2026-02-01T10:00:00Z', processedAt: null }], totalCount: 1 });
    fixture.componentInstance.requestDelete(fixture.componentInstance.result()!.items[0]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Confirm delete');
    fixture.componentInstance.confirmMutation();
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush(null, { status: 204, statusText: 'No Content' });
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [], totalCount: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No datasets yet');
  });

  it('uses a modal confirmation with focus trapping, Escape cancellation and focus restoration', async () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [{ id: 'a', originalFilename: 'field.csv', status: 'failed', createdAt: '2026-02-01T10:00:00Z', processedAt: null }], totalCount: 1 });
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.actions button') as HTMLButtonElement;
    trigger.focus(); fixture.componentInstance.requestDelete(fixture.componentInstance.result()!.items[0]); fixture.detectChanges(); await Promise.resolve();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(fixture.nativeElement.querySelector('.table-scroll')?.closest('[inert]')).toBeTruthy();
    expect(dialog.closest('[inert]')).toBeNull();
    const buttons = dialog.querySelectorAll('button');
    expect(document.activeElement).toBe(buttons[0]);
    buttons[0].focus(); const backwards = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }); dialog.dispatchEvent(backwards);
    expect(backwards.defaultPrevented).toBe(true); expect(document.activeElement).toBe(buttons[1]);
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); fixture.detectChanges(); await Promise.resolve();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull(); expect(document.activeElement).toBe(trigger);
  });

  it('reprocesses only an eligible row and refreshes after acceptance', () => {
    const { fixture, http } = setup();
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [{ id: 'a', originalFilename: 'field.csv', status: 'processed', createdAt: '2026-02-01T10:00:00Z', processedAt: '2026-02-01T10:02:00Z' }], totalCount: 1 });
    fixture.componentInstance.requestReprocess(fixture.componentInstance.result()!.items[0]);
    fixture.componentInstance.confirmMutation();
    const req = http.expectOne('http://solarx.test/api/v2/datasets/a/reprocess');
    expect(req.request.body).toEqual({ algorithm: null });
    req.flush({ datasetId: 'a', status: 'processing' }, { status: 202, statusText: 'Accepted' });
    http.expectOne('http://solarx.test/api/v2/datasets?page=1&pageSize=20').flush({ items: [], totalCount: 0 });
  });
});
