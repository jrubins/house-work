import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import { formatAge } from '@/features/home-components/lifespan';
import { useId } from 'react';
import { formatDate } from '@/lib/format';
import { roomsByFloor, type HouseRoom, type RoomKey, type Thing } from './house';

/**
 * The rooms down the side grouped by floor (a row of chips on a phone, with the floor names
 * between them), each with how many things it holds.
 */
export function RoomRail({
  homeId,
  rooms,
  current,
}: {
  homeId: number;
  rooms: readonly HouseRoom[];
  current: RoomKey | undefined;
}) {
  const baseId = useId();
  const groups = roomsByFloor(rooms);
  const headed = groups.some((g) => g.floor !== null);
  return (
    <nav
      aria-label="Rooms"
      className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 lg:bg-card lg:mx-0 lg:flex-col lg:gap-3 lg:overflow-visible lg:rounded-3xl lg:border lg:p-2"
    >
      {groups.map((group, index) => {
        const label = group.floor ?? 'Other';
        const id = `${baseId}-floor-${index}`;
        return (
          <div
            key={label}
            role="group"
            aria-labelledby={headed ? id : undefined}
            className="flex shrink-0 items-center gap-2 lg:flex-col lg:items-stretch lg:gap-0.5"
          >
            {headed ? (
              <span
                id={id}
                className="text-muted-foreground shrink-0 text-xs font-semibold tracking-wide uppercase lg:px-3 lg:pt-1 lg:pb-1"
              >
                {label}
              </span>
            ) : null}
            {group.rooms.map((room) => (
              <RoomLink key={room.key} homeId={homeId} room={room} active={room.key === current} />
            ))}
          </div>
        );
      })}
    </nav>
  );
}

function RoomLink({ homeId, room, active }: { homeId: number; room: HouseRoom; active: boolean }) {
  return (
    <Link
      to="/homes/$homeId/house"
      params={{ homeId }}
      search={{ room: room.key }}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'flex h-10 shrink-0 items-center gap-2.5 rounded-full border px-4 text-sm font-semibold lg:h-11 lg:rounded-2xl lg:border-0',
        active
          ? 'bg-primary border-primary text-primary-foreground lg:bg-accent lg:text-accent-foreground'
          : 'bg-card hover:bg-muted lg:bg-transparent',
      )}
    >
      <span className="lg:flex-1">{room.name}</span>
      {room.needsAttention ? (
        <span className="bg-owed size-2 rounded-full">
          <span className="sr-only">, needs attention</span>
        </span>
      ) : null}
      <span className={cn('text-xs', active ? '' : 'text-muted-foreground')}>
        {room.things.length}
      </span>
    </Link>
  );
}

const RING_RADIUS = 23;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** A ring that fills as a thing ages through its expected life, with its age in the middle. */
export function AgeRing({ thing }: { thing: Thing }) {
  const life = thing.lifespan;
  const used = Math.min(life?.percentUsed ?? 0, 100) / 100;
  const label = life
    ? `${formatAge(life.ageYears)} of about ${thing.component.expectedLifeYears} years`
    : 'Age not known';
  return (
    <svg role="img" aria-label={label} viewBox="0 0 56 56" className="size-14 shrink-0">
      <circle
        cx="28"
        cy="28"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="6"
        className="stroke-muted"
      />
      {life ? (
        <circle
          cx="28"
          cy="28"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={`${Math.max(used * RING_LENGTH, 1)} ${RING_LENGTH}`}
          transform="rotate(-90 28 28)"
          className={life.stage === 'worn' ? 'stroke-worn' : 'stroke-healthy'}
        />
      ) : null}
      <text
        x="28"
        y="33"
        textAnchor="middle"
        className="fill-foreground text-[13px] font-bold"
        aria-hidden
      >
        {life ? (life.ageYears < 1 ? 'New' : `${Math.round(life.ageYears)}y`) : '?'}
      </text>
    </svg>
  );
}

/** One thing in a room: its age, make and model, what's wrong, and its next upkeep. */
export function ThingCard({ homeId, thing }: { homeId: number; thing: Thing }) {
  const { component, flag, next } = thing;
  return (
    <Link
      to="/homes/$homeId/components/$componentId"
      params={{ homeId, componentId: component.id }}
      className="bg-card hover:border-primary flex flex-col gap-3.5 rounded-3xl border p-4 transition-shadow hover:shadow-md sm:p-5"
    >
      <span className="flex items-center gap-3.5">
        <AgeRing thing={thing} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base font-bold">{component.name}</span>
          <span className="text-muted-foreground truncate text-sm">
            {[component.make, component.model].filter(Boolean).join(' ') || 'Make not recorded'}
          </span>
        </span>
        {flag ? (
          <span
            className={cn(
              'rounded-full px-2.5 py-0.5 text-xs font-bold whitespace-nowrap',
              flag.tone === 'urgent' ? 'bg-owed-soft text-owed' : 'bg-muted text-muted-foreground',
            )}
          >
            {flag.label}
          </span>
        ) : null}
      </span>
      <span className="bg-muted flex justify-between gap-3 rounded-2xl px-3 py-2 text-sm">
        <span className="text-muted-foreground">Next</span>
        <span className="text-right font-semibold">
          {next
            ? `${next.title}, ${next.dueOn ? formatDate(next.dueOn) : 'due now'}`
            : 'Nothing scheduled'}
        </span>
      </span>
    </Link>
  );
}
