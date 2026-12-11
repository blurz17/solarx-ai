import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GlobalErrorState } from './core/errors/global-error-state';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet],
  selector: 'sc-root',
  standalone: true,
  templateUrl: './app.html',
  styles: [`.global-error{position:fixed;z-index:100;top:16px;right:16px;width:min(420px,calc(100vw - 32px));padding:16px;border:1px solid var(--sc-green-300);border-radius:10px;background:var(--sc-bg-surface);color:var(--sc-green-900);box-shadow:0 8px 28px rgb(23 63 53 / 16%)}.global-error p{margin:8px 0 12px;color:var(--sc-text-secondary);font-size:14px;line-height:1.5}.global-error button{min-height:40px;padding:0 14px;border:0;border-radius:7px;background:var(--sc-green-900);color:white;font-weight:600;cursor:pointer}`],
})
export class AppComponent {
  protected readonly errors = inject(GlobalErrorState);
}
