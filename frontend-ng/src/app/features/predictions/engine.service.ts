import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { LossAssessmentRequest, LossAssessmentResponse, PredictionRequest, PredictionResponse } from './engine-model';

@Injectable({ providedIn: 'root' })
export class EngineService {
  private readonly api = inject(ApiClient);
  predict(request: PredictionRequest) { return this.api.post<PredictionResponse>('/predictions', request); }
  assessLoss(request: LossAssessmentRequest) { return this.api.post<LossAssessmentResponse>('/loss-assessments', request); }
}
