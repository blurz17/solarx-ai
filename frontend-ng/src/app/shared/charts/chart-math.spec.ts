import { bandPath, chartGeometry, dateTicks, linePath, niceTicks, scaleDate, scaleLinear } from './chart-math';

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
});
