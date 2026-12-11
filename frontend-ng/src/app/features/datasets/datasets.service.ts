import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { AuditResponse, DatasetAccepted, DatasetDetail, DatasetList, DatasetPreview, DatasetProcessResult, DatasetReprocessRequest } from './dataset-model';

@Injectable({ providedIn: 'root' })
export class DatasetsService {
  private readonly api = inject(ApiClient);

  upload(file: File) {
    const body = new FormData();
    body.append('file', file, file.name);
    return this.api.post<DatasetAccepted>('/datasets', body);
  }

  list(page = 1, pageSize = 20) {
    return this.api.get<DatasetList>('/datasets', { params: { page, pageSize } });
  }

  detail(id: string) { return this.api.get<DatasetDetail>(`/datasets/${encodeURIComponent(id)}`); }
  preview(id: string, rows = 20) { return this.api.get<DatasetPreview>(`/datasets/${encodeURIComponent(id)}/preview`, { params: { rows } }); }
  process(id: string) { return this.api.post<DatasetProcessResult>(`/datasets/${encodeURIComponent(id)}/process`, {}); }
  reprocess(id: string, algorithm?: string) {
    const body: DatasetReprocessRequest = { algorithm: algorithm ?? null };
    return this.api.post<DatasetProcessResult>(`/datasets/${encodeURIComponent(id)}/reprocess`, body);
  }
  delete(id: string) { return this.api.del<void>(`/datasets/${encodeURIComponent(id)}`); }
  audit(id: string, algorithm?: string, plantId?: string) {
    const params: Record<string, string> = {};
    if (algorithm) params['algorithm'] = algorithm;
    if (plantId) params['plantId'] = plantId;
    return this.api.get<AuditResponse>(`/datasets/${encodeURIComponent(id)}/audit`, { params });
  }
}
