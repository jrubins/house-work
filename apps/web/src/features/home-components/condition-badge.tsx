import { COMPONENT_CONDITION_LABELS, type ComponentCondition } from '@app/shared';
import { cn } from 'cn';
import { TriangleAlert } from 'lucide-react';

/** Flags a component that needs repair or doesn't work; nothing for one that works. */
export function ConditionBadge({
  condition,
  className,
}: {
  condition: ComponentCondition;
  className?: string;
}) {
  if (condition === 'working') return null;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        condition === 'not_working'
          ? 'bg-destructive/10 text-destructive'
          : 'bg-worn/15 text-worn-foreground',
        className,
      )}
    >
      <TriangleAlert aria-hidden className="size-3" />
      {COMPONENT_CONDITION_LABELS[condition]}
    </span>
  );
}
