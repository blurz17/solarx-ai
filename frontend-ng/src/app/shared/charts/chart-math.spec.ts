import { bandPath, boxPlotGeometry, chartGeometry, dateTicks, heatmapColor, heatmapLabelColor, linePath, niceTicks, scaleDate, scaleLinear, scatterSample } from './chart-math';

describe('chart math', () => {
  it('creates pleasant numeric ticks including zero-crossing data', () => {
    expect(niceTicks(-3, 9, 5)).toEqual([0, 5]);
    expect(niceTicks(0, 0)).toEqual([0]);
    expect(niceTicks(Number.NaN, 1)).toEqual([]);
  });

  it('handles linear scale empty, single, and equal values without NaN', () => {
    expect(scaleLinear([], [0, 100]).map(0)).toBe(0);
    expect(scaleLinear([4], [0, 100]).map(4)).toBe(50);
    expect(scaleLinear([2, 2], [0, 10]).map(2)).toBe(5);
    expect(scaleLinear([0, 10], [0, 100]).map(5)).toBe(50);
  });

  it('maps dates and produces stable date ticks including a singleton', () => {
    const scale = scaleDate(['2020-06-01', '2020-06-30'], [0, 290]);
    expect(scale.map(Date.parse('2020-06-01'))).toBe(0);
    expect(scale.map(Date.parse('2020-06-30'))).toBe(290);
    expect(dateTicks(['2020-06-01', '2020-06-30'], 4)).toEqual(['2020-06-14', '2020-06-28']);
    expect(dateTicks(['2020-06-01'])).toEqual(['2020-06-01']);
    expect(dateTicks([])).toEqual([]);
  });

  it('builds deterministic line and band path geometry', () => {
    const x = scaleLinear([0, 1], [0, 100]);
    const y = scaleLinear([0, 10], [100, 0]);
    expect(linePath([{ x: 0, y: 0 }, { x: 1, y: 10 }], x, y)).toBe('M0,100 L100,0');
    expect(bandPath([{ x: 0, lower: 2, upper: 8 }, { x: 1, lower: 3, upper: 9 }], x, y)).toBe('M0,20 L100,10 L100,70 L0,80 Z');
    expect(bandPath([], x, y)).toBe('');
    expect(chartGeometry([{ x: 0, y: 3 }], 300, 180).path).toBe('M164,83');
  });

  it('shares box plot geometry, including all-equal and outlier positions', () => {
    expect(boxPlotGeometry([
      { min: 0, q1: 2, median: 4, q3: 6, max: 8, outliers: [10] },
      { min: 5, q1: 5, median: 5, q3: 5, max: 5, outliers: [] },
    ], [0, 100])).toEqual([
      { minX: 3.7037037037037033, q1X: 22.22222222222222, medianX: 40.74074074074075, q3X: 59.25925925925925, maxX: 77.77777777777779, outlierXs: [96.29629629629629] },
      { minX: 50, q1X: 50, medianX: 50, q3X: 50, maxX: 50, outlierXs: [] },
    ]);
    expect(boxPlotGeometry([], [0, 100])).toEqual([]);
    expect(boxPlotGeometry([{ min: 2, q1: 2, median: 2, q3: 2, max: 2, outliers: [] }], [0, 100])[0].medianX).toBe(50);
  });

  it('provides a deterministic scatter slice and clamps the correlation ramp', () => {
    expect(scatterSample([0, 1, 2, 3, 4], 3)).toEqual([0, 2, 4]);
    expect(scatterSample([0, 1], 2000)).toEqual([0, 1]);
    expect(scatterSample([1, 2], 0)).toEqual([]);
    expect(heatmapColor(-1)).toBe('#2166ac');
    expect(heatmapColor(0)).toBe('#f7f7f7');
    expect(heatmapColor(1)).toBe('#b2182b');
    expect(heatmapColor(5)).toBe('#b2182b');
    expect(heatmapLabelColor(0.9)).toBe('#ffffff');
    expect(heatmapLabelColor(0)).toBe('#18212b');
    expect(heatmapLabelColor(0.6)).toBe('#18212b');
    expect(heatmapLabelColor(-0.6)).toBe('#18212b');
  });

  it('draws whiskers to the non-outlier endpoints when the range includes outliers', () => {
    const [geometry] = boxPlotGeometry([
      { min: 0, whiskerMin: 1, q1: 2, median: 4, q3: 6, whiskerMax: 8, max: 10, outliers: [0, 10] },
    ], [0, 100]);
    expect(geometry.minX).toBeLessThan(geometry.q1X);
    expect(geometry.maxX).toBeGreaterThan(geometry.q3X);
    expect(geometry.minX).toBeGreaterThan(0);
    expect(geometry.maxX).toBeLessThan(100);
  });
});
