import {
  CATEGORIES,
  CATEGORY_LABELS,
  type Category,
  type ProjectSummary,
  type Room,
} from '@app/shared';
import { cn } from 'cn';
import { CategoryDot } from '@/components/category';
import { NativeSelect } from '@/components/ui/native-select';
import { Label } from '@/components/ui/label';
import {
  TIMELINE_VIEW_LABELS,
  TIMELINE_VIEWS,
  type TimelineSearch,
  type TimelineView,
} from './timeline';

interface TimelineControlsProps {
  search: TimelineSearch;
  projects: readonly ProjectSummary[];
  rooms: readonly Room[];
  onChange: (search: TimelineSearch) => void;
}

const pill = (on: boolean) =>
  cn(
    'inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors',
    on ? 'bg-foreground text-background border-foreground' : 'bg-card hover:bg-accent',
  );

/** Grouping (year, room, category) and filters (category, room) for the timeline. */
export function TimelineControls({ search, projects, rooms, onChange }: TimelineControlsProps) {
  const view: TimelineView = search.view ?? 'year';
  const count = (category?: Category) =>
    category ? projects.filter((p) => p.category === category).length : projects.length;
  const usedCategories = CATEGORIES.filter((c) => count(c) > 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Group the timeline"
          className="bg-muted inline-flex gap-1 rounded-lg p-1"
        >
          {TIMELINE_VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === view}
              onClick={() => onChange({ ...search, view: option === 'year' ? undefined : option })}
              className={cn(
                'h-8 rounded-md px-3 text-sm',
                option === view
                  ? 'bg-card font-semibold shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {TIMELINE_VIEW_LABELS[option]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="timeline-room">Room</Label>
          <NativeSelect
            id="timeline-room"
            className="w-48"
            value={search.room ?? ''}
            onChange={(event) =>
              onChange({
                ...search,
                room: event.target.value ? Number(event.target.value) : undefined,
              })
            }
          >
            <option value="">All rooms</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={!search.category}
          className={pill(!search.category)}
          onClick={() => onChange({ ...search, category: undefined })}
        >
          All <span className="opacity-75">{count()}</span>
        </button>
        {usedCategories.map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={search.category === category}
            className={pill(search.category === category)}
            onClick={() => onChange({ ...search, category })}
          >
            <CategoryDot category={category} />
            {CATEGORY_LABELS[category]} <span className="opacity-75">{count(category)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
