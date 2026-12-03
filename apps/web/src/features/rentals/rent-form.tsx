import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_METHODS,
  RENT_KIND_LABELS,
  RENT_KINDS,
  RentPaymentInputSchema,
  centsToMoneyInput,
  type RentPaymentInput,
  type RentPaymentInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface RentFormProps {
  /** Prefilled date and amount: today, and the lease's rent. */
  today: string;
  rentCents: number | null;
  onSubmit: (values: RentPaymentInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Records money received from tenants: rent, a deposit or a fee. */
export function RentForm({ today, rentCents, onSubmit, onCancel }: RentFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: RentPaymentInputForm = {
    kind: 'rent',
    receivedOn: today,
    amountCents: centsToMoneyInput(rentCents),
    forMonth: `${today.slice(0, 7)}-01`,
    method: '',
    reference: '',
    note: '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: RentPaymentInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(RentPaymentInputSchema.parse(value));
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
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="rent-kind" label="For">
              {RENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {RENT_KIND_LABELS[kind]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="receivedOn">
          {(field) => <TextField field={field} id="rent-date" label="Received" type="date" />}
        </form.Field>
        <form.Field name="amountCents">
          {(field) => (
            <TextField field={field} id="rent-amount" label="Amount" inputMode="decimal" />
          )}
        </form.Field>
        <form.Field name="method">
          {(field) => (
            <SelectField field={field} id="rent-method" label="Method">
              <option value="">Not recorded</option>
              {PAYMENT_METHODS.map((method) => (
                <option key={method} value={method}>
                  {PAYMENT_METHOD_LABELS[method]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Save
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
