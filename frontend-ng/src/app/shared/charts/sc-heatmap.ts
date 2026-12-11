import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { heatmapColor } from './chart-math';

@Component({
  selector: 'sc-heatmap', standalone: true, imports: [DecimalPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (features().length && matrix().length) {
      <div class="heatmap-wrap" role="img" [attr.aria-label]="ariaLabel()">
        <table class="heatmap"><thead><tr><th></th>@for (feature of features(); track feature) { <th class="column-label">{{ feature }}</th> }</tr></thead>
          <tbody>@for (feature of features(); track feature; let row = $index) { <tr><th class="row-label">{{ feature }}</th>@for (column of features(); track column; let col = $index) { @let value = matrix()[row]?.[col] ?? 0; <td [style.background-color]="color(value)" [attr.aria-label]="feature + ' × ' + column + ': ' + (value | number:'1.2-2')" [title]="feature + ' × ' + column + ': ' + (value | number:'1.2-2')">{{ value | number:'1.2-2' }}</td> }</tr> }</tbody>
        </table>
      </div>
    } @else { <p class="empty">No correlation data in this date range.</p> }
  `,
  styles: [`:host{display:block}.heatmap-wrap{overflow:auto}.heatmap{border-collapse:separate;border-spacing:4px;margin:auto}.heatmap th{max-width:110px;padding:6px;color:var(--sc-text-secondary);font:500 10px Inter,system-ui,sans-serif}.column-label{writing-mode:vertical-rl;transform:rotate(180deg);height:94px;text-align:left}.row-label{text-align:right;white-space:nowrap}.heatmap td{min-width:52px;height:40px;border-radius:4px;text-align:center;color:var(--sc-green-900);font:500 11px Inter,system-ui,sans-serif}.empty{min-height:160px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}`],
})
export class ScHeatmapComponent {
  readonly features = input<string[]>([]);
  readonly matrix = input<number[][]>([]);
  readonly ariaLabel = input('Feature correlation heatmap');
  color(value: number): string { return heatmapColor(value); }
}
