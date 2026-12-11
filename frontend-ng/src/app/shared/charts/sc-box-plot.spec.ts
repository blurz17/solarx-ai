import { TestBed } from '@angular/core/testing';
import { ScBoxPlotComponent } from './sc-box-plot';

describe('ScBoxPlotComponent', () => {
  it('renders one group per series and positioned outlier dots', async () => {
    const fixture = TestBed.createComponent(ScBoxPlotComponent);
    fixture.componentRef.setInput('series', [{ feature: 'irradiation', displayName: 'Irradiation', min: 0, whiskerMin: 1, q1: 2, median: 4, q3: 6, whiskerMax: 8, max: 10, outliers: [0, 10] }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('rect.box')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('circle.outlier')).toHaveLength(2);
    expect(fixture.nativeElement.querySelector('.feature').textContent.trim()).toBe('Irradiation');
    expect(fixture.nativeElement.textContent).toContain('lowest/highest non-outlier values');
    expect(fixture.nativeElement.querySelector('circle.outlier title').textContent).toContain('outlier value 0');
    expect(fixture.nativeElement.querySelectorAll('.value-label')).toHaveLength(5);
  });

  it('shows an honest empty state', async () => {
    const fixture = TestBed.createComponent(ScBoxPlotComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No quartile data');
  });

  it('coalesces repeated quartile and whisker labels at the same value', async () => {
    const fixture = TestBed.createComponent(ScBoxPlotComponent);
    fixture.componentRef.setInput('series', [{ feature: 'irradiation', min: 4, whiskerMin: 4, q1: 4, median: 4, q3: 4, whiskerMax: 4, max: 4, outliers: [] }]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('.value-label')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.value-label title').textContent).toContain('Lower whisker and Q1 and Median and Q3 and Upper whisker');
  });
});
