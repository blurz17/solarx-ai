import { ChangeDetectionStrategy, Component, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { DatasetList, DatasetListItem, DatasetProcessResult } from './dataset-model';
import { DatasetsService } from './datasets.service';

@Component({
  selector: 'sc-datasets-list-page',
  standalone: true,
  imports: [RouterLink, PageHeadingComponent],
  template: `
    <sc-page-heading
      eyebrow="Data & Models"
      title="Your Datasets"
      subtitle="Manage uploaded CSV telemetry files, review validation outcomes, and open fleet audits."
    >
      <a class="sx-btn sx-btn-primary" routerLink="/upload">Upload Dataset</a>
    </sc-page-heading>

    @if (loading()) {
      <section class="card loading-state" role="status">Loading datasets…</section>
    }

    @if (error(); as issue) {
      <section class="card error-card" role="alert">
        <div>
          <strong>Could not load datasets</strong>
          <p>{{ issue.detail || issue.code }}</p>
        </div>
        <button class="sx-btn sx-btn-secondary" type="button" (click)="load()">Try Again</button>
      </section>
    }

    @if (!loading() && !error() && result(); as data) {
      @if (!data.items.length) {
        <section class="card empty-card">
          <div class="empty-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M3 5v14a9 3 0 0 0 18 0V5" />
              <path d="M3 12a9 3 0 0 0 18 0" />
            </svg>
          </div>
          <h2>No datasets uploaded yet</h2>
          <p>Upload a solar plant telemetry CSV to validate columns, run ML expected-power predictions, and generate fleet loss audits.</p>
          <a class="sx-btn sx-btn-primary" routerLink="/upload">Upload First Dataset</a>
        </section>
      } @else {
        <section class="card" [attr.inert]="confirming() ? '' : null">
          <div class="table-header">
            <h2>Uploaded Files</h2>
            <span class="count-pill">{{ data.totalCount }} total</span>
          </div>
          <div class="table-scroll">
            <table>
              <caption class="sr-only">Uploaded datasets</caption>
              <thead>
                <tr>
                  <th scope="col">Filename</th>
                  <th scope="col">Status</th>
                  <th scope="col">Created</th>
                  <th scope="col">Processed</th>
                  <th scope="col" class="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (item of data.items; track item.id) {
                  <tr>
                    <td>
                      <a class="file-link" [routerLink]="['/datasets', item.id]">{{ item.originalFilename }}</a>
                    </td>
                    <td>
                      <span class="status-pill" [attr.data-tone]="statusTone(item.status)">{{ item.status }}</span>
                    </td>
                    <td class="date-cell">{{ formatDate(item.createdAt) }}</td>
                    <td class="date-cell">{{ item.processedAt ? formatDate(item.processedAt) : '—' }}</td>
                    <td class="actions">
                      <a class="sx-btn sx-btn-secondary btn-sm" [routerLink]="['/datasets', item.id]">Details</a>
                      @if (item.status === 'processed') {
                        <a class="sx-btn sx-btn-dark btn-sm" [routerLink]="['/datasets', item.id, 'audit']">Fleet Audit</a>
                      }
                      @if (canReprocess(item)) {
                        <button type="button" class="sx-btn sx-btn-secondary btn-sm" (click)="requestReprocess(item)">Reprocess</button>
                      }
                      <button type="button" class="sx-btn sx-btn-danger btn-sm" (click)="requestDelete(item)">Delete</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <nav class="pagination" aria-label="Dataset list pages">
            <button class="sx-btn sx-btn-secondary btn-sm" type="button" [disabled]="page() <= 1 || loading()" (click)="changePage(page() - 1)">← Previous</button>
            <span class="page-label">Page {{ page() }}</span>
            <button class="sx-btn sx-btn-secondary btn-sm" type="button" [disabled]="page() * pageSize >= data.totalCount || loading()" (click)="changePage(page() + 1)">Next →</button>
          </nav>
        </section>
      }

      @if (confirming(); as item) {
        <div class="backdrop">
          <section
            #confirmDialog
            class="confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            tabindex="-1"
            (keydown)="trapConfirmFocus($event)"
          >
            <h2 id="confirm-title">{{ mutation() === 'delete' ? 'Delete dataset?' : 'Reprocess dataset?' }}</h2>
            <p>
              {{ mutation() === 'delete' ? 'Permanently remove' : 'Re-run ML inference and loss diagnostics on' }}
              <strong>{{ item.originalFilename }}</strong>?
            </p>
            <div class="modal-actions">
              <button class="sx-btn sx-btn-secondary" type="button" [disabled]="mutating()" (click)="cancelMutation()">Cancel</button>
              <button
                class="sx-btn"
                [class.sx-btn-danger-solid]="mutation() === 'delete'"
                [class.sx-btn-primary]="mutation() !== 'delete'"
                type="button"
                [disabled]="mutating()"
                (click)="confirmMutation()"
              >{{ mutating() ? 'Working…' : (mutation() === 'delete' ? 'Delete Dataset' : 'Confirm Reprocess') }}</button>
            </div>
          </section>
        </div>
      }
    }

    @if (mutationError(); as issue) {
      <p class="alert-error" role="alert">{{ issue.detail || issue.code }}</p>
    }
  `,
  styles: [`
    :host{display:grid;min-width:0;gap:22px;color:var(--sc-text-primary)}
    .card{background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;padding:24px;box-shadow:var(--sx-shadow-card);min-width:0}
    .loading-state{color:#475569;font-weight:500}
    .error-card{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:#FEF2F2;border-color:#FECACA;color:#B91C1C}
    .error-card p{margin:4px 0 0;font-size:13.5px}
    .empty-card{display:grid;justify-items:center;text-align:center;gap:10px;padding:44px 24px}
    .empty-icon{width:56px;height:56px;border-radius:16px;display:grid;place-items:center;background:linear-gradient(135deg,#FEF3C7,#FFEDD5);color:#D97706}
    .empty-card h2{margin:6px 0 0;font-size:20px;color:#0F172A}
    .empty-card p{margin:0 0 8px;max-width:440px;color:#475569;font-size:14px}
    .table-header{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
    .table-header h2{margin:0;font-size:18px;font-weight:700;color:#0F172A}
    .count-pill{padding:4px 10px;border-radius:999px;background:#F1F5F9;color:#334155;font-size:12px;font-weight:700}
    .table-scroll{overflow-x:auto;overscroll-behavior-x:contain;max-width:100%}
    table{border-collapse:collapse;width:100%;font-size:13.5px;text-align:left}
    th,td{padding:12px 12px;border-bottom:1px solid #F1F5F9;vertical-align:middle}
    th{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748B;background:#F8FAFC}
    tbody tr:hover{background:#F8FAFC}
    .file-link{color:#0F172A;font-weight:600;text-decoration:none;font-family:var(--sx-font-mono);font-size:13px}
    .file-link:hover{color:#D97706;text-decoration:underline}
    .date-cell{color:#475569;font-size:13px;white-space:nowrap}
    .status-pill{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;text-transform:capitalize;white-space:nowrap}
    .status-pill[data-tone="emerald"]{background:#ECFDF5;color:#047857;border:1px solid #A7F3D0}
    .status-pill[data-tone="amber"]{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}
    .status-pill[data-tone="sky"]{background:#F0F9FF;color:#0369A1;border:1px solid #BAE6FD}
    .status-pill[data-tone="rose"]{background:#FEF2F2;color:#B91C1C;border:1px solid #FECACA}
    .col-actions{text-align:right}
    .actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;white-space:nowrap}
    .btn-sm{min-height:34px;padding:0 12px;font-size:12.5px}
    .pagination{display:flex;align-items:center;justify-content:center;gap:14px;margin-top:20px;padding-top:16px;border-top:1px solid #F1F5F9}
    .page-label{font-size:13px;font-weight:600;color:#475569}
    .alert-error{margin:0;padding:12px 14px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:13.5px}
    .backdrop{position:fixed;z-index:40;inset:0;display:grid;place-items:center;padding:20px;background:rgba(15,23,42,.52);backdrop-filter:blur(3px)}
    .confirm{width:min(100%,460px);padding:24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:0 24px 48px rgba(15,23,42,.22)}
    .confirm h2{margin:0 0 8px;font-size:20px;color:#0F172A}
    .confirm p{margin:0 0 20px;color:#475569;font-size:14px;line-height:1.55}
    .modal-actions{display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}
    @media(max-width:767px){.card{padding:16px}}
  `],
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
    this.datasets.list(this.page(), this.pageSize).subscribe({
      next: value => { this.result.set(value); this.loading.set(false); },
      error: err => { this.error.set(err instanceof ApiError ? err : parseProblemDetails(err)); this.loading.set(false); },
    });
  }
  changePage(page: number): void { this.page.set(page); this.load(); }
  formatDate(value: string): string {
    const time = Date.parse(value);
    return Number.isNaN(time) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(time);
  }
  statusTone(status: string): 'emerald' | 'amber' | 'sky' | 'rose' {
    if (status === 'processed') return 'emerald';
    if (status === 'validated') return 'amber';
    if (status === 'failed' || status === 'invalid') return 'rose';
    return 'sky';
  }
  canReprocess(item: DatasetListItem): boolean { return item.status === 'failed' || item.status === 'processed'; }
  requestDelete(item: DatasetListItem): void {
    this.invoker = document.activeElement as HTMLElement;
    this.confirming.set(item);
    this.mutation.set('delete');
    this.mutationError.set(null);
    queueMicrotask(() => this.confirmDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus());
  }
  requestReprocess(item: DatasetListItem): void {
    this.invoker = document.activeElement as HTMLElement;
    this.confirming.set(item);
    this.mutation.set('reprocess');
    this.mutationError.set(null);
    queueMicrotask(() => this.confirmDialog()?.nativeElement.querySelector<HTMLElement>('button:not(:disabled)')?.focus());
  }
  cancelMutation(): void {
    if (this.mutating()) return;
    this.confirming.set(null);
    queueMicrotask(() => this.invoker?.focus());
  }
  trapConfirmFocus(event: KeyboardEvent): void {
    if (event.key === 'Escape') { event.preventDefault(); this.cancelMutation(); return; }
    if (event.key !== 'Tab') return;
    const root = this.confirmDialog()?.nativeElement;
    const controls = [...(root?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])];
    if (!controls.length) { event.preventDefault(); return; }
    if (!root?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? controls.at(-1) : controls[0])?.focus(); }
    else if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
    else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); }
  }
  confirmMutation(): void {
    const item = this.confirming();
    if (!item || this.mutating()) return;
    this.mutating.set(true);
    const operation: Observable<void | DatasetProcessResult> = this.mutation() === 'delete'
      ? this.datasets.delete(item.id)
      : this.datasets.reprocess(item.id);
    operation.subscribe({
      next: () => { this.mutating.set(false); this.confirming.set(null); queueMicrotask(() => this.invoker?.focus()); this.load(); },
      error: (err: unknown) => { this.mutating.set(false); this.mutationError.set(err instanceof ApiError ? err : parseProblemDetails(err)); },
    });
  }
}
