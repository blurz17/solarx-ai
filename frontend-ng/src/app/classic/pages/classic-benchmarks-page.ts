import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { SolarxApiService } from '../../core/solarx/solarx-api.service';
import { ModelsCatalogue } from '../../features/models/models-model';
import { ApiError } from '../../core/http/problem-details';

@Component({
  selector: 'sx-classic-benchmarks-page',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-page">
      <div class="sx-page-hd">
        <div>
          <h2>Model Benchmarks</h2>
          <p>Chronological Train / Validation / Test evaluation across 77,098 daytime readings.</p>
        </div>
      </div>

      @if (error(); as err) {
        <div class="sx-alert error" role="alert">
          <span>{{ err }}</span>
          <button type="button" class="sx-pill-btn" (click)="load()">Retry</button>
        </div>
      }

      @if (meta(); as m) {
        <section class="sx-card">
          <div class="sx-table-wrap">
            <table class="sx-table">
              <thead>
                <tr>
                  <th>Algorithm</th>
                  <th>Train MAE</th>
                  <th>Val MAE</th>
                  <th>Test MAE</th>
                  <th>Train RMSE</th>
                  <th>Val RMSE</th>
                  <th>Test RMSE</th>
                  <th>Test R²</th>
                </tr>
              </thead>
              <tbody>
                @for (b of m.benchmarks; track b.algorithm) {
                  <tr>
                    <td [style.font-weight]="b.isWinner ? 800 : 600">
                      {{ b.name }}
                      @if (b.isWinner) { <span class="win-badge">★ Production Winner</span> }
                    </td>
                    <td class="font-mono">{{ b.trainMae | number:'1.2-2' }}</td>
                    <td class="font-mono">{{ b.valMae | number:'1.2-2' }}</td>
                    <td class="font-mono" style="font-weight:700;color:var(--sx-amber)">{{ b.testMae | number:'1.2-2' }} kW</td>
                    <td class="font-mono">{{ b.trainRmse | number:'1.2-2' }}</td>
                    <td class="font-mono">{{ b.valRmse | number:'1.2-2' }}</td>
                    <td class="font-mono">{{ b.testRmse | number:'1.2-2' }} kW</td>
                    <td class="font-mono" style="font-weight:700;color:var(--sx-emerald)">{{ b.testR2 | number:'1.4-4' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <div class="sx-explain">
          <strong>What these numbers mean:</strong> <strong>Gradient Boosting</strong> achieves the lowest unseen Test MAE (<strong>86.50 kW</strong>, cutting error by <strong>29.5%</strong> vs. Linear Regression) and matches R² across Train (0.7410), Val (0.7402), and Test (0.7394) — proving zero overfitting while leaving non-weather inverter losses exposed for diagnostics.
        </div>

        <section class="sx-card">
          <div class="sec-title">Feature Importance (9 Weather &amp; Sun-Angle Inputs)</div>
          <div class="imp-list">
            @for (f of m.featureImportances; track f.feature) {
              <div>
                <div class="imp-hd">
                  <span>{{ f.label }}</span>
                  <span class="font-mono">{{ (f.importance * 100) | number:'1.1-1' }}%</span>
                </div>
                <div class="imp-track">
                  <div class="imp-fill" [style.width.%]="barWidth(f.importance)"></div>
                </div>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: [`
    .win-badge{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(245,158,11,.15);color:var(--sx-amber)}
    .sec-title{font-size:14.5px;font-weight:700;margin-bottom:14px}
    .imp-list{display:flex;flex-direction:column;gap:10px}
    .imp-hd{display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px}
    .imp-track{height:7px;border-radius:999px;background:var(--sx-bg-elevated);overflow:hidden}
    .imp-fill{height:100%;background:var(--sx-grad-solar)}
  `],
})
export class ClassicBenchmarksPage implements OnInit {
  private readonly api = inject(SolarxApiService);

  protected readonly meta = signal<ModelsCatalogue | null>(null);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  protected async load(): Promise<void> {
    try {
      const res = await this.api.fetchModels();
      this.meta.set(res);
      this.error.set(null);
    } catch (err: unknown) {
      this.error.set(err instanceof ApiError ? err.detail || err.message : 'Could not load model benchmarks.');
    }
  }

  protected barWidth(importance: number): number {
    return Math.max(2, Math.min(100, importance * 100));
  }
}
