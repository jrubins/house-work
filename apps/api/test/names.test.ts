import { describe, expect, it } from 'vitest';
import { findByName, matchName, normalizeInvoiceNumber, normalizeName } from '../src/lib/names.ts';

describe('normalizeName', () => {
  it('ignores case, punctuation and business suffixes', () => {
    expect(normalizeName('Brightline Plumbing, LLC')).toBe('brightline plumbing');
    expect(normalizeName('The Oak & Stone Co.')).toBe('oak and stone');
    expect(normalizeName('  Furnace – 2nd Floor ')).toBe('furnace 2nd floor');
  });
});

describe('matchName', () => {
  it.each([
    ['Brightline Plumbing LLC', 'Brightline Plumbing', 'exact'],
    ['Office', 'Main Office', 'close'],
    ['Etruscan Plumbng', 'Etruscan Plumbing', 'close'],
    ['Abt', 'Abt Electronics', null],
    ['Kitchen', 'Basement', null],
  ])('%s vs %s → %s', (wanted, candidate, expected) => {
    expect(matchName(wanted, candidate)).toBe(expected);
  });
});

describe('findByName', () => {
  it('puts exact matches before close ones', () => {
    const rooms = [
      { id: 1, name: 'Main Office' },
      { id: 2, name: 'Office' },
      { id: 3, name: 'Kitchen' },
    ];
    expect(findByName('office', rooms).map((r) => [r.id, r.match])).toEqual([
      [2, 'exact'],
      [1, 'close'],
    ]);
  });
});

describe('normalizeInvoiceNumber', () => {
  it('treats #621, 621 and "6-21" alike', () => {
    expect(normalizeInvoiceNumber('#621')).toBe('621');
    expect(normalizeInvoiceNumber(' 6-21 '.trim())).toBe('621');
    expect(normalizeInvoiceNumber('NH-20931')).toBe('nh20931');
  });
});
