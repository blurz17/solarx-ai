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

const MAX_RANGE_DAYS = 36600;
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
  private readonly latestDatesMessageState = signal<string | null>(null);
  private readonly latestDatesLoadingState = signal(false);
  private readonly requestVersions = new WeakMap<object, number>();

  private readonly kpisState = signal(emptyState<AnalyticsKpis>());
  private readonly trendState = signal(emptyState<SoilingTrend>());
  private readonly distributionState = signal(emptyState<AnalyticsDistribution>());
  private readonly quartilesState = signal(emptyState<AnalyticsQuartiles>());
  private readonly correlationState = signal(emptyState<AnalyticsCorrelation>());
  private readonly scatterState = signal(emptyState<AnalyticsScatter>());

  readonly range = this.rangeState.asReadonly();
  readonly rangeError = this.rangeErrorState.asReadonly();
  readonly latestDatesMessage = this.latestDatesMessageState.asReadonly();
  readonly latestDatesLoading = this.latestDatesLoadingState.asReadonly();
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
  }

  setRange(from: string, to: string): void {
    const start = Date.parse(`${from}T00:00:00Z`);
    const end = Date.parse(`${to}T00:00:00Z`);
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end) {
      this.rangeErrorState.set('Choose a valid date range with the start on or before the end.');
      return;
    }
    if ((end - start) / 86_400_000 > MAX_RANGE_DAYS) {
      this.rangeErrorState.set('The date range cannot exceed 100 years.');
      return;
    }
    this.rangeErrorState.set(null);
    this.latestDatesMessageState.set(null);
    this.rangeState.set({ from, to });
    this.reload();
  }

  jumpToLatestDatasetDates(): void {
    this.latestDatesLoadingState.set(true);
    this.latestDatesMessageState.set(null);
    this.api.get<{ from: string | null; to: string | null }>('/analytics/processed-dataset-date-range').pipe(
      finalize(() => this.latestDatesLoadingState.set(false)),
    ).subscribe({
      next: range => {
        if (!range.from || !range.to) {
          this.latestDatesMessageState.set('No processed dataset readings were found in this workspace.');
          return;
        }

        this.setRange(range.from, range.to);
      },
      error: error => {
        const apiError = error instanceof ApiError ? error : parseProblemDetails(error);
        const detail = apiError.detail ?? apiError.code;
        this.latestDatesMessageState.set(apiError.status === 404
          ? 'The API returned 404 for the processed-dataset date-range request. Restart or redeploy the backend so it includes this endpoint, then try again.'
          : `Could not load the processed dataset date range: ${detail}`);
      },
    });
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
    const version = (this.requestVersions.get(state) ?? 0) + 1;
    this.requestVersions.set(state, version);
    state.set({ data: state().data, status: 'loading', error: null });
    this.api.get<T>(path, { params }).pipe(finalize(() => {
      if (this.requestVersions.get(state) === version && state().status === 'loading') {
        state.update(value => ({ ...value, status: value.data ? 'ready' : 'idle' }));
      }
    })).subscribe({
      next: data => {
        if (this.requestVersions.get(state) === version) state.set({ data, status: 'ready', error: null });
      },
      error: error => {
        if (this.requestVersions.get(state) === version) {
          state.update(value => ({ ...value, status: 'error', error: error instanceof ApiError ? error : parseProblemDetails(error) }));
        }
      },
    });
  }

  private loadKpis(): void { this.load(this.kpisState, '/analytics/kpis', this.rangeParams()); }
  private loadTrend(): void { this.load(this.trendState, '/analytics/soiling-trend', { ...this.rangeParams(), granularity: this.granularityState() }); }
  private loadDistribution(): void { this.load(this.distributionState, '/analytics/distribution', { ...this.rangeParams(), feature: this.distributionFeatureState(), bins: '20' }); }
  private loadQuartiles(): void { this.load(this.quartilesState, '/analytics/quartiles', { ...this.rangeParams(), features: this.quartileFeatureState() }); }
  private loadCorrelation(): void { this.load(this.correlationState, '/analytics/correlation', { ...this.rangeParams(), features: this.correlationFeaturesState().join(',') }); }
  private loadScatter(): void { this.load(this.scatterState, '/analytics/scatter', { ...this.rangeParams(), ...this.scatterAxesState(), maxPoints: '1000' }); }
}
