import type { ComponentUnit } from '@app/shared';

/** "A.O. Smith GCV-40", or a fallback when neither is known. */
export const unitName = (unit: Pick<ComponentUnit, 'make' | 'model'>): string =>
  [unit.make, unit.model].filter(Boolean).join(' ') || 'Unit with no make or model';
