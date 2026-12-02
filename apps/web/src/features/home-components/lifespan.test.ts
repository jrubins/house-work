import { describe, expect, it } from 'vitest';
import { formatAge, lifespan } from './lifespan';

describe('lifespan', () => {
  it('measures age against the expected life', () => {
    expect(lifespan('2015-03-12', 12, '2026-12-02')).toEqual({
      ageYears: 11.7,
      percentUsed: 98,
      stage: 'worn',
    });
    expect(lifespan('2017-06-01', 15, '2026-12-02')?.stage).toBe('ageing');
    expect(lifespan('2026-11-14', 20, '2026-12-02')?.stage).toBe('fresh');
  });

  it('needs both an install date and an expected life', () => {
    expect(lifespan(null, 12, '2026-12-02')).toBeNull();
    expect(lifespan('2015-03-12', null, '2026-12-02')).toBeNull();
  });

  it('describes ages', () => {
    expect(formatAge(0.1)).toBe('Less than a year');
    expect(formatAge(1)).toBe('1 year');
    expect(formatAge(11.7)).toBe('11.7 years');
  });
});
