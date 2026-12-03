import {
  DOCUMENT_KIND_LABELS,
  DOCUMENT_KINDS,
  HomeDocumentInputSchema,
  type HomeDocumentInput,
  type HomeDocumentInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface DocumentFormProps {
  onSubmit: (values: HomeDocumentInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Adds a document about the home by its link (e.g. a Google Drive file). */
export function DocumentForm({ onSubmit, onCancel }: DocumentFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: HomeDocumentInputForm = {
    kind: 'insurance',
    name: '',
    url: '',
    expiresOn: '',
    note: '',
    leaseId: '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: HomeDocumentInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(HomeDocumentInputSchema.parse(value));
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
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)_10rem]">
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="document-kind" label="Kind">
              {DOCUMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {DOCUMENT_KIND_LABELS[kind]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="name">
          {(field) => (
            <TextField
              field={field}
              id="document-name"
              label="Name"
              placeholder="e.g. Landlord policy 2026"
            />
          )}
        </form.Field>
        <form.Field name="expiresOn">
          {(field) => <TextField field={field} id="document-expires" label="Expires" type="date" />}
        </form.Field>
      </div>
      <form.Field name="url">
        {(field) => (
          <TextField
            field={field}
            id="document-url"
            label="Link"
            type="url"
            placeholder="https://drive.google.com/…"
          />
        )}
      </form.Field>
      <form.Field name="note">
        {(field) => <TextField field={field} id="document-note" label="Note" />}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Add document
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
