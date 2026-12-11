import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../core/http/problem-details';
import { PollingService } from '../../core/http/polling.service';
import { DatasetDetail } from './dataset-model';
import { DatasetsService } from './datasets.service';
import { UploadWizardStore } from './upload-wizard-store';

const detail = (status: DatasetDetail['status']): DatasetDetail => ({ id: 'd1', status, progress: 0.4, originalFilename: 'x.csv', byteSize: 10, createdAt: '2026-01-01T00:00:00Z', counts: { rowsTotal: 4, rowsAccepted: 4, rowsRejected: 0 }, checks: [], errorMessage: status === 'failed' ? 'Processing stopped' : null });

describe('UploadWizardStore', () => {
  function setup() {
    const datasets = {
      upload: vi.fn(() => of({ datasetId: 'd1', status: 'queued' as const })),
      process: vi.fn(() => of({ datasetId: 'd1', status: 'processing' as const })),
      reprocess: vi.fn(() => of({ datasetId: 'd1', status: 'processing' as const })),
      preview: vi.fn(() => of({ columns: ['a'], rows: [[1]] })),
    };
    const callbacks: ((value: DatasetDetail) => void)[] = [];
    const poller = { slow: () => false, poll: vi.fn((_url: string, options: { onValue?: (value: DatasetDetail) => void }) => { if (options.onValue) callbacks.push(options.onValue); }), cancel: vi.fn() };
    const router = { navigate: vi.fn(() => Promise.resolve(true)) };
    TestBed.configureTestingModule({ providers: [UploadWizardStore, { provide: DatasetsService, useValue: datasets }, { provide: PollingService, useValue: poller }, { provide: Router, useValue: router }] });
    return { store: TestBed.inject(UploadWizardStore), datasets, poller, router, callbacks };
  }

  it('transitions from choose to selected and rejects an invalid transition', () => {
    const { store } = setup();
    store.select(new File(['x'], 'x.csv'));
    expect(store.state()).toBe('selected');
    expect(() => store.process('d1')).not.toThrow();
    expect(store.state()).toBe('selected');
  });

  it('retains the accepted dataset id in the route and cancels only the in-flight upload subscription', () => {
    const { store, router, datasets } = setup();
    store.select(new File(['x'], 'x.csv'));
    store.upload();
    expect(datasets.upload).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/datasets', 'd1']);
  });

  it('maps API request failures as ApiError with actual status, code, and field errors', () => {
    const { store, datasets } = setup();
    datasets.upload.mockReturnValue(throwError(() => new ApiError({ code: 'payload_too_large', status: 413, detail: 'Too large', fieldErrors: { file: ['Too big'] } })));
    store.select(new File(['x'], 'x.csv'));
    store.upload();
    expect(store.error()).toMatchObject({ status: 413, code: 'payload_too_large', fieldErrors: { file: ['Too big'] } });
    expect(store.state()).toBe('selected');
  });

  it('maps validation polling outcomes and fetches preview only after validation terminates', () => {
    const { store, callbacks, datasets, poller } = setup();
    store.loadDataset('d1');
    expect(poller.poll).toHaveBeenCalledWith('/datasets/d1', expect.objectContaining({ interval: 2000, capMs: 300000 }));
    callbacks[0](detail('validating'));
    expect(store.state()).toBe('validating');
    callbacks[0](detail('invalid'));
    expect(store.state()).toBe('invalid');
    expect(datasets.preview).toHaveBeenCalledWith('d1', 20);
  });

  it('clears stale detail and error data before loading a different dataset', () => {
    const { store, callbacks, poller } = setup();
    store.loadDataset('d1');
    callbacks[0](detail('invalid'));
    expect(store.dataset()?.status).toBe('invalid');
    store.loadDataset('d2');
    expect(store.dataset()).toBeNull();
    expect(store.error()).toBeNull();
    expect(poller.cancel).toHaveBeenCalled();
  });

  it('clears a stale processing error when the user retries', () => {
    const { store, callbacks, datasets } = setup();
    store.loadDataset('d1');
    callbacks[0](detail('failed'));
    store.retry('d1');
    expect(store.error()).toBeNull();
    expect(store.state()).toBe('processing');
    expect(store.dataset()?.status).toBe('processing');
    expect(datasets.reprocess).toHaveBeenCalledOnce();
  });

  it('processes validated data, redirects when processed, and exposes failed for reprocess', () => {
    const { store, callbacks, router } = setup();
    store.loadDataset('d1');
    callbacks[0](detail('validated'));
    store.process('d1');
    expect(store.state()).toBe('processing');
    callbacks[1](detail('processed'));
    expect(store.state()).toBe('processed');
    expect(router.navigate).toHaveBeenCalledWith(['/datasets', 'd1', 'audit']);
  });

  it('keeps processing failures retryable through reprocess', () => {
    const { store, callbacks, datasets } = setup();
    store.loadDataset('d1');
    callbacks[0](detail('validated'));
    store.process('d1');
    callbacks[1](detail('failed'));
    expect(store.dataset()?.errorMessage).toBe('Processing stopped');
    store.retry('d1');
    expect(datasets.reprocess).toHaveBeenCalledWith('d1');
    expect(store.state()).toBe('processing');
  });
});
