import type { Lease } from '@app/shared';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { formatDate, formatMoney, plural } from '@/lib/format';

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
