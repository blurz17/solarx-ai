import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { ForecastRequest, ForecastResponse } from './forecast-model';

@Injectable({ providedIn: 'root' })
export class ForecastService {
  private readonly api = inject(ApiClient);

  getForecast(request: ForecastRequest) {
    return this.api.get<ForecastResponse>('/forecasts', {
      params: {
        latitude: request.latitude,
        longitude: request.longitude,
        days: request.days,
        inverterCount: request.inverterCount,
        ...(request.algorithm ? { algorithm: request.algorithm } : {}),
      },
    });
  }
}
