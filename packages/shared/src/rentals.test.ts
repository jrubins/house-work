import { describe, expect, it } from 'vitest';
import {
  HomePeriodsInputSchema,
  homeUseOn,
  LeaseInputSchema,
  leaseStatus,
  parseMonths,
  rentDue,
  rentSchedule,
} from './rentals.ts';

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
      terms: [{ startsOn: '2025-09-01', endsOn: '2026-08-31', rentCents: '3,200.00' }],
      tenants: [{ name: 'Sam Okafor' }],
    });
    expect(lease.terms[0]?.rentCents).toBe(320000);
    expect(
      LeaseInputSchema.safeParse({ terms: [{ startsOn: '2025-09-01' }], tenants: [] }).success,
    ).toBe(false);
  });

  it('keeps renewals in order, without overlaps', () => {
    const first = { startsOn: '2025-09-01', endsOn: '2026-08-31' };
    const tenants = [{ name: 'Sam' }];
    expect(
      LeaseInputSchema.safeParse({ terms: [first, { startsOn: '2026-09-01' }], tenants }).success,
    ).toBe(true);
    expect(
      LeaseInputSchema.safeParse({ terms: [first, { startsOn: '2026-08-01' }], tenants }).success,
    ).toBe(false);
  });
});

describe('rent due', () => {
  const charges = [{ label: 'Parking', amountCents: 10000, months: parseMonths('6-10') }];
  const lease = {
    startsOn: '2025-09-01',
    movedOutOn: null,
    terms: [
      { startsOn: '2025-09-01', endsOn: '2026-08-31', rentCents: 395000, charges },
      { startsOn: '2026-09-01', endsOn: '2027-08-31', rentCents: 400000, charges },
    ].map((t) => ({ ...t, signedOn: null, brokerFeeCents: null, document: null })),
  };

  it('reads month lists', () => {
    expect(parseMonths('6-10')).toEqual([6, 7, 8, 9, 10]);
    expect(parseMonths('1, 2,12')).toEqual([1, 2, 12]);
    expect(parseMonths('')).toEqual([]);
    expect(parseMonths('10-6')).toEqual([Number.NaN]);
  });

  it('adds seasonal charges, and follows the renewal', () => {
    expect(rentDue(lease, '2026-05')?.totalCents).toBe(395000);
    expect(rentDue(lease, '2026-06')).toEqual({
      rentCents: 395000,
      charges: [{ label: 'Parking', amountCents: 10000 }],
      totalCents: 405000,
    });
    expect(rentDue(lease, '2026-09')?.totalCents).toBe(410000);
    expect(rentDue(lease, '2025-08')).toBeNull();
    expect(rentDue({ ...lease, movedOutOn: '2026-07-01' }, '2026-07')).toBeNull();
  });

  it('compares what was due with what came in, month by month', () => {
    const received = [
      { kind: 'rent' as const, receivedOn: '2026-05-01', forMonth: null, amountCents: 395000 },
      {
        kind: 'rent' as const,
        receivedOn: '2026-06-02',
        forMonth: '2026-06-01',
        amountCents: 395000,
      },
      { kind: 'deposit' as const, receivedOn: '2026-06-02', forMonth: null, amountCents: 395000 },
    ];
    const schedule = rentSchedule(lease, received, '2026-07');
    expect(schedule.slice(-3)).toEqual([
      { month: '2026-05', dueCents: 395000, receivedCents: 395000 },
      { month: '2026-06', dueCents: 405000, receivedCents: 395000 },
      { month: '2026-07', dueCents: 405000, receivedCents: 0 },
    ]);
    expect(schedule[0]?.month).toBe('2025-09');
  });
});
