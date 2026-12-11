import { ChangeDetectionStrategy, Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { DatasetList, DatasetListItem, DatasetProcessResult } from './dataset-model';
import { DatasetsService } from './datasets.service';

@Component({
  selector: 'sc-datasets-list-page', standalone: true, imports: [RouterLink],
  template: `
    <header class="heading"><p class="eyebrow">DATASETS</p><h1>Your datasets</h1><p>Uploaded files and their processing status.</p></header>
    @if (loading()) { <section class="card" role="status">Loading datasets…</section> }
    @if (error(); as issue) { <section class="card message" role="alert"><p>{{ issue.detail || issue.code }}</p><button class="secondary" type="button" (click)="load()">Try again</button></section> }
    @if (!loading() && !error() && result(); as data) {
      @if (!data.items.length) { <section class="card"><h2>No datasets yet</h2><p>Upload a CSV file to begin validation and processing.</p><a class="primary" routerLink="/upload">Upload dataset</a></section> }
       @else { <section class="card" [attr.inert]="confirming() ? '' : null"><p>{{ data.totalCount }} datasets</p><div class="table-scroll"><table><caption>Uploaded datasets</caption><thead><tr><th scope="col">Filename</th><th scope="col">Status</th><th scope="col">Created</th><th scope="col">Processed</th><th scope="col">Actions</th></tr></thead><tbody>
        @for (item of data.items; track item.id) { <tr><td><a [routerLink]="['/datasets', item.id]">{{ item.originalFilename }}</a></td><td><span class="status">{{ item.status }}</span></td><td>{{ formatDate(item.createdAt) }}</td><td>{{ item.processedAt ? formatDate(item.processedAt) : '—' }}</td><td class="actions"><a [routerLink]="['/datasets', item.id]">Open</a>@if (canReprocess(item)) { <button type="button" class="text-button" (click)="requestReprocess(item)">Reprocess</button> }<button type="button" class="text-button" (click)="requestDelete(item)">Delete</button></td></tr> }
      </tbody></table></div>
      <nav class="pagination" aria-label="Dataset list pages"><button class="secondary" type="button" [disabled]="page() <= 1 || loading()" (click)="changePage(page() - 1)">Previous</button><span>Page {{ page() }}</span><button class="secondary" type="button" [disabled]="page() * pageSize >= data.totalCount || loading()" (click)="changePage(page() + 1)">Next</button></nav>
        </section> }
       @if (confirming(); as item) { <div class="backdrop"><section #confirmDialog class="confirm" role="dialog" aria-modal="true" aria-labelledby="confirm-title" tabindex="-1" (keydown)="trapConfirmFocus($event)"><h2 id="confirm-title">Confirm {{ mutation() }}</h2><p>{{ mutation() === 'delete' ? 'Delete' : 'Reprocess' }} {{ item.originalFilename }}?</p><button class="primary" type="button" [disabled]="mutating()" (click)="confirmMutation()">Confirm {{ mutation() }}</button><button class="secondary" type="button" [disabled]="mutating()" (click)="cancelMutation()">Cancel</button></section></div> }
    }
    @if (mutationError(); as issue) { <p class="message" role="alert">{{ issue.detail || issue.code }}</p> }
  `,
   styles: [`:host{display:grid;min-width:0;gap:20px;color:var(--sc-text-primary)}.heading h1{font-size:30px;margin:4px 0 8px}.heading p:last-child,.card>p{color:var(--sc-text-secondary);font-size:14px}.eyebrow{font-size:11px;color:var(--sc-green-500);font-weight:600;letter-spacing:.04em}.card{background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;padding:24px;min-width:0}.card h2{margin-top:0}.table-scroll{overflow-x:auto;overscroll-behavior-x:contain;max-width:100%}table{border-collapse:collapse;width:100%;font-size:13px;text-align:left}caption{text-align:left;color:var(--sc-text-secondary);padding:4px 0 10px}th,td{padding:10px;border-bottom:1px solid var(--sc-input-border);vertical-align:top}th{font-weight:600}td a,.actions a{color:var(--sc-green-900)}.status{display:inline-block;padding:4px 9px;border-radius:20px;background:var(--sc-nav-active);color:var(--sc-green-900)}.actions{white-space:nowrap}.text-button{min-height:44px;min-width:44px;border:0;background:transparent;color:var(--sc-green-500);font:500 13px Inter,sans-serif;cursor:pointer;margin-left:8px}.primary,.secondary{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;border-radius:8px;padding:10px 14px;font:600 14px Inter,sans-serif;cursor:pointer;margin-right:8px}.primary{background:var(--sc-green-900);color:white;border:1px solid var(--sc-green-900);text-decoration:none}.secondary{background:white;color:var(--sc-green-900);border:1px solid var(--sc-input-border)}.secondary:disabled{opacity:.5;cursor:not-allowed}.pagination{display:flex;align-items:center;justify-content:center;gap:12px;margin-top:16px}.message{padding:12px;background:var(--sc-nav-active);border-radius:8px}.backdrop{position:fixed;z-index:30;inset:0;display:grid;place-items:center;padding:20px;background:rgb(23 63 53 / 35%)}.confirm{width:min(100%,480px);padding:24px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}.confirm button{margin-right:8px}@media(max-width:767px){.card{padding:16px}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatasetsListPage implements OnInit {
  private readonly datasets = inject(DatasetsService);
  readonly result = signal<DatasetList | null>(null);
  readonly loading = signal(false);
  readonly error = signal<ApiError | null>(null);
  readonly mutationError = signal<ApiError | null>(null);
  readonly confirming = signal<DatasetListItem | null>(null);
  readonly mutation = signal<'delete' | 'reprocess'>('delete');
  readonly page = signal(1);
  readonly pageSize = 20;
  readonly mutating = signal(false);
  private readonly confirmDialog = viewChild<ElementRef<HTMLElement>>('confirmDialog');
  private invoker: HTMLElement | null = null;

  ngOnInit(): void { this.load(); }
  load(): void {
    this.loading.set(true); this.error.set(null);
    this.datasets.list(this.page(), this.pageSize).subscribe({ next: value => { this.result.set(value); this.loading.set(false); }, error: err => { this.error.set(err instanceof ApiError ? err : parseProblemDetails(err)); this.loading.set(false); } });
  }
  changePage(page: number): void { this.page.set(page); this.load(); }
  formatDate(value: string): string { const time = Date.parse(value); return Number.isNaN(time) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(time); }
  canReprocess(item: DatasetListItem): boolean { return item.status === 'failed' || item.status === 'processed'; }
  requestDelete(item: DatasetListItem): void { this.invoker = document.activeElement as HTMLElement; this.confirming.set(item); this.mutation.set('delete'); this.mutationError.set(null); queueMicrotask(() => this.confirmDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus()); }
  requestReprocess(item: DatasetListItem): void { this.invoker = document.activeElement as HTMLElement; this.confirming.set(item); this.mutation.set('reprocess'); this.mutationError.set(null); queueMicrotask(() => this.confirmDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus()); }
  cancelMutation(): void { if (this.mutating()) return; this.confirming.set(null); queueMicrotask(() => this.invoker?.focus()); }
  trapConfirmFocus(event: KeyboardEvent): void { if (event.key === 'Escape') { event.preventDefault(); this.cancelMutation(); return; } if (event.key !== 'Tab') return; const root = this.confirmDialog()?.nativeElement; const controls = [...(root?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]; if (!controls.length) { event.preventDefault(); return; } if (!root?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? controls.at(-1) : controls[0])?.focus(); } else if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); } else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); } }
  confirmMutation(): void {
    const item = this.confirming(); if (!item || this.mutating()) return;
    this.mutating.set(true);
    const operation: Observable<void | DatasetProcessResult> = this.mutation() === 'delete' ? this.datasets.delete(item.id) : this.datasets.reprocess(item.id);
    operation.subscribe({ next: () => { this.mutating.set(false); this.confirming.set(null); queueMicrotask(() => this.invoker?.focus()); this.load(); }, error: (err: unknown) => { this.mutating.set(false); this.mutationError.set(err instanceof ApiError ? err : parseProblemDetails(err)); } });
  }
}
