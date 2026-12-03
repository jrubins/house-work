import {
  HOME_USE_LABELS,
  HOME_USES,
  HomePeriodsInputSchema,
  type HomePeriod,
  type HomePeriodsInput,
  type HomePeriodsInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { fieldError } from '@/lib/form';

interface PeriodsFormProps {
  periods: readonly HomePeriod[];
  onSubmit: (values: HomePeriodsInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Edits when the home was lived in and when it was rented out. */
export function PeriodsForm({ periods, onSubmit, onCancel }: PeriodsFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: HomePeriodsInputForm = {
    periods: periods.map((p) => ({ use: p.use, startedOn: p.startedOn, endedOn: p.endedOn ?? '' })),
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: HomePeriodsInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(HomePeriodsInputSchema.parse(value));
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
      <form.Field name="periods" mode="array">
        {(rows) => (
          <div className="flex flex-col gap-3">
            {rows.state.value.map((_, index) => (
              <div key={index} className="grid items-end gap-3 sm:grid-cols-[12rem_1fr_1fr_auto]">
                <form.Field name={`periods[${index}].use`}>
                  {(field) => (
                    <SelectField
                      field={field}
                      id={`period-${index}-use`}
                      label={`Period ${index + 1}`}
                    >
                      {HOME_USES.map((use) => (
                        <option key={use} value={use}>
                          {HOME_USE_LABELS[use]}
                        </option>
                      ))}
                    </SelectField>
                  )}
                </form.Field>
                <form.Field name={`periods[${index}].startedOn`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`period-${index}-start`}
                      label="From"
                      type="date"
                    />
                  )}
                </form.Field>
                <form.Field name={`periods[${index}].endedOn`}>
                  {(field) => (
                    <TextField
                      field={field}
                      id={`period-${index}-end`}
                      label="Until"
                      type="date"
                      hint={index === rows.state.value.length - 1 ? 'Empty if ongoing.' : undefined}
                    />
                  )}
                </form.Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="sm:mb-1"
                  aria-label={`Remove period ${index + 1}`}
                  onClick={() => rows.removeValue(index)}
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
              onClick={() =>
                rows.pushValue({
                  use: rows.state.value.length === 0 ? 'residence' : 'rental',
                  startedOn: '',
                  endedOn: '',
                })
              }
            >
              Add a period
            </Button>
            {fieldError(rows.state.meta.errors) ? (
              <p className="text-destructive text-sm">{fieldError(rows.state.meta.errors)}</p>
            ) : null}
          </div>
        )}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Save periods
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
