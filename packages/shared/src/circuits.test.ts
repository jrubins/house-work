import { describe, expect, it } from 'vitest';
import {
  CircuitInputSchema,
  circuitPosition,
  circuitsOverlap,
  isPanel,
  slotsOf,
} from './circuits.ts';

const at = (slot: number, poles = 1, tandem: 'A' | 'B' | null = null) => ({ slot, poles, tandem });

describe('circuit positions', () => {
  it('takes the slot below on the same side for a 2-pole breaker', () => {
    expect(slotsOf(at(1, 2))).toEqual([1, 3]);
    expect(circuitPosition(at(1, 2))).toBe('1/3');
    expect(circuitPosition(at(7))).toBe('7');
    expect(circuitPosition(at(14, 1, 'B'))).toBe('14B');
  });

  it('finds breakers that would share a slot', () => {
    expect(circuitsOverlap(at(1, 2), at(3))).toBe(true);
    expect(circuitsOverlap(at(1, 2), at(2))).toBe(false);
    expect(circuitsOverlap(at(14, 1, 'A'), at(14, 1, 'B'))).toBe(false);
    expect(circuitsOverlap(at(14, 1, 'A'), at(14, 1, 'A'))).toBe(true);
    expect(circuitsOverlap(at(14, 1, 'A'), at(14))).toBe(true);
  });
});

describe('isPanel', () => {
  it('recognises panels and subpanels by name or checklist item', () => {
    expect(isPanel({ name: 'Main panel', catalogKey: null })).toBe(true);
    expect(isPanel({ name: 'Garage subpanel', catalogKey: null })).toBe(true);
    expect(isPanel({ name: 'Box', catalogKey: 'electrical_panel' })).toBe(true);
    expect(isPanel({ name: 'Solar panels', catalogKey: null })).toBe(false);
  });
});

describe('CircuitInputSchema', () => {
  it('reads form values', () => {
    expect(
      CircuitInputSchema.parse({
        slot: '12',
        poles: '2',
        amps: '30',
        label: ' Dryer ',
        tandem: '',
      }),
    ).toMatchObject({ slot: 12, poles: 2, amps: 30, label: 'Dryer', tandem: null, roomIds: [] });
  });

  it('refuses a 2-pole tandem', () => {
    expect(
      CircuitInputSchema.safeParse({ slot: 4, poles: 2, tandem: 'A', label: 'x' }).success,
    ).toBe(false);
  });
});
