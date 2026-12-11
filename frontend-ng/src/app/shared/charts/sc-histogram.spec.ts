import { TestBed } from '@angular/core/testing';
import { ScHistogramComponent } from './sc-histogram';

describe('ScHistogramComponent', () => {
  it('maps each bin to one bar and leaves zero-count bars at zero height', async () => {
    const fixture = TestBed.createComponent(ScHistogramComponent);
    fixture.componentRef.setInput('bins', [
      { from: 0, to: 1, count: 5 }, { from: 1, to: 2, count: 0 }, { from: 2, to: 3, count: 10 },
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelectorAll('rect.bar')).toHaveLength(3);
    expect(fixture.nativeElement.querySelectorAll('rect.bar')[1].getAttribute('height')).toBe('0');
  });

  it('renders the empty hint when there are no bins', async () => {
    const fixture = TestBed.createComponent(ScHistogramComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('No distribution data');
  });
});
