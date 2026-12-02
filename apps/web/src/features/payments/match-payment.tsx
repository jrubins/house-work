import type { Payment, ProjectSummary } from '@app/shared';
import { useId, useState } from 'react';
import { FormError } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { formatDate, formatMoney } from '@/lib/format';

interface MatchPaymentProps {
  payment: Payment;
  projects: readonly ProjectSummary[];
  onMatch: (payment: Payment, projectId: number) => Promise<unknown>;
}

const label = (project: ProjectSummary) =>
  `${project.title} · ${formatDate(project.completedOn)}${
    project.costCents !== null ? ` · ${formatMoney(project.costCents)}` : ''
  }`;

/** Picks the job a payment was for: the vendor's own jobs are listed first. */
export function MatchPayment({ payment, projects, onMatch }: MatchPaymentProps) {
  const id = useId();
  const [projectId, setProjectId] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const vendorId = payment.vendor?.id;
  const theirs = projects.filter((p) => vendorId !== undefined && p.vendor?.id === vendorId);
  const others = projects.filter((p) => !theirs.includes(p));

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-2">
        <label htmlFor={id} className="sr-only">
          Job for the {formatMoney(payment.amountCents)} payment on {formatDate(payment.paidOn)}
        </label>
        <NativeSelect
          id={id}
          className="w-64"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
        >
          <option value="">Choose the job…</option>
          {theirs.length > 0 ? (
            <optgroup label={payment.vendor?.name ?? 'This vendor'}>
              {theirs.map((p) => (
                <option key={p.id} value={p.id}>
                  {label(p)}
                </option>
              ))}
            </optgroup>
          ) : null}
          <optgroup label={theirs.length > 0 ? 'Other jobs' : 'Jobs'}>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {label(p)}
              </option>
            ))}
          </optgroup>
        </NativeSelect>
        <Button
          variant="outline"
          size="sm"
          disabled={projectId === '' || saving}
          onClick={() => {
            setSaving(true);
            setError(null);
            onMatch(payment, Number(projectId))
              .catch(setError)
              .finally(() => setSaving(false));
          }}
        >
          Match
        </Button>
      </div>
      <FormError error={error} />
    </div>
  );
}
