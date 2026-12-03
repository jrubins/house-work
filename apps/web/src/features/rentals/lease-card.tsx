import type { Lease } from '@app/shared';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { formatDate, formatMoney, plural } from '@/lib/format';
import { monthsText } from './months';

const STATUS_LABELS = { upcoming: 'Upcoming', current: 'Current', ended: 'Ended' } as const;

interface LeaseCardProps {
  lease: Lease;
  /** Buttons such as Edit and Record rent. */
  actions?: ReactNode;
  children?: ReactNode;
}

/** One set of tenants: who, when, the rent and deposit, the broker, and rent received. */
export function LeaseCard({ lease, actions, children }: LeaseCardProps) {
  const names = lease.tenants.map((t) => t.name).join(', ');
  const contacts = lease.tenants
    .flatMap((t) => [t.email, t.phone])
    .filter((c): c is string => c !== null);
  return (
    <article
      aria-label={`Lease: ${names}`}
      className="bg-card flex flex-col gap-3 rounded-xl border p-5 shadow-xs"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col">
          <h3 className="text-lg font-semibold">{names}</h3>
          <p className="text-muted-foreground text-sm">
            {formatDate(lease.startsOn)} –{' '}
            {lease.endsOn ? formatDate(lease.endsOn) : 'month to month'}
            {lease.movedOutOn ? ` · moved out ${formatDate(lease.movedOutOn)}` : ''}
          </p>
          {contacts.length > 0 ? (
            <p className="text-muted-foreground text-xs">{contacts.join(' · ')}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs font-medium',
              lease.status === 'current'
                ? 'bg-primary/10 text-primary'
                : 'bg-muted text-muted-foreground',
            )}
          >
            {STATUS_LABELS[lease.status]}
          </span>
          {actions}
        </div>
      </header>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Rent</dt>
          <dd className="font-medium">
            {lease.rentCents !== null ? `${formatMoney(lease.rentCents)} a month` : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Deposit</dt>
          <dd className="font-medium">{formatMoney(lease.depositCents)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Broker</dt>
          <dd className="font-medium">
            {lease.broker
              ? `${lease.broker.name}${lease.brokerFeeCents !== null ? ` · ${formatMoney(lease.brokerFeeCents)}` : ''}`
              : '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Received</dt>
          <dd className="font-medium">{formatMoney(lease.receivedCents)}</dd>
        </div>
      </dl>
      {lease.terms.length > 0 ? (
        <ol aria-label="Terms" className="flex flex-col gap-1 text-sm">
          {lease.terms.map((term, index) => (
            <li key={term.startsOn} className="flex flex-col">
              <span>
                <span className="font-medium">{index === 0 ? 'Original lease' : 'Renewal'}</span>
                {` · ${formatDate(term.startsOn)} – ${term.endsOn ? formatDate(term.endsOn) : 'month to month'}`}
                {term.rentCents !== null ? ` · ${formatMoney(term.rentCents)} a month` : ''}
              </span>
              {term.charges.length > 0 || term.signedOn || term.brokerFeeCents !== null ? (
                <span className="text-muted-foreground text-xs">
                  {[
                    ...term.charges.map(
                      (c) => `+ ${c.label} ${formatMoney(c.amountCents)} (${monthsText(c.months)})`,
                    ),
                    term.signedOn ? `signed ${formatDate(term.signedOn)}` : null,
                    term.brokerFeeCents !== null
                      ? `broker fee ${formatMoney(term.brokerFeeCents)}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              ) : null}
              {term.document ? (
                <a
                  href={term.document.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-link text-xs underline underline-offset-2"
                >
                  {term.document.name}
                </a>
              ) : null}
            </li>
          ))}
        </ol>
      ) : null}
      {lease.openRequests > 0 ? (
        <p className="text-worn-foreground text-sm font-medium">
          {plural(lease.openRequests, 'open request')}
        </p>
      ) : null}
      {lease.notes ? (
        <p className="text-muted-foreground text-sm whitespace-pre-line">{lease.notes}</p>
      ) : null}
      {children}
    </article>
  );
}
