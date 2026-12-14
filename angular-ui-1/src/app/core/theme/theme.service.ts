import { Injectable, signal } from '@angular/core';

const THEME_KEY = 'solarx_theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly darkState = signal<boolean>(this.readInitial());
  readonly isDark = this.darkState.asReadonly();

  constructor() {
    this.applyDom(this.darkState());
  }

  toggle(): void {
    const next = !this.darkState();
    this.darkState.set(next);
    this.applyDom(next);
    try {
      globalThis.localStorage?.setItem(THEME_KEY, next ? 'dark' : 'light');
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  setDark(dark: boolean): void {
    this.darkState.set(dark);
    this.applyDom(dark);
  }

  private readInitial(): boolean {
    try {
      const saved = globalThis.localStorage?.getItem(THEME_KEY);
      return saved === 'dark';
    } catch {
      return false;
    }
  }

  private applyDom(dark: boolean): void {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    }
  }
}
