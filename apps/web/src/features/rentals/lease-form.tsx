import {
  LeaseInputSchema,
  centsToMoneyInput,
  type Lease,
  type LeaseInput,
  type LeaseInputForm,
  type Vendor,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextareaField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface LeaseFormProps {
  /** The lease being edited; omit to add one. */
  lease?: Lease;
  vendors: readonly Vendor[];
  onSubmit: (values: LeaseInput) => Promise<unknown>;
  onCancel: () => void;
}

function initialValues(lease: Lease | undefined): LeaseInputForm {
  return {
    startsOn: lease?.startsOn ?? '',
    endsOn: lease?.endsOn ?? '',
    movedOutOn: lease?.movedOutOn ?? '',
    rentCents: centsToMoneyInput(lease?.rentCents ?? null),
    depositCents: centsToMoneyInput(lease?.depositCents ?? null),
    brokerVendorId: lease?.broker?.id ?? '',
    brokerName: '',
    brokerFeeCents: centsToMoneyInput(lease?.brokerFeeCents ?? null),
    notes: lease?.notes ?? '',
    tenants: lease?.tenants.map((t) => ({
      name: t.name,
      email: t.email ?? '',
      phone: t.phone ?? '',
    })) ?? [{ name: '', email: '', phone: '' }],
  };
}

/** A set of tenants' lease: dates, rent, deposit, broker and the tenants themselves. */
export function LeaseForm({ lease, vendors, onSubmit, onCancel }: LeaseFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const form = useForm({
    defaultValues: initialValues(lease),
    validators: { onSubmit: LeaseInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(LeaseInputSchema.parse(value));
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
      <form.Field name="tenants" mode="array">
        {(tenants) => (
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold">Tenants</legend>
            {tenants.state.value.map((_, index) => (
              <div key={index} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_10rem_auto]">
                <form.Field name={`tenants[${index}].name`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`tenant-${index}-name`}
                      label={`Tenant ${index + 1}`}
                    />
                  )}
                </form.Field>
                <form.Field name={`tenants[${index}].email`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`tenant-${index}-email`}
                      label="Email"
                      type="email"
                    />
                  )}
                </form.Field>
                <form.Field name={`tenants[${index}].phone`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`tenant-${index}-phone`}
                      label="Phone"
                      type="tel"
                    />
                  )}
                </form.Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="sm:mb-1"
                  aria-label={`Remove tenant ${index + 1}`}
                  onClick={() => tenants.removeValue(index)}
                >
                  Remove
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => tenants.pushValue({ name: '', email: '', phone: '' })}
            >
              Add a tenant
            </Button>
          </fieldset>
        )}
      </form.Field>

      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Lease</legend>
        <form.Field name="startsOn">
          {(field) => <TextField field={field} id="lease-start" label="Starts" type="date" />}
        </form.Field>
        <form.Field name="endsOn">
          {(field) => (
            <TextField
              field={field}
              id="lease-end"
              label="Ends"
              type="date"
              hint="After any renewal; empty if month-to-month."
            />
          )}
        </form.Field>
        <form.Field name="movedOutOn">
          {(field) => (
            <TextField field={field} id="lease-moved-out" label="Moved out" type="date" />
          )}
        </form.Field>
        <form.Field name="rentCents">
          {(field) => (
            <TextField field={field} id="lease-rent" label="Monthly rent" inputMode="decimal" />
          )}
        </form.Field>
        <form.Field name="depositCents">
          {(field) => (
            <TextField
              field={field}
              id="lease-deposit"
              label="Security deposit"
              inputMode="decimal"
            />
          )}
        </form.Field>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Broker</legend>
        <form.Field name="brokerVendorId">
          {(field) => (
            <SelectField field={field} id="lease-broker" label="Broker">
              <option value="">No broker</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="brokerFeeCents">
          {(field) => (
            <TextField field={field} id="lease-broker-fee" label="Broker fee" inputMode="decimal" />
          )}
        </form.Field>
      </fieldset>

      <form.Field name="notes">
        {(field) => <TextareaField field={field} id="lease-notes" label="Notes" rows={2} />}
      </form.Field>

      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {lease ? 'Save lease' : 'Add lease'}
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
