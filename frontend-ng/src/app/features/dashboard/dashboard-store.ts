import { computed, inject, Injectable, signal } from '@angular/core';
import { debounceTime, finalize, Subject } from 'rxjs';
import { ApiClient } from '../../core/http/api-client';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { WorkspacesService } from '../../core/workspaces/workspaces.service';
import {
  AnalyticsCorrelation, AnalyticsDistribution, AnalyticsKpis, AnalyticsQuartiles, AnalyticsRange,
  AnalyticsScatter, DEFAULT_CORRELATION_FEATURES, DEFAULT_DISTRIBUTION_FEATURE,
  DEFAULT_QUARTILE_FEATURE, DEFAULT_SCATTER_X, DEFAULT_SCATTER_Y, LoadStatus, SoilingTrend,
} from './dashboard-model';

const MAX_RANGE_DAYS = 366;
const initialRange = (): AnalyticsRange => {
  const to = new Date();
  const from = new Date(to);
  from.setDate(from.getDate() - 29);
  return { from: toDateInput(from), to: toDateInput(to) };
};

function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

interface LoadState<T> {
  data: T | null;
  status: LoadStatus;
  error: ApiError | null;
}

function emptyState<T>(): LoadState<T> {
  return { data: null, status: 'idle', error: null };
}

@Injectable({ providedIn: 'root' })
export class DashboardStore {
  private readonly api = inject(ApiClient);
  private readonly workspaces = inject(WorkspacesService);
  private readonly rangeState = signal<AnalyticsRange>(initialRange());
  private readonly granularityState = signal<'day' | 'week'>('day');
  private readonly distributionFeatureState = signal(DEFAULT_DISTRIBUTION_FEATURE);
  private readonly quartileFeatureState = signal(DEFAULT_QUARTILE_FEATURE);
  private readonly correlationFeaturesState = signal([...DEFAULT_CORRELATION_FEATURES]);
  private readonly scatterAxesState = signal({ x: DEFAULT_SCATTER_X, y: DEFAULT_SCATTER_Y });
  private readonly scatterAxesChanges = new Subject<void>();
  private readonly rangeErrorState = signal<string | null>(null);
  private hasAutoSnapped = false;
  private autoSnapInFlight = false;

  private readonly kpisState = signal(emptyState<AnalyticsKpis>());
  private readonly trendState = signal(emptyState<SoilingTrend>());
  private readonly distributionState = signal(emptyState<AnalyticsDistribution>());
  private readonly quartilesState = signal(emptyState<AnalyticsQuartiles>());
  private readonly correlationState = signal(emptyState<AnalyticsCorrelation>());
  private readonly scatterState = signal(emptyState<AnalyticsScatter>());

  readonly range = this.rangeState.asReadonly();
  readonly rangeError = this.rangeErrorState.asReadonly();
  readonly granularity = this.granularityState.asReadonly();
  readonly distributionFeature = this.distributionFeatureState.asReadonly();
  readonly quartileFeature = this.quartileFeatureState.asReadonly();
  readonly correlationFeatures = this.correlationFeaturesState.asReadonly();
  readonly scatterAxes = this.scatterAxesState.asReadonly();
  readonly kpis = this.kpisState.asReadonly();
  readonly trend = this.trendState.asReadonly();
  readonly distribution = this.distributionState.asReadonly();
  readonly quartiles = this.quartilesState.asReadonly();
  readonly correlation = this.correlationState.asReadonly();
  readonly scatter = this.scatterState.asReadonly();
  readonly scatterStatus = computed(() => this.scatterState().status);
  readonly scatterError = computed(() => this.scatterState().error);
  readonly quartilesStatus = computed(() => this.quartilesState().status);
  readonly quartilesError = computed(() => this.quartilesState().error);
  readonly correlationStatus = computed(() => this.correlationState().status);
  readonly correlationError = computed(() => this.correlationState().error);
  readonly pendingCount = computed(() => [this.kpisState(), this.trendState(), this.distributionState(), this.quartilesState(), this.correlationState(), this.scatterState()].filter(value => value.status === 'loading').length);
  readonly isEmptyWorkspace = computed(() => (this.workspaces.workspace()?.panelCount ?? 0) === 0);

  constructor() {
    this.scatterAxesChanges.pipe(debounceTime(300)).subscribe(() => this.loadScatter());
    this.reload();
  }

