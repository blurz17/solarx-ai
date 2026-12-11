import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../../core/http/api-config';
import { CleaningPage } from './cleaning-page';

const recommendation = { panelId: '00000000-0000-0000-0000-000000000001', inverterKey: 'inv-1', plantName: 'Demo Farm', soilingRatio: .25, lossPercent: 12, trend: -.2, priority: 87, band: 'urgent', reason: 'Dust accumulation on panel', recoverableKwh: 12, estimatedSaving: null, currency: null, lastCleanedAt: null, confidence: .9 };
const response = { generatedAt: '2026-12-11T00:00:00Z', summary: { urgent: 1, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 12 }, items: [recommendation] };
function setup() {
  TestBed.configureTestingModule({ imports: [CleaningPage], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://solarx.test' }] });
  const fixture = TestBed.createComponent(CleaningPage); const http = TestBed.inject(HttpTestingController); fixture.detectChanges();
  return { fixture, http };
}
function flushInitial(http: HttpTestingController, data = response) { http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush(data); }

describe('CleaningPage', () => {
  afterEach(() => TestBed.resetTestingModule());
  it('renders real summary and ranked fields, with honest direction and priority scale', () => {
    const { fixture, http } = setup();
    expect(fixture.nativeElement.textContent).toContain('Loading cleaning recommendations');
    flushInitial(http); fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('URGENT'); expect(text).toContain('12 kWh'); expect(text).toContain(recommendation.panelId);
    expect(text).toContain('Demo Farm'); expect(text).toContain('Decreasing'); expect(text).toContain('87/100');
    expect(fixture.nativeElement.textContent).toContain('URGENT 1');
    (fixture.nativeElement.querySelector('button.summary-chip') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[aria-pressed="true"]')?.textContent).toBe('All');
  });
  it('shows successful empty response as upload guidance', () => {
    const { fixture, http } = setup();
    flushInitial(http, { ...response, summary: { urgent: 0, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 0 }, items: [] }); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No recommendations returned');
    expect(fixture.nativeElement.textContent).toContain('If this workspace has no processed dataset');
    expect(fixture.nativeElement.querySelector('a[routerLink="/upload"]')).toBeTruthy();
  });
  it('preserves actual API failure and retries', () => {
    const { fixture, http } = setup();
    http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush({ title: 'server_problem', status: 503, detail: 'Recommendations unavailable.' }, { status: 503, statusText: 'Unavailable' });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Recommendations unavailable.');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush(response);
  });
  it('posts selected date/note, disables duplicate submit, closes on success and refreshes list', () => {
    const { fixture, http } = setup(); flushInitial(http); fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.secondary') as HTMLButtonElement).click(); fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Mark panel as cleaned');
    const form = fixture.nativeElement.querySelector('.dialog form') as HTMLFormElement;
    const date = fixture.nativeElement.querySelector('#cleaned-date') as HTMLInputElement;
    const note = fixture.nativeElement.querySelector('#cleaning-note') as HTMLTextAreaElement;
    expect(date.value).toMatch(/^\d{4}-\d{2}-\d{2}$/); date.value = '2026-12-10'; date.dispatchEvent(new Event('input'));
    note.value = 'Washed'; note.dispatchEvent(new Event('input')); form.requestSubmit(); fixture.detectChanges();
    const post = http.expectOne(request => request.method === 'POST');
    expect(post.request.url).toContain(recommendation.panelId); expect(post.request.body).toEqual({ cleanedAt: '2026-12-10', note: 'Washed' });
    expect((fixture.nativeElement.querySelector('.dialog button[type=submit]') as HTMLButtonElement).disabled).toBe(true);
    post.flush({ panelId: recommendation.panelId, lastCleanedAt: '2026-12-10' });
    http.expectOne(request => request.url.endsWith('/recommendations/cleaning')).flush({ ...response, summary: { urgent: 0, soon: 0, monitor: 0, ok: 0, totalRecoverableKwh: 0 }, items: [] });
    fixture.detectChanges(); expect(fixture.nativeElement.textContent).toContain('Panel marked as cleaned.'); expect(fixture.nativeElement.querySelector('[role=dialog]')).toBeNull();
  });
  it('moves focus into the acknowledgement dialog, traps tab, closes on Escape and restores focus', async () => {
    const { fixture, http } = setup(); flushInitial(http); fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('.table-wrap td button') as HTMLButtonElement;
    trigger.focus(); trigger.click(); fixture.detectChanges(); await Promise.resolve();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(fixture.nativeElement.querySelector('nav[aria-label="Cleaning pages"]').closest('[inert]')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('.table-wrap').hasAttribute('inert')).toBe(true);
    expect(fixture.nativeElement.querySelector('.backdrop').hasAttribute('inert')).toBe(false);
    const first = dialog.querySelector('input') as HTMLInputElement;
    expect(dialog.contains(document.activeElement)).toBe(true);
    first.focus(); const backwards = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }); dialog.dispatchEvent(backwards);
    expect(backwards.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(dialog.querySelector('button[type="submit"]'));
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); fixture.detectChanges(); await Promise.resolve();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement === trigger || document.activeElement === document.body).toBe(true);
  });
});
