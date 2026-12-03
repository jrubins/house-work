import type { ChecklistItem, Room } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { Check, X } from 'lucide-react';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';

interface ChecklistRowProps {
  homeId: number;
  item: ChecklistItem;
  rooms: readonly Room[];
  /** Omit all three for read-only. */
  onHave?: (roomId: number | null) => Promise<unknown>;
  onMissing?: () => void;
  onClear?: () => void;
}

/** One checklist item: what the home has of it (and where), or that it has none. */
export function ChecklistRow({
  homeId,
  item,
  rooms,
  onHave,
  onMissing,
  onClear,
}: ChecklistRowProps) {
  const roomSelect = useId();
  const [picking, setPicking] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">
          {item.status === 'have' ? (
            <Check aria-label="Have it" className="text-primary mr-1.5 inline size-4" />
          ) : item.status === 'missing' ? (
            <X aria-label="Don’t have it" className="text-muted-foreground mr-1.5 inline size-4" />
          ) : null}
          {item.name}
        </span>
        {item.components.length > 0 ? (
          <span className="text-sm">
            {item.components.map((component, index) => (
              <span key={component.id}>
                {index > 0 ? ', ' : ''}
                <Link
                  to="/homes/$homeId/components/$componentId"
                  params={{ homeId, componentId: component.id }}
                  className="text-link underline underline-offset-2"
                >
                  {component.name}
                </Link>
                {component.room ? ` (${component.room.name})` : ''}
              </span>
            ))}
          </span>
        ) : item.status === 'missing' ? (
          <span className="text-muted-foreground text-sm">Not in this home</span>
        ) : item.lifeYears ? (
          <span className="text-muted-foreground text-xs">
            Typically lasts {item.lifeYears} years
          </span>
        ) : null}
      </span>

      {picking && onHave ? (
        <span className="flex items-center gap-2">
          <label htmlFor={roomSelect} className="sr-only">
            Room for the {item.name.toLowerCase()}
          </label>
          <NativeSelect
            id={roomSelect}
            className="w-44"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
          >
            <option value="">No particular room</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </NativeSelect>
          <Button
            size="sm"
            disabled={saving}
            onClick={() => {
              setSaving(true);
              setError(null);
              onHave(roomId === '' ? null : Number(roomId))
                .then(() => {
                  setPicking(false);
                  setRoomId('');
                })
                .catch(setError)
                .finally(() => setSaving(false));
            }}
          >
            Add
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPicking(false)}>
            Cancel
          </Button>
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {onHave ? (
            <Button
              size="sm"
              variant="outline"
              aria-label={
                item.status === 'have' ? `Add another: ${item.name}` : `Have it: ${item.name}`
              }
              onClick={() => setPicking(true)}
            >
              {item.status === 'have' ? 'Add another' : 'Have it'}
            </Button>
          ) : null}
          {item.status === 'unanswered' && onMissing ? (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Don’t have: ${item.name}`}
              onClick={onMissing}
            >
              Don’t have
            </Button>
          ) : null}
          {item.status === 'missing' && onClear ? (
            <Button size="sm" variant="ghost" aria-label={`Undo: ${item.name}`} onClick={onClear}>
              Undo
            </Button>
          ) : null}
        </span>
      )}
      <FormError error={error} />
    </li>
  );
}
