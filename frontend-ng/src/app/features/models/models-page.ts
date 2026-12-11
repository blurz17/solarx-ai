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
    <sc-page-heading title="Model evaluation" subtitle="Workspace performance and available model benchmarks." />
    @if (store.status() === 'loading' && !store.evaluation()) {
      <section class="card loading" aria-live="polite">Loading model evaluation…</section>
    } @else if (store.status() === 'error' && !store.evaluation()) {
      <section class="card" role="alert"><h2>Could not load model evaluation</h2><p>{{ store.error()?.detail || store.error()?.code }}</p><button (click)="store.load()">Retry</button></section>
    } @else {
      @if (store.status() === 'loading') { <p class="refresh" role="status">Refreshing model evaluation…</p> }
      <div class="layout">
        <section class="card evaluation" aria-labelledby="evaluation-title">
          <h2 id="evaluation-title">Workspace evaluation</h2>
          @if (store.evaluation()?.metrics; as metrics) {
            <dl class="metrics">
              @for (metric of metricItems; track metric.key) {
                <div><dt>{{ metric.label }}</dt><dd>{{ metricValue(metrics[metric.key]) }}</dd></div>
              }
              <div><dt>Samples</dt><dd>{{ metrics.samples | number:'1.0-0' }}</dd></div>
            </dl>
            @if (store.evaluation()?.dataset; as dataset) { <p class="dataset">{{ dataset.rows | number:'1.0-0' }} rows · {{ dataset.from }} → {{ dataset.to }}</p> }
          } @else {
            <p class="empty">Awaiting your first processed dataset</p>
            @if (store.evaluation()?.dataset; as dataset) { <p class="dataset">{{ dataset.rows | number:'1.0-0' }} rows · {{ dataset.from }} → {{ dataset.to }}</p> }
          }
        </section>

        <section class="card selector" aria-labelledby="selector-title">
          <div class="section-heading"><h2 id="selector-title">Active model</h2><span class="badge">{{ store.workspaceModel()?.configured ? 'Configured' : 'Awaiting' }}</span></div>
          <p class="current">Current model: <strong>{{ currentModelName() }}</strong></p>
          <label for="model-choice">Choose a model</label>
          <select id="model-choice" [value]="store.selectedModelId()" [disabled]="store.saving() || !store.catalogue()" (change)="store.selectModel(valueOf($event))">
            @for (algorithm of store.catalogue()?.algorithms ?? []; track algorithm.id) {
              <option [value]="algorithm.id" [disabled]="!algorithm.isLoaded">{{ algorithm.name }}{{ algorithm.isLoaded ? '' : ' — not loaded' }}</option>
            }
          </select>
          @if (selectedAlgorithm(); as algorithm) { @if (!algorithm.isLoaded) { <p class="hint" [id]="'unloaded-' + algorithm.id">This algorithm is not loaded and cannot be selected.</p> } }
          @if (store.saveError(); as error) { <p class="error" role="alert">{{ error.detail || error.code }}</p> }
          <button class="primary" [disabled]="store.saving() || !canSave()" (click)="save()">{{ store.saving() ? 'Saving…' : 'Save model' }}</button>
        </section>

        <section class="card wide" aria-labelledby="benchmarks-title">
          <h2 id="benchmarks-title">Workspace benchmarks</h2>
          @if (store.activeBenchmarks().length) {
            <div class="table-wrap"><table><thead><tr><th>Algorithm</th><th>Name</th><th>Winner</th><th>Active</th><th>Test MAE</th><th>Test R²</th></tr></thead><tbody>
              @for (benchmark of store.activeBenchmarks(); track benchmark.algorithm) {
                <tr><td>{{ benchmark.algorithm }}</td><td>{{ benchmark.name }}</td><td>@if (benchmark.isWinner) { <span class="badge">Winner</span> } @else { <span class="muted">—</span> }</td><td>@if (benchmark.isActive) { <span class="badge">Active</span> } @else { <span class="muted">—</span> }</td><td>{{ benchmark.testMae | number:'1.0-4' }}</td><td>{{ benchmark.testR2 | number:'1.0-4' }}</td></tr>
              }
            </tbody></table></div>
          } @else { <p class="empty">No workspace benchmarks are available.</p> }
        </section>

        <section class="card wide" aria-labelledby="importance-title">
          <h2 id="importance-title">Feature importances</h2>
          @if (store.evaluation()?.featureImportances?.length; as count) {
            <ul class="importance-list" aria-label="Feature importance values">
              @for (item of store.evaluation()?.featureImportances ?? []; track item.feature) {
                <li><div class="importance-label"><span>{{ item.label }}</span><span>{{ item.importance | number:'1.0-4' }}</span></div><div class="track" role="img" [attr.aria-label]="item.label + ': ' + item.importance"><span [style.width.%]="barWidth(item.importance)"></span></div></li>
              }
            </ul>
          } @else { <p class="empty">No feature importance values were returned.</p> }
        </section>

        <details class="card wide full-benchmarks">
          <summary>Full benchmark table</summary>
          @if (store.catalogue()?.benchmarks?.length) {
            <div class="table-wrap"><table><thead><tr><th>Algorithm</th><th>Name</th><th>Train MAE</th><th>Validation MAE</th><th>Test MAE</th><th>Train RMSE</th><th>Validation RMSE</th><th>Test RMSE</th><th>Train R²</th><th>Validation R²</th><th>Test R²</th><th>Notes</th></tr></thead><tbody>
              @for (benchmark of store.catalogue()?.benchmarks ?? []; track benchmark.algorithm) {
                <tr [class.winner-row]="benchmark.isWinner"><td>{{ benchmark.algorithm }}</td><td>{{ benchmark.name }} @if (benchmark.isWinner) { <span class="badge">Winner</span> }</td><td>{{ benchmark.trainMae | number:'1.0-4' }}</td><td>{{ benchmark.valMae | number:'1.0-4' }}</td><td>{{ benchmark.testMae | number:'1.0-4' }}</td><td>{{ benchmark.trainRmse | number:'1.0-4' }}</td><td>{{ benchmark.valRmse | number:'1.0-4' }}</td><td>{{ benchmark.testRmse | number:'1.0-4' }}</td><td>{{ benchmark.trainR2 | number:'1.0-4' }}</td><td>{{ benchmark.valR2 | number:'1.0-4' }}</td><td>{{ benchmark.testR2 | number:'1.0-4' }}</td><td>{{ benchmark.notes }}</td></tr>
              }
            </tbody></table></div>
          } @else { <p class="empty">No full benchmark results were returned.</p> }
        </details>
      </div>
    }
  `,
  styles: [`
     :host{display:block;min-width:0}.refresh{color:var(--sc-green-700);font-size:13px}.layout{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;margin-top:22px}.card{min-width:0;padding:20px 22px;background:var(--sc-bg-surface);border:1px solid var(--sc-input-border);border-radius:12px}.wide{grid-column:1/-1}h2{margin:0 0 16px;color:var(--sc-text-primary);font:600 17px Inter,system-ui,sans-serif}.section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.section-heading h2{margin:0}.badge{display:inline-flex;padding:4px 9px;border-radius:20px;background:var(--sc-mint);color:var(--sc-green-900);font-size:11px;font-weight:600;white-space:nowrap}.metrics{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:20px 0}.metrics div{min-width:0;padding:12px;border-radius:8px;background:var(--sc-bg-app)}dt{color:var(--sc-text-secondary);font-size:12px}dd{margin:6px 0 0;color:var(--sc-text-primary);font-size:18px;font-weight:600;overflow-wrap:anywhere}.dataset,.current,.hint,.empty{color:var(--sc-text-secondary);font-size:13px}.current{margin:16px 0;overflow-wrap:anywhere}.selector label{display:block;margin-bottom:6px;color:var(--sc-text-secondary);font-size:12px}select{box-sizing:border-box;width:100%;min-height:44px;padding:8px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-bg-surface);color:var(--sc-text-primary);font:14px Inter,system-ui,sans-serif}select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--sc-green-500);outline-offset:2px}.primary,button{min-height:44px;margin-top:12px;padding:0 14px;border:1px solid var(--sc-input-border);border-radius:8px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}.primary:disabled{opacity:.55;cursor:not-allowed}.error{padding:10px;border:1px solid var(--sc-green-300);border-radius:8px;background:var(--sc-mint);color:var(--sc-green-900);font-size:13px}.table-wrap{max-width:100%;overflow-x:auto;overscroll-behavior-x:contain}table{width:100%;border-collapse:collapse;font-size:12px;text-align:left}th,td{padding:10px 12px;border-bottom:1px solid var(--sc-input-border);white-space:nowrap}th{color:var(--sc-text-secondary);font-weight:600}.muted{color:var(--sc-text-secondary)}.importance-list{display:grid;gap:14px;margin:18px 0 0;padding:0;list-style:none}.importance-label{display:flex;justify-content:space-between;gap:10px;margin-bottom:6px;color:var(--sc-text-primary);font-size:13px}.track{height:9px;overflow:hidden;border-radius:8px;background:var(--sc-chart-grid)}.track span{display:block;height:100%;background:var(--sc-chart-1)}details summary{color:var(--sc-text-primary);font-weight:600;cursor:pointer}.full-benchmarks>div{margin-top:16px}.winner-row{background:var(--sc-mint)}.loading{margin-top:22px;color:var(--sc-text-secondary)}@media(max-width:1023px){.layout{grid-template-columns:1fr}.wide{grid-column:auto}.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:767px){.metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.card{padding:16px}}
  `],
})
export class ModelsPage {
  protected readonly store = inject(ModelsStore);
  protected readonly metricItems: { key: 'mae' | 'rmse' | 'r2' | 'mape'; label: string }[] = [
    { key: 'mae', label: 'MAE' }, { key: 'rmse', label: 'RMSE' }, { key: 'r2', label: 'R²' }, { key: 'mape', label: 'MAPE' },
  ];

  protected metricValue(value: number | null | undefined): string { return value == null ? '—' : value.toLocaleString('en-US', { maximumFractionDigits: 4 }); }
  protected currentModelName(): string { const active = this.store.workspaceModel()?.activeModelId; return this.store.catalogue()?.algorithms.find(item => item.id === active)?.name ?? active ?? '—'; }
  protected selectedAlgorithm() { return this.store.catalogue()?.algorithms.find(item => item.id === this.store.selectedModelId()); }
  protected valueOf(event: Event): string { return (event.target as HTMLSelectElement).value; }
  protected canSave(): boolean { const selected = this.selectedAlgorithm(); return !!selected?.isLoaded && selected.id !== this.store.workspaceModel()?.activeModelId; }
  protected save(): void { if (this.canSave()) this.store.setActiveModel(this.store.selectedModelId()); }
  protected barWidth(value: number): number { return value * 100; }
}
