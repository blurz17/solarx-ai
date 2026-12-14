import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GlobalErrorState } from './core/errors/global-error-state';
import { ThemeService } from './core/theme/theme.service';

@Component({
  selector: 'sc-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .global-error {
      position: fixed;
      bottom: 1rem;
      right: 1rem;
      max-width: 24rem;
      padding: 1rem 1.2rem;
      background: var(--sx-bg-card);
      border: 1px solid var(--sx-rose);
      border-radius: 12px;
      box-shadow: var(--sx-shadow-card);
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      z-index: 250;
    }
    .global-error strong { color: var(--sx-rose); font-size: 0.9rem; }
    .global-error p { margin: 0; font-size: 0.82rem; color: var(--sx-text-secondary); line-height: 1.45; }
    .global-error button {
      align-self: flex-start;
      padding: 0.35rem 0.75rem;
      border-radius: 8px;
      border: 1px solid var(--sx-border);
      background: var(--sx-bg-elevated);
      color: var(--sx-text-primary);
      cursor: pointer;
      font-size: 0.8rem;
      font-weight: 600;
    }
  `],
})
export class AppComponent {
  protected readonly errors = inject(GlobalErrorState);
  protected readonly _theme = inject(ThemeService);
}
