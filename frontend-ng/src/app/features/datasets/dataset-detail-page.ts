import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PollingService } from '../../core/http/polling.service';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { UploadWizardStore } from './upload-wizard-store';

@Component({
  selector: 'sc-dataset-detail-page',
  standalone: true,
  imports: [RouterLink, CommonModule, PageHeadingComponent],
  providers: [PollingService, UploadWizardStore],
  template: `
    @if (store.dataset(); as dataset) {
      <div class="page-stack" [attr.inert]="confirmDelete() ? '' : null">
        <sc-page-heading
          eyebrow="Dataset Details"
          [title]="dataset.originalFilename"
          subtitle="Review validation checks, row preview, and run ML processing or fleet loss auditing."
        >
          <a class="sx-btn sx-btn-secondary" routerLink="/datasets">← All Datasets</a>
          @if (dataset.status === 'processed') {
            <a class="sx-btn sx-btn-primary" [routerLink]="['/datasets', dataset.id, 'audit']">Open Fleet Audit</a>
          }
        </sc-page-heading>

        <section class="summary-strip" aria-label="Dataset counts">
          <article class="stat-tile" data-tone="amber">
            <span>Status</span>
            <strong class="status-text" [attr.data-tone]="statusTone(dataset.status)">{{ dataset.status }}</strong>
          </article>
          <article class="stat-tile" data-tone="sky">
            <span>Total Rows</span>
            <strong>{{ dataset.counts.rowsTotal | number:'1.0-0' }}</strong>
          </article>
          <article class="stat-tile" data-tone="emerald">
            <span>Accepted Rows</span>
            <strong>{{ dataset.counts.rowsAccepted | number:'1.0-0' }}</strong>
          </article>
          <article class="stat-tile" data-tone="rose">
            <span>Rejected Rows</span>
            <strong>{{ dataset.counts.rowsRejected | number:'1.0-0' }}</strong>
          </article>
        </section>

        @if (store.slow()) {
          <div class="alert alert-warn" role="status">This is taking longer than expected. The server may still be working; refresh this page to check again.</div>
        }
        @if (store.error(); as error) {
          <div class="alert alert-error" role="alert">{{ error.detail || error.code }}</div>
        }

        @if (dataset.status === 'queued') {
          <section class="card status-card">
            <h2>Queued for Validation</h2>
            <p>Your CSV file is waiting in the validation queue. This page updates automatically.</p>
          </section>
        }

        @if (dataset.status === 'validating' || dataset.status === 'processing') {
          <section class="card status-card">
            <h2>{{ dataset.status === 'validating' ? 'Validating Dataset…' : 'Processing ML Predictions & Loss Audit…' }}</h2>
            <div class="progress-row">
              <progress max="1" [value]="dataset.progress" [attr.aria-label]="'Dataset ' + dataset.status + ' progress'"></progress>
              <span class="progress-pct">{{ (dataset.progress * 100) | number:'1.0-0' }}%</span>
            </div>
          </section>
        }

        @if (dataset.status === 'validated') {
          <section class="card action-banner banner-emerald">
            <div>
              <h2>Validation Passed</h2>
              <p>All required columns passed schema checks. Run processing to compute ML expected AC power and fleet loss results.</p>
            </div>
            <button class="sx-btn sx-btn-primary" type="button" (click)="store.process(dataset.id)">Process Dataset</button>
          </section>
        }

        @if (dataset.status === 'invalid') {
          <section class="card action-banner banner-rose">
            <div>
              <h2>Dataset Did Not Pass Validation</h2>
              <p>Review the data checks below to fix the CSV schema or value ranges, then upload an updated file.</p>
            </div>
            <a class="sx-btn sx-btn-primary" routerLink="/upload">Upload Revised CSV</a>
          </section>
        }

        @if (dataset.status === 'failed') {
          <section class="card action-banner banner-rose">
            <div>
              <h2>Processing Failed</h2>
              <p role="alert">{{ dataset.errorMessage || 'The server did not provide an error message.' }}</p>
            </div>
            <button class="sx-btn sx-btn-primary" type="button" (click)="store.retry(dataset.id)">Retry Processing</button>
          </section>
        }

        @if (dataset.status === 'processed') {
          <section class="card action-banner banner-emerald">
            <div>
              <h2>Dataset Processed Successfully</h2>
              <p>Expected AC power predictions and inverter loss diagnostics are ready for inspection.</p>
            </div>
            <div class="banner-buttons">
              <a class="sx-btn sx-btn-primary" [routerLink]="['/datasets', dataset.id, 'audit']">View Fleet Audit</a>
              <button class="sx-btn sx-btn-secondary" type="button" (click)="store.retry(dataset.id)">Reprocess</button>
            </div>
          </section>
        }

        @if (dataset.checks.length) {
          <section class="card">
            <h2>Data Quality Checks</h2>
            <div class="table-scroll">
              <table>
                <caption class="sr-only">Validation checks returned by the server</caption>
                <thead>
                  <tr>
                    <th scope="col">Code</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Message</th>
                    <th scope="col">Fix Hint</th>
                    <th scope="col">Affected Rows</th>
                  </tr>
                </thead>
                <tbody>
                  @for (check of dataset.checks; track check.code) {
                    <tr>
                      <td class="mono">{{ check.code }}</td>
                      <td>
                        <span
                          class="severity"
                          [class.error-severity]="check.severity === 'error'"
                          [class.warning-severity]="check.severity === 'warning'"
                          [class.defaulted-severity]="check.severity === 'defaulted'"
                        >{{ check.severity }}</span>
                      </td>
                      <td>{{ check.message }}</td>
                      <td class="muted">{{ check.fixHint || '—' }}</td>
                      <td class="mono">{{ check.affectedRows | number:'1.0-0' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        @if (store.preview(); as preview) {
          <section class="card">
            <h2>Data Preview (First 20 Rows)</h2>
            <p class="help">Showing raw column values as received by the server.</p>
            <div class="table-scroll">
              <table>
                <caption class="sr-only">Dataset preview, up to 20 rows</caption>
                <thead>
                  <tr>
                    @for (column of preview.columns; track $index) {
                      <th scope="col">{{ column }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (row of preview.rows; track $index) {
                    <tr>
                      @for (value of row; track $index) {
                        <td class="mono">{{ displayValue(value) }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        <section class="card danger-zone">
          <div>
            <h3>Danger Zone</h3>
            <p>Deleting this dataset permanently removes it and its associated uploaded readings from your workspace.</p>
          </div>
          @if (!confirmDelete()) {
            <button #deleteTrigger class="sx-btn sx-btn-danger" type="button" (click)="openDelete()">Delete Dataset</button>
          }
        </section>
      </div>

      @if (confirmDelete()) {
        <div class="backdrop">
          <section
            #deleteDialog
            class="confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-title"
            tabindex="-1"
            (keydown)="trapDeleteFocus($event)"
          >
            <h2 id="delete-title">Delete dataset?</h2>
            <p>Delete <strong>{{ dataset.originalFilename }}</strong>? This removes the dataset from your workspace permanently.</p>
            <div class="modal-actions">
              <button class="sx-btn sx-btn-secondary" type="button" [disabled]="store.deleting()" (click)="closeDelete()">Keep Dataset</button>
              <button class="sx-btn sx-btn-danger-solid" type="button" [disabled]="store.deleting()" (click)="confirmDatasetDelete(dataset.id)">{{ store.deleting() ? 'Deleting…' : 'Confirm Delete' }}</button>
            </div>
          </section>
        </div>
      }
    } @else {
      <section class="card loading-state">
        <h2>Loading dataset…</h2>
        @if (store.error(); as error) {
          <div class="alert alert-error" role="alert">{{ error.detail || error.code }}</div>
        }
      </section>
    }
  `,
  styles: [`
    :host{display:block;min-width:0;color:var(--sc-text-primary)}
    .page-stack{display:grid;gap:20px;min-width:0}
    .summary-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .stat-tile{background:#FFFFFF;border:1px solid #E2E8F0;border-top:3px solid #94A3B8;border-radius:14px;padding:16px 18px;box-shadow:var(--sx-shadow-sm);display:grid;gap:6px}
    .stat-tile[data-tone="amber"]{border-top-color:#F59E0B}
    .stat-tile[data-tone="sky"]{border-top-color:#0EA5E9}
    .stat-tile[data-tone="emerald"]{border-top-color:#10B981}
    .stat-tile[data-tone="rose"]{border-top-color:#EF4444}
    .stat-tile span{font-size:12px;font-weight:600;color:#64748B;text-transform:uppercase;letter-spacing:.04em}
    .stat-tile strong{font-family:var(--sx-font-display);font-size:24px;font-weight:800;color:#0F172A}
    .status-text{text-transform:capitalize}
    .status-text[data-tone="emerald"]{color:#047857}
    .status-text[data-tone="amber"]{color:#B45309}
    .status-text[data-tone="sky"]{color:#0369A1}
    .status-text[data-tone="rose"]{color:#B91C1C}
    .card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:22px 24px;box-shadow:var(--sx-shadow-card);min-width:0}
    .card h2{margin:0 0 8px;font-size:18px;font-weight:700;color:#0F172A}
    .card p,.help{margin:0;color:#475569;font-size:13.5px;line-height:1.5}
    .help{margin-bottom:14px}
    .action-banner{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap}
    .banner-emerald{background:#ECFDF5;border-color:#A7F3D0}
    .banner-emerald h2{color:#065F46}
    .banner-emerald p{color:#047857}
    .banner-rose{background:#FEF2F2;border-color:#FECACA}
    .banner-rose h2{color:#991B1B}
    .banner-rose p{color:#B91C1C}
    .banner-buttons{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .progress-row{display:flex;align-items:center;gap:14px;margin-top:12px}
    progress{flex:1;height:10px;accent-color:#F59E0B}
    .progress-pct{font-family:var(--sx-font-mono);font-size:14px;font-weight:700;color:#D97706}
    .alert{padding:12px 16px;border-radius:10px;font-size:13.5px;font-weight:500}
    .alert-error{background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C}
    .alert-warn{background:#FFFBEB;border:1px solid #FDE68A;color:#B45309}
    .table-scroll{overflow-x:auto;overscroll-behavior-x:contain;max-width:100%;margin-top:12px}
    table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}
    th,td{padding:10px 12px;border-bottom:1px solid #F1F5F9;vertical-align:top}
    th{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748B;background:#F8FAFC;white-space:nowrap}
    td{overflow-wrap:anywhere}
    .mono{font-family:var(--sx-font-mono);font-size:12.5px}
    .muted{color:#64748B}
    .severity{display:inline-flex;align-items:center;white-space:nowrap;border-radius:999px;padding:3px 10px;font-size:11.5px;font-weight:700;text-transform:capitalize;background:#F1F5F9;color:#334155}
    .error-severity{background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA}
    .warning-severity{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}
    .defaulted-severity{background:#F0F9FF;color:#0369A1;border:1px solid #BAE6FD}
    .danger-zone{display:flex;align-items:center;justify-content:space-between;gap:18px;flex-wrap:wrap;border-color:#FECACA;background:#FFFDFD}
    .danger-zone h3{margin:0 0 4px;font-size:16px;font-weight:700;color:#991B1B}
    .danger-zone p{margin:0;font-size:13px;color:#64748B}
    .backdrop{position:fixed;z-index:40;inset:0;display:grid;place-items:center;padding:20px;background:rgba(15,23,42,.52);backdrop-filter:blur(3px)}
    .confirm{width:min(100%,460px);padding:24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:0 24px 48px rgba(15,23,42,.22)}
    .confirm h2{margin:0 0 8px;font-size:20px;color:#0F172A}
    .confirm p{margin:0 0 20px;color:#475569;font-size:14px;line-height:1.55}
    .modal-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}
    @media(max-width:900px){.summary-strip{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:767px){.card{padding:16px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetDetailPage implements OnInit {
  readonly store = inject(UploadWizardStore);
  readonly confirmDelete = signal(false);
  private readonly deleteDialog = viewChild<ElementRef<HTMLElement>>('deleteDialog');
  private readonly deleteTrigger = viewChild<ElementRef<HTMLElement>>('deleteTrigger');
  private readonly route = inject(ActivatedRoute);

  constructor() { effect(() => { if (this.store.deleted()) this.confirmDelete.set(false); }); }
  ngOnInit(): void { const id = this.route.snapshot.paramMap.get('id'); if (id) this.load(id); }

  statusTone(status: string): 'emerald' | 'amber' | 'sky' | 'rose' {
    if (status === 'processed') return 'emerald';
    if (status === 'validated') return 'amber';
    if (status === 'failed' || status === 'invalid') return 'rose';
    return 'sky';
  }
  openDelete(): void {
    this.confirmDelete.set(true);
    queueMicrotask(() => this.deleteDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus());
  }
  confirmDatasetDelete(id: string): void { this.store.delete(id); }
  closeDelete(): void {
    if (!this.store.deleting()) {
      this.confirmDelete.set(false);
      queueMicrotask(() => this.deleteTrigger()?.nativeElement.focus());
    }
  }
  trapDeleteFocus(event: KeyboardEvent): void {
    if (event.key === 'Escape') { event.preventDefault(); this.closeDelete(); return; }
    if (event.key !== 'Tab') return;
    const controls = [...(this.deleteDialog()?.nativeElement.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
    if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  }
  load(id: string): void { this.store.loadDataset(id); }
  displayValue(value: unknown): string { return value === null || value === undefined ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value); }
}