  setRange(from: string, to: string): void {
    const start = Date.parse(`${from}T00:00:00Z`);
    const end = Date.parse(`${to}T00:00:00Z`);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      this.rangeErrorState.set('Choose a valid date range with the start on or before the end.');
      return;
    }
    if ((end - start) / 86_400_000 > MAX_RANGE_DAYS) {
      this.rangeErrorState.set('The date range cannot exceed 366 days.');
      return;
    }
    this.rangeErrorState.set(null);
    this.rangeState.set({ from, to });
    this.reload();
  }

  setGranularity(value: 'day' | 'week'): void {
    this.granularityState.set(value);
    this.loadTrend();
  }

  setDistributionFeature(value: string): void {
    this.distributionFeatureState.set(value);
    this.loadDistribution();
  }

  setQuartileFeature(value: string): void {
    this.quartileFeatureState.set(value);
    this.loadQuartiles();
  }

  setCorrelationFeatures(value: string[]): void {
    this.correlationFeaturesState.set(value);
    this.loadCorrelation();
  }

  setScatterAxes(x: string, y: string): void {
    this.scatterAxesState.set({ x, y });
    this.scatterAxesChanges.next();
  }

  reload(): void {
    this.loadKpis();
    this.loadTrend();
    this.loadDistribution();
    this.loadQuartiles();
    this.loadCorrelation();
    this.loadScatter();
  }

  private rangeParams(): Record<string, string> {
    const { from, to } = this.rangeState();
    return { from, to };
  }

  private load<T>(state: ReturnType<typeof signal<LoadState<T>>>, path: string, params: Record<string, string>): void {
    state.set({ data: state().data, status: 'loading', error: null });
    this.api.get<T>(path, { params }).pipe(finalize(() => {
      if (state().status === 'loading') state.update(value => ({ ...value, status: value.data ? 'ready' : 'idle' }));
    })).subscribe({
      next: data => state.set({ data, status: 'ready', error: null }),
      error: error => state.update(value => ({ ...value, status: 'error', error: error instanceof ApiError ? error : parseProblemDetails(error) })),
    });
  }

  private loadKpis(): void {
    this.kpisState.set({ data: this.kpisState().data, status: 'loading', error: null });
    this.api.get<AnalyticsKpis>('/analytics/kpis', { params: this.rangeParams() }).pipe(finalize(() => {
      if (this.kpisState().status === 'loading') {
        this.kpisState.update(value => ({ ...value, status: value.data ? 'ready' : 'idle' }));
      }
    })).subscribe({
      next: data => {
        this.kpisState.set({ data, status: 'ready', error: null });
        if (data.totalPanels === 0 && !this.isEmptyWorkspace() && !this.hasAutoSnapped) {
          this.hasAutoSnapped = true;
          this.snapToLatestDataset();
        }
      },
      error: error => this.kpisState.update(value => ({
        ...value,
        status: 'error',
        error: error instanceof ApiError ? error : parseProblemDetails(error),
      })),
    });
  }

  snapToLatestDataset(): void {
    if (this.autoSnapInFlight) return;
    this.autoSnapInFlight = true;
    this.workspaces.retry?.();
    this.api.get<{ items?: { id: string; status: string }[] }>('/datasets').pipe(
      finalize(() => { this.autoSnapInFlight = false; }),
    ).subscribe({
      next: list => {
        const processed = (list.items ?? []).find(item => item.status === 'processed');
        if (!processed) return;
        this.api.get<{ dailyTrend?: { date: string }[] }>(`/datasets/${processed.id}/audit`).subscribe({
          next: audit => {
            const dates = (audit.dailyTrend ?? []).map(d => d.date).filter(Boolean).sort();
            if (!dates.length) return;
            const to = dates[dates.length - 1];
            let from = dates[0];
            const endMs = Date.parse(`${to}T00:00:00Z`);
            const startMs = Date.parse(`${from}T00:00:00Z`);
            if (Number.isFinite(startMs) && Number.isFinite(endMs) && (endMs - startMs) / 86_400_000 > 365) {
              from = toDateInput(new Date(endMs - 365 * 86_400_000));
            }
            this.setRange(from, to);
          },
          error: () => {},
        });
      },
      error: () => {},
    });
  }
  private loadTrend(): void { this.load(this.trendState, '/analytics/soiling-trend', { ...this.rangeParams(), granularity: this.granularityState() }); }
  private loadDistribution(): void { this.load(this.distributionState, '/analytics/distribution', { ...this.rangeParams(), feature: this.distributionFeatureState(), bins: '20' }); }
  private loadQuartiles(): void { this.load(this.quartilesState, '/analytics/quartiles', { ...this.rangeParams(), features: this.quartileFeatureState() }); }
  private loadCorrelation(): void { this.load(this.correlationState, '/analytics/correlation', { ...this.rangeParams(), features: this.correlationFeaturesState().join(',') }); }
  private loadScatter(): void { this.load(this.scatterState, '/analytics/scatter', { ...this.rangeParams(), ...this.scatterAxesState(), maxPoints: '1000' }); }
}
