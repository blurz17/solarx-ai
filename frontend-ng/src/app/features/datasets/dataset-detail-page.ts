import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PollingService } from '../../core/http/polling.service';
import { UploadWizardStore } from './upload-wizard-store';

@Component({
  selector: 'sc-dataset-detail-page', standalone: true, imports: [RouterLink, CommonModule],
  providers: [PollingService, UploadWizardStore],
  template: `
    @if (store.dataset(); as dataset) {
      <div [attr.inert]="confirmDelete() ? '' : null">
      <header class="heading"><p class="eyebrow">DATASET</p><h1>{{ dataset.originalFilename }}</h1><p><span class="status-chip">{{ dataset.status }}</span> · {{ dataset.counts.rowsTotal }} rows · {{ dataset.counts.rowsAccepted }} accepted · {{ dataset.counts.rowsRejected }} rejected</p></header>
      @if (store.slow()) { <p class="notice" role="status">This is taking longer than expected. The server may still be working; refresh this page to check again.</p> }
      @if (store.error(); as error) { <p class="notice" role="alert">{{ error.detail || error.code }}</p> }
      @if (dataset.status === 'queued') { <section class="card"><p>Dataset is queued for validation.</p></section> }
      @if (dataset.checks.length) {
        <section class="card"><h2>Data checks</h2><div class="table-scroll"><table><caption>Validation checks returned by the server</caption><thead><tr><th scope="col">Code</th><th scope="col">Severity</th><th scope="col">Message</th><th scope="col">Fix hint</th><th scope="col">Affected rows</th></tr></thead><tbody>
          @for (check of dataset.checks; track check.code) { <tr><td>{{ check.code }}</td><td><span class="severity" [class.error-severity]="check.severity === 'error'" [class.warning-severity]="check.severity === 'warning'" [class.defaulted-severity]="check.severity === 'defaulted'">{{ check.severity }}</span></td><td>{{ check.message }}</td><td>{{ check.fixHint || '—' }}</td><td>{{ check.affectedRows }}</td></tr> }
        </tbody></table></div></section>
      }
      @if (store.preview(); as preview) { <section class="card"><h2>Preview (first 20 rows requested)</h2><p class="help">Values below are shown as returned by the server.</p><div class="table-scroll"><table><caption>Dataset preview, up to 20 rows</caption><thead><tr>@for (column of preview.columns; track $index) { <th scope="col">{{ column }}</th> }</tr></thead><tbody>@for (row of preview.rows; track $index) { <tr>@for (value of row; track $index) { <td>{{ displayValue(value) }}</td> }</tr> }</tbody></table></div></section> }
      @if (dataset.status === 'validated') { <section class="card"><h2>Process dataset</h2><p>Validation passed. Processing will generate dataset predictions and audit results.</p><button class="primary" type="button" (click)="store.process(dataset.id)">Process dataset</button></section> }
      @if (dataset.status === 'invalid') { <section class="card"><h2>Dataset did not pass validation</h2><p>Review the server checks above. Processing is unavailable until validation passes.</p></section> }
      @if (dataset.status === 'processing') { <section class="card"><h2>Processing dataset</h2><progress max="1" [value]="dataset.progress" aria-label="Dataset processing progress"></progress><span>{{ (dataset.progress * 100) | number:'1.0-0' }}%</span></section> }
      @if (dataset.status === 'validating') { <section class="card"><h2>Validating dataset</h2><progress max="1" [value]="dataset.progress" aria-label="Dataset validation progress"></progress><span>{{ (dataset.progress * 100) | number:'1.0-0' }}%</span></section> }
      @if (dataset.status === 'failed') { <section class="card"><h2>Processing failed</h2><p role="alert">{{ dataset.errorMessage || 'The server did not provide an error message.' }}</p><button class="primary" type="button" (click)="store.retry(dataset.id)">Try again</button></section> }
      @if (dataset.status === 'processed') { <section class="card"><button class="secondary" type="button" (click)="store.retry(dataset.id)">Reprocess dataset</button></section> }
      @if (store.error(); as mutationError) { <p class="notice" role="alert">{{ mutationError.detail || mutationError.code }}</p> }
      @if (!confirmDelete()) { <button #deleteTrigger class="secondary" type="button" (click)="openDelete()">Delete dataset</button> }
      @if (dataset.status === 'processed') { <section class="card"><h2>Dataset processed</h2><a [routerLink]="['/datasets', dataset.id, 'audit']">View audit</a></section> }
      </div>
      @if (confirmDelete()) { <div class="backdrop"><section #deleteDialog class="card confirmation" role="dialog" aria-modal="true" aria-labelledby="delete-title" tabindex="-1" (keydown)="trapDeleteFocus($event)"><h2 id="delete-title">Delete dataset</h2><p>Delete {{ dataset.originalFilename }}? This removes the dataset from your list.</p><button class="primary" type="button" [disabled]="store.deleting()" (click)="confirmDatasetDelete(dataset.id)">Confirm delete</button><button class="secondary" type="button" [disabled]="store.deleting()" (click)="closeDelete()">Keep dataset</button></section></div> }
    } @else { <section class="card"><h1>Loading dataset</h1>@if (store.error(); as error) { <p role="alert">{{ error.detail || error.code }}</p> }</section> }
  `,
  styles: [`:host{display:grid;min-width:0;gap:20px;color:var(--sc-text-primary)}.heading h1{font-size:30px;margin:4px 0 8px;overflow-wrap:anywhere}.heading p:last-child,.card>p,.help{color:var(--sc-text-secondary);font-size:14px}.eyebrow{font-size:11px;color:var(--sc-green-500);font-weight:600;letter-spacing:.04em}.status-chip{display:inline-block;padding:4px 9px;border-radius:20px;background:var(--sc-nav-active);color:var(--sc-green-900);font-weight:600}.card{background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;padding:24px;min-width:0}.card h2{font-size:20px;margin:0 0 12px}.table-scroll{overflow-x:auto;overscroll-behavior-x:contain;max-width:100%}table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}caption{text-align:left;color:var(--sc-text-secondary);padding:4px 0 10px}th,td{padding:10px;border-bottom:1px solid var(--sc-input-border);vertical-align:top}th{font-weight:600}td{overflow-wrap:anywhere}.severity{display:inline-block;border-radius:20px;padding:3px 8px;color:white;background:var(--sc-green-900)}.warning-severity{background:var(--sc-green-500)}.defaulted-severity{background:var(--sc-green-300);color:var(--sc-green-900)}progress{accent-color:var(--sc-green-500);width:min(100%,520px);margin:8px 12px 8px 0}.notice{padding:12px;background:var(--sc-nav-active);border-radius:8px}.primary,.secondary{border-radius:8px;padding:12px 16px;font:600 14px Inter,sans-serif;cursor:pointer}.primary{background:var(--sc-green-900);color:white;border:1px solid var(--sc-green-900)}.secondary{background:white;color:var(--sc-green-900);border:1px solid var(--sc-input-border)}.card a{color:var(--sc-green-900)}@media(max-width:767px){.card{padding:16px}}`],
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
  openDelete(): void { this.confirmDelete.set(true); queueMicrotask(() => this.deleteDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus()); }
  confirmDatasetDelete(id: string): void { this.store.delete(id); }
  closeDelete(): void { if (!this.store.deleting()) { this.confirmDelete.set(false); queueMicrotask(() => this.deleteTrigger()?.nativeElement.focus()); } }
  trapDeleteFocus(event: KeyboardEvent): void { if (event.key === 'Escape') { event.preventDefault(); this.closeDelete(); return; } if (event.key !== 'Tab') return; const controls = [...(this.deleteDialog()?.nativeElement.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]; if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); } else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); } }
  load(id: string): void { this.store.loadDataset(id); }
  displayValue(value: unknown): string { return value === null || value === undefined ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value); }
}
