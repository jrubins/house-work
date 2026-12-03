import { CATEGORY_LABELS, type RoomSummary } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { Pencil, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { categoryColor } from '@/lib/categories';
import { formatDate, formatMoney, plural } from '@/lib/format';

interface RoomCardProps {
  homeId: number;
  room: RoomSummary;
  onEdit?: () => void;
}

/** A room: what's been spent on it (split by category), what's in it, and its latest work. */
export function RoomCard({ homeId, room, onEdit }: RoomCardProps) {
  return (
    <article className="bg-card flex flex-col gap-3 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="text-lg leading-tight font-semibold">
            <Link
              to="/homes/$homeId/timeline"
              params={{ homeId }}
              search={{ view: 'room', room: room.id }}
              className="hover:underline"
            >
              {room.name}
            </Link>
          </h2>
          {room.floor ? <p className="text-muted-foreground text-xs">{room.floor}</p> : null}
        </div>
        <div className="flex items-center gap-1">
          <span className="font-heading text-lg font-semibold tabular-nums">
            {formatMoney(room.totalCents)}
          </span>
          {onEdit ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${room.name}`}
              onClick={onEdit}
            >
              <Pencil aria-hidden />
            </Button>
          ) : null}
        </div>
      </div>

      <div
        role="img"
        aria-label={
          room.spendByCategory.length > 0
            ? `Spending by category: ${room.spendByCategory
                .map((s) => `${CATEGORY_LABELS[s.category]} ${formatMoney(s.costCents)}`)
                .join(', ')}`
            : 'No spending yet'
        }
        className="bg-muted flex h-2 gap-0.5 overflow-hidden rounded-full"
      >
        {room.spendByCategory
          .filter((s) => s.costCents > 0)
          .map((s) => (
            <span
              key={s.category}
              className="h-full"
              style={{ flexGrow: s.costCents, backgroundColor: categoryColor(s.category) }}
            />
          ))}
      </div>

      {room.componentNames.length > 0 ? (
        <ul aria-label="Components" className="flex flex-wrap gap-1.5">
          {room.componentNames.map((name, index) => (
            <li key={`${name}-${index}`} className="bg-muted rounded-full px-2.5 py-1 text-xs">
              {name}
            </li>
          ))}
        </ul>
      ) : null}

      {room.circuits.length > 0 ? (
        <ul aria-label="Breakers" className="flex flex-col gap-0.5 text-xs">
          {room.circuits.map((circuit) => (
            <li key={circuit.id} className="flex items-baseline gap-1.5">
              <Zap aria-hidden className="text-primary size-3 shrink-0 self-center" />
              <Link
                to="/homes/$homeId/components/$componentId"
                params={{ homeId, componentId: circuit.panel.id }}
                className="text-link underline underline-offset-2"
              >
                {circuit.panel.name} {circuit.position}
              </Link>
              <span className="text-muted-foreground truncate">{circuit.label}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="text-muted-foreground mt-auto flex justify-between gap-2 border-t pt-3 text-xs">
        <span>
          {room.projectCount === 0 ? 'No work logged' : plural(room.projectCount, 'project')}
        </span>
        <span>{room.lastWorkOn ? `Last: ${formatDate(room.lastWorkOn, 'monthYear')}` : ''}</span>
      </p>
    </article>
  );
}
