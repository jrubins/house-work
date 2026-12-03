import {
  BREAKER_TYPE_LABELS,
  BREAKER_TYPES,
  CircuitInputSchema,
  type Circuit,
  type CircuitInput,
  type CircuitInputForm,
} from '@app/shared';
import { useForm, type AnyFieldApi } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextareaField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

type Option = { id: number; name: string };

interface CircuitFormProps {
  circuit?: Circuit;
  rooms: Option[];
  /** Components the breaker could power (the home's, other than this panel). */
  components: Option[];
  onSubmit: (values: CircuitInput) => Promise<unknown>;
  onCancel: () => void;
}

/** A checkbox per option, for a list of ids. */
function IdChecklist({
  field,
  legend,
  options,
}: {
  field: AnyFieldApi;
  legend: string;
  options: Option[];
}) {
  if (options.length === 0) return null;
  const ids = (field.state.value ?? []) as number[];
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="grid max-h-48 gap-1.5 overflow-y-auto sm:grid-cols-3">
        {options.map((option) => {
          const checked = ids.includes(option.id);
          return (
            <label key={option.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="accent-primary size-4"
                checked={checked}
                onChange={() =>
                  field.handleChange(
                    checked ? ids.filter((id) => id !== option.id) : [...ids, option.id],
                  )
                }
              />
              {option.name}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Adds or edits one breaker in a panel's directory. */
export function CircuitForm({ circuit, rooms, components, onSubmit, onCancel }: CircuitFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: CircuitInputForm = {
    slot: circuit ? String(circuit.slot) : '',
    poles: circuit ? String(circuit.poles) : '1',
    tandem: circuit?.tandem ?? '',
    amps: circuit?.amps === null || circuit?.amps === undefined ? '' : String(circuit.amps),
    breakerType: circuit?.breakerType ?? 'standard',
    label: circuit?.label ?? '',
    notes: circuit?.notes ?? '',
    testedOn: circuit?.testedOn ?? '',
    roomIds: circuit?.rooms.map((r) => r.id) ?? [],
    componentIds: circuit?.components.map((c) => c.id) ?? [],
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: CircuitInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(CircuitInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <form
      noValidate
      aria-label={circuit ? `Edit breaker ${circuit.position}` : 'Add a breaker'}
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[6rem_minmax(0,1fr)]">
        <form.Field name="slot">
          {(field) => (
            <TextField field={field} id="circuit-slot" label="Slot" inputMode="numeric" />
          )}
        </form.Field>
        <form.Field name="label">
          {(field) => (
            <TextField
              field={field}
              id="circuit-label"
              label="Label"
              placeholder="e.g. Kitchen counter outlets"
            />
          )}
        </form.Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <form.Field name="poles">
          {(field) => (
            <SelectField field={field} id="circuit-poles" label="Size">
              <option value="1">Single (120 V)</option>
              <option value="2">Double (240 V)</option>
            </SelectField>
          )}
        </form.Field>
        <form.Field name="tandem">
          {(field) => (
            <SelectField field={field} id="circuit-tandem" label="Tandem half">
              <option value="">Not a tandem</option>
              <option value="A">A (top)</option>
              <option value="B">B (bottom)</option>
            </SelectField>
          )}
        </form.Field>
        <form.Field name="amps">
          {(field) => (
            <TextField field={field} id="circuit-amps" label="Amps" inputMode="numeric" />
          )}
        </form.Field>
        <form.Field name="breakerType">
          {(field) => (
            <SelectField field={field} id="circuit-type" label="Type">
              {BREAKER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {BREAKER_TYPE_LABELS[type]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
      </div>
      <form.Field name="roomIds">
        {(field) => <IdChecklist field={field} legend="Rooms it powers" options={rooms} />}
      </form.Field>
      <form.Field name="componentIds">
        {(field) => (
          <IdChecklist field={field} legend="Components it powers" options={components} />
        )}
      </form.Field>
      <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <form.Field name="testedOn">
          {(field) => (
            <TextField
              field={field}
              id="circuit-tested"
              label="Tested on"
              type="date"
              hint="When you switched it off to check. Leave empty if copied from the label."
            />
          )}
        </form.Field>
        <form.Field name="notes">
          {(field) => <TextareaField field={field} id="circuit-notes" label="Notes" rows={2} />}
        </form.Field>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {circuit ? 'Save breaker' : 'Add breaker'}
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
