import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiClient } from '../http/api-client';
import { WeatherRequest, PredictionResponse, LossAssessmentResponse } from '../../features/predictions/engine-model';
import { AuditResponse, DatasetAccepted, DatasetDetail, DatasetProcessResult } from '../../features/datasets/dataset-model';
import { ForecastResponse } from '../../features/forecast/forecast-model';
import { ModelsCatalogue } from '../../features/models/models-model';

export interface HealthResponse {
  status: string;
  version: string;
  modelsLoaded: boolean;
  defaultAlgorithm: string;
  loadedAlgorithms: string[];
}

@Injectable({ providedIn: 'root' })
export class SolarxApiService {
  private readonly api = inject(ApiClient);

  checkHealth(): Promise<HealthResponse> {
    return firstValueFrom(this.api.get<HealthResponse>('/health'));
  }

  predictPower(weather: WeatherRequest, algorithm = 'gradient-boosting', inverterCount = 22): Promise<PredictionResponse> {
    return firstValueFrom(
      this.api.post<PredictionResponse>('/predictions', {
        weather,
        algorithm,
        inverterCount: Number(inverterCount),
      }),
    );
  }

  assessLoss(actualAcPowerKw: number, weather: WeatherRequest, algorithm = 'gradient-boosting'): Promise<LossAssessmentResponse> {
    return firstValueFrom(
      this.api.post<LossAssessmentResponse>('/loss-assessments', {
        actualAcPowerKw: Number(actualAcPowerKw),
        weather,
        algorithm,
      }),
    );
  }

  fetchDemoAudit(algorithm = 'gradient-boosting', plantId?: string | null): Promise<AuditResponse> {
    const params: Record<string, string> = { algorithm };
    if (plantId && plantId !== 'all') params['plantId'] = plantId;
    return firstValueFrom(this.api.get<AuditResponse>('/audits/demo', { params }));
  }

  uploadDataset(file: File, algorithm = 'gradient-boosting'): Promise<DatasetAccepted> {
    const form = new FormData();
    form.append('file', file);
    form.append('algorithm', algorithm);
    return firstValueFrom(this.api.post<DatasetAccepted>('/datasets', form));
  }

  getDataset(id: string): Promise<DatasetDetail> {
    return firstValueFrom(this.api.get<DatasetDetail>(`/datasets/${id}`));
  }

  processDataset(id: string): Promise<DatasetProcessResult> {
    return firstValueFrom(this.api.post<DatasetProcessResult>(`/datasets/${id}/process`, {}));
  }

  fetchDatasetAudit(id: string, algorithm = 'gradient-boosting', plantId?: string | null): Promise<AuditResponse> {
    const params: Record<string, string> = { algorithm };
    if (plantId && plantId !== 'all' && plantId !== 'custom') params['plantId'] = plantId;
    return firstValueFrom(this.api.get<AuditResponse>(`/datasets/${id}/audit`, { params }));
  }

  fetchForecast(latitude: number, longitude: number, days: number, inverterCount: number, algorithm = 'gradient-boosting'): Promise<ForecastResponse> {
    return firstValueFrom(
      this.api.get<ForecastResponse>('/forecasts', {
        params: { latitude, longitude, days, inverterCount, algorithm },
      }),
    );
  }

  fetchModels(): Promise<ModelsCatalogue> {
    return firstValueFrom(this.api.get<ModelsCatalogue>('/models'));
  }
}
