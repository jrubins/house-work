import { UpdateHomeSchema, type Home, type UpdateHome, type UpdateHomeForm } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface HomeSettingsFormProps {
  home: Home;
  onSubmit: (values: UpdateHome) => Promise<unknown>;
}

/** Renames a home or changes its address and year built (owners only). */
export function HomeSettingsForm({ home, onSubmit }: HomeSettingsFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const defaultValues: UpdateHomeForm = {
    name: home.name,
    address: home.address ?? '',
    yearBuilt: home.yearBuilt ?? '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: UpdateHomeSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      setSaved(false);
      try {
        await onSubmit(UpdateHomeSchema.parse(value));
        setSaved(true);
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
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
        <form.Field name="name">
          {(field) => <TextField field={field} id="settings-name" label="Home name" />}
        </form.Field>
        <form.Field name="address">
          {(field) => <TextField field={field} id="settings-address" label="Address" />}
        </form.Field>
        <form.Field name="yearBuilt">
          {(field) => (
            <TextField field={field} id="settings-year" label="Year built" inputMode="numeric" />
          )}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex items-center gap-3">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" variant="outline" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Save changes'}
            </Button>
          )}
        </form.Subscribe>
        {saved ? (
          <span role="status" className="text-muted-foreground text-sm">
            Saved
          </span>
        ) : null}
      </div>
    </form>
  );
}
