import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  PaymentInputSchema,
  type PaymentInput,
  type PaymentInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface PaymentFormProps {
  /** The job it pays for (the form sits on that job's page). */
  projectId: number;
  /** Prefilled date (YYYY-MM-DD). */
  today: string;
  onSubmit: (values: PaymentInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Records one payment: when, how much, how, from which account, and its reference. */
export function PaymentForm({ projectId, today, onSubmit, onCancel }: PaymentFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: PaymentInputForm = {
    paidOn: today,
    amountCents: '',
    method: 'card',
    methodDetail: '',
    account: '',
    reference: '',
    note: '',
    projectId,
    servicePlanId: '',
    leaseId: '',
    expenseCategory: '',
    vendorId: '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: PaymentInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(PaymentInputSchema.parse(value));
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
      <div className="grid gap-3 sm:grid-cols-4">
        <form.Field name="paidOn">
          {(field) => <TextField field={field} id="payment-date" label="Paid on" type="date" />}
        </form.Field>
        <form.Field name="amountCents">
          {(field) => (
            <TextField field={field} id="payment-amount" label="Amount" inputMode="decimal" />
          )}
        </form.Field>
        <form.Field name="method">
          {(field) => (
            <SelectField field={field} id="payment-method" label="Method">
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="methodDetail">
          {(field) => (
            <TextField
              field={field}
              id="payment-method-detail"
              label="Card or check no."
              placeholder="e.g. Amex …1001"
            />
          )}
        </form.Field>
        <form.Field name="account">
          {(field) => (
            <TextField
              field={field}
              id="payment-account"
              label="From account"
              placeholder="e.g. Joint …7586"
            />
          )}
        </form.Field>
        <form.Field name="reference">
          {(field) => <TextField field={field} id="payment-reference" label="Reference no." />}
        </form.Field>
        <div className="sm:col-span-2">
          <form.Field name="note">
            {(field) => <TextField field={field} id="payment-note" label="Note" />}
          </form.Field>
        </div>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Save payment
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
