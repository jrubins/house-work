import { describe, expect, it } from 'vitest';
import { HomePeriodsInputSchema, homeUseOn, LeaseInputSchema, leaseStatus } from './rentals.ts';

describe('home periods', () => {
  const periods = [
    { use: 'residence' as const, startedOn: '2016-05-01', endedOn: '2022-08-15' },
    { use: 'rental' as const, startedOn: '2022-09-01', endedOn: null },
  ];

  it('tells how the home was used on a day', () => {
    expect(homeUseOn(periods, '2019-01-01')).toBe('residence');
    expect(homeUseOn(periods, '2022-08-15')).toBeNull();
    expect(homeUseOn(periods, '2026-12-03')).toBe('rental');
    expect(homeUseOn(periods, '2010-01-01')).toBeNull();
  });

  it('refuses overlapping periods, or an open-ended one before another', () => {
    expect(HomePeriodsInputSchema.safeParse({ periods }).success).toBe(true);
    const overlap = [{ ...periods[0], endedOn: '2023-01-01' }, periods[1]];
    expect(HomePeriodsInputSchema.safeParse({ periods: overlap }).success).toBe(false);
    const open = [{ ...periods[0], endedOn: '' }, periods[1]];
    expect(HomePeriodsInputSchema.safeParse({ periods: open }).success).toBe(false);
  });
});

describe('leases', () => {
  it('is upcoming, current, then ended once the tenants move out', () => {
    const lease = { startsOn: '2024-09-01', movedOutOn: '2025-08-31' };
    expect(leaseStatus(lease, '2024-08-01')).toBe('upcoming');
    expect(leaseStatus(lease, '2025-01-01')).toBe('current');
    expect(leaseStatus(lease, '2025-08-31')).toBe('ended');
    expect(leaseStatus({ ...lease, movedOutOn: null }, '2030-01-01')).toBe('current');
  });

  it('needs a tenant, and reads rent in dollars', () => {
    const lease = LeaseInputSchema.parse({
      startsOn: '2025-09-01',
      endsOn: '2026-08-31',
      rentCents: '3,200.00',
      tenants: [{ name: 'Sam Okafor' }],
    });
    expect(lease.rentCents).toBe(320000);
    expect(LeaseInputSchema.safeParse({ startsOn: '2025-09-01', tenants: [] }).success).toBe(false);
  });
});
