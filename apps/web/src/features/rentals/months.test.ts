import { describe, expect, it } from 'vitest';
import { monthLabel, monthsText } from './months';

describe('monthsText', () => {
  it('names a run of months as a range, others one by one', () => {
    expect(monthsText([6, 7, 8, 9, 10])).toBe('Jun–Oct');
    expect(monthsText([12, 1])).toBe('Jan, Dec');
    expect(monthsText([])).toBe('every month');
  });

  it('labels a month', () => {
    expect(monthLabel('2026-06')).toBe('Jun 2026');
  });
});
