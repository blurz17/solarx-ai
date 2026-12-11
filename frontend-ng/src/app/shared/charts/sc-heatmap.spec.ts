import { TestBed } from '@angular/core/testing';
import { ScHeatmapComponent } from './sc-heatmap';

describe('ScHeatmapComponent', () => {
  it('renders the returned feature order and correlation cells', async () => {
    const fixture = TestBed.createComponent(ScHeatmapComponent);
    fixture.componentRef.setInput('features', ['irradiation', 'moduleTemperature']);
    fixture.componentRef.setInput('matrix', [[1, 0.94], [0.94, 1]]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('td')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('tbody tr th').textContent.trim()).toBe('irradiation');
  });

  it('shows an honest empty state', async () => {
    const fixture = TestBed.createComponent(ScHeatmapComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No correlation data');
  });
});
