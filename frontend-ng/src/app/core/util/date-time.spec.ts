import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, parseDateOnly } from './date-time';

describe('date-time formatting', () => {
  it('parses valid yyyy-MM-dd values as UTC calendar dates', () => {
    expect(parseDateOnly('2026-12-11')?.toISOString()).toBe('2026-12-11T00:00:00.000Z');
  });

  it.each(['2026-02-29', '2026-13-01', '2026-1-01', 'not-a-date'])('rejects invalid date-only input %s', (value) => {
    expect(parseDateOnly(value)).toBeNull();
  });

  it('formats calendar days without timezone drift', () => {
    expect(formatDate('2026-12-11')).toBe('Dec 11, 2026');
  });

  it('returns the original string if a date-only value is invalid', () => {
    expect(formatDate('2026-02-29')).toBe('2026-02-29');
  });

  it('formats ISO instants consistently in UTC', () => {
    expect(formatDateTime('2026-12-11T03:04:00Z')).toBe('Dec 11, 2026, 3:04 AM UTC');
  });

  it('returns the original string for an invalid instant', () => {
    expect(formatDateTime('not-an-instant')).toBe('not-an-instant');
  });
});
