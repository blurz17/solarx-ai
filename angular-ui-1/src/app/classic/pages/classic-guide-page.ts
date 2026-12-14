import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { API_BASE_URL } from '../../core/http/api-config';

@Component({
  selector: 'sx-classic-guide-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sx-page" style="max-width:920px">
      <div class="sx-page-hd">
        <div>
          <h2>Guide</h2>
          <p>Quick operator reference for SolarX's three core AI workflows and REST API.</p>
        </div>
      </div>

      <section class="sx-card guide-body">
        <div>
          <strong>1. Power Simulator</strong> — Drag weather sliders (irradiation, air &amp; panel temperatures, cloud cover, humidity, wind speed, and sun hour) or pick a preset (<em>Clear Noon, Hot Afternoon, Cloudy, Morning</em>) to estimate expected AC power per inverter and across your full plant while comparing all 4 trained ML models side by side.
        </div>

        <div>
          <strong>2. Loss &amp; Health Audit</strong> — Compare recorded inverter AC output against the ML weather-adjusted baseline:
          <ul>
            <li><strong>Healthy (PR &ge; 90%):</strong> Output matches weather expectations — no maintenance needed.</li>
            <li><strong>Warning (PR 78%–90%):</strong> Moderate non-weather gap from thermal buildup (&gt; +24 °C), partial shading, or surface dust.</li>
            <li><strong>Critical (&lt; 78%) &amp; Outage (&le; 1 kW in active sun):</strong> Severe deficit or inverter trip — inspect breakers, DC fuses, and MPPT strings.</li>
          </ul>
          Sign in and click <strong>Upload CSV</strong> (max 20 MB) with columns <code class="font-mono code-inline">DATE_TIME, PLANT_ID, SOURCE_KEY, IRRADIATION, AC_POWER</code> to validate and audit custom plant logs.
        </div>

        <div>
          <strong>3. Solar Forecast (1–7 Days)</strong> — Choose any city preset, click <em>My GPS</em>, or enter custom latitude/longitude coordinates to fetch live meteorological forecasts (<em>Open-Meteo</em> with automatic <em>MET Norway</em> &amp; <em>Clear-Sky</em> failover) and generate hourly &amp; daily kWh generation schedules.
        </div>

        <div class="api-box">
          <strong>REST API v2 &amp; Interactive OpenAPI Docs</strong> — Powered by ASP.NET Core 10 Clean Architecture + Python FastAPI ML sidecar at
          <code class="font-mono code-inline">/api/v2</code>:
          <code class="font-mono code-inline">POST /predictions</code>,
          <code class="font-mono code-inline">POST /loss-assessments</code>,
          <code class="font-mono code-inline">GET /audits/demo</code>,
          <code class="font-mono code-inline">POST /datasets</code>,
          <code class="font-mono code-inline">GET /forecasts</code>,
          <code class="font-mono code-inline">GET /models</code>.
          Explore live Scalar OpenAPI docs at
          <a [href]="scalarUrl" target="_blank" rel="noopener" class="doc-link">{{ scalarUrl }}</a>.
        </div>
      </section>
    </div>
  `,
  styles: [`
    .guide-body{display:flex;flex-direction:column;gap:18px;font-size:14px;line-height:1.65}
    ul{margin:8px 0 8px 20px;padding:0;color:var(--sx-text-secondary)}
    li{margin-bottom:4px}
    .code-inline{font-size:12.5px;color:var(--sx-sky);padding:1px 5px;border-radius:5px;background:var(--sx-bg-subtle)}
    .api-box{padding-top:14px;border-top:1px solid var(--sx-border-subtle);color:var(--sx-text-secondary);font-size:13px}
    .api-box strong{color:var(--sx-text-primary)}
    .doc-link{color:var(--sx-sky);font-weight:700}
  `],
})
export class ClassicGuidePage {
  private readonly baseUrl = inject(API_BASE_URL);
  protected readonly scalarUrl = `${(this.baseUrl || 'https://solarx-ai.onrender.com').replace(/\/+$/, '')}/scalar/v1`;
}
