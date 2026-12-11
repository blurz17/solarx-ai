import { describe, expect, it } from 'vitest';
import { formatInt, formatKw, formatKwh, formatPercent, formatRatio } from './number-format';

describe('number formatting', () => {
  it('formats integers with thousands separators', () => {
    expect(formatInt(1280)).toBe('1,280');
    expect(formatInt(-2345678.9)).toBe('-2,345,679');
  });

  it('formats power and energy with their contracted units', () => {
    expect(formatKw(12.345)).toBe('12.35 kW');
    expect(formatKwh(1280)).toBe('1,280 kWh');
  });

  it('formats percentages and converts ratios to percentages', () => {
    expect(formatPercent(12.345)).toBe('12.3%');
    expect(formatRatio(0.12345)).toBe('12.3%');
    expect(formatRatio(0.5, 0)).toBe('50%');
  });

  it('uses an em dash for non-finite numeric values', () => {
    expect(formatInt(Number.NaN)).toBe('—');
    expect(formatKw(Number.POSITIVE_INFINITY)).toBe('— kW');
    expect(formatKwh(Number.NaN)).toBe('— kWh');
    expect(formatPercent(Number.NaN)).toBe('—');
    expect(formatRatio(Number.NaN)).toBe('—');
  });
});
