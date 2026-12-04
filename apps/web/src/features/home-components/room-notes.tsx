import type { ComponentDetail, ComponentRoomNotesInput } from '@app/shared';
import { useState } from 'react';
import { FormError } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

type Option = { id: number; name: string };

interface RoomNotesProps {
  notes: ComponentDetail['roomNotes'];
  rooms: readonly Option[];
  /** Leave out for read-only. */
  onSave?: (input: ComponentRoomNotesInput) => Promise<unknown>;
}

/**
 * A whole-house component (Windows, Ductwork) room by room: one note per room, each changed
 * or removed on its own.
 */
export function RoomNotes({ notes, rooms, onSave }: RoomNotesProps) {
  const [roomId, setRoomId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<unknown>(null);
  const save = (input: ComponentRoomNotesInput) => {
    setError(null);
    return (onSave?.(input) ?? Promise.resolve()).catch((e: unknown) => {
      setError(e);
      throw e;
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {notes.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          For something throughout the house, note what it’s like in each room (“2 double-hung, one
          painted shut”) instead of one long note.
        </p>
      ) : (
        <dl className="divide-y text-sm">
          {notes.map(({ room, note: text }) => (
            <div
              key={room.id}
              className="grid gap-x-4 py-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]"
            >
              <dt className="font-semibold">{room.name}</dt>
              <dd className="whitespace-pre-line">{text}</dd>
              {onSave ? (
                <dd>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive h-auto p-0"
                    aria-label={`Remove note for ${room.name}`}
                    onClick={() =>
                      void save({ rooms: [{ roomId: room.id, note: null }] }).catch(() => {})
                    }
                  >
                    Remove
                  </Button>
                </dd>
              ) : null}
            </div>
          ))}
        </dl>
      )}
      {onSave ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!roomId || !note.trim()) return;
            save({ rooms: [{ roomId: Number(roomId), note: note.trim() }] })
              .then(() => {
                setRoomId('');
                setNote('');
              })
              .catch(() => {});
          }}
        >
          <NativeSelect
            aria-label="Room"
            value={roomId}
            onChange={(event) => {
              setRoomId(event.target.value);
              setNote(notes.find((n) => n.room.id === Number(event.target.value))?.note ?? '');
            }}
            className="w-44"
          >
            <option value="">Choose a room</option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </NativeSelect>
          <Input
            aria-label="Note for the room"
            placeholder="What it’s like in this room"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="h-9 max-w-md flex-1"
          />
          <Button type="submit" size="sm" variant="outline">
            Save note
          </Button>
        </form>
      ) : null}
      <FormError error={error} />
    </div>
  );
}
