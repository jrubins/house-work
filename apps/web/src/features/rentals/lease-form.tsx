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
import { fieldError } from '@/lib/form';

interface LeaseFormProps {
  /** The lease being edited; omit to add one. */
  lease?: Lease;
  vendors: readonly Vendor[];
  onSubmit: (values: LeaseInput) => Promise<unknown>;
  onCancel: () => void;
}

const blankTerm = (startsOn = '') => ({
  startsOn,
  endsOn: '',
  rentCents: '',
  signedOn: '',
  brokerFeeCents: '',
  documentId: '',
  charges: [] as { label: string; amountCents: string; months: string }[],
});

function initialValues(lease: Lease | undefined): LeaseInputForm {
  return {
    terms: lease?.terms.map((term) => ({
      startsOn: term.startsOn,
      endsOn: term.endsOn ?? '',
      rentCents: centsToMoneyInput(term.rentCents),
      signedOn: term.signedOn ?? '',
      brokerFeeCents: centsToMoneyInput(term.brokerFeeCents),
      documentId: term.document?.id ?? '',
      charges: term.charges.map((c) => ({
        label: c.label,
        amountCents: centsToMoneyInput(c.amountCents),
        months: c.months.join(','),
      })),
    })) ?? [blankTerm()],
    movedOutOn: lease?.movedOutOn ?? '',
    depositCents: centsToMoneyInput(lease?.depositCents ?? null),
    brokerVendorId: lease?.broker?.id ?? '',
    brokerName: '',
    notes: lease?.notes ?? '',
    // Each keeps its id, so saving updates the same tenant (even after a rename).
    tenants: lease?.tenants.map((t) => ({
      id: t.id,
      name: t.name,
      email: t.email ?? '',
      phone: t.phone ?? '',
    })) ?? [{ id: '', name: '', email: '', phone: '' }],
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
              onClick={() => tenants.pushValue({ id: '', name: '', email: '', phone: '' })}
            >
              Add a tenant
            </Button>
          </fieldset>
        )}
      </form.Field>

      <form.Field name="terms" mode="array">
        {(terms) => (
          <fieldset className="flex flex-col gap-4">
            <legend className="mb-1 text-sm font-semibold">Terms</legend>
            <p className="text-muted-foreground -mt-2 text-sm">
              The original lease, then each renewal with its own dates and rent.
            </p>
            {terms.state.value.map((_, index) => {
              const label = index === 0 ? 'Original lease' : `Renewal ${index}`;
              return (
                <div key={index} className="flex flex-col gap-3 rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold">{label}</h4>
                    {index > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove ${label}`}
                        onClick={() => terms.removeValue(index)}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-5">
                    <form.Field name={`terms[${index}].startsOn`}>
                      {(field) => (
                        <TextField
                          field={field}
                          id={`term-${index}-start`}
                          label="Starts"
                          type="date"
                        />
                      )}
                    </form.Field>
                    <form.Field name={`terms[${index}].endsOn`}>
                      {(field) => (
                        <TextField
                          field={field}
                          id={`term-${index}-end`}
                          label="Ends"
                          type="date"
                          hint="Empty if month-to-month."
                        />
                      )}
                    </form.Field>
                    <form.Field name={`terms[${index}].rentCents`}>
                      {(field) => (
                        <TextField
                          field={field}
                          id={`term-${index}-rent`}
                          label="Monthly rent"
                          inputMode="decimal"
                        />
                      )}
                    </form.Field>
                    <form.Field name={`terms[${index}].signedOn`}>
                      {(field) => (
                        <TextField
                          field={field}
                          id={`term-${index}-signed`}
                          label="Signed"
                          type="date"
                        />
                      )}
                    </form.Field>
                    <form.Field name={`terms[${index}].brokerFeeCents`}>
                      {(field) => (
                        <TextField
                          field={field}
                          id={`term-${index}-broker-fee`}
                          label="Broker fee"
                          inputMode="decimal"
                        />
                      )}
                    </form.Field>
                  </div>
                  <form.Field name={`terms[${index}].charges`} mode="array">
                    {(charges) => (
                      <div className="flex flex-col gap-2">
                        {(charges.state.value ?? []).map((__, c) => (
                          <div
                            key={c}
                            className="grid items-end gap-3 sm:grid-cols-[1fr_8rem_10rem_auto]"
                          >
                            <form.Field name={`terms[${index}].charges[${c}].label`}>
                              {(field) => (
                                <TextField
                                  field={field}
                                  id={`term-${index}-charge-${c}-label`}
                                  label={`${label}: charge ${c + 1}`}
                                  placeholder="e.g. Parking"
                                />
                              )}
                            </form.Field>
                            <form.Field name={`terms[${index}].charges[${c}].amountCents`}>
                              {(field) => (
                                <TextField
                                  field={field}
                                  id={`term-${index}-charge-${c}-amount`}
                                  label="Per month"
                                  inputMode="decimal"
                                />
                              )}
                            </form.Field>
                            <form.Field name={`terms[${index}].charges[${c}].months`}>
                              {(field) => (
                                <TextField
                                  field={field}
                                  id={`term-${index}-charge-${c}-months`}
                                  label="Months"
                                  placeholder="6-10, or empty for all"
                                />
                              )}
                            </form.Field>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="sm:mb-1"
                              aria-label={`Remove ${label} charge ${c + 1}`}
                              onClick={() => charges.removeValue(c)}
                            >
                              Remove
                            </Button>
                          </div>
                        ))}
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto self-start p-0"
                          onClick={() =>
                            charges.pushValue({ label: '', amountCents: '', months: '' })
                          }
                        >
                          Add a charge (parking, storage…)
                        </Button>
                      </div>
                    )}
                  </form.Field>
                </div>
              );
            })}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => terms.pushValue(blankTerm())}
            >
              Add a renewal
            </Button>
            {fieldError(terms.state.meta.errors) ? (
              <p className="text-destructive text-sm">{fieldError(terms.state.meta.errors)}</p>
            ) : null}
          </fieldset>
        )}
      </form.Field>

      <fieldset className="grid gap-3 sm:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold">Deposit, broker and move-out</legend>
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
        <form.Field name="movedOutOn">
          {(field) => (
            <TextField field={field} id="lease-moved-out" label="Moved out" type="date" />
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
