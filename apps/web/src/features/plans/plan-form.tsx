import {
  BILLING_FREQUENCIES,
  BILLING_LABELS,
  PLAN_KIND_LABELS,
  PLAN_KINDS,
  PLAN_STATUS_LABELS,
  PLAN_STATUSES,
  PlanInputSchema,
  centsToMoneyInput,
  type Component,
  type Plan,
  type PlanInput,
  type PlanInputForm,
  type Vendor,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import {
  CheckboxField,
  FormError,
  SelectField,
  TextField,
  TextareaField,
} from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { todayIso } from '@/lib/format';

interface PlanFormProps {
  /** The plan being edited; omit to add one. */
  plan?: Plan;
  vendors: readonly Vendor[];
  components: readonly Component[];
  onSubmit: (values: PlanInput) => Promise<unknown>;
  onCancel: () => void;
}

const text = (value: number | null) => (value === null ? '' : String(value));

function initialValues(plan: Plan | undefined): PlanInputForm {
  return {
    name: plan?.name ?? '',
    kind: plan?.kind ?? 'maintenance',
    vendorId: plan?.vendor?.id ?? '',
    vendorName: '',
    startedOn: plan?.startedOn ?? todayIso(),
    termMonths: plan ? text(plan.termMonths) : '12',
    autoRenew: plan?.autoRenew ?? true,
    status: plan?.status ?? 'active',
    endedOn: plan?.endedOn ?? '',
    priceCents: centsToMoneyInput(plan?.priceCents ?? null),
    billing: plan?.billing ?? '',
    includedVisits: text(plan?.includedVisits ?? null),
    visitLabel: plan?.visitLabel ?? '',
    discountPercent: text(plan?.discountPercent ?? null),
    laborWarrantyMonths: text(plan?.laborWarrantyMonths ?? null),
    priorityService: plan?.priorityService ?? false,
    waivedTripFee: plan?.waivedTripFee ?? false,
    notes: plan?.notes ?? '',
    componentIds: plan?.components.map((c) => c.id) ?? [],
  };
}

/** Adds or edits a service plan: its term and price, benefits and covered components. */
export function PlanForm({ plan, vendors, components, onSubmit, onCancel }: PlanFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const form = useForm({
    defaultValues: initialValues(plan),
    validators: { onSubmit: PlanInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(PlanInputSchema.parse(value));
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
      <div className="grid gap-3 sm:grid-cols-3">
        <form.Field name="name">
          {(field) => (
            <TextField
              field={field}
              id="plan-name"
              label="Plan name"
              placeholder="e.g. Comfort Club"
            />
          )}
        </form.Field>
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="plan-kind" label="Kind">
              {PLAN_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {PLAN_KIND_LABELS[kind]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="vendorId">
          {(field) => (
            <SelectField field={field} id="plan-vendor" label="Vendor">
              <option value="">No vendor</option>
              {vendors.map((vendor) => (
                <option key={vendor.id} value={vendor.id}>
                  {vendor.name}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
      </div>

      <fieldset className="grid gap-3 sm:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold">Term and price</legend>
        <form.Field name="startedOn">
          {(field) => <TextField field={field} id="plan-started" label="Started" type="date" />}
        </form.Field>
        <form.Field name="termMonths">
          {(field) => (
            <TextField
              field={field}
              id="plan-term"
              label="Term (months)"
              inputMode="numeric"
              hint="Empty if open-ended."
            />
          )}
        </form.Field>
        <form.Field name="priceCents">
          {(field) => <TextField field={field} id="plan-price" label="Price" inputMode="decimal" />}
        </form.Field>
        <form.Field name="billing">
          {(field) => (
            <SelectField field={field} id="plan-billing" label="Billed">
              <option value="">Not recorded</option>
              {BILLING_FREQUENCIES.map((billing) => (
                <option key={billing} value={billing}>
                  {BILLING_LABELS[billing]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="status">
          {(field) => (
            <SelectField field={field} id="plan-status" label="Status">
              {PLAN_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {PLAN_STATUS_LABELS[status]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="endedOn">
          {(field) => (
            <TextField
              field={field}
              id="plan-ended"
              label="Ended on"
              type="date"
              hint="For a lapsed or cancelled plan."
            />
          )}
        </form.Field>
        <form.Field name="autoRenew">
          {(field) => (
            <CheckboxField
              field={field}
              id="plan-auto-renew"
              label="Renews automatically"
              className="sm:mt-7"
            />
          )}
        </form.Field>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-4">
        <legend className="mb-2 text-sm font-semibold">Benefits</legend>
        <form.Field name="includedVisits">
          {(field) => (
            <TextField field={field} id="plan-visits" label="Visits per term" inputMode="numeric" />
          )}
        </form.Field>
        <form.Field name="visitLabel">
          {(field) => (
            <TextField
              field={field}
              id="plan-visit-label"
              label="A visit is a"
              placeholder="tune-up"
            />
          )}
        </form.Field>
        <form.Field name="discountPercent">
          {(field) => (
            <TextField
              field={field}
              id="plan-discount"
              label="Member discount (%)"
              inputMode="numeric"
            />
          )}
        </form.Field>
        <form.Field name="laborWarrantyMonths">
          {(field) => (
            <TextField
              field={field}
              id="plan-labor-warranty"
              label="Labor warranty (months)"
              inputMode="numeric"
            />
          )}
        </form.Field>
        <form.Field name="priorityService">
          {(field) => <CheckboxField field={field} id="plan-priority" label="Priority service" />}
        </form.Field>
        <form.Field name="waivedTripFee">
          {(field) => <CheckboxField field={field} id="plan-trip-fee" label="No trip fee" />}
        </form.Field>
      </fieldset>

      {components.length > 0 ? (
        <form.Field name="componentIds">
          {(field) => (
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-sm font-semibold">Covers</legend>
              <div className="grid gap-1.5 sm:grid-cols-3">
                {components.map((component) => {
                  const ids = field.state.value ?? [];
                  const checked = ids.includes(component.id);
                  return (
                    <label key={component.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="accent-primary size-4"
                        checked={checked}
                        onChange={() =>
                          field.handleChange(
                            checked
                              ? ids.filter((id) => id !== component.id)
                              : [...ids, component.id],
                          )
                        }
                      />
                      {component.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}
        </form.Field>
      ) : null}

      <form.Field name="notes">
        {(field) => <TextareaField field={field} id="plan-notes" label="Notes" rows={2} />}
      </form.Field>

      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {plan ? 'Save plan' : 'Add plan'}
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
