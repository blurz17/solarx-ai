import { inject, Injectable } from '@angular/core';
import { ApiClient } from '../../core/http/api-client';
import { ModelsCatalogue, WorkspaceEvaluation, WorkspaceModel } from './models-model';

@Injectable({ providedIn: 'root' })
export class ModelsService {
  private readonly api = inject(ApiClient);

  catalogue() { return this.api.get<ModelsCatalogue>('/models'); }
  evaluation() { return this.api.get<WorkspaceEvaluation>('/workspaces/current/evaluation'); }
  workspaceModel() { return this.api.get<WorkspaceModel>('/workspaces/current/model'); }
  setWorkspaceModel(modelId: string) { return this.api.put<WorkspaceModel>('/workspaces/current/model', { modelId }); }
}
