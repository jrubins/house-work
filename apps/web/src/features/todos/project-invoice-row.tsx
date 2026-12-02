import {
  ProjectInvoiceInputSchema,
  type ProjectInvoiceInput,
  type ProjectInvoiceInputForm,
  type ProjectSummary,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { formatDate, formatMoney } from '@/lib/format';

interface ProjectInvoiceRowProps {
  homeId: number;
  project: ProjectSummary;
  onSave: (input: ProjectInvoiceInput) => Promise<unknown>;
}

/**
 * A project with no invoice on record: paste where the invoice is kept (a Google Drive link),
 * or say there isn't one.
 */
export function ProjectInvoiceRow({ homeId, project, onSave }: ProjectInvoiceRowProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [markingNone, setMarkingNone] = useState(false);
  const save = async (input: ProjectInvoiceInput) => {
    setSubmitError(null);
    try {
      await onSave(input);
    } catch (error) {
      setSubmitError(error);
    }
  };
  const defaultValues: ProjectInvoiceInputForm = { invoiceUrl: '', noInvoice: false };
  const form = useForm({
    defaultValues,
    validators: {
      // An empty link is valid for the schema ("no link"), but this form is for adding one.
      onSubmit: ProjectInvoiceInputSchema.refine((value) => value.invoiceUrl !== null, {
        message: 'Paste the invoice’s link, or choose No invoice',
        path: ['invoiceUrl'],
      }),
    },
    onSubmit: ({ value }) => save(ProjectInvoiceInputSchema.parse(value)),
  });

  return (
    <li className="flex flex-col gap-2 py-3">
      <form
        noValidate
        className="grid items-start gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className="flex min-w-0 flex-col gap-0.5 sm:pt-6">
          <Link
            to="/homes/$homeId/projects/$projectId"
            params={{ homeId, projectId: project.id }}
            className="truncate font-semibold hover:underline"
          >
            {project.title}
          </Link>
          <span className="text-muted-foreground text-xs">
            {formatDate(project.completedOn)}
            {project.vendor ? ` · ${project.vendor.name}` : ''} · {formatMoney(project.costCents)}
          </span>
        </div>
        <form.Field name="invoiceUrl">
          {(field) => (
            <TextField
              field={field}
              id={`invoice-${project.id}`}
              label={`Invoice link for ${project.title}`}
              type="url"
              placeholder="https://drive.google.com/…"
            />
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" variant="outline" disabled={isSubmitting} className="sm:mt-5.5">
              Save link
            </Button>
          )}
        </form.Subscribe>
        <Button
          type="button"
          variant="ghost"
          disabled={markingNone}
          className="sm:mt-5.5"
          aria-label={`No invoice for ${project.title}`}
          onClick={() => {
            setMarkingNone(true);
            void save({ invoiceUrl: null, noInvoice: true }).finally(() => setMarkingNone(false));
          }}
        >
          No invoice
        </Button>
      </form>
      <FormError error={submitError} />
    </li>
  );
}
