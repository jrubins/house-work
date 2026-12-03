import {
  REQUEST_STATUS_LABELS,
  REQUEST_STATUSES,
  TenantRequestInputSchema,
  type Lease,
  type ProjectSummary,
  type TenantRequest,
  type TenantRequestInput,
  type TenantRequestInputForm,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useState } from 'react';
import { FormError, SelectField, TextareaField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';

interface RequestFormProps {
  /** The request being updated; omit to log a new one. */
  request?: TenantRequest;
  leases: readonly Lease[];
  /** Jobs it can be linked to (newest first). */
  projects: readonly ProjectSummary[];
  today: string;
  onSubmit: (values: TenantRequestInput) => Promise<unknown>;
  onCancel: () => void;
}

const leaseLabel = (lease: Lease) =>
  `${lease.tenants.map((t) => t.name).join(', ')} (from ${formatDate(lease.startsOn)})`;

/** Logs a tenant's request, or records what became of it. */
export function RequestForm({
  request,
  leases,
  projects,
  today,
  onSubmit,
  onCancel,
}: RequestFormProps) {
  const [submitError, setSubmitError] = useState<unknown>(null);
  const current = leases.find((l) => l.status === 'current');
  const defaultValues: TenantRequestInputForm = {
    leaseId: request?.lease?.id ?? current?.id ?? '',
    requestedOn: request?.requestedOn ?? today,
    kind: request?.kind ?? 'repair',
    title: request?.title ?? '',
    details: request?.details ?? '',
    status: request?.status ?? 'new',
    resolution: request?.resolution ?? '',
    resolvedOn: request?.resolvedOn ?? '',
    projectId: request?.project?.id ?? '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: TenantRequestInputSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        await onSubmit(TenantRequestInputSchema.parse(value));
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
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem]">
        <form.Field name="title">
          {(field) => (
            <TextField
              field={field}
              id="request-title"
              label="What they asked for"
              placeholder="e.g. Dishwasher leaks"
            />
          )}
        </form.Field>
        <form.Field name="kind">
          {(field) => (
            <SelectField field={field} id="request-kind" label="Kind">
              <option value="repair">Repair</option>
              <option value="upgrade">Upgrade</option>
            </SelectField>
          )}
        </form.Field>
        <form.Field name="requestedOn">
          {(field) => <TextField field={field} id="request-date" label="Asked on" type="date" />}
        </form.Field>
      </div>
      <form.Field name="details">
        {(field) => <TextareaField field={field} id="request-details" label="Details" rows={2} />}
      </form.Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <form.Field name="leaseId">
          {(field) => (
            <SelectField field={field} id="request-lease" label="Lease">
              <option value="">No lease</option>
              {leases.map((lease) => (
                <option key={lease.id} value={lease.id}>
                  {leaseLabel(lease)}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="status">
          {(field) => (
            <SelectField field={field} id="request-status" label="Status">
              {REQUEST_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {REQUEST_STATUS_LABELS[status]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Field name="projectId">
          {(field) => (
            <SelectField field={field} id="request-project" label="Job that dealt with it">
              <option value="">None yet</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title} · {formatDate(project.completedOn)}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
      </div>
      <form.Field name="resolution">
        {(field) => (
          <TextField
            field={field}
            id="request-resolution"
            label="Outcome"
            hint="How it was resolved, or why it was declined."
          />
        )}
      </form.Field>
      <FormError error={submitError} />
      <div className="flex gap-2">
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" size="sm" disabled={isSubmitting}>
              {request ? 'Save request' : 'Log request'}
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
