import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PollingService } from '../../core/http/polling.service';
import { UploadWizardStore } from './upload-wizard-store';

@Component({
  selector: 'sc-upload-page',
  standalone: true,
  providers: [PollingService, UploadWizardStore],
  template: `
    <header class="heading"><p class="eyebrow">DATASETS</p><h1>Upload dataset</h1><p>Validate your CSV, review data checks, then process the dataset.</p></header>
    <section class="card" aria-labelledby="upload-title">
      <h2 id="upload-title">Choose a dataset file</h2>
      <p>Required columns and value rules must match the actual dataset and ML model.</p>
      <div class="dropzone" [class.dragging]="dragging()" (dragover)="onDragOver($event)" (dragleave)="dragging.set(false)" (drop)="onDrop($event)">
        <input #fileInput class="file-input" type="file" accept=".csv,text/csv" aria-label="Choose a CSV file" (change)="onChoose($event)" />
        <p>Drop a CSV file here, or</p><button type="button" class="secondary" (click)="fileInput.click()">Browse files</button>
      </div>
      @if (store.file(); as file) {
        <div class="selected"><div><strong>{{ file.name }}</strong><span>{{ formatSize(file.size) }}</span></div><button class="text-button" type="button" [disabled]="store.state() === 'uploading'" (click)="store.select(null)">Remove file</button></div>
      }
      @if (clientError()) { <p class="message" role="alert">{{ clientError() }}</p> }
      @if (store.error(); as error) { <p class="message" role="alert">{{ uploadError(error.status, error.detail, error.fieldErrors) }}</p> }
      @if (store.state() === 'uploading') { <p class="message" role="status">Uploading file… Progress is not available for this request.</p><button class="secondary" type="button" (click)="store.cancelUpload()">Cancel upload</button> }
      <p class="help">Demo limit: 20 MB per file. CSV files only.</p>
      <p class="help">If a check fails, you’ll see what went wrong and how to fix it. Results are generated only after the dataset passes validation.</p>
      <button class="primary" type="button" [disabled]="!store.file() || store.state() === 'uploading'" (click)="submit()">Upload and validate</button>
    </section>`,
  styles: [`:host{display:block;min-width:0;color:var(--sc-text-primary)}.heading{margin-bottom:24px}.heading h1{font-size:30px;margin:4px 0 8px}.heading p:last-child,.card>p{color:var(--sc-text-secondary);font-size:14px}.eyebrow{font-size:11px;color:var(--sc-green-500);font-weight:600;letter-spacing:.04em}.card{box-sizing:border-box;width:100%;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;padding:24px;max-width:760px}.card h2{font-size:20px;margin:0 0 8px}.dropzone{position:relative;box-sizing:border-box;width:100%;margin:20px 0;padding:32px 16px;border:1px dashed var(--sc-green-300);border-radius:8px;text-align:center;background:var(--sc-bg-app)}.dropzone.dragging{background:var(--sc-nav-active);border-color:var(--sc-green-500)}.file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}button{font:600 14px Inter,sans-serif;cursor:pointer;border-radius:8px;padding:10px 16px}.primary{background:var(--sc-green-900);color:white;border:1px solid var(--sc-green-900);margin-top:16px}.secondary{background:white;color:var(--sc-green-900);border:1px solid var(--sc-input-border)}.text-button{background:transparent;border:0;color:var(--sc-green-500)}button:disabled{opacity:.55;cursor:not-allowed}.selected{display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid var(--sc-input-border);border-radius:8px;padding:12px}.selected div{display:grid;gap:4px;min-width:0}.selected strong{overflow-wrap:anywhere}.selected span,.help{font-size:12px;color:var(--sc-text-secondary)}.message{padding:10px 12px;border-radius:8px;background:var(--sc-nav-active);color:var(--sc-green-900)}@media(max-width:767px){.card{padding:16px;max-width:none}.selected{align-items:flex-start}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UploadPage {
  readonly store = inject(UploadWizardStore);
  readonly dragging = signal(false);
  readonly clientError = signal<string | null>(null);

  onChoose(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.validate(target.files?.[0] ?? null);
    target.value = '';
  }
  onDragOver(event: DragEvent): void { event.preventDefault(); this.dragging.set(true); }
  onDrop(event: DragEvent): void { event.preventDefault(); this.dragging.set(false); this.validate(event.dataTransfer?.files[0] ?? null); }
  submit(): void { const file = this.store.file(); if (file && this.validate(file)) this.store.upload(); }
  formatSize(size: number): string { return `${(size / 1_048_576).toFixed(2)} MB`; }
  uploadError(status: number, detail: string | null, fields: Record<string, string[]>): string {
    if (status === 413) return 'File is larger than 20 MB.';
    if (status === 415) return 'Only .csv files are supported.';
    if (status === 503) return 'The server is unavailable. Please try again later.';
    if (status === 0) return 'Upload failed. Please try again.';
    return Object.values(fields).flat().join(' ') || detail || 'Upload failed. Please try again.';
  }
  private validate(file: File | null): boolean {
    this.clientError.set(null);
    if (!file) return false;
    if (file.size > 20 * 1024 * 1024) { this.clientError.set('File is larger than 20 MB.'); return false; }
    if (!file.name.toLowerCase().endsWith('.csv')) { this.clientError.set('Only .csv files are supported.'); return false; }
    this.store.select(file);
    return true;
  }
}
