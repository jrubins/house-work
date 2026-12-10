import { Link } from '@tanstack/react-router';
import { Boxes, CreditCard, FileText, Wrench, type LucideIcon } from 'lucide-react';
import { formatMoney, plural } from '@/lib/format';

interface QuickActionsProps {
  homeId: number;
  /** What is still owed on jobs, to say so on the payment tile. */
  owed: { count: number; cents: number };
}

const TILE =
  'bg-card hover:border-primary focus-visible:ring-ring/50 flex min-h-28 flex-col gap-2 rounded-3xl border p-4 sm:min-h-32 sm:gap-2.5 sm:p-5 transition-shadow outline-none hover:shadow-md focus-visible:ring-[3px]';

/** The big tiles at the top of Now: each opens the form for one everyday task. */
export function QuickActions({ homeId, owed }: QuickActionsProps) {
  return (
    <nav aria-label="Quick actions" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Link to="/homes/$homeId/projects/new" params={{ homeId }} className={TILE}>
        <TileBody
          icon={Wrench}
          tone="bg-accent text-accent-foreground"
          title="Log a job"
          description="Work done, from an invoice or receipt"
        />
      </Link>
      <Link
        to="/homes/$homeId/history"
        params={{ homeId }}
        search={owed.count > 0 ? { show: 'owed' } : {}}
        className={TILE}
      >
        <TileBody
          icon={CreditCard}
          tone="bg-owed-soft text-owed"
          title="Record a payment"
          description={
            owed.count > 0
              ? `${formatMoney(owed.cents)} owed on ${plural(owed.count, 'job')}`
              : 'Add it on the job it paid for'
          }
        />
      </Link>
      <Link to="/homes/$homeId/house" params={{ homeId }} search={{ add: true }} className={TILE}>
        <TileBody
          icon={Boxes}
          tone="bg-calm-soft text-calm"
          title="Add a thing to track"
          description="An appliance, system or part of the house"
        />
      </Link>
      <Link to="/homes/$homeId/documents" params={{ homeId }} className={TILE}>
        <TileBody
          icon={FileText}
          tone="bg-highlight text-highlight-foreground"
          title="File a document"
          description="Insurance, a warranty, a permit or a manual"
        />
      </Link>
    </nav>
  );
}

function TileBody({
  icon: Icon,
  tone,
  title,
  description,
}: {
  icon: LucideIcon;
  /** Background and text colour of the icon's square. */
  tone: string;
  title: string;
  description: string;
}) {
  return (
    <>
      <span className={`flex size-10 items-center justify-center rounded-2xl ${tone}`}>
        <Icon aria-hidden className="size-5" />
      </span>
      <span className="text-sm leading-tight font-bold sm:text-base">{title}</span>
      <span className="text-muted-foreground text-xs leading-snug sm:text-sm">{description}</span>
    </>
  );
}
