import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { PollingService } from '../../core/http/polling.service';
import { DatasetDetail } from './dataset-model';
import { DatasetsService } from './datasets.service';

export type WizardState = 'choose' | 'selected' | 'uploading' | 'validating' | 'validated' | 'invalid' | 'processing' | 'processed' | 'failed';
const ALLOWED: Record<WizardState, WizardState[]> = {
  choose: ['selected'], selected: ['choose', 'uploading'], uploading: ['choose', 'selected', 'validating'], validating: ['validated', 'invalid', 'failed'],
  validated: ['processing'], invalid: [], processing: ['processed', 'failed'], processed: [], failed: ['processing'],
};

@Injectable()
export class UploadWizardStore {
  private readonly datasets = inject(DatasetsService);
  private readonly poller = inject(PollingService<DatasetDetail>);
  private readonly router = inject(Router);
  private uploadSubscription?: Subscription;
  private previewSubscription?: Subscription;
  private readonly stateValue = signal<WizardState>('choose');
  private readonly fileValue = signal<File | null>(null);
  private readonly datasetValue = signal<DatasetDetail | null>(null);
  private readonly previewValue = signal<{ columns: string[]; rows: unknown[][] } | null>(null);
  private readonly errorValue = signal<ApiError | null>(null);
  private readonly deletingValue = signal(false);
  private readonly deletedValue = signal(false);
  readonly deleting = this.deletingValue.asReadonly();
  readonly deleted = this.deletedValue.asReadonly();
  readonly state = this.stateValue.asReadonly();
  readonly file = this.fileValue.asReadonly();
  readonly dataset = this.datasetValue.asReadonly();
  readonly preview = this.previewValue.asReadonly();
  readonly error = this.errorValue.asReadonly();
  readonly slow = this.poller.slow;

  select(file: File | null): void {
    if (this.state() === 'choose' || this.state() === 'selected') {
      this.fileValue.set(file);
      this.errorValue.set(null);
      this.stateValue.set(file ? 'selected' : 'choose');
    }
  }

  upload(): void {
    const file = this.file();
    if (!file || this.state() !== 'selected') return;
    this.errorValue.set(null);
    this.move('uploading');
    this.uploadSubscription = this.datasets.upload(file).pipe(finalize(() => { this.uploadSubscription = undefined; })).subscribe({
      next: response => {
        this.stateValue.set('validating');
        // Server accepted: retain identity in the URL; cancelling now only cancels client polling.
        void this.router.navigate(['/datasets', response.datasetId]);
      },
      error: error => {
        this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error));
        this.move('selected');
      },
    });
  }

  cancelUpload(): void {
    this.uploadSubscription?.unsubscribe();
    this.uploadSubscription = undefined;
    if (this.state() === 'uploading') this.move('selected');
  }

  loadDataset(id: string): void {
    this.poller.cancel();
    this.previewSubscription?.unsubscribe();
    this.previewValue.set(null);
    this.datasetValue.set(null);
    this.errorValue.set(null);
    this.stateValue.set('validating');
    this.poller.poll(`/datasets/${encodeURIComponent(id)}`, {
      interval: 2000, capMs: 300000,
      isTerminal: detail => ['validated', 'invalid', 'processed', 'failed'].includes(detail.status),
      onValue: detail => {
        this.datasetValue.set(detail);
        const next: WizardState = detail.status === 'validated' ? 'validated' : detail.status === 'invalid' ? 'invalid' : detail.status === 'failed' ? 'failed' : detail.status === 'processed' ? 'processed' : detail.status === 'processing' ? 'processing' : 'validating';
        this.stateValue.set(next);
        if (detail.status === 'validated' || detail.status === 'invalid') {
          this.previewSubscription?.unsubscribe();
          this.previewSubscription = this.datasets.preview(id, 20).subscribe({ next: preview => this.previewValue.set(preview), error: error => this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)) });
        }
      },
      onError: error => this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)),
    });
  }

  process(id: string): void {
    if (this.state() !== 'validated') return;
    this.errorValue.set(null);
    this.datasets.process(id).subscribe({ next: () => this.pollProcessing(id), error: error => this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)) });
  }

  retry(id: string): void {
    if (this.state() !== 'failed' && this.state() !== 'processed') return;
    this.errorValue.set(null);
    this.datasets.reprocess(id).subscribe({ next: () => { this.stateValue.set('processing'); this.pollProcessing(id); }, error: error => this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)) });
  }

  private pollProcessing(id: string): void {
    this.stateValue.set('processing');
    this.datasetValue.update(dataset => dataset ? { ...dataset, status: 'processing', errorMessage: null } : dataset);
    this.poller.poll(`/datasets/${encodeURIComponent(id)}`, {
      interval: 2000, capMs: 300000, isTerminal: detail => ['processed', 'failed'].includes(detail.status),
      onValue: detail => {
        this.datasetValue.set(detail);
        if (detail.status === 'processed') {
          this.stateValue.set('processed');
          void this.router.navigate(['/datasets', id, 'audit']);
        } else if (detail.status === 'failed') {
          this.stateValue.set('failed');
        }
      },
      onError: error => this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)),
    });
  }

  delete(id: string): void {
    this.deletingValue.set(true);
    this.datasets.delete(id).subscribe({
      next: () => { this.deletedValue.set(true); void this.router.navigate(['/datasets']); },
      error: error => { this.deletingValue.set(false); this.errorValue.set(error instanceof ApiError ? error : parseProblemDetails(error)); },
    });
  }

  private move(state: WizardState): void {
    if (!ALLOWED[this.state()].includes(state)) throw new Error(`Invalid upload wizard transition: ${this.state()} -> ${state}`);
    this.stateValue.set(state);
  }
}
