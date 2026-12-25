import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PollingService } from '../../core/http/polling.service';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { UploadWizardStore } from './upload-wizard-store';

@Component({
  selector: 'sc-upload-page',
  standalone: true,
  imports: [RouterLink, PageHeadingComponent],
  providers: [PollingService, UploadWizardStore],
  template: `
    <sc-page-heading
      eyebrow="Data & Models"
      title="Upload Dataset"
      subtitle="Validate your plant telemetry CSV, inspect data quality checks, and generate ML expected-power and loss diagnostics."
    >
      <a class="sx-btn sx-btn-secondary" routerLink="/datasets">View All Datasets</a>
    </sc-page-heading>

    <div class="upload-grid">
      <section class="card" aria-labelledby="upload-title">
        <div class="card-head">
          <h2 id="upload-title">Choose a CSV file</h2>
          <span class="limit-pill">Max 20 MB · .csv</span>
        </div>
        <p class="card-desc">Your dataset is validated against the ML model schema before running predictions and fleet diagnostics.</p>

        <div
          class="dropzone"
          [class.dragging]="dragging()"
          (dragover)="onDragOver($event)"
          (dragleave)="dragging.set(false)"
          (drop)="onDrop($event)"
        >
          <input
            #fileInput
            class="file-input"
            type="file"
            accept=".csv,text/csv"
            aria-label="Choose a CSV file"
            (change)="onChoose($event)"
          />
          <div class="drop-icon" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>
          <p class="drop-title">Drag and drop your CSV telemetry file here</p>
          <p class="drop-sub">or browse from your computer</p>
          <button type="button" class="sx-btn sx-btn-secondary" (click)="fileInput.click()">Browse CSV Files</button>
        </div>

        @if (store.file(); as file) {
          <div class="selected">
            <div class="file-meta">
              <span class="file-tag">CSV</span>
              <div>
                <strong>{{ file.name }}</strong>
                <span>{{ formatSize(file.size) }}</span>
              </div>
            </div>
            <button
              class="sx-btn sx-btn-danger btn-sm"
              type="button"
              [disabled]="store.state() === 'uploading'"
              (click)="store.select(null)"
            >Remove</button>
          </div>
        }

        @if (clientError()) {
          <div class="alert alert-error" role="alert">{{ clientError() }}</div>
        }
        @if (store.error(); as error) {
          <div class="alert alert-error" role="alert">{{ uploadError(error.status, error.detail, error.fieldErrors) }}</div>
        }
        @if (store.state() === 'uploading') {
          <div class="alert alert-info" role="status">
            <span>Uploading file and preparing schema validation…</span>
            <button class="sx-btn sx-btn-secondary btn-sm" type="button" (click)="store.cancelUpload()">Cancel Upload</button>
          </div>
        }

        <div class="footer-actions">
          <button
            class="sx-btn sx-btn-primary"
            type="button"
            [disabled]="!store.file() || store.state() === 'uploading'"
            (click)="submit()"
          >{{ store.state() === 'uploading' ? 'Uploading…' : 'Upload & Validate' }}</button>
          <p class="help">If a schema check fails, you’ll see exact affected rows and fix hints before processing.</p>
        </div>
      </section>

      <aside class="card guide-card" aria-label="Upload guide">
        <h3>How dataset ingestion works</h3>
        <ol class="steps">
          <li>
            <span class="step-num">1</span>
            <div>
              <strong>Schema &amp; Range Validation</strong>
              <p>Checks timestamps, non-negative irradiance, temperature bounds, and missing values.</p>
            </div>
          </li>
          <li>
            <span class="step-num">2</span>
            <div>
              <strong>Expected AC Power Inference</strong>
              <p>Runs your workspace ML model (Gradient Boosting by default) across every daytime row.</p>
            </div>
          </li>
          <li>
            <span class="step-num">3</span>
            <div>
              <strong>Fleet Loss Audit &amp; Dashboard</strong>
              <p>Computes inverter performance ratios, energy gaps, and populates dashboard analytics.</p>
            </div>
          </li>
        </ol>

        <div class="schema-box">
          <h4>Core Columns</h4>
          <div class="col-chips">
            <code>DATE_TIME</code>
            <code>AC_POWER</code>
            <code>IRRADIATION</code>
            <code>AMBIENT_TEMPERATURE</code>
            <code>MODULE_TEMPERATURE</code>
            <code>SOURCE_KEY</code>
          </div>
          <p class="schema-note">Optional weather features (humidity, cloud cover, wind speed, radiation) are used when present or filled safely with defaults.</p>
        </div>
      </aside>
    </div>
  `,
  styles: [`
    :host{display:grid;gap:22px;min-width:0;color:var(--sc-text-primary)}
    .upload-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(280px,1fr);gap:20px;align-items:start}
    .card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:24px;box-shadow:var(--sx-shadow-card);min-width:0}
    .card-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .card h2{margin:0;font-size:20px;font-weight:700;color:#0F172A}
    .card h3{margin:0 0 16px;font-size:17px;font-weight:700;color:#0F172A}
    .card-desc{margin:6px 0 0;color:#475569;font-size:13.5px}
    .limit-pill{padding:4px 10px;border-radius:999px;background:#FFFBEB;border:1px solid #FDE68A;color:#B45309;font-size:11.5px;font-weight:700}
    .dropzone{position:relative;margin:20px 0;padding:36px 20px;border:2px dashed #CBD5E1;border-radius:14px;text-align:center;background:#F8FAFC;transition:border-color .16s ease,background-color .16s ease}
    .dropzone:hover,.dropzone.dragging{background:#FFFBEB;border-color:#F59E0B}
    .drop-icon{width:54px;height:54px;margin:0 auto 12px;border-radius:14px;display:grid;place-items:center;background:linear-gradient(135deg,#FEF3C7,#FFEDD5);color:#D97706}
    .drop-title{margin:0;font-weight:700;font-size:15px;color:#0F172A}
    .drop-sub{margin:4px 0 16px;color:#64748B;font-size:13px}
    .file-input{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
    .selected{display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid #BAE6FD;border-radius:12px;padding:12px 14px;background:#F0F9FF;margin-bottom:14px}
    .file-meta{display:flex;align-items:center;gap:12px;min-width:0}
    .file-tag{padding:4px 8px;border-radius:8px;background:#0284C7;color:#FFFFFF;font-family:var(--sx-font-mono);font-size:11px;font-weight:700;flex-shrink:0}
    .file-meta div{display:grid;gap:2px;min-width:0}
    .file-meta strong{color:#0F172A;font-size:13.5px;overflow-wrap:anywhere}
    .file-meta span{color:#0369A1;font-size:12px;font-family:var(--sx-font-mono)}
    .btn-sm{min-height:36px;padding:0 12px;font-size:12.5px}
    .alert{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;border-radius:10px;font-size:13.5px;font-weight:500;margin:12px 0}
    .alert-error{background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C}
    .alert-info{background:#F0F9FF;border:1px solid #BAE6FD;color:#0369A1}
    .footer-actions{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-top:18px;padding-top:16px;border-top:1px solid #F1F5F9}
    .help{margin:0;font-size:12.5px;color:#64748B;max-width:400px}
    .steps{margin:0;padding:0;list-style:none;display:grid;gap:14px}
    .steps li{display:grid;grid-template-columns:28px 1fr;gap:12px;align-items:start}
    .step-num{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#0F172A;color:#F59E0B;font-family:var(--sx-font-display);font-weight:700;font-size:13px}
    .steps strong{display:block;font-size:13.5px;color:#0F172A;margin-bottom:2px}
    .steps p{margin:0;font-size:12.5px;color:#475569;line-height:1.5}
    .schema-box{margin-top:20px;padding-top:16px;border-top:1px solid #E2E8F0}
    .schema-box h4{margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#64748B}
    .col-chips{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
    .col-chips code{padding:4px 8px;border-radius:6px;background:#F1F5F9;border:1px solid #E2E8F0;color:#0F172A;font-family:var(--sx-font-mono);font-size:11.5px;font-weight:600}
    .schema-note{margin:0;font-size:12px;color:#64748B;line-height:1.5}
    @media(max-width:960px){.upload-grid{grid-template-columns:1fr}}
    @media(max-width:767px){.card{padding:18px}.selected{flex-direction:column;align-items:flex-start}}
  `],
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
