import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { AuditResponse } from '../datasets/dataset-model';
import { LossAssessmentRequest, LossAssessmentResponse, PredictionRequest, PredictionResponse } from './engine-model';

@Injectable({ providedIn: 'root' })
export class EngineService {
  private readonly api = inject(ApiClient);
  predict(request: PredictionRequest) { return this.api.post<PredictionResponse>('/predictions', request); }
  assessLoss(request: LossAssessmentRequest) { return this.api.post<LossAssessmentResponse>('/loss-assessments', request); }
  demoAudit(algorithm?: string, plantId?: string) {
    const params: Record<string, string> = {};
    if (algorithm) params['algorithm'] = algorithm;
    if (plantId) params['plantId'] = plantId;
    return this.api.get<AuditResponse>('/audits/demo', { params });
  }
}
