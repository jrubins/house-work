import {
  VendorInputSchema,
  type Vendor,
  type VendorInput,
  type VendorInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, TextareaField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface VendorFormProps {
  vendor?: Vendor;
  onSubmit: (values: VendorInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds or edits a vendor and their contact details. */
export function VendorForm({ vendor, onSubmit, onCancel }: VendorFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: VendorInputForm = {
    name: vendor?.name ?? '',
    phone: vendor?.phone ?? '',
    email: vendor?.email ?? '',
    website: vendor?.website ?? '',
    notes: vendor?.notes ?? '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: VendorInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(VendorInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });
  const prefix = vendor ? `vendor-${vendor.id}` : 'new-vendor';

  return (
    <form
      noValidate
      aria-label={vendor ? `Edit ${vendor.name}` : 'Add a vendor'}
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <form.Field name="name">
          {(field) => <TextField field={field} id={`${prefix}-name`} label="Name" />}
        </form.Field>
        <form.Field name="phone">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-phone`}
              label="Phone"
              type="tel"
              autoComplete="off"
            />
          )}
        </form.Field>
        <form.Field name="email">
          {(field) => (
            <TextField
              field={field}
              id={`${prefix}-email`}
              label="Email"
              type="email"
              autoComplete="off"
            />
          )}
        </form.Field>
        <form.Field name="website">
          {(field) => <TextField field={field} id={`${prefix}-website`} label="Website" />}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(field) => (
          <TextareaField
            field={field}
            id={`${prefix}-notes`}
            label="Notes"
            hint="e.g. Ask for Dana; licensed for gas."
            rows={2}
          />
        )}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {vendor ? 'Save' : 'Add vendor'}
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
