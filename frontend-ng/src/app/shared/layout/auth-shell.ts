import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'sc-auth-shell',
  standalone: true,
  imports: [RouterOutlet],
  template: `
    <a class="skip-link" href="#auth-main">Skip to sign-in form</a>
    <header class="auth-header">
      <div class="brand-lockup">
        <img src="/logo.svg" alt="" />
        <strong>SolarX</strong>
      </div>
      <span>AI Solar AC Power Prediction, Loss Diagnostics &amp; Forecasting</span>
    </header>
    <div class="auth-layout">
      <aside class="brand">
        <p class="eyebrow">SOLAR INTELLIGENCE PLATFORM</p>
        <h1>Predict power.<br />Expose hidden loss.</h1>
        <p class="lead">Turn standard inverter logs and open weather data into accurate AC baselines, root-cause fault audits, and 7-day solar forecasts.</p>
        <div class="array" aria-hidden="true">
          @for (cell of cells; track $index) { <i [class.glow]="$index === 2 || $index === 7 || $index === 12"></i> }
        </div>
        <p class="eyebrow">THREE CORE ML CAPABILITIES</p>
        <ul>
          <li><strong>Performance Estimation</strong> — 4 benchmarked regression models</li>
          <li><strong>Loss &amp; Fleet Audit</strong> — Catch 0-kW trips &amp; +24 °C thermal loss</li>
          <li><strong>7-Day Live Forecast</strong> — Open-Meteo &amp; MET Norway + NOCT physics</li>
        </ul>
        <small>Zero extra sensor hardware required · Powered by ASP.NET Core 10 &amp; FastAPI</small>
      </aside>
      <main id="auth-main" class="form-area" tabindex="-1">
        <section class="form-column"><router-outlet /></section>
      </main>
    </div>
  `,
  styles: [`
    :host{display:block;min-height:100vh;background:var(--sc-bg-surface)}
    .skip-link{position:fixed;z-index:50;top:8px;left:8px;transform:translateY(-150%);padding:12px 16px;background:#0F172A;color:#FFFFFF;border:2px solid #F59E0B;border-radius:10px}
    .skip-link:focus{transform:translateY(0)}
    .auth-header{height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 36px;background:#FFFFFF;border-bottom:1px solid #E2E8F0}
    .brand-lockup{display:flex;align-items:center;gap:11px;color:#0F172A}
    .brand-lockup img{width:34px;height:34px;border-radius:10px}
    .brand-lockup strong{font-family:var(--sx-font-display);font-size:21px;font-weight:800}
    .auth-header span{color:#475569;font-size:12.5px;font-weight:500}
    .auth-layout{min-height:calc(100vh - 76px);display:grid;grid-template-columns:minmax(400px,46%) 1fr}
    .brand{padding:52px 10%;background:radial-gradient(circle at 92% 10%,rgba(245,158,11,.22),transparent 42%),radial-gradient(circle at 8% 92%,rgba(14,165,233,.20),transparent 44%),linear-gradient(160deg,#0F172A 0%,#1E293B 100%);color:#FFFFFF;display:flex;flex-direction:column;justify-content:center}
    .brand h1{font-family:var(--sx-font-display);font-size:44px;font-weight:800;line-height:1.15;margin:16px 0 18px}
    .lead{color:#CBD5E1;font-size:16px;line-height:1.6;margin:0}
    .eyebrow{color:#FBBF24;font-size:11px;font-weight:700;letter-spacing:.1em;margin:0}
    .array{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:30px 0}
    .array i{height:38px;border-radius:6px;background:rgba(56,189,248,.20);border:1px solid rgba(56,189,248,.35)}
    .array i.glow{background:linear-gradient(135deg,rgba(245,158,11,.65),rgba(234,88,12,.55));border-color:#FBBF24}
    .brand ul{list-style:none;padding:0;margin:14px 0 0;display:grid;gap:10px}
    .brand li{font-size:14px;color:#E2E8F0}
    .brand li strong{color:#FFFFFF}
    .brand small{display:block;margin-top:26px;color:#94A3B8;font-size:12px}
    .form-area{display:grid;place-items:center;padding:36px;background:var(--sc-bg-app)}
    .form-column{width:min(440px,100%);padding:32px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:18px;box-shadow:var(--sx-shadow-card)}
    @media(max-width:1023px){.auth-layout{display:block}.brand{display:none}.auth-header span{display:none}.form-area{min-height:calc(100vh - 76px)}}
    @media(max-width:767px){.auth-header{padding:0 16px}.form-area{padding:20px 14px}.form-column{padding:22px}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShellComponent {
  protected readonly cells = Array.from({ length: 15 });
}
