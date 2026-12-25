import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { PageHeadingComponent } from '../../shared/layout/page-heading';
import { ModelsStore } from './models-store';

@Component({
  selector: 'sc-models-page',
  standalone: true,
  imports: [DecimalPipe, PageHeadingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <sc-page-heading
      eyebrow="Data & Models"
      title="Model Evaluation"
      subtitle="Compare all 4 trained SolarX regression models, inspect feature importance, and set your workspace default."
    />

    @if (store.status() === 'loading' && !store.evaluation()) {
      <section class="card loading" aria-live="polite">Loading model evaluation…</section>
    } @else if (store.status() === 'error' && !store.evaluation()) {
      <section class="card error-card" role="alert">
        <div>
          <h2>Could not load model evaluation</h2>
          <p>{{ store.error()?.detail || store.error()?.code }}</p>
        </div>
        <button class="sx-btn sx-btn-secondary" type="button" (click)="store.load()">Retry</button>
      </section>
    } @else {
      @if (store.status() === 'loading') {
        <p class="refresh" role="status">Refreshing model evaluation…</p>
      }

      <div class="layout">
        <section class="card evaluation" aria-labelledby="evaluation-title">
          <div class="section-heading">
            <h2 id="evaluation-title">Workspace Evaluation</h2>
            <span class="pill pill-sky">Live Metrics</span>
          </div>
          @if (store.evaluation()?.metrics; as metrics) {
            <dl class="metrics">
              @for (metric of metricItems; track metric.key) {
                <div [attr.data-tone]="metric.tone">
                  <dt>{{ metric.label }}</dt>
                  <dd>{{ metricValue(metrics[metric.key]) }}</dd>
                </div>
              }
              <div data-tone="violet">
                <dt>Samples</dt>
                <dd>{{ metrics.samples | number:'1.0-0' }}</dd>
              </div>
            </dl>
            @if (store.evaluation()?.dataset; as dataset) {
              <p class="dataset">{{ dataset.rows | number:'1.0-0' }} rows · {{ dataset.from }} → {{ dataset.to }}</p>
            }
          } @else {
            <div class="awaiting-box">
              <p>Awaiting your first processed dataset to calculate live workspace error metrics. Full offline test benchmarks for all 4 trained models are shown below.</p>
              @if (store.evaluation()?.dataset; as dataset) {
                <span class="dataset">{{ dataset.rows | number:'1.0-0' }} rows · {{ dataset.from }} → {{ dataset.to }}</span>
              }
            </div>
          }
        </section>

        <section class="card selector" aria-labelledby="selector-title">
          <div class="section-heading">
            <h2 id="selector-title">Active Workspace Model</h2>
            <span class="pill" [class.pill-emerald]="store.workspaceModel()?.configured" [class.pill-amber]="!store.workspaceModel()?.configured">
              {{ store.workspaceModel()?.configured ? 'Configured' : 'Default' }}
            </span>
          </div>
          <div class="active-callout">
            <span>Currently Active</span>
            <strong>{{ currentModelName() }}</strong>
          </div>
          <label for="model-choice">Choose default algorithm</label>
          <select
            id="model-choice"
            [value]="store.selectedModelId()"
            [disabled]="store.saving() || !store.catalogue()"
            (change)="store.selectModel(valueOf($event))"
          >
            @for (algorithm of store.catalogue()?.algorithms ?? []; track algorithm.id) {
              <option [value]="algorithm.id" [disabled]="!algorithm.isLoaded">
                {{ algorithm.name }}{{ algorithm.isLoaded ? '' : ' — not loaded' }}
              </option>
            }
          </select>
          @if (selectedAlgorithm(); as algorithm) {
            @if (!algorithm.isLoaded) {
              <p class="hint" [id]="'unloaded-' + algorithm.id">This algorithm is not loaded and cannot be selected.</p>
            }
          }
          @if (store.saveError(); as error) {
            <p class="error" role="alert">{{ error.detail || error.code }}</p>
          }
          <div class="selector-actions">
            <button class="sx-btn sx-btn-primary" type="button" [disabled]="store.saving() || !canSave()" (click)="save()">
              {{ store.saving() ? 'Saving…' : 'Save Active Model' }}
            </button>
          </div>
        </section>

        <section class="card wide" aria-labelledby="benchmarks-title">
          <div class="section-heading">
            <h2 id="benchmarks-title">Model Benchmarks (Chronological Test Split)</h2>
            <span class="pill pill-amber">4 Models Compared</span>
          </div>
          @if (store.activeBenchmarks().length) {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Algorithm ID</th>
                    <th>Model Name</th>
                    <th>Winner</th>
                    <th>Status</th>
                    <th>Test MAE (kW)</th>
                    <th>Test R²</th>
                  </tr>
                </thead>
                <tbody>
                  @for (benchmark of store.activeBenchmarks(); track benchmark.algorithm) {
                    <tr [class.winner-row]="benchmark.isWinner">
                      <td class="mono">{{ benchmark.algorithm }}</td>
                      <td class="model-name">{{ benchmark.name }}</td>
                      <td>
                        @if (benchmark.isWinner) { <span class="pill pill-amber">★ Best Model</span> }
                        @else { <span class="muted">—</span> }
                      </td>
                      <td>
                        @if (benchmark.isActive) { <span class="pill pill-emerald">Active</span> }
                        @else { <span class="muted">Standby</span> }
                      </td>
                      <td class="mono strong">{{ benchmark.testMae | number:'1.0-4' }}</td>
                      <td class="mono strong">{{ benchmark.testR2 | number:'1.0-4' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="empty">No workspace benchmarks are available.</p>
          }
        </section>

        <section class="card wide" aria-labelledby="importance-title">
          <div class="section-heading">
            <h2 id="importance-title">Feature Importances</h2>
            <span class="pill pill-sky">Top Predictors</span>
          </div>
          @if (store.evaluation()?.featureImportances?.length) {
            <ul class="importance-list" aria-label="Feature importance values">
              @for (item of store.evaluation()?.featureImportances ?? []; track item.feature) {
                <li>
                  <div class="importance-label">
                    <span class="feat-name">{{ item.label }}</span>
                    <span class="feat-val">{{ (item.importance * 100) | number:'1.1-1' }}%</span>
                  </div>
                  <div class="track" role="img" [attr.aria-label]="item.label + ': ' + item.importance">
                    <span [style.width.%]="barWidth(item.importance)"></span>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="empty">No feature importance values were returned.</p>
          }
        </section>

        <details class="card wide full-benchmarks">
          <summary>Full Train / Validation / Test Benchmark Matrix</summary>
          @if (store.catalogue()?.benchmarks?.length) {
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Algorithm</th>
                    <th>Name</th>
                    <th>Train MAE</th>
                    <th>Val MAE</th>
                    <th>Test MAE</th>
                    <th>Train RMSE</th>
                    <th>Val RMSE</th>
                    <th>Test RMSE</th>
                    <th>Train R²</th>
                    <th>Val R²</th>
                    <th>Test R²</th>
                    <th>Notes</th>
                  </tr>
                </thead>
                <tbody>
                  @for (benchmark of store.catalogue()?.benchmarks ?? []; track benchmark.algorithm) {
                    <tr [class.winner-row]="benchmark.isWinner">
                      <td class="mono">{{ benchmark.algorithm }}</td>
                      <td class="model-name">
                        {{ benchmark.name }}
                        @if (benchmark.isWinner) { <span class="pill pill-amber">Winner</span> }
                      </td>
                      <td class="mono">{{ benchmark.trainMae | number:'1.0-4' }}</td>
                      <td class="mono">{{ benchmark.valMae | number:'1.0-4' }}</td>
                      <td class="mono strong">{{ benchmark.testMae | number:'1.0-4' }}</td>
                      <td class="mono">{{ benchmark.trainRmse | number:'1.0-4' }}</td>
                      <td class="mono">{{ benchmark.valRmse | number:'1.0-4' }}</td>
                      <td class="mono strong">{{ benchmark.testRmse | number:'1.0-4' }}</td>
                      <td class="mono">{{ benchmark.trainR2 | number:'1.0-4' }}</td>
                      <td class="mono">{{ benchmark.valR2 | number:'1.0-4' }}</td>
                      <td class="mono strong">{{ benchmark.testR2 | number:'1.0-4' }}</td>
                      <td class="notes">{{ benchmark.notes }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else {
            <p class="empty">No full benchmark results were returned.</p>
          }
        </details>
      </div>
    }
  `,
  styles: [`
    :host{display:grid;gap:20px;min-width:0}
    .refresh{margin:0;color:#0369A1;font-size:13px;font-weight:600}
    .layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
    .card{min-width:0;padding:22px 24px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;box-shadow:var(--sx-shadow-card)}
    .wide{grid-column:1/-1}
    .error-card{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;background:#FEF2F2;border-color:#FECACA;color:#B91C1C}
    .error-card p{margin:4px 0 0;font-size:13.5px}
    h2{margin:0;color:#0F172A;font-size:18px;font-weight:700}
    .section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}
    .pill{display:inline-flex;align-items:center;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap}
    .pill-amber{background:#FFFBEB;color:#B45309;border:1px solid #FDE68A}
    .pill-emerald{background:#ECFDF5;color:#047857;border:1px solid #A7F3D0}
    .pill-sky{background:#F0F9FF;color:#0369A1;border:1px solid #BAE6FD}
    .metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px;margin:0 0 14px}
    .metrics div{min-width:0;padding:12px;border-radius:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-top:3px solid #94A3B8}
    .metrics div[data-tone="amber"]{border-top-color:#F59E0B}
    .metrics div[data-tone="sky"]{border-top-color:#0EA5E9}
    .metrics div[data-tone="emerald"]{border-top-color:#10B981}
    .metrics div[data-tone="rose"]{border-top-color:#EF4444}
    .metrics div[data-tone="violet"]{border-top-color:#6366F1}
    dt{color:#64748B;font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
    dd{margin:6px 0 0;color:#0F172A;font-family:var(--sx-font-mono);font-size:17px;font-weight:700;overflow-wrap:anywhere}
    .awaiting-box{padding:14px 16px;border-radius:12px;background:#F8FAFC;border:1px dashed #CBD5E1;color:#475569;font-size:13.5px;line-height:1.55}
    .awaiting-box p{margin:0 0 6px}
    .dataset,.hint,.empty{margin:0;color:#64748B;font-size:13px}
    .active-callout{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;background:linear-gradient(135deg,#0F172A,#1E293B);color:#F8FAFC;margin-bottom:16px}
    .active-callout span{font-size:12px;color:#94A3B8;font-weight:600}
    .active-callout strong{font-family:var(--sx-font-display);font-size:16px;color:#FBBF24}
    .selector label{display:block;margin-bottom:6px;color:#334155;font-size:12.5px;font-weight:600}
    select{box-sizing:border-box;width:100%;min-height:42px;padding:8px 12px;border:1px solid #CBD5E1;border-radius:10px;background:#FFFFFF;color:#0F172A;font-size:14px;font-weight:500}
    .selector-actions{margin-top:14px;display:flex;justify-content:flex-start}
    .error{margin:10px 0 0;padding:10px 12px;border:1px solid #FECACA;border-radius:10px;background:#FEF2F2;color:#B91C1C;font-size:13px}
    .table-wrap{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}
    table{width:100%;border-collapse:collapse;font-size:13px;text-align:left}
    th,td{padding:11px 12px;border-bottom:1px solid #F1F5F9;white-space:nowrap}
    th{font-size:11.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#64748B;background:#F8FAFC}
    .mono{font-family:var(--sx-font-mono);font-size:12.5px}
    .strong{font-weight:700;color:#0F172A}
    .model-name{font-weight:600;color:#0F172A}
    .notes{white-space:normal;min-width:220px;color:#475569;font-size:12.5px}
    .muted{color:#94A3B8}
    .winner-row{background:#FFFBEB}
    .importance-list{display:grid;gap:14px;margin:4px 0 0;padding:0;list-style:none}
    .importance-label{display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;font-size:13.5px}
    .feat-name{font-weight:600;color:#0F172A}
    .feat-val{font-family:var(--sx-font-mono);font-weight:700;color:#D97706}
    .track{height:10px;overflow:hidden;border-radius:999px;background:#F1F5F9}
    .track span{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#F59E0B,#EA580C)}
    details summary{color:#0F172A;font-family:var(--sx-font-display);font-size:16px;font-weight:700;cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between}
    details summary::after{content:'+';font-size:20px;color:#D97706;font-weight:700}
    details[open] summary::after{content:'−'}
    .full-benchmarks > div{margin-top:16px}
    .loading{color:#475569;font-weight:500}
    @media(max-width:1023px){.layout{grid-template-columns:1fr}.wide{grid-column:auto}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:767px){.card{padding:16px}}
  `],
})
export class ModelsPage {
  protected readonly store = inject(ModelsStore);
  protected readonly metricItems: { key: 'mae' | 'rmse' | 'r2' | 'mape'; label: string; tone: string }[] = [
    { key: 'mae', label: 'MAE', tone: 'amber' },
    { key: 'rmse', label: 'RMSE', tone: 'rose' },
    { key: 'r2', label: 'R²', tone: 'emerald' },
    { key: 'mape', label: 'MAPE', tone: 'sky' },
  ];

  protected metricValue(value: number | null | undefined): string {
    return value == null ? '—' : value.toLocaleString('en-US', { maximumFractionDigits: 4 });
  }
  protected currentModelName(): string {
    const active = this.store.workspaceModel()?.activeModelId;
    return this.store.catalogue()?.algorithms.find(item => item.id === active)?.name ?? active ?? '—';
  }
  protected selectedAlgorithm() {
    return this.store.catalogue()?.algorithms.find(item => item.id === this.store.selectedModelId());
  }
  protected valueOf(event: Event): string { return (event.target as HTMLSelectElement).value; }
  protected canSave(): boolean {
    const selected = this.selectedAlgorithm();
    return !!selected?.isLoaded && selected.id !== this.store.workspaceModel()?.activeModelId;
  }
  protected save(): void { if (this.canSave()) this.store.setActiveModel(this.store.selectedModelId()); }
  protected barWidth(value: number): number { return Math.min(100, Math.max(2, value * 100)); }
}
