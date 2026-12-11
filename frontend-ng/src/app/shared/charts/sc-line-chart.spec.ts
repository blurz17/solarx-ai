import { TestBed } from '@angular/core/testing';
import { ScLineChartComponent } from './sc-line-chart';

describe('ScLineChartComponent', () => {
  it('builds a stable single-series SVG path and accessible label', async () => {
    const fixture = TestBed.createComponent(ScLineChartComponent);
    fixture.componentRef.setInput('points', [{ x: '2020-06-01', y: 0.1 }, { x: '2020-06-30', y: 0.3 }]);
    fixture.componentRef.setInput('ariaLabel', 'Soiling ratio trend, 30 days');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.lineD()).toBe('M48,234.41379310344828 L624,39.586206896551744');
    expect(fixture.nativeElement.querySelector('figure').getAttribute('aria-label')).toBe('Soiling ratio trend, 30 days');
  });

  it('renders no path for an empty series', async () => {
    const fixture = TestBed.createComponent(ScLineChartComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.lineD()).toBe('');
    expect(fixture.componentInstance.bandD()).toBe('');
  });

  it('does not render a confidence shadow and leaves gaps for buckets without observations', async () => {
    const fixture = TestBed.createComponent(ScLineChartComponent);
    fixture.componentRef.setInput('points', [
      { x: '2020-06-01', y: 0.1, p90: 0.2 },
      { x: '2020-06-02', y: null, p90: null },
      { x: '2020-06-03', y: 0.3, p90: 0.4 },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.band')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('path.line')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('circle.dot')).toHaveLength(2);
  });

  it('keeps observed nodes positioned against the selected date range', async () => {
    const fixture = TestBed.createComponent(ScLineChartComponent);
    fixture.componentRef.setInput('points', [{ x: '2020-06-13', y: 0.1 }, { x: '2020-06-15', y: 0.3 }]);
    fixture.componentRef.setInput('xDomain', ['2020-06-01', '2020-06-30']);
    fixture.detectChanges();
    await fixture.whenStable();
    const chart = fixture.componentInstance;
    expect(chart.geometry().coordinates[0].x).toBeGreaterThan(48);
    expect(chart.geometry().coordinates[1].x).toBeLessThan(624);
    expect(chart.xTicks().map(tick => tick.label)).toEqual(expect.arrayContaining(['2020-06-01', '2020-06-30']));
  });
});
