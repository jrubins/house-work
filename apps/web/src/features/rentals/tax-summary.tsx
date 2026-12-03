import {
  EXPENSE_CATEGORY_LABELS,
  RENT_KIND_LABELS,
  type RentalYearSummary,
  type TaxTreatment,
} from '@app/shared';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { formatDate, formatMoney } from '@/lib/format';
import { monthLabel } from './months';

interface TaxSummaryProps {
  homeId: number;
  summary: RentalYearSummary;
  /** Marks an unclassified job; omit for read-only. */
  onClassify?: (projectId: number, treatment: TaxTreatment) => void;
}

/** A rental year: income, expenses by category, improvements and jobs still to classify. */
export function TaxSummary({ homeId, summary, onClassify }: TaxSummaryProps) {
  const jobLink = (job: { id: number; title: string }) => (
    <Link
      to="/homes/$homeId/projects/$projectId"
      params={{ homeId, projectId: job.id }}
      className="text-link underline underline-offset-2"
    >
      {job.title}
    </Link>
  );
  return (
    <div className="flex flex-col gap-5 text-sm">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Days rented</dt>
          <dd className="text-lg font-semibold">{summary.rentalDays}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Income</dt>
          <dd className="text-lg font-semibold">{formatMoney(summary.incomeCents)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Expenses</dt>
          <dd className="text-lg font-semibold">{formatMoney(summary.expensesCents)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Deposits received</dt>
          <dd className="text-lg font-semibold">{formatMoney(summary.depositsCents)}</dd>
        </div>
      </dl>

      <div className="grid gap-5 sm:grid-cols-2">
        <section aria-label="Income">
          <h4 className="mb-1 font-semibold">Income</h4>
          {summary.incomeByKind.length === 0 ? (
            <p className="text-muted-foreground">No rent recorded this year.</p>
          ) : (
            <ul>
              {summary.incomeByKind.map((line) => (
                <li key={line.kind} className="flex justify-between py-0.5">
                  <span>{RENT_KIND_LABELS[line.kind]}</span>
                  <span className="tabular-nums">{formatMoney(line.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section aria-label="Expenses">
          <h4 className="mb-1 font-semibold">Expenses</h4>
          {summary.expenses.length === 0 ? (
            <p className="text-muted-foreground">No expenses recorded this year.</p>
          ) : (
            <ul>
              {summary.expenses.map((line) => (
                <li key={line.category} className="flex justify-between py-0.5">
                  <span>{EXPENSE_CATEGORY_LABELS[line.category]}</span>
                  <span className="tabular-nums">{formatMoney(line.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {summary.rentDueCents > 0 ? (
        <section aria-label="Rent due">
          <h4 className="mb-1 font-semibold">Rent due and received</h4>
          <p>
            {formatMoney(summary.rentDueCents)} due from the leases’ terms and charges so far
            {summary.shortMonths.length === 0 ? ', all received.' : '.'}
          </p>
          {summary.shortMonths.length > 0 ? (
            <ul className="text-worn-foreground mt-1">
              {summary.shortMonths.map((m) => (
                <li key={`${m.leaseId}-${m.month}`}>
                  {monthLabel(m.month)}: {formatMoney(m.receivedCents)} of {formatMoney(m.dueCents)}{' '}
                  received ({m.tenantNames.join(', ')})
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {summary.improvements.length > 0 ? (
        <section aria-label="Improvements">
          <h4 className="mb-1 font-semibold">Improvements (capitalized, not expensed)</h4>
          <ul>
            {summary.improvements.map((job) => (
              <li key={job.id} className="flex justify-between gap-2 py-0.5">
                <span>
                  {jobLink(job)} · {formatDate(job.completedOn)}
                </span>
                <span className="tabular-nums">{formatMoney(job.costCents)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {summary.unclassified.length > 0 ? (
        <section aria-label="Jobs to classify">
          <h4 className="mb-1 font-semibold">Jobs to mark repair or improvement</h4>
          <ul className="divide-y">
            {summary.unclassified.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="flex-1">
                  {jobLink(job)} · {formatDate(job.completedOn)} · {formatMoney(job.costCents)}
                </span>
                {onClassify ? (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`${job.title} was a repair`}
                      onClick={() => onClassify(job.id, 'repair')}
                    >
                      Repair
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label={`${job.title} was an improvement`}
                      onClick={() => onClassify(job.id, 'improvement')}
                    >
                      Improvement
                    </Button>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <p className="text-muted-foreground text-xs">
        Organized for your tax preparer, following Schedule E’s categories. Not tax advice.
      </p>
    </div>
  );
}
