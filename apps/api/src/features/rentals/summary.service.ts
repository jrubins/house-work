import type { Db } from '@app/db';
import {
  ExpenseCategorySchema,
  HomeUseSchema,
  RENT_KINDS,
  homeUseOn,
  type ExpenseCategory,
  type RentalYearSummary,
  type RentKind,
} from '@app/shared';
import type { RequireAccess } from '../homes/access.ts';
import type { LeasesService } from './leases.service.ts';

const DAY_MS = 86_400_000;

/** Days from `start` up to (not including) `end`. */
const daysBetween = (start: string, end: string) =>
  Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / DAY_MS));

/**
 * A rental year for taxes: rent received, expenses by category (repair jobs, categorized
 * payments, broker fees) and improvements, counting only work done while the home was rented.
 */
export function createRentalSummaryService(
  db: Db,
  requireAccess: RequireAccess,
  leases: LeasesService,
) {
  return {
    async year(userId: string, homeId: number, year: number): Promise<RentalYearSummary> {
      await requireAccess(userId, homeId, 'view');
      const first = `${year}-01-01`;
      const next = `${year + 1}-01-01`;
      const inYear = (date: string) => date >= first && date < next;

      const periods = (await db.orm.public.HomePeriod.where({ homeId }).all()).map((p) => ({
        ...p,
        use: HomeUseSchema.parse(p.use),
      }));
      // The current year counts only the days so far.
      const tomorrow = new Date(Date.now() + DAY_MS).toISOString().slice(0, 10);
      const until = tomorrow < next ? tomorrow : next;
      const rentalDays = periods
        .filter((p) => p.use === 'rental')
        .reduce((days, p) => {
          const start = p.startedOn > first ? p.startedOn : first;
          const end = p.endedOn === null || p.endedOn > until ? until : p.endedOn;
          return days + (end > start ? daysBetween(start, end) : 0);
        }, 0);

      const received = (await db.orm.public.RentPayment.where({ homeId }).all()).filter((r) =>
        inYear(r.receivedOn),
      );
      const byKind = new Map<RentKind, number>();
      for (const r of received) {
        const kind = RENT_KINDS.find((k) => k === r.kind) ?? 'other';
        byKind.set(kind, (byKind.get(kind) ?? 0) + r.amountCents);
      }
      const incomeByKind = [...byKind]
        .filter(([kind]) => kind !== 'deposit')
        .map(([kind, cents]) => ({ kind, cents }));

      const expenses = new Map<ExpenseCategory, number>();
      const add = (category: ExpenseCategory, cents: number) =>
        expenses.set(category, (expenses.get(category) ?? 0) + cents);

      const jobs = (
        await db.orm.public.Project.where({ homeId })
          .select('id', 'title', 'completedOn', 'costCents', 'taxTreatment')
          .orderBy([(p) => p.completedOn.asc(), (p) => p.id.asc()])
          .all()
      ).filter((p) => inYear(p.completedOn) && homeUseOn(periods, p.completedOn) === 'rental');
      const ref = ({ id, title, completedOn, costCents }: (typeof jobs)[number]) => ({
        id,
        title,
        completedOn,
        costCents,
      });
      for (const job of jobs) {
        if (job.taxTreatment === 'repair' && job.costCents) add('repairs', job.costCents);
      }

      const payments = await db.orm.public.Payment.where({ homeId })
        .where((p) => p.projectId.isNull())
        .all();
      for (const payment of payments) {
        if (payment.expenseCategory === null || !inYear(payment.paidOn)) continue;
        add(ExpenseCategorySchema.parse(payment.expenseCategory), payment.amountCents);
      }
      // Due against received for the year's months so far (December at most).
      const thisMonth = new Date().toISOString().slice(0, 7);
      const lastMonth = `${year}-12` < thisMonth ? `${year}-12` : thisMonth;
      const schedules = await leases.schedules(userId, homeId, lastMonth);
      const yearMonths = schedules.flatMap(({ lease, schedule }) =>
        schedule
          .filter((m) => m.month.startsWith(`${year}-`))
          .map((m) => ({ ...m, leaseId: lease.id, tenantNames: lease.tenants.map((t) => t.name) })),
      );
      // A broker fee counts in the year its term started (a renewal fee, in the renewal's).
      for (const { lease } of schedules) {
        for (const term of lease.terms) {
          if (term.brokerFeeCents && inYear(term.startsOn)) add('commissions', term.brokerFeeCents);
        }
      }

      const expenseList = [...expenses].map(([category, cents]) => ({ category, cents }));
      return {
        year,
        rentalDays,
        incomeCents: incomeByKind.reduce((sum, k) => sum + k.cents, 0),
        incomeByKind,
        depositsCents: byKind.get('deposit') ?? 0,
        expenses: expenseList,
        expensesCents: expenseList.reduce((sum, e) => sum + e.cents, 0),
        rentDueCents: yearMonths.reduce((sum, m) => sum + m.dueCents, 0),
        shortMonths: yearMonths.filter((m) => m.receivedCents < m.dueCents),
        improvements: jobs.filter((j) => j.taxTreatment === 'improvement').map(ref),
        unclassified: jobs.filter((j) => j.taxTreatment === null).map(ref),
      };
    },
  };
}

export type RentalSummaryService = ReturnType<typeof createRentalSummaryService>;
