import { describe, expect, it } from 'vitest';
import { AddPaymentsInputSchema, paymentTotals } from './payments.ts';

describe('paymentTotals', () => {
  const zelle = (id: number, paidOn: string, amountCents: number) => ({
    id,
    paidOn,
    amountCents,
    method: 'zelle' as const,
  });

  it('adds up installments and finds when the balance was cleared', () => {
    const payments = [
      zelle(2, '2026-02-10', 260000),
      zelle(1, '2025-12-15', 500000),
      zelle(3, '2026-04-02', 271185),
    ];
    expect(paymentTotals(payments, 1031185)).toEqual({
      paidCents: 1031185,
      method: 'zelle',
      paidOffOn: '2026-04-02',
    });
    expect(paymentTotals(payments.slice(0, 2), 1031185).paidOffOn).toBeNull();
  });

  it('has no single method when payments mix them', () => {
    const mixed = [
      zelle(1, '2026-01-01', 100),
      { ...zelle(2, '2026-01-02', 100), method: 'card' as const },
    ];
    expect(paymentTotals(mixed, null)).toEqual({ paidCents: 200, method: null, paidOffOn: null });
  });
});

describe('AddPaymentsInputSchema', () => {
  it('reads dollar amounts and refuses zero', () => {
    const parsed = AddPaymentsInputSchema.parse({
      payments: [{ paidOn: '2025-12-15', amountCents: '5,000.00', method: 'transfer' }],
    });
    expect(parsed.payments[0]?.amountCents).toBe(500000);
    expect(
      AddPaymentsInputSchema.safeParse({
        payments: [{ paidOn: '2025-12-15', amountCents: '0', method: 'transfer' }],
      }).success,
    ).toBe(false);
  });
});
