import {
  ComponentPhotoInputSchema,
  PHOTO_KIND_LABELS,
  PHOTO_KINDS,
  type ComponentPhotoInput,
  type ComponentPhotoInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { IdChecklist } from '@/components/id-checklist';
import { Button } from '@/components/ui/button';

type Option = { id: number; name: string };

interface PhotoFormProps {
  /** Rooms the photo could show. */
  rooms?: readonly Option[];
  /** Other components the photo could also show. */
  components?: readonly Option[];
  onSubmit: (values: ComponentPhotoInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds a photo of a component by its link (e.g. a Google Drive file). */
export function PhotoForm({ rooms = [], components = [], onSubmit, onCancel }: PhotoFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: ComponentPhotoInputForm = {
    kind: 'nameplate',
    url: '',
    caption: '',
    takenOn: '',
    roomId: '',
    alsoComponentIds: [],
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: ComponentPhotoInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(ComponentPhotoInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_10rem]">
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="photo-kind" label="Shows">
              {PHOTO_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {PHOTO_KIND_LABELS[kind]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="url">
          {(field) => (
            <TextField
              field={field}
              id="photo-url"
              label="Link"
              type="url"
              placeholder="https://drive.google.com/…"
            />
          )}
        </form.Field>
        <form.Field name="takenOn">
          {(field) => <TextField field={field} id="photo-taken" label="Taken on" type="date" />}
        </form.Field>
      </div>
      <form.Field name="caption">
        {(field) => (
          <TextField
            field={field}
            id="photo-caption"
            label="Caption"
            placeholder="e.g. Rating label, left side"
          />
        )}
      </form.Field>
      {rooms.length > 0 ? (
        <form.Field name="roomId">
          {(field) => (
            <SelectField
              field={field}
              id="photo-room"
              label="Room it shows"
              className="sm:max-w-xs"
            >
              <option value="">No particular room</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
      ) : null}
      <form.Field name="alsoComponentIds">
        {(field) => <IdChecklist field={field} legend="Also shows" options={components} />}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Add photo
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
