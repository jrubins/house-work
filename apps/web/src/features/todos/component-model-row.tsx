import {
  ComponentModelInputSchema,
  type Component,
  type ComponentModelInput,
  type ComponentModelInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { CategoryLabel } from '@/components/category';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface ComponentModelRowProps {
  homeId: number;
  component: Component;
  onSave: (input: ComponentModelInput) => Promise<unknown>;
}

/** A component with no model number, and a box to fill it in. */
export function ComponentModelRow({ homeId, component, onSave }: ComponentModelRowProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: ComponentModelInputForm = { model: '' };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: ComponentModelInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSave(ComponentModelInputSchema.parse(value));
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <li className="flex flex-col gap-2 py-3">
      <form
        noValidate
        className="grid items-start gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex min-w-0 flex-col gap-0.5 sm:pt-6">
          <Link
            to="/homes/$homeId/components/$componentId"
            params={{ homeId, componentId: component.id }}
            className="truncate font-semibold hover:underline"
          >
            {component.name}
          </Link>
          <span className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
            <CategoryLabel category={component.category} className="font-normal" />
            {component.make ? <span>· {component.make}</span> : null}
            {component.room ? <span>· {component.room.name}</span> : null}
          </span>
        </div>
        <form.Field name="model">
          {(field) => (
            <TextField
              field={field}
              id={`model-${component.id}`}
              label={`Model number for ${component.name}`}
              placeholder="From the label, manual or invoice"
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" variant="outline" disabled={isSubmitting} className="sm:mt-5.5">
              Save
            </Button>
          )}
        </form.Subscribe>
      </form>
      <FormError error={submitError} />
    </li>
  );
}
