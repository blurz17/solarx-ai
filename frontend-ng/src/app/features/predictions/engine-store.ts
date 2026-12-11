import { inject, Injectable, signal } from '@angular/core';
import { ApiError, parseProblemDetails } from '../../core/http/problem-details';
import { EngineService } from './engine.service';
import { LossAssessmentRequest, LossAssessmentResponse, PredictionRequest, PredictionResponse } from './engine-model';

@Injectable()
export class EngineStore {
  private readonly service = inject(EngineService);
  private readonly predictionState = signal<PredictionResponse | null>(null);
  private readonly lossState = signal<LossAssessmentResponse | null>(null);
  private readonly loadingState = signal(false);
  private readonly errorState = signal<ApiError | null>(null);
  readonly prediction = this.predictionState.asReadonly();
  readonly loss = this.lossState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly error = this.errorState.asReadonly();

  predict(request: PredictionRequest): void {
    this.errorState.set(null); this.predictionState.set(null); this.lossState.set(null); this.loadingState.set(true);
    this.service.predict(request).subscribe({ next: result => { this.predictionState.set(result); this.loadingState.set(false); }, error: e => this.fail(e) });
  }
  assessLoss(request: LossAssessmentRequest): void {
    this.errorState.set(null); this.predictionState.set(null); this.lossState.set(null); this.loadingState.set(true);
    this.service.assessLoss(request).subscribe({ next: result => { this.lossState.set(result); this.loadingState.set(false); }, error: e => this.fail(e) });
  }
  private fail(error: unknown): void { this.errorState.set(error instanceof ApiError ? error : parseProblemDetails(error)); this.loadingState.set(false); }
}
