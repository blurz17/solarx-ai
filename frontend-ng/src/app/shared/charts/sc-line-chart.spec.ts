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
});
