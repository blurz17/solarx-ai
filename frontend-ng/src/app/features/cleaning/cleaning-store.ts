import { computed, inject, Injectable, signal } from '@angular/core';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { AcknowledgeCleaningRequest, CleaningBand, CleaningHistoryResponse, CleaningRecommendations, CleaningSort } from './cleaning-model';
import { CleaningService } from './cleaning.service';

@Injectable({ providedIn: 'root' })
export class CleaningStore {
  private readonly service = inject(CleaningService);
  private readonly responseState = signal<CleaningRecommendations | null>(null);
  private readonly historyState = signal<CleaningHistoryResponse | null>(null);
  private readonly loadingState = signal(true);
  private readonly historyLoadingState = signal(false);
  private readonly savingState = signal(false);
  private readonly errorState = signal<ApiError | null>(null);
  private readonly historyErrorState = signal<ApiError | null>(null);
  private readonly acknowledgeErrorState = signal<ApiError | null>(null);
  private readonly bandState = signal<CleaningBand | 'all'>('all');
  private readonly sortState = signal<CleaningSort>('priority');
  private readonly historyPanelIdState = signal('');
  private readonly successState = signal(false);
  private readonly baseItems = computed(() => this.responseState()?.items ?? []);
  readonly response = this.responseState.asReadonly();
  readonly historyResponse = this.historyState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly historyLoading = this.historyLoadingState.asReadonly();
  readonly saving = this.savingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly historyError = this.historyErrorState.asReadonly();
  readonly acknowledgeError = this.acknowledgeErrorState.asReadonly();
  readonly band = this.bandState.asReadonly();
  readonly sort = this.sortState.asReadonly();
  readonly historyPanelId = this.historyPanelIdState.asReadonly();
  readonly success = this.successState.asReadonly();
  readonly items = computed(() => {
    const indexed = this.baseItems().map((item, index) => ({ item, index }))
      .filter(({ item }) => this.bandState() === 'all' || item.band.toLowerCase() === this.bandState());
    const key = this.sortState();
    indexed.sort((a, b) => (b.item[key] - a.item[key]) || (a.index - b.index));
    return indexed.map(entry => entry.item);
  });

  load(): void {
    this.loadingState.set(true); this.errorState.set(null);
    this.service.recommendations().subscribe({
      next: value => { this.responseState.set(value); this.loadingState.set(false); },
      error: error => { this.errorState.set(this.toApiError(error)); this.loadingState.set(false); },
    });
  }
  setBand(band: CleaningBand | 'all'): void { this.bandState.set(band); }
  setSort(sort: CleaningSort): void { this.sortState.set(sort); }
  setHistoryPanelId(value: string): void { this.historyPanelIdState.set(value); }
  loadHistory(): void {
    this.historyLoadingState.set(true); this.historyErrorState.set(null);
    const panelId = this.historyPanelIdState();
    this.service.history(panelId ? { panelId } : {}).subscribe({
      next: value => { this.historyState.set(value); this.historyLoadingState.set(false); },
      error: error => { this.historyErrorState.set(this.toApiError(error)); this.historyLoadingState.set(false); },
    });
  }
  acknowledge(panelId: string, request: AcknowledgeCleaningRequest): void {
    if (this.savingState()) return;
    const previous = this.responseState();
    if (previous) {
      this.responseState.set({ ...previous, items: previous.items.filter(item => item.panelId !== panelId) });
    }
    this.savingState.set(true); this.acknowledgeErrorState.set(null); this.successState.set(false);
    this.service.acknowledge(panelId, request).subscribe({
      next: () => { this.savingState.set(false); this.successState.set(true); this.load(); },
      error: error => { this.responseState.set(previous); this.acknowledgeErrorState.set(this.toApiError(error)); this.savingState.set(false); },
    });
  }
  clearSuccess(): void { this.successState.set(false); }
  private toApiError(error: unknown): ApiError { return error instanceof ApiError ? error : parseProblemDetails(error); }
}
