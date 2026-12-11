import { computed, inject, Injectable, signal } from '@angular/core';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { LineChartPoint } from '../../shared/charts/sc-line-chart';
import { ForecastRequest, ForecastResponse } from './forecast-model';
import { ForecastService } from './forecast.service';

@Injectable()
export class ForecastStore {
  private readonly service = inject(ForecastService);
  private readonly resultState = signal<ForecastResponse | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<ApiError | null>(null);
  readonly result = this.resultState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly hourlyChart = computed<LineChartPoint[]>(() => (this.resultState()?.hourly ?? [])
    .slice()
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .map(row => ({ x: row.time, y: row.predictedStationTotalKw })));

  load(request: ForecastRequest): void {
    this.errorState.set(null);
    this.resultState.set(null);
    this.loadingState.set(true);
    this.service.getForecast(request).subscribe({
      next: result => { this.resultState.set(result); this.loadingState.set(false); },
      error: error => {
        this.errorState.set(error instanceof ApiError ? error : parseProblemDetails(error));
        this.loadingState.set(false);
      },
    });
  }
}
