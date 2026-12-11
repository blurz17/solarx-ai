import { TestBed } from '@angular/core/testing';
import { ScScatterPlotComponent } from './sc-scatter-plot';

describe('ScScatterPlotComponent', () => {
  it('caps rendered points at 2000 deterministically and reports sampling', async () => {
    const fixture = TestBed.createComponent(ScScatterPlotComponent);
    const points = Array.from({ length: 2501 }, (_, index) => ({ x: index, y: index % 20, panelId: `p-${index}`, timestamp: '2020-06-01T00:00:00Z' }));
    fixture.componentRef.setInput('points', points);
    fixture.componentRef.setInput('totalPoints', 10000);
    fixture.componentRef.setInput('sampled', true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('circle.point')).toHaveLength(2000);
    expect(fixture.nativeElement.textContent).toContain('Showing 2,000 of 10,000 points (sampled)');
  });

  it('handles empty and equal-valued point sets', async () => {
    const fixture = TestBed.createComponent(ScScatterPlotComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No scatter points');
    fixture.componentRef.setInput('points', [{ x: 1, y: 1, panelId: 'p', timestamp: 'now' }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('circle.point')).toHaveLength(1);
    expect(Number.isFinite(fixture.componentInstance.xScale().map(1))).toBe(true);
  });
});
