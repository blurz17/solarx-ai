import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PercentPipe } from '@angular/common';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { CleaningStore } from './cleaning-store';

@Component({
  selector: 'sc-cleaning-history-page', standalone: true, imports: [FormsModule, RouterLink, PercentPipe, PageHeadingComponent], providers: [CleaningStore], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Cleaning history" subtitle="Recorded panel cleaning events returned by the API." />
    <nav class="links" aria-label="Cleaning pages"><a routerLink="/cleaning">Recommendations</a><a routerLink="/cleaning/history" aria-current="page">Cleaning history</a></nav>
    @if (store.historyLoading() && !store.historyResponse()) { <section class="card" role="status">Loading cleaning history…</section> }
    <form class="filter" (submit)="apply($event)"><label for="panel-filter">Panel ID filter</label><input id="panel-filter" name="panelId" [ngModel]="store.historyPanelId()" (ngModelChange)="store.setHistoryPanelId($event)" /><button class="primary" type="submit">Apply filter</button><button class="secondary" type="button" (click)="clear()">Clear</button></form>
    @if (store.historyLoading() && !store.historyResponse()) { <section class="card" role="status">Loading cleaning history…</section> }
    @if (store.historyError(); as error) { <section class="card notice" role="alert"><p>{{ error.detail || error.code }}</p><button class="secondary" type="button" (click)="store.loadHistory()">Try again</button></section> }
    @if (!store.historyLoading() && store.historyResponse(); as response) {
      @if (!response.items.length) { <section class="card"><h2>No cleaning history returned</h2><p>No records were returned for this filter.</p></section> }
      @else { <section class="card table-scroll"><table><caption>Cleaning history records</caption><thead><tr><th scope="col">Panel ID</th><th scope="col">Cleaned date</th><th scope="col">Note</th><th scope="col">User</th><th scope="col">Soiling ratio before</th></tr></thead><tbody>@for (item of response.items; track $index) { <tr><td><code>{{ item.panelId }}</code></td><td>{{ item.cleanedAt }}</td><td>{{ item.note ?? '—' }}</td><td>{{ item.by ?? '—' }}</td><td>{{ item.soilingRatioBefore === null ? '—' : (item.soilingRatioBefore | percent:'1.0-2') }}</td></tr> }</tbody></table></section> }
    }
  `,
  styles: [`:host{display:block;min-width:0;color:var(--sc-text-primary)}.links{display:flex;gap:18px;margin:18px 0}.links a{color:var(--sc-green-700);font-weight:500}.links a[aria-current=page]{color:var(--sc-green-900);text-decoration-thickness:2px}.filter{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:18px 0}.filter label{font-size:13px;font-weight:500}.filter input{box-sizing:border-box;min-width:220px;min-height:40px;padding:8px;border:1px solid var(--sc-input-border);border-radius:8px;color:var(--sc-text-primary)}.card{min-width:0;padding:20px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px;margin:14px 0}.card p{color:var(--sc-text-secondary)}.table-scroll{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}table{width:100%;border-collapse:collapse;text-align:left;font-size:13px}caption{text-align:left;font-weight:600;padding:0 0 12px}th,td{padding:11px;border-bottom:1px solid var(--sc-input-border);vertical-align:top}code{font-family:ui-monospace,monospace}.primary,.secondary{min-height:44px;padding:8px 12px;border:1px solid var(--sc-green-900);border-radius:8px;cursor:pointer;font:600 12px Inter,sans-serif}.primary{background:var(--sc-green-900);color:white}.secondary{background:var(--sc-bg-surface);color:var(--sc-green-900)}.notice{background:var(--sc-nav-active);color:var(--sc-green-900)}@media(max-width:767px){.card{padding:14px}.filter{align-items:stretch;flex-direction:column}.filter input{width:100%}}`],
})
export class CleaningHistoryPage implements OnInit {
  readonly store = inject(CleaningStore);
  ngOnInit(): void { this.store.loadHistory(); }
  protected apply(event: Event): void { event.preventDefault(); this.store.loadHistory(); }
  protected clear(): void { this.store.setHistoryPanelId(''); this.store.loadHistory(); }
}
