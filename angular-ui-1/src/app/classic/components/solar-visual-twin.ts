import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';

@Component({
  selector: 'sx-visual-twin',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-card twin-wrap">
      <svg viewBox="0 0 520 195" class="twin-svg" role="img" aria-label="Animated solar array digital twin">
        <defs>
          <linearGradient id="twinSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" [attr.stop-color]="irradiation() > 0.15 ? '#0284c7' : '#0f172a'" />
            <stop offset="65%" [attr.stop-color]="irradiation() > 0.15 ? '#38bdf8' : '#1e293b'" [attr.stop-opacity]="skyOpacity()" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
          <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fde047" stop-opacity="1" />
            <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="pvCell" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#1e3a8a" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="520" height="195" fill="url(#twinSky)" />

        <path d="M 65 135 Q 260 -45 455 135" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5" stroke-dasharray="5 5" />

        @if (irradiation() > 0.02) {
          <g>
            <line
              [attr.x1]="sunX()"
              [attr.y1]="sunY() - 8"
              x2="205"
              y2="140"
              stroke="#fde047"
              [attr.stroke-width]="1 + irradiation() * 2.2"
              [attr.stroke-opacity]="beamOpacity()"
              stroke-dasharray="6 4"
            />
            <circle [attr.cx]="sunX()" [attr.cy]="sunY() - 8" [attr.r]="20 + irradiation() * 14" fill="url(#sunGlow)" />
            <circle [attr.cx]="sunX()" [attr.cy]="sunY() - 8" r="11" fill="#fef08a" />
          </g>
        }

        @if (cloudCover() > 5) {
          <g [attr.opacity]="cloudOpacity()">
            <ellipse cx="170" cy="54" rx="44" ry="15" fill="#e2e8f0" />
            <ellipse cx="195" cy="48" rx="32" ry="16" fill="#f8fafc" />
            <ellipse cx="340" cy="64" rx="48" ry="15" fill="#cbd5e1" />
          </g>
        }

        <rect x="0" y="160" width="520" height="35" fill="#0b1324" />

        <g transform="translate(95, 104)">
          <line x1="45" y1="44" x2="45" y2="56" stroke="#94a3b8" stroke-width="4" />
          <line x1="155" y1="26" x2="155" y2="56" stroke="#94a3b8" stroke-width="4" />
          <polygon
            points="10,48 190,16 205,34 25,66"
            fill="url(#pvCell)"
            [attr.stroke]="irradiation() > 0.4 ? '#f59e0b' : '#38bdf8'"
            stroke-width="2"
          />
        </g>

        <path
          d="M 295 148 L 356 148"
          [attr.stroke]="powerKw() > 0 ? '#f59e0b' : '#475569'"
          stroke-width="2.5"
          [attr.stroke-dasharray]="powerKw() > 0 ? '6 3' : 'none'"
        />

        <rect
          x="356"
          y="118"
          width="146"
          height="58"
          rx="10"
          fill="#0f172a"
          [attr.stroke]="powerKw() > 0 ? '#10b981' : '#334155'"
          stroke-width="1.8"
        />
        <text x="369" y="136" font-size="9.5" font-weight="700" fill="#94a3b8">EXPECTED OUTPUT</text>
        <text x="369" y="156" font-size="15.5" font-weight="800" fill="#f59e0b" font-family="JetBrains Mono, monospace">
          {{ powerKw() | number:'1.0-2' }} kW
        </text>
        <text x="369" y="169" font-size="9.5" fill="#cbd5e1">
          {{ inverterCount() }}x Fleet: {{ totalKw() | number:'1.0-1' }} kW
        </text>
      </svg>
    </div>
  `,
  styles: [`.twin-wrap{padding:14px}.twin-svg{width:100%;height:auto;border-radius:12px;display:block}`],
})
export class SolarVisualTwinComponent {
  readonly irradiation = input<number>(0.95);
  readonly cloudCover = input<number>(10);
  readonly hour = input<number>(12);
  readonly powerKw = input<number>(0);
  readonly totalKw = input<number>(0);
  readonly inverterCount = input<number>(22);

  protected readonly t = computed(() => {
    const clamped = Math.max(5, Math.min(19, this.hour()));
    return (clamped - 5) / 14;
  });
  protected readonly sunX = computed(() => 65 + this.t() * 390);
  protected readonly sunY = computed(() => 145 - Math.sin(this.t() * Math.PI) * 105);
  protected readonly skyOpacity = computed(() => Math.max(0.18, Math.min(1, this.irradiation() / 1.0)));
  protected readonly cloudOpacity = computed(() => Math.min(0.88, this.cloudCover() / 110));
  protected readonly beamOpacity = computed(() => Math.max(0.12, 0.5 - this.cloudOpacity() * 0.4));
}
