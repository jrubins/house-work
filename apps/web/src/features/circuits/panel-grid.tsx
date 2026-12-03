import { slotsOf, type Circuit } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { CircleCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { circuitRating } from './rating';

interface PanelGridProps {
  homeId: number;
  circuits: Circuit[];
  onEdit?: (circuit: Circuit) => void;
  onMarkTested?: (circuit: Circuit) => void;
}

function Breaker({
  homeId,
  circuit,
  onEdit,
  onMarkTested,
}: { circuit: Circuit } & Omit<PanelGridProps, 'circuits'>) {
  const rating = circuitRating(circuit);
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-baseline gap-2">
        <span className="bg-muted rounded px-1.5 text-xs font-semibold tabular-nums">
          {circuit.position}
        </span>
        <span className="font-semibold">{circuit.label}</span>
      </p>
      {rating ? <p className="text-muted-foreground text-xs">{rating}</p> : null}
      {circuit.rooms.length > 0 ? (
        <p className="text-xs">{circuit.rooms.map((r) => r.name).join(', ')}</p>
      ) : null}
      {circuit.components.length > 0 ? (
        <p className="flex flex-wrap gap-x-2 text-xs">
          {circuit.components.map((component) => (
            <Link
              key={component.id}
              to="/homes/$homeId/components/$componentId"
              params={{ homeId, componentId: component.id }}
              className="text-link underline underline-offset-2"
            >
              {component.isPanel ? `Feeds ${component.name}` : component.name}
            </Link>
          ))}
        </p>
      ) : null}
      {circuit.notes ? <p className="text-muted-foreground text-xs">{circuit.notes}</p> : null}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {circuit.testedOn ? (
          <span className="text-primary flex items-center gap-1 text-xs">
            <CircleCheck aria-hidden className="size-3.5" />
            Tested {formatDate(circuit.testedOn)}
          </span>
        ) : (
          <span className="text-muted-foreground text-xs">Not tested</span>
        )}
        {onMarkTested && !circuit.testedOn ? (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            aria-label={`Mark tested: breaker ${circuit.position}`}
            onClick={() => onMarkTested(circuit)}
          >
            Mark tested
          </Button>
        ) : null}
        {onEdit ? (
          <Button
            variant="link"
            size="sm"
            className="h-auto p-0 text-xs"
            aria-label={`Edit breaker ${circuit.position}`}
            onClick={() => onEdit(circuit)}
          >
            Edit
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/**
 * A panel's breakers laid out as the panel is: odd slots down the left, even down the right,
 * a 2-pole breaker spanning two rows and tandem halves sharing a slot. Empty slots show too.
 */
export function PanelGrid({ homeId, circuits, onEdit, onMarkTested }: PanelGridProps) {
  const lastSlot = Math.max(0, ...circuits.flatMap(slotsOf));
  const rows = Math.ceil(lastSlot / 2);
  const bySlot = Map.groupBy(circuits, (c) => c.slot);
  const covered = new Set(circuits.flatMap(slotsOf));
  const cells = Array.from({ length: rows * 2 }, (_, i) => i + 1).flatMap((slot) => {
    const here = bySlot.get(slot);
    if (here) return [{ slot, circuits: here, span: Math.max(...here.map((c) => c.poles)) }];
    return covered.has(slot) ? [] : [{ slot, circuits: [], span: 1 }];
  });

  return (
    <ol className="grid grid-cols-2 gap-1.5" aria-label="Breakers by slot">
      {cells.map((cell) => (
        <li
          key={cell.slot}
          style={{
            gridColumn: cell.slot % 2 === 1 ? 1 : 2,
            gridRow: `${Math.ceil(cell.slot / 2)} / span ${cell.span}`,
          }}
          className={cn(
            'rounded-md border p-2 text-sm',
            cell.circuits.length === 0 && 'text-muted-foreground border-dashed',
          )}
        >
          {cell.circuits.length === 0 ? (
            <span className="text-xs">{cell.slot} · empty</span>
          ) : (
            <div className="flex flex-col gap-2">
              {cell.circuits.map((circuit) => (
                <Breaker
                  key={circuit.id}
                  homeId={homeId}
                  circuit={circuit}
                  onEdit={onEdit}
                  onMarkTested={onMarkTested}
                />
              ))}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}
