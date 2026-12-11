import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { heatmapColor, heatmapLabelColor } from './chart-math';

const FEATURE_LABELS: Record<string, string> = {
  irradiation: 'Irradiation',
  moduleTemperature: 'Module temperature',
  ambientTemperature: 'Ambient temperature',
  relativeHumidity: 'Relative humidity',
  tempDiff: 'Temperature difference',
  cloudCover: 'Cloud cover',
  windSpeed: 'Wind speed',
  acPower: 'AC power',
};

@Component({
  selector: 'sc-heatmap', standalone: true, imports: [DecimalPipe], changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (features().length && matrix().length) {
      <div class="heatmap-layout" role="img" [attr.aria-label]="ariaLabel()">
        <div class="heatmap-wrap"><table class="heatmap"><thead><tr><th></th>@for (feature of features(); track feature) { <th class="column-label"><span>{{ featureLabel(feature) }}</span></th> }</tr></thead>
            <tbody>@for (feature of features(); track feature; let row = $index) { <tr><th class="row-label">{{ featureLabel(feature) }}</th>@for (column of features(); track column; let col = $index) { @let value = matrix()[row]?.[col] ?? 0; <td [style.background-color]="color(value)" [style.color]="labelColor(value)" [attr.aria-label]="featureLabel(feature) + ' × ' + featureLabel(column) + ': ' + (value | number:'1.2-2')" [title]="featureLabel(feature) + ' × ' + featureLabel(column) + ': ' + (value | number:'1.2-2')">{{ value | number:'1.2-2' }}</td> }</tr> }</tbody>
          </table>
        </div>
        <div class="legend" aria-label="Correlation scale: negative one blue, zero white, positive one red"><i></i><span class="legend-high">+1</span><span class="legend-mid">0</span><span class="legend-low">−1</span></div>
      </div>
    } @else { <p class="empty">No correlation data in this date range.</p> }
  `,
  styles: [`:host{display:block}.heatmap-layout{display:flex;align-items:center;justify-content:center;gap:14px}.heatmap-wrap{min-width:0;max-width:100%;overflow:auto}.heatmap{border-collapse:separate;border-spacing:4px;margin:auto}.heatmap th{max-width:110px;padding:6px;color:var(--sc-text-secondary);font:500 10px Inter,system-ui,sans-serif}.column-label{height:106px;min-width:54px;padding:0 8px 8px!important;vertical-align:bottom;text-align:left}.column-label span{display:inline-block;white-space:nowrap;transform:rotate(-45deg);transform-origin:left bottom}.row-label{text-align:right;white-space:nowrap}.heatmap td{min-width:52px;height:40px;border-radius:4px;text-align:center;font:600 11px Inter,system-ui,sans-serif}.legend{position:relative;flex:none;width:36px;height:180px;color:var(--sc-text-secondary);font:10px Inter,system-ui,sans-serif}.legend i{position:absolute;top:0;bottom:0;left:0;width:14px;border-radius:8px;background:linear-gradient(to top,#2166ac 0%,#f7f7f7 50%,#b2182b 100%);border:1px solid var(--sc-input-border)}.legend span{position:absolute;left:18px}.legend-high{top:0}.legend-mid{top:50%;transform:translateY(-50%)}.legend-low{bottom:0}.empty{min-height:160px;display:grid;place-items:center;color:var(--sc-text-secondary);font:14px Inter,system-ui,sans-serif}@media(max-width:600px){.heatmap-layout{justify-content:flex-start;gap:8px}.heatmap td{min-width:42px}.heatmap th{padding:4px}.column-label{min-width:46px}}`],
})
export class ScHeatmapComponent {
  readonly features = input<string[]>([]);
  readonly matrix = input<number[][]>([]);
  readonly ariaLabel = input('Feature correlation heatmap');
  color(value: number): string { return heatmapColor(value); }
  labelColor(value: number): string { return heatmapLabelColor(value); }
  featureLabel(feature: string): string { return FEATURE_LABELS[feature] ?? feature; }
}
