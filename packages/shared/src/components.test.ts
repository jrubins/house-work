import { describe, expect, it } from 'vitest';
import { unitForWork } from './components.ts';

describe('unitForWork', () => {
  const units = [
    { id: 2, removedOn: '2025-12-04' },
    { id: 1, removedOn: '2015-03-10' },
  ];

  it('puts work on the unit that was installed at the time', () => {
    expect(unitForWork(units, '2012-06-01')).toBe(1);
    expect(unitForWork(units, '2025-10-14')).toBe(2);
    expect(unitForWork(units, '2026-01-20')).toBeNull();
  });

  it('puts the replacement itself on the new unit', () => {
    expect(unitForWork(units, '2025-12-04')).toBeNull();
    expect(unitForWork(units, '2015-03-10')).toBe(2);
  });
});
