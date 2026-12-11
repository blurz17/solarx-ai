import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { AcknowledgeCleaningRequest, AcknowledgeCleaningResponse, CleaningHistoryResponse, CleaningRecommendations } from './cleaning-model';

@Injectable({ providedIn: 'root' })
export class CleaningService {
  private readonly api = inject(ApiClient);

  recommendations(options: { plantId?: string; limit?: number; band?: string } = {}) {
    return this.api.get<CleaningRecommendations>('/recommendations/cleaning', {
      params: { limit: options.limit ?? 200, ...(options.plantId ? { plantId: options.plantId } : {}), ...(options.band ? { band: options.band } : {}) },
    });
  }

  acknowledge(panelId: string, body: AcknowledgeCleaningRequest) {
    return this.api.post<AcknowledgeCleaningResponse>(`/recommendations/cleaning/${encodeURIComponent(panelId)}/acknowledge`, body);
  }

  history(options: { panelId?: string; page?: number } = {}) {
    return this.api.get<CleaningHistoryResponse>('/recommendations/cleaning/history', {
      params: { ...(options.panelId ? { panelId: options.panelId } : {}), ...(options.page === undefined ? {} : { page: options.page }) },
    });
  }
}
