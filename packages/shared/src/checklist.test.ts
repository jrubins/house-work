import { describe, expect, it } from 'vitest';
import { CATALOG, catalogKeyFor, catalogKeysFor } from './checklist.ts';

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

describe('new checklist items', () => {
  const key = (name: string) => catalogKeyFor({ name, catalogKey: null });

  it('tells window shades from windows, and bath fans from ceiling fans', () => {
    expect(key('Window shades')).toBe('window_coverings');
    expect(key('Living room windows')).toBe('windows');
    expect(key('Hall bath exhaust fan')).toBe('bath_exhaust_fans');
    expect(key('Bedroom ceiling fan')).toBe('ceiling_fans');
    expect(key('Hall bath toilet')).toBe('toilets');
    expect(key('Range hood light')).toBe('range_hood');
  });

  it('counts a component for each item it also is', () => {
    expect(
      catalogKeysFor({
        name: 'Nest Protect',
        catalogKey: 'smoke_detectors',
        alsoCatalogKeys: ['co_detectors'],
      }),
    ).toEqual(['smoke_detectors', 'co_detectors']);
  });
});
