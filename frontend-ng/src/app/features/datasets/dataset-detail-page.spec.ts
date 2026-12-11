import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { DatasetDetailPage } from './dataset-detail-page';

const makeDetail = (status: string) => ({ id: 'a', status, progress: .5, originalFilename: 'field.csv', byteSize: 100, createdAt: '2026-02-01T10:00:00Z', counts: { rowsTotal: 7, rowsAccepted: 6, rowsRejected: 1 }, checks: [{ code: 'date', severity: 'warning', message: 'Date check', fixHint: 'Use UTC', affectedRows: 1, sampleRows: [2] }], errorMessage: status === 'failed' ? 'Worker failed' : null });

describe('DatasetDetailPage', () => {
  afterEach(() => { vi.useRealTimers(); TestBed.resetTestingModule(); });
  function setup(status: string) {
    vi.useFakeTimers();
    const router = { navigate: vi.fn(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({ imports: [DatasetDetailPage], providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }, { provide: Router, useValue: router }, { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'a' } } } }] });
    const fixture = TestBed.createComponent(DatasetDetailPage);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    fixture.componentInstance.load('a');
    vi.advanceTimersByTime(1);
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush(makeDetail(status));
    fixture.detectChanges();
    return { fixture, http, page: fixture.componentInstance, router };
  }

  it('renders actual status, counts, checks and safe heterogeneous preview values', () => {
    const { fixture, http } = setup('validated');
    http.expectOne('http://solarx.test/api/v2/datasets/a/preview?rows=20').flush({ columns: ['value'], rows: [[{ nested: true }], [null]] });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('validated');
    expect(fixture.nativeElement.textContent).toContain('7 rows');
    expect(fixture.nativeElement.textContent).toContain('Date check');
    expect(fixture.nativeElement.textContent).toContain('{"nested":true}');
    expect(fixture.nativeElement.querySelector('button.primary').textContent).toContain('Process dataset');
  });

  it('offers no process action for invalid or active server statuses', () => {
    const { fixture } = setup('invalid');
    expect(fixture.nativeElement.textContent).toContain('Dataset did not pass validation');
    expect(fixture.nativeElement.textContent).not.toContain('Process dataset');
  });

  it('requires confirmation before delete and returns to list after 204', async () => {
    const { fixture, http, router } = setup('processed');
    fixture.componentInstance.openDelete();
    fixture.detectChanges();
    await Promise.resolve();
    expect(fixture.nativeElement.textContent).toContain('Keep dataset');
    expect(fixture.nativeElement.querySelector('.heading').closest('[inert]')).toBeTruthy();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog.closest('[inert]')).toBeNull();
    expect(dialog.contains(document.activeElement)).toBe(true);
    (fixture.nativeElement.querySelector('.confirmation .primary') as HTMLButtonElement).click();
    fixture.detectChanges();
    http.expectOne('http://solarx.test/api/v2/datasets/a').flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(fixture.componentInstance.confirmDelete()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/datasets']);
  });
});
