import {
  VendorInputSchema,
  type Vendor,
  type VendorInput,
  type VendorInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Plus, Trash2 } from 'lucide-react';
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
    // Each keeps its id, so saving updates the same contact (even after a rename).
    contacts: (vendor?.contacts ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role ?? '',
      phone: c.phone ?? '',
      email: c.email ?? '',
      notes: c.notes ?? '',
    })),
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
      <form.Field name="contacts" mode="array">
        {(contacts) => (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">People</legend>
            {(contacts.state.value ?? []).map((_contact, index) => (
              <div
                key={index}
                className="grid items-start gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
              >
                <form.Field name={`contacts[${index}].name`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`${prefix}-contact-${index}-name`}
                      label={`Person ${index + 1}`}
                    />
                  )}
                </form.Field>
                <form.Field name={`contacts[${index}].role`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`${prefix}-contact-${index}-role`}
                      label="Role"
                      placeholder="e.g. Sales, Technician"
                    />
                  )}
                </form.Field>
                <form.Field name={`contacts[${index}].phone`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`${prefix}-contact-${index}-phone`}
                      label="Phone"
                      type="tel"
                    />
                  )}
                </form.Field>
                <form.Field name={`contacts[${index}].email`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`${prefix}-contact-${index}-email`}
                      label="Email"
                      type="email"
                    />
                  )}
                </form.Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="sm:mt-5.5"
                  aria-label={`Remove person ${index + 1}`}
                  onClick={() => contacts.removeValue(index)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() =>
                contacts.pushValue({ id: '', name: '', role: '', phone: '', email: '', notes: '' })
              }
            >
              <Plus aria-hidden />
              Add a person
            </Button>
          </fieldset>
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
