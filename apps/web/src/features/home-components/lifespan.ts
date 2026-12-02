const DAY_MS = 24 * 60 * 60 * 1000;

export interface Lifespan {
  ageYears: number;
  percentUsed: number;
  /** fresh < 55%, ageing < 85%, worn ≥ 85% of the expected life. */
  stage: 'fresh' | 'ageing' | 'worn';
}

/** How far through its expected life a component is, or null without the dates to tell. */
export function lifespan(
  installedOn: string | null,
  expectedLifeYears: number | null,
  today: string,
): Lifespan | null {
  if (!installedOn || !expectedLifeYears) return null;
  const days = (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${installedOn}T00:00:00Z`)) / DAY_MS;
  const ageYears = Math.max(0, days / 365.25);
  const percentUsed = Math.round((ageYears / expectedLifeYears) * 100);
  return {
    ageYears: Math.round(ageYears * 10) / 10,
    percentUsed,
    stage: lifespanStage(percentUsed),
  };
}

export function lifespanStage(percentUsed: number): Lifespan['stage'] {
  if (percentUsed >= 85) return 'worn';
  if (percentUsed >= 55) return 'ageing';
  return 'fresh';
}

/** "New this year", "1 year", "11.8 years". */
export function formatAge(ageYears: number): string {
  if (ageYears < 1) return 'Less than a year';
  return ageYears === 1 ? '1 year' : `${ageYears} years`;
}
