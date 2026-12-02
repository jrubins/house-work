import {
  ComponentReplaceInputSchema,
  type ComponentReplaceInput,
  type ComponentReplaceInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface ReplaceUnitFormProps {
  /** Prefilled replacement date (YYYY-MM-DD). */
  today: string;
  onSubmit: (values: ComponentReplaceInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Records a new unit in a component's place; the current one moves to Previous units. */
export function ReplaceUnitForm({ today, onSubmit, onCancel }: ReplaceUnitFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: ComponentReplaceInputForm = {
    replacedOn: today,
    make: '',
    model: '',
    serialNumber: '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: ComponentReplaceInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(ComponentReplaceInputSchema.parse(value));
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
      <p className="text-muted-foreground text-sm">
        The current make, model and install date move to Previous units, with the work done on it.
      </p>
      <div className="grid gap-3 sm:grid-cols-4">
        <form.Field name="replacedOn">
          {(field) => <TextField field={field} id="replace-date" label="Replaced on" type="date" />}
        </form.Field>
        <form.Field name="make">
          {(field) => <TextField field={field} id="replace-make" label="New make" />}
        </form.Field>
        <form.Field name="model">
          {(field) => <TextField field={field} id="replace-model" label="New model" />}
        </form.Field>
        <form.Field name="serialNumber">
          {(field) => <TextField field={field} id="replace-serial" label="New serial number" />}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Save new unit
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
