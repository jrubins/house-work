import { describe, expect, it } from 'vitest';
import { CATALOG, catalogKeyFor } from './checklist.ts';

describe('catalogKeyFor', () => {
  const key = (name: string, catalogKey: string | null = null) =>
    catalogKeyFor({ name, catalogKey });

  it('recognises components added before the checklist by their names', () => {
    expect(key('Furnace – 2nd Floor')).toBe('furnace');
    expect(key('Rheem 50 gal water heater')).toBe('water_heater');
    expect(key('Backup sump pump')).toBe('backup_sump_pump');
    expect(key('Sump pump')).toBe('sump_pump');
    expect(key('Kitchen fridge')).toBe('refrigerator');
    expect(key('Mystery box')).toBeNull();
  });

  it('prefers the catalog key a component was given', () => {
    expect(key('Unit 2', 'heat_pump')).toBe('heat_pump');
  });

  it('has unique keys', () => {
    expect(new Set(CATALOG.map((i) => i.key)).size).toBe(CATALOG.length);
  });
});
