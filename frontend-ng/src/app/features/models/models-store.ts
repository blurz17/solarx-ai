import { computed, inject, Injectable, signal } from '@angular/core';
import { forkJoin, finalize } from 'rxjs';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { ModelsService } from './models.service';
import { ModelsCatalogue, WorkspaceEvaluation, WorkspaceModel } from './models-model';

export type ModelsLoadStatus = 'idle' | 'loading' | 'ready' | 'error';

@Injectable({ providedIn: 'root' })
export class ModelsStore {
  private readonly service = inject(ModelsService);
  private readonly statusState = signal<ModelsLoadStatus>('idle');
  private readonly errorState = signal<ApiError | null>(null);
  private readonly evaluationState = signal<WorkspaceEvaluation | null>(null);
  private readonly catalogueState = signal<ModelsCatalogue | null>(null);
  private readonly workspaceModelState = signal<WorkspaceModel | null>(null);
  private readonly savingState = signal(false);
  private readonly saveErrorState = signal<ApiError | null>(null);
  private readonly selectedModelState = signal('');

  readonly status = this.statusState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly evaluation = this.evaluationState.asReadonly();
  readonly catalogue = this.catalogueState.asReadonly();
  readonly workspaceModel = this.workspaceModelState.asReadonly();
  readonly saving = this.savingState.asReadonly();
  readonly saveError = this.saveErrorState.asReadonly();
  readonly selectedModelId = this.selectedModelState.asReadonly();
  readonly activeBenchmarks = computed(() => this.evaluationState()?.benchmarks ?? []);

  constructor() { this.load(); }

  selectModel(modelId: string): void { this.selectedModelState.set(modelId); }

  load(): void {
    this.statusState.set('loading');
    this.errorState.set(null);
    forkJoin({
      evaluation: this.service.evaluation(),
      catalogue: this.service.catalogue(),
      workspaceModel: this.service.workspaceModel(),
    }).subscribe({
      next: value => {
        this.evaluationState.set(value.evaluation);
        this.catalogueState.set(value.catalogue);
        this.workspaceModelState.set(value.workspaceModel);
        this.selectedModelState.set(value.workspaceModel.activeModelId);
        this.statusState.set('ready');
      },
      error: error => {
        this.errorState.set(error instanceof ApiError ? error : parseProblemDetails(error));
        this.statusState.set('error');
      },
    });
  }

  setActiveModel(modelId: string): void {
    if (this.savingState()) return;
    this.selectedModelState.set(modelId);
    this.savingState.set(true);
    this.saveErrorState.set(null);
    this.service.setWorkspaceModel(modelId).pipe(finalize(() => this.savingState.set(false))).subscribe({
      next: () => this.load(),
      error: error => this.saveErrorState.set(error instanceof ApiError ? error : parseProblemDetails(error)),
    });
  }
}
