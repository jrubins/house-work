import { CATEGORIES, CATEGORY_LABELS } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { CategoryDot } from '@/components/category';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { RoomCard } from '@/features/rooms/room-card';
import { RoomForm } from '@/features/rooms/room-form';
import {
  roomsQueryOptions,
  useCreateRoom,
  useDeleteRoom,
  useUpdateRoom,
} from '@/features/rooms/queries';

export function RoomsPage() {
  const home = useCurrentHome();
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const createRoom = useCreateRoom(home.id);
  const updateRoom = useUpdateRoom(home.id);
  const deleteRoom = useDeleteRoom(home.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editable = canEdit(home.role);
  const usedCategories = CATEGORIES.filter((c) =>
    rooms.some((r) => r.spendByCategory.some((s) => s.category === c)),
  );

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Where the work happened, and what’s installed in each space."
        actions={
          editable && !adding ? (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Add a room
            </Button>
          ) : null
        }
      />
      {adding ? (
        <Panel title="Add a room">
          <RoomForm
            onSubmit={async (values) => {
              await createRoom.mutateAsync(values);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      ) : null}

      {rooms.length === 0 ? (
        <EmptyState>
          No rooms yet. Add the spaces you work on: Kitchen, Basement, Outside, Whole house…
        </EmptyState>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rooms.map((room) =>
            editingId === room.id ? (
              <div key={room.id} className="bg-card flex flex-col gap-3 rounded-xl border p-4">
                <RoomForm
                  room={room}
                  onSubmit={async (values) => {
                    await updateRoom.mutateAsync({ id: room.id, input: values });
                    setEditingId(null);
                  }}
                  onCancel={() => setEditingId(null)}
                />
                <Button
                  variant="link"
                  size="sm"
                  className="text-destructive h-auto self-start p-0"
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Delete ${room.name}? Its projects and components stay, without a room.`,
                      )
                    )
                      return;
                    void deleteRoom.mutateAsync(room.id).then(() => setEditingId(null));
                  }}
                >
                  Delete room
                </Button>
              </div>
            ) : (
              <RoomCard
                key={room.id}
                homeId={home.id}
                room={room}
                onEdit={editable ? () => setEditingId(room.id) : undefined}
              />
            ),
          )}
        </div>
      )}

      {usedCategories.length > 0 ? (
        <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span className="font-semibold">Bars show spending by category:</span>
          {usedCategories.map((category) => (
            <span key={category} className="inline-flex items-center gap-1.5">
              <CategoryDot category={category} />
              {CATEGORY_LABELS[category]}
            </span>
          ))}
        </p>
      ) : null}
    </>
  );
}
