import { RoomInputSchema, type Room, type RoomInput, type RoomInputForm } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface RoomFormProps {
  room?: Room;
  onSubmit: (values: RoomInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds or renames a room. */
export function RoomForm({ room, onSubmit, onCancel }: RoomFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: RoomInputForm = { name: room?.name ?? '', floor: room?.floor ?? '' };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: RoomInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(RoomInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });
  const prefix = room ? `room-${room.id}` : 'new-room';

  return (
    <form
      noValidate
      aria-label={room ? `Edit ${room.name}` : 'Add a room'}
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <form.Field name="name">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-name`}
              label="Room name"
              placeholder="e.g. Kitchen"
            />
          )}
        </form.Field>
        <form.Field name="floor">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-floor`}
              label="Floor or area (optional)"
              placeholder="e.g. Upstairs"
            />
          )}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {room ? 'Save' : 'Add room'}
            </Button>
          )}
        </form.Subscribe>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
