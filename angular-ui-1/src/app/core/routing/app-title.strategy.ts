import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

@Injectable()
export class AppTitleStrategy extends TitleStrategy {
  private readonly documentTitle = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);
    if (!title) {
      this.documentTitle.setTitle('SolarX — Intelligent Solar Performance, Loss Diagnostics & Forecasting');
      return;
    }
    this.documentTitle.setTitle(title.includes('SolarX') ? title : `${title} · SolarX`);
  }
}
