import { TestBed } from '@angular/core/testing';
import { ScBoxPlotComponent } from './sc-box-plot';

describe('ScBoxPlotComponent', () => {
  it('renders one group per series and positioned outlier dots', async () => {
    const fixture = TestBed.createComponent(ScBoxPlotComponent);
    fixture.componentRef.setInput('series', [{ feature: 'irradiation', min: 0, q1: 2, median: 4, q3: 6, max: 8, outliers: [10] }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('rect.box')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('circle.outlier')).toHaveLength(1);
  });

  it('shows an honest empty state', async () => {
    const fixture = TestBed.createComponent(ScBoxPlotComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No quartile data');
  });
});
