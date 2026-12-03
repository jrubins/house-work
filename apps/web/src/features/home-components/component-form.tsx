import {
  CATEGORIES,
  CATEGORY_LABELS,
  COMPONENT_CONDITION_LABELS,
  COMPONENT_CONDITIONS,
  ComponentInputSchema,
  type ComponentDetail,
  type ComponentInput,
  type ComponentInputForm,
  type Room,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextareaField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface ComponentFormProps {
  component?: ComponentDetail;
  rooms: readonly Room[];
  onSubmit: (values: ComponentInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds or edits a component and what is installed now. */
export function ComponentForm({ component, rooms, onSubmit, onCancel }: ComponentFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: ComponentInputForm = {
    name: component?.name ?? '',
    category: component?.category ?? 'other',
    roomId: component?.room?.id ?? '',
    location: component?.location ?? '',
    // Not edited here; kept so saving doesn't take the component off the checklist.
    catalogKey: component?.catalogKey ?? '',
    condition: component?.condition ?? 'working',
    make: component?.make ?? '',
    model: component?.model ?? '',
    serialNumber: component?.serialNumber ?? '',
    manufacturedOn: component?.manufacturedOn ?? '',
    installedOn: component?.installedOn ?? '',
    expectedLifeYears: component?.expectedLifeYears ?? '',
    warrantyExpiresOn: component?.warrantyExpiresOn ?? '',
    notes: component?.notes ?? '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: ComponentInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(ComponentInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });
  const prefix = component ? `component-${component.id}` : 'new-component';

  return (
    <form
      noValidate
      aria-label={component ? `Edit ${component.name}` : 'Add a component'}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <form.Field name="name">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-name`}
              label="Name"
              placeholder="e.g. Water heater"
            />
          )}
        </form.Field>
        <form.Field name="category">
          {(field) => (
            <SelectField field={field} id={`${prefix}-category`} label="Category">
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {CATEGORY_LABELS[category]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="roomId">
          {(field) => (
            <SelectField field={field} id={`${prefix}-room`} label="Room">
              <option value="">No particular room</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="condition">
          {(field) => (
            <SelectField field={field} id={`${prefix}-condition`} label="Condition">
              {COMPONENT_CONDITIONS.map((condition) => (
                <option key={condition} value={condition}>
                  {COMPONENT_CONDITION_LABELS[condition]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="location">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-location`}
              label="Where in the room"
              placeholder="e.g. Utility closet"
            />
          )}
        </form.Field>
        <form.Field name="make">
          {(field) => (
            <TextField field={field} id={`${prefix}-make`} label="Make" placeholder="e.g. Rheem" />
          )}
        </form.Field>
        <form.Field name="model">
          {(field) => <TextField field={field} id={`${prefix}-model`} label="Model" />}
        </form.Field>
        <form.Field name="serialNumber">
          {(field) => <TextField field={field} id={`${prefix}-serial`} label="Serial number" />}
        </form.Field>
        <form.Field name="manufacturedOn">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-manufactured`}
              label="Manufactured"
              type="date"
              hint="From the nameplate."
            />
          )}
        </form.Field>
        <form.Field name="installedOn">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-installed`}
              label="Installed on"
              type="date"
              hint="Updated automatically when you log a replacement."
            />
          )}
        </form.Field>
        <form.Field name="expectedLifeYears">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-life`}
              label="Expected life (years)"
              inputMode="numeric"
              hint="e.g. 12 for a gas water heater."
            />
          )}
        </form.Field>
        <form.Field name="warrantyExpiresOn">
          {(field) => (
            <TextField field={field} id={`${prefix}-warranty`} label="Warranty ends" type="date" />
          )}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(field) => <TextareaField field={field} id={`${prefix}-notes`} label="Notes" rows={2} />}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {component ? 'Save' : 'Add component'}
            </Button>
          )}
        </form.Subscribe>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
