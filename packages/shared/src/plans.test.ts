import { describe, expect, it } from 'vitest';
import { PlanInputSchema, planCovers, planEndsOn, planTerm } from './plans.ts';

const comfortClub = {
  startedOn: '2025-07-15',
  termMonths: 12,
  autoRenew: true,
  status: 'active' as const,
  endedOn: null,
};

describe('plan terms', () => {
  it('finds the current term of a renewing plan', () => {
    expect(planTerm(comfortClub, '2026-12-02')).toEqual({
      startsOn: '2026-07-15',
      renewsOn: '2027-07-15',
    });
    expect(planTerm(comfortClub, '2025-07-15').renewsOn).toBe('2026-07-15');
  });

  it('ends a plan that does not renew after its first term', () => {
    const once = { ...comfortClub, autoRenew: false };
    expect(planEndsOn(once)).toBe('2026-07-15');
    expect(planCovers(once, '2026-07-14')).toBe(true);
    expect(planCovers(once, '2026-07-15')).toBe(false);
    expect(planCovers(once, '2025-07-14')).toBe(false);
  });

  it('stops covering on the day a cancelled plan ended', () => {
    const cancelled = { ...comfortClub, status: 'cancelled' as const, endedOn: '2026-03-01' };
    expect(planCovers(cancelled, '2026-02-28')).toBe(true);
    expect(planCovers(cancelled, '2026-03-01')).toBe(false);
  });

  it('has no renewal for an open-ended plan', () => {
    expect(planTerm({ ...comfortClub, termMonths: null }, '2030-01-01')).toEqual({
      startsOn: '2025-07-15',
      renewsOn: null,
    });
  });
});

describe('PlanInputSchema', () => {
  it('reads a membership with its benefits', () => {
    const plan = PlanInputSchema.parse({
      name: 'Comfort Club',
      kind: 'maintenance',
      startedOn: '2025-07-15',
      termMonths: '12',
      priceCents: '189.00',
      billing: 'yearly',
      includedVisits: 2,
      visitLabel: 'tune-up',
      discountPercent: '15',
    });
    expect(plan).toMatchObject({
      termMonths: 12,
      priceCents: 18900,
      discountPercent: 15,
      autoRenew: true,
      status: 'active',
      componentIds: [],
    });
  });
});
