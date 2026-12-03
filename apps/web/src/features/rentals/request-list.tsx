import { REQUEST_STATUS_LABELS, type TenantRequest } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import type { ReactNode } from 'react';
import { formatDate, formatMoney } from '@/lib/format';

interface RequestListProps {
  homeId: number;
  requests: readonly TenantRequest[];
  /** Controls for each request, such as Update. */
  actions?: (request: TenantRequest) => ReactNode;
}

/** Tenants' requests with their status, outcome and the job that dealt with them. */
export function RequestList({ homeId, requests, actions }: RequestListProps) {
  return (
    <ul className="divide-y">
      {requests.map((request) => {
        const open = request.status === 'new' || request.status === 'scheduled';
        return (
          <li key={request.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-semibold">{request.title}</span>
              <span className="text-muted-foreground text-xs">
                {request.kind === 'upgrade' ? 'Upgrade' : 'Repair'} · asked{' '}
                {formatDate(request.requestedOn)}
                {request.lease ? ` by ${request.lease.tenantNames.join(', ')}` : ''}
                {request.resolvedOn ? ` · closed ${formatDate(request.resolvedOn)}` : ''}
              </span>
              {request.resolution ? <span className="text-sm">{request.resolution}</span> : null}
              {request.project ? (
                <span className="text-sm">
                  <Link
                    to="/homes/$homeId/projects/$projectId"
                    params={{ homeId, projectId: request.project.id }}
                    className="text-link underline underline-offset-2"
                  >
                    {request.project.title}
                  </Link>
                  {request.project.costCents !== null
                    ? ` · ${formatMoney(request.project.costCents)}`
                    : ''}
                </span>
              ) : null}
            </span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium',
                open ? 'bg-worn/15 text-worn-foreground' : 'bg-muted text-muted-foreground',
              )}
            >
              {REQUEST_STATUS_LABELS[request.status]}
            </span>
            {actions?.(request)}
          </li>
        );
      })}
    </ul>
  );
}
