import {
  MaintenanceInputSchema,
  type MaintenanceInput,
  type MaintenanceInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface MaintenanceFormProps {
  /** The component it's for (the form sits on that component's page). */
  componentId: number | null;
  onSubmit: (values: MaintenanceInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds recurring upkeep: what, how often, and when it was last done. */
export function MaintenanceForm({ componentId, onSubmit, onCancel }: MaintenanceFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: MaintenanceInputForm = {
    title: '',
    intervalMonths: '12',
    lastDoneOn: '',
    notes: '',
    componentId: componentId ?? '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: MaintenanceInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(MaintenanceInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <form
      noValidate
      aria-label="Add maintenance"
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem_10rem]">
        <form.Field name="title">
          {(field) => (
            <TextField
              field={field}
              id="maintenance-title"
              label="What needs doing"
              placeholder="e.g. Clean the dryer vent"
            />
          )}
        </form.Field>
        <form.Field name="intervalMonths">
          {(field) => (
            <TextField
              field={field}
              id="maintenance-interval"
              label="Every (months)"
              inputMode="numeric"
            />
          )}
        </form.Field>
        <form.Field name="lastDoneOn">
          {(field) => (
            <TextField field={field} id="maintenance-last-done" label="Last done" type="date" />
          )}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Add maintenance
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
