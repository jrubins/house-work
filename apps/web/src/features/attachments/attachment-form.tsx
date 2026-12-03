import {
  ATTACHMENT_KIND_LABELS,
  ATTACHMENT_KINDS,
  AttachmentInputSchema,
  type AttachmentInput,
  type AttachmentInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';

interface AttachmentFormProps {
  onSubmit: (values: AttachmentInput) => Promise<unknown>;
  onCancel: () => void;
}

/** Attaches one file to a job by its link (e.g. a Google Drive file). */
export function AttachmentForm({ onSubmit, onCancel }: AttachmentFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: AttachmentInputForm = { kind: 'invoice', name: '', url: '', note: '' };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: AttachmentInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(AttachmentInputSchema.parse(value));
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
      <div className="grid gap-3 sm:grid-cols-[10rem_minmax(0,1fr)]">
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="attachment-kind" label="Kind">
              {ATTACHMENT_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {ATTACHMENT_KIND_LABELS[kind]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="name">
          {(field) => (
            <TextField
              field={field}
              id="attachment-name"
              label="Name"
              placeholder="e.g. Final invoice #4471"
            />
          )}
        </form.Field>
        <div className="sm:col-span-2">
          <form.Field name="url">
            {(field) => (
              <TextField
                field={field}
                id="attachment-url"
                label="Link"
                type="url"
                placeholder="https://drive.google.com/…"
              />
            )}
          </form.Field>
        </div>
        <div className="sm:col-span-2">
          <form.Field name="note">
            {(field) => <TextField field={field} id="attachment-note" label="Note" />}
          </form.Field>
        </div>
      </div>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              Attach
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
