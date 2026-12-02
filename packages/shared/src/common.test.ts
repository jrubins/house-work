import { describe, expect, it } from 'vitest';
import {
  centsToMoneyInput,
  lineItemMoney,
  optionalDate,
  optionalInt,
  optionalMoney,
  optionalText,
  parseMoneyToCents,
  requiredMoney,
} from './common.ts';
import { addMonths } from './maintenance.ts';
import { ProjectInputSchema } from './projects.ts';

describe('parseMoneyToCents', () => {
  it.each([
    ['1,234.50', 123450],
    ['$85', 8500],
    ['85.5', 8550],
    [' 0.07 ', 7],
    ['6850.00', 685000],
  ])('reads %s as %i cents', (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected);
  });

  it.each([
    ['-600.00', -60000],
    ['-$85', -8500],
    ['(1,234.50)', -123450],
    ['-0', 0],
  ])('reads the credit %s as %i cents', (input, expected) => {
    expect(parseMoneyToCents(input)).toBe(expected);
  });

  it.each(['', 'abc', '1.234', '--5', '(5', '1.2.3'])('rejects %j', (input) => {
    expect(parseMoneyToCents(input)).toBeNaN();
  });
});

describe('money schemas', () => {
  it('treat numbers as cents and strings as dollars', () => {
    expect(requiredMoney.parse(1999)).toBe(1999);
    expect(requiredMoney.parse('19.99')).toBe(1999);
  });

  it('keep totals at zero or more, but let a line item be a credit', () => {
    expect(requiredMoney.safeParse('-5.00').success).toBe(false);
    expect(optionalMoney.safeParse(-500).success).toBe(false);
    expect(lineItemMoney.parse('(600.00)')).toBe(-60000);
    expect(lineItemMoney.parse(-60000)).toBe(-60000);
    expect(lineItemMoney.parse(centsToMoneyInput(-60000))).toBe(-60000);
  });

  it('turn an empty optional amount into null', () => {
    expect(optionalMoney.parse('')).toBeNull();
    expect(optionalMoney.parse(null)).toBeNull();
  });

  it('explain an unreadable amount', () => {
    const result = requiredMoney.safeParse('twelve');
    expect(result.error?.issues[0]?.message).toBe('Enter an amount like 1,250.00');
  });

  it('round-trip through a form field', () => {
    expect(centsToMoneyInput(123450)).toBe('1,234.50');
    expect(requiredMoney.parse(centsToMoneyInput(123450))).toBe(123450);
    expect(centsToMoneyInput(null)).toBe('');
  });
});

describe('optional fields', () => {
  it('normalize empty values to null', () => {
    expect(optionalText(10).parse('  ')).toBeNull();
    expect(optionalText(10).parse(undefined)).toBeNull();
    expect(optionalDate.parse('')).toBeNull();
    expect(optionalInt(1, 10).parse('')).toBeNull();
  });

  it('read numbers typed into a form', () => {
    expect(optionalInt(1, 150).parse(' 12 ')).toBe(12);
    expect(optionalInt(1, 150).safeParse('0').success).toBe(false);
    expect(optionalInt(1, 150).safeParse('1.5').success).toBe(false);
  });
});

describe('ProjectInputSchema', () => {
  const base = { title: 'New furnace', category: 'hvac', completedOn: '2026-11-14' };

  it('defaults components and line items to empty lists', () => {
    expect(ProjectInputSchema.parse(base)).toMatchObject({ components: [], lineItems: [] });
  });

  it('rejects a component listed twice', () => {
    const result = ProjectInputSchema.safeParse({
      ...base,
      components: [
        { componentId: 1, action: 'replaced' },
        { componentId: 1, action: 'serviced' },
      ],
    });
    expect(result.success).toBe(false);
  });
});

describe('addMonths', () => {
  it('adds months, keeping the day where the month allows', () => {
    expect(addMonths('2025-05-17', 6)).toBe('2025-11-17');
    expect(addMonths('2025-11-30', 3)).toBe('2026-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2025-06-01', 12)).toBe('2026-06-01');
  });
});
