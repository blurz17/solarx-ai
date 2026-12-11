import { ChangeDetectionStrategy, Component, effect, ElementRef, inject, OnInit, signal, viewChild } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { CleaningBand, CleaningRecommendation, CleaningSort } from './cleaning-model';
import { CleaningStore } from './cleaning-store';

@Component({
  selector: 'sc-cleaning-page', standalone: true, imports: [DecimalPipe, PercentPipe, FormsModule, RouterLink, PageHeadingComponent], providers: [CleaningStore], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading title="Cleaning recommendations" subtitle="Review API-ranked panels and record completed cleaning." />
    <div [attr.inert]="selected() ? '' : null"><nav class="links" aria-label="Cleaning pages"><a routerLink="/cleaning" aria-current="page">Recommendations</a><a routerLink="/cleaning/history">Cleaning history</a></nav>
    @if (store.loading() && !store.response()) { <section class="card" role="status">Loading cleaning recommendations…</section> }
    @if (store.error(); as error) { <section class="card notice" role="alert"><p>{{ error.detail || error.code }}</p><button class="secondary" type="button" (click)="store.load()">Try again</button></section> }
    @if (!store.loading() && store.response(); as response) {
      <section class="summary" aria-label="Cleaning recommendation summary" [attr.inert]="selected() ? '' : null">
        <button class="summary-chip" [class.active]="store.band() === 'all'" [attr.aria-pressed]="store.band() === 'all'" (click)="store.setBand('all')">All</button>
        @for (band of bands; track band) { <button type="button" [class]="'summary-chip band-'+band+(store.band() === band ? ' active' : '')" [attr.aria-pressed]="store.band() === band" (click)="store.setBand(band)">{{ band.toUpperCase() }} <strong>{{ response.summary[band] }}</strong></button> }
        <p class="recoverable">Total recoverable <strong>{{ response.summary.totalRecoverableKwh | number:'1.0-2' }} kWh</strong></p>
      </section>
      <section class="controls" [attr.inert]="selected() ? '' : null"><label for="clean-sort">Sort recommendations</label><select id="clean-sort" [ngModel]="store.sort()" (ngModelChange)="changeSort($event)"><option value="priority">Priority</option><option value="soilingRatio">Soiling ratio</option><option value="recoverableKwh">Recoverable kWh</option></select></section>
      @if (!response.items.length) { <section class="card empty"><h2>No recommendations returned</h2><p>If this workspace has no processed dataset, upload and process one to generate recommendations.</p><a class="primary" routerLink="/upload">Upload dataset</a></section> }
      @else if (!store.items().length) { <section class="card" role="status"><p>No recommendations match the selected band.</p><button class="text-button" type="button" (click)="store.setBand('all')">Show all recommendations</button></section> }
      @else {
      <section class="card table-wrap" aria-label="Ranked cleaning recommendations" [attr.inert]="selected() ? '' : null"><table><caption>Ranked recommendations</caption><thead><tr><th scope="col">Band</th><th scope="col">Panel / inverter / plant</th><th scope="col">Soiling</th><th scope="col">Loss</th><th scope="col">Trend</th><th scope="col">Priority</th><th scope="col">Reason</th><th scope="col">Recoverable</th><th scope="col">Action</th></tr></thead><tbody>
          @for (item of store.items(); track item.panelId) { <tr><td><span [class]="'band-label band-'+item.band.toLowerCase()">{{ item.band.toUpperCase() }}</span></td><td><code>{{ item.panelId }}</code><br />{{ item.inverterKey }}<br />{{ item.plantName }}</td><td>{{ item.soilingRatio | percent:'1.0-2' }}</td><td>{{ item.lossPercent | number:'1.0-2' }}%</td><td><span [attr.aria-label]="trendLabel(item.trend)">{{ trendGlyph(item.trend) }} {{ trendLabel(item.trend) }}</span></td><td><span class="priority" role="img" [attr.aria-label]="'Priority '+item.priority+' out of 100'"><span class="priority-fill" [style.width.%]="priorityWidth(item.priority)"></span></span>{{ item.priority | number:'1.0-1' }}/100</td><td class="reason"><span [title]="item.reason">{{ item.reason }}</span></td><td>{{ item.recoverableKwh | number:'1.0-2' }} kWh</td><td><button class="secondary" type="button" (click)="openAcknowledge(item)" [disabled]="store.saving()">Mark cleaned</button></td></tr> }
        </tbody></table>
        <div class="mobile-cards">@for (item of store.items(); track item.panelId) { <article class="recommendation-card"><div class="card-title"><code>{{ item.panelId }}</code><span [class]="'band-label band-'+item.band.toLowerCase()">{{ item.band.toUpperCase() }}</span></div><p>{{ item.inverterKey }} · {{ item.plantName }}</p><dl><div><dt>Soiling</dt><dd>{{ item.soilingRatio | percent:'1.0-2' }}</dd></div><div><dt>Loss</dt><dd>{{ item.lossPercent | number:'1.0-2' }}%</dd></div><div><dt>Trend</dt><dd>{{ trendLabel(item.trend) }}</dd></div><div><dt>Priority</dt><dd>{{ item.priority | number:'1.0-1' }}/100</dd></div><div><dt>Recoverable</dt><dd>{{ item.recoverableKwh | number:'1.0-2' }} kWh</dd></div></dl><p class="reason-text">{{ item.reason }}</p><button class="secondary" type="button" (click)="openAcknowledge(item)" [disabled]="store.saving()">Mark panel as cleaned</button></article> }</div>
        </section>
       }
     }
    @if (store.success()) { <p class="notice" role="status">Panel marked as cleaned.</p> }</div>
     @if (selected(); as panel) { <div class="backdrop"><section #dialogElement class="dialog card" role="dialog" aria-modal="true" aria-labelledby="dialog-title" tabindex="-1" (keydown)="trapDialogFocus($event)"><h2 id="dialog-title">Mark panel as cleaned</h2><p><code>{{ panel.panelId }}</code> · {{ panel.plantName }}</p><form (submit)="submitAcknowledge($event)"><label for="cleaned-date">Cleaned date</label><input id="cleaned-date" type="date" [value]="cleanedAt()" (input)="cleanedAt.set($any($event.target).value)" name="cleanedAt" required [disabled]="store.saving()" /><label for="cleaning-note">Note (optional)</label><textarea id="cleaning-note" name="note" maxlength="500" [value]="note()" (input)="note.set($any($event.target).value)" [disabled]="store.saving()"></textarea>
      @if (store.acknowledgeError(); as error) { <p class="notice" role="alert">{{ error.detail || error.code }}</p> }
      <div class="actions"><button class="secondary" type="button" (click)="cancelAcknowledge()" [disabled]="store.saving()">Cancel</button><button class="primary" type="submit" [disabled]="store.saving() || !cleanedAt()">{{ store.saving() ? 'Saving…' : 'Confirm cleaning' }}</button></div></form></section></div> }
  `,
  styleUrl: './cleaning-page.scss',
})
export class CleaningPage implements OnInit {
  protected readonly store = inject(CleaningStore);
  protected readonly bands: CleaningBand[] = ['urgent', 'soon', 'monitor', 'ok'];
  protected readonly selected = signal<CleaningRecommendation | null>(null);
  protected readonly cleanedAt = signal(this.today());
  protected readonly note = signal('');
  private readonly dialogElement = viewChild<ElementRef<HTMLElement>>('dialogElement');
  private invoker: HTMLElement | null = null;
  constructor() { effect(() => { if (this.store.success() && this.selected()) { this.selected.set(null); queueMicrotask(() => this.invoker?.focus()); } if (this.selected()) queueMicrotask(() => this.dialogElement()?.nativeElement.querySelector<HTMLElement>('input,button:not(:disabled)')?.focus()); }); }
  ngOnInit(): void { this.store.load(); }
  protected changeSort(value: CleaningSort): void { this.store.setSort(value); }
  openAcknowledge(panel: CleaningRecommendation): void { this.invoker = document.activeElement as HTMLElement; this.selected.set(panel); this.cleanedAt.set(this.today()); this.note.set(''); }
  protected cancelAcknowledge(): void { if (!this.store.saving()) { this.selected.set(null); queueMicrotask(() => this.invoker?.focus()); } }
  protected trapDialogFocus(event: KeyboardEvent): void { if (event.key === 'Escape') { event.preventDefault(); this.cancelAcknowledge(); return; } if (event.key !== 'Tab') return; const root = this.dialogElement()?.nativeElement; const controls = [...(root?.querySelectorAll<HTMLElement>('input:not(:disabled),textarea:not(:disabled),button:not(:disabled)') ?? [])]; if (!controls.length) { event.preventDefault(); return; } if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); } else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0].focus(); } }
  protected submitAcknowledge(event: Event): void { event.preventDefault(); const panel = this.selected(); if (!panel) return; this.store.acknowledge(panel.panelId, { cleanedAt: this.cleanedAt(), ...(this.note() ? { note: this.note() } : {}) }); }
  protected trendLabel(value: number): string { return value > 0 ? 'Increasing' : value < 0 ? 'Decreasing' : 'No change'; }
  protected trendGlyph(value: number): string { return value > 0 ? '↑' : value < 0 ? '↓' : '→'; }
  protected priorityWidth(value: number): number { return Math.min(100, Math.max(0, value)); }
  private today(): string { const now = new Date(); return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`; }
}
