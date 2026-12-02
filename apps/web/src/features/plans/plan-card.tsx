import { BILLING_LABELS, PLAN_KIND_LABELS, PLAN_STATUS_LABELS, type Plan } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { formatDate, formatMoney, plural } from '@/lib/format';

interface PlanCardProps {
  homeId: number;
  plan: Plan;
  /** Buttons such as Edit. */
  actions?: ReactNode;
}

/** A plan's term, price, benefits and the components it covers. */
export function PlanCard({ homeId, plan, actions }: PlanCardProps) {
  const visit = plan.visitLabel ?? 'visit';
  const benefits = [
    plan.includedVisits
      ? `${plural(plan.includedVisits, visit)} a term (${plan.visitsUsed} used)`
      : null,
    plan.discountPercent ? `${plan.discountPercent}% member discount` : null,
    plan.laborWarrantyMonths ? `${plural(plan.laborWarrantyMonths, 'month')} labor warranty` : null,
    plan.priorityService ? 'Priority service' : null,
    plan.waivedTripFee ? 'No trip fee' : null,
  ].filter((b): b is string => b !== null);
  const active = plan.status === 'active';

  return (
    <article
      aria-label={plan.name}
      className="bg-card flex flex-col gap-3 rounded-xl border p-5 shadow-xs"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="text-lg font-semibold">{plan.name}</h3>
          <p className="text-muted-foreground text-sm">
            {PLAN_KIND_LABELS[plan.kind]}
            {plan.vendor ? ` · ${plan.vendor.name}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-medium',
              active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground',
            )}
          >
            {PLAN_STATUS_LABELS[plan.status]}
          </span>
          {actions}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Started</dt>
          <dd className="font-medium">{formatDate(plan.startedOn)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">
            {plan.autoRenew ? 'Renews' : active ? 'Ends' : 'Ended'}
          </dt>
          <dd className="font-medium">
            {plan.renewsOn
              ? formatDate(plan.renewsOn)
              : plan.endedOn
                ? formatDate(plan.endedOn)
                : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Price</dt>
          <dd className="font-medium">
            {plan.priceCents !== null
              ? `${formatMoney(plan.priceCents)}${plan.billing ? ` ${BILLING_LABELS[plan.billing]}` : ''}`
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Paid so far</dt>
          <dd className="font-medium">{formatMoney(plan.paidCents)}</dd>
        </div>
      </dl>

      {benefits.length > 0 ? (
        <ul aria-label={`${plan.name} benefits`} className="flex flex-wrap gap-1.5">
          {benefits.map((benefit) => (
            <li key={benefit} className="bg-muted rounded-md px-2 py-0.5 text-xs">
              {benefit}
            </li>
          ))}
        </ul>
      ) : null}

      {plan.components.length > 0 ? (
        <p className="text-sm">
          <span className="text-muted-foreground">Covers </span>
          {plan.components.map((component, index) => (
            <span key={component.id}>
              {index > 0 ? ', ' : ''}
              <Link
                to="/homes/$homeId/components/$componentId"
                params={{ homeId, componentId: component.id }}
                className="text-link underline underline-offset-2"
              >
                {component.name}
              </Link>
            </span>
          ))}
        </p>
      ) : null}
      {plan.notes ? (
        <p className="text-muted-foreground text-sm whitespace-pre-line">{plan.notes}</p>
      ) : null}
    </article>
  );
}
