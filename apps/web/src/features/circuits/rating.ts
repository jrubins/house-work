import { BREAKER_TYPE_LABELS, type CircuitRef } from '@app/shared';

type Rated = Pick<CircuitRef, 'amps' | 'volts'> & {
  breakerType?: keyof typeof BREAKER_TYPE_LABELS;
};

/** The breaker's size, rating and kind: "20 A · GFCI", "30 A · 240 V". */
export function circuitRating(circuit: Rated) {
  return [
    circuit.amps ? `${circuit.amps} A` : null,
    circuit.volts > 120 ? `${circuit.volts} V` : null,
    !circuit.breakerType || circuit.breakerType === 'standard'
      ? null
      : BREAKER_TYPE_LABELS[circuit.breakerType],
  ]
    .filter(Boolean)
    .join(' · ');
}
