import type { HomeSummary } from '@app/shared';
import { ShieldAlert } from 'lucide-react';
import { formatDate, formatMoney, plural } from '@/lib/format';

/** The headline numbers for a home. */
export function StatTiles({ summary }: { summary: HomeSummary }) {
  const nextWarranty = summary.warrantiesEndingSoon[0];
  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div className="bg-card flex flex-col gap-1 rounded-xl border p-4">
        <dt className="text-muted-foreground text-xs font-medium">Spent on the house</dt>
        <dd className="font-heading text-2xl font-semibold tabular-nums">
          {formatMoney(summary.totalCents)}
        </dd>
        <dd className="text-muted-foreground text-xs">
          across {plural(summary.projectCount, 'project')}
        </dd>
      </div>
      <div className="bg-card flex flex-col gap-1 rounded-xl border p-4">
        <dt className="text-muted-foreground text-xs font-medium">Components tracked</dt>
        <dd className="font-heading text-2xl font-semibold tabular-nums">
          {summary.componentCount}
        </dd>
        <dd className="text-muted-foreground text-xs">in {plural(summary.roomCount, 'room')}</dd>
      </div>
      <div className="bg-card flex flex-col gap-1 rounded-xl border p-4">
        <dt className="text-muted-foreground text-xs font-medium">Vendors</dt>
        <dd className="font-heading text-2xl font-semibold tabular-nums">{summary.vendorCount}</dd>
        <dd className="text-muted-foreground text-xs">people and companies used</dd>
      </div>
      <div className="bg-card flex flex-col gap-1 rounded-xl border p-4">
        <dt className="text-muted-foreground flex items-center gap-1.5 text-xs font-medium">
          <ShieldAlert aria-hidden className="size-3.5" />
          Warranties ending this year
        </dt>
        <dd className="font-heading text-2xl font-semibold tabular-nums">
          {summary.warrantiesEndingSoon.length}
        </dd>
        <dd className="text-muted-foreground text-xs">
          {nextWarranty
            ? `next: ${nextWarranty.name}, ${formatDate(nextWarranty.warrantyExpiresOn, 'monthYear')}`
            : 'none in the next 12 months'}
        </dd>
      </div>
    </dl>
  );
}
