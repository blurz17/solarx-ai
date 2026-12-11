import { TestBed } from '@angular/core/testing';
import { DashboardRangeControlComponent } from './dashboard-range-control';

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
});
