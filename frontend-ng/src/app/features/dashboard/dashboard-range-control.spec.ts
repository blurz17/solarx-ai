import { TestBed } from '@angular/core/testing';
import { DashboardRangeControlComponent } from './dashboard-range-control';
import { AnalyticsRange } from './dashboard-model';

describe('DashboardRangeControlComponent', () => {
  it('emits native date input changes and day/week granularity', async () => {
    const fixture = TestBed.createComponent(DashboardRangeControlComponent);
    fixture.componentRef.setInput('range', { from: '2020-06-01', to: '2020-06-30' });
    fixture.componentRef.setInput('showGranularity', true);
    const ranges: unknown[] = [];
    const granularities: unknown[] = [];
    fixture.componentInstance.rangeChange.subscribe(value => ranges.push(value));
    fixture.componentInstance.granularityChange.subscribe(value => granularities.push(value));
    fixture.detectChanges();
    const from = fixture.nativeElement.querySelector('[aria-label="From date"]') as HTMLInputElement;
    from.value = '2020-06-02';
    from.dispatchEvent(new Event('change'));
    fixture.nativeElement.querySelector('button:nth-of-type(2)').click();
    expect(ranges).toEqual([{ from: '2020-06-02', to: '2020-06-30' }]);
    expect(granularities).toEqual(['week']);
  });

  it('lets the user reach an earlier window in two steps without deadlocking (regression: committed-range merge)', async () => {
    // The live bug: moving from Nov/Dec 2026 to June 2020 one field at a time can never
    // complete, because each edit is merged into the last COMMITTED range and rejected.
    // Edits must merge into the last DOM value instead.
    const fixture = TestBed.createComponent(DashboardRangeControlComponent);
    fixture.componentRef.setInput('range', { from: '2026-11-12', to: '2026-12-11' });
    const ranges: AnalyticsRange[] = [];
    fixture.componentInstance.rangeChange.subscribe(value => ranges.push(value));
    fixture.detectChanges();
    const inputs = fixture.nativeElement.querySelectorAll('input[type="date"]');
    const from = inputs[0] as HTMLInputElement;
    const to = inputs[1] as HTMLInputElement;

    // Step 1: user sets from → June 1 (to is still Dec 2026 in the DOM — a >366-day pair).
    from.value = '2020-06-01';
    from.dispatchEvent(new Event('change'));
    // Step 2: user sets to → June 30. The pair the user now intends is valid.
    to.value = '2020-06-30';
    to.dispatchEvent(new Event('change'));

    expect(ranges).toEqual([
      { from: '2020-06-01', to: '2026-12-11' },
      { from: '2020-06-01', to: '2020-06-30' },
    ]);
  });
});
