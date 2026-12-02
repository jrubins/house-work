import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, formatWorkDate, initials, plural, todayIso } from './format';

describe('formatMoney', () => {
  it('drops cents from whole amounts and keeps them otherwise', () => {
    expect(formatMoney(685000)).toBe('$6,850');
    expect(formatMoney(123456)).toBe('$1,234.56');
    expect(formatMoney(0)).toBe('$0');
    expect(formatMoney(null)).toBe('—');
  });
});

describe('formatDate', () => {
  it('formats calendar dates without shifting the day', () => {
    expect(formatDate('2026-11-14')).toBe('Nov 14, 2026');
    expect(formatDate('2026-01-01', 'dayMonth')).toBe('Jan 1');
    expect(formatDate('2026-12-31', 'monthYear')).toBe('Dec 2026');
  });
});

describe('formatWorkDate', () => {
  it('says "About" and drops the day when the date is a guess', () => {
    expect(formatWorkDate({ completedOn: '2026-11-14', dateApproximate: false })).toBe(
      'Nov 14, 2026',
    );
    expect(formatWorkDate({ completedOn: '2026-11-14', dateApproximate: true })).toBe(
      'About Nov 2026',
    );
  });
});

describe('todayIso', () => {
  it('returns a calendar date', () => {
    expect(todayIso(new Date(2026, 11, 2, 23, 30))).toBe('2026-12-02');
  });
});

describe('plural and initials', () => {
  it('words counts and names', () => {
    expect(plural(1, 'project')).toBe('1 project');
    expect(plural(3, 'project')).toBe('3 projects');
    expect(initials('Sam Miller')).toBe('SM');
    expect(initials('alex')).toBe('AL');
  });
});
