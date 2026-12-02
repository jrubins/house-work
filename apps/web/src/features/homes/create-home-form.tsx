import {
  CreateHomeSchema,
  type CreateHome,
  type CreateHomeForm as CreateHomeValues,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface CreateHomeFormProps {
  /** Prefills "Your name" (from the signed-in account). */
  defaultDisplayName: string;
  onSubmit: (values: CreateHome) => Promise<unknown>;
}

/** Sets up a home: its name, address and year built, and how the creator appears to others. */
export function CreateHomeForm({ defaultDisplayName, onSubmit }: CreateHomeFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: CreateHomeValues = {
    name: '',
    address: '',
    yearBuilt: '',
    displayName: defaultDisplayName,
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: CreateHomeSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(CreateHomeSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.Field name="name">
        {(field) => (
          <TextField
            field={field}
            id="home-name"
            label="Home name"
            hint="What you call it, e.g. “12 Linden Lane” or “The lake house”."
          />
        )}
      </form.Field>
      <div className="grid gap-4 sm:grid-cols-[1fr_9rem]">
        <form.Field name="address">
          {(field) => (
            <TextField
              field={field}
              id="home-address"
              label="Address (optional)"
              autoComplete="street-address"
            />
          )}
        </form.Field>
        <form.Field name="yearBuilt">
          {(field) => (
            <TextField field={field} id="home-year" label="Year built" inputMode="numeric" />
          )}
        </form.Field>
      </div>
      <form.Field name="displayName">
        {(field) => (
          <TextField
            field={field}
            id="home-display-name"
            label="Your name"
            autoComplete="name"
            hint="How you appear to people you invite."
          />
        )}
      </form.Field>
      <FormError error={submitError} />
      <form.Subscribe selector={(state) => state.isSubmitting}>
        {(isSubmitting) => (
          <Button type="submit" disabled={isSubmitting} className="self-start">
            {isSubmitting ? 'Creating…' : 'Create home'}
          </Button>
        )}
      </form.Subscribe>
    </form>
  );
}
