import { cn } from 'cn';
import { lifespanStage } from './lifespan';

const STAGE_FILL = { fresh: 'bg-primary', ageing: 'bg-ageing', worn: 'bg-worn' } as const;

/** A bar showing how much of a component's expected life has passed. */
export function LifespanBar({ percentUsed, label }: { percentUsed: number; label: string }) {
  const stage = lifespanStage(percentUsed);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percentUsed, 100)}
      aria-valuetext={`${percentUsed}% of expected life`}
      className="bg-muted h-2 overflow-hidden rounded-full"
    >
      <div
        className={cn('h-full rounded-full', STAGE_FILL[stage])}
        style={{ width: `${Math.max(3, Math.min(percentUsed, 100))}%` }}
      />
    </div>
  );
}
