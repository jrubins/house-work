import type { Db } from '@app/db';
import { addMonths, PlanStatusSchema, planCovers } from '@app/shared';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Orm = Pick<Tx, 'orm'>;

/**
 * The service plan a job was done under: the vendor's plan that covered the day of the work
 * (the most recently started one, if several did). Null without a vendor or a plan.
 */
export async function findPlanFor(
  db: Orm,
  homeId: number,
  vendorId: number | null,
  date: string,
): Promise<number | null> {
  if (vendorId === null) return null;
  const plans = await db.orm.public.ServicePlan.where({ homeId, vendorId })
    .orderBy([(p) => p.startedOn.desc(), (p) => p.id.desc()])
    .all();
  const match = plans.find((plan) =>
    planCovers({ ...plan, status: PlanStatusSchema.parse(plan.status) }, date),
  );
  return match?.id ?? null;
}

/**
 * Applies a plan's benefits to a job done under it: the plan's longer labor warranty (added,
 * or extending a shorter one), and, for an included visit, the plan's visit marked done.
 */
export async function applyPlanBenefits(
  tx: Tx,
  projectId: number,
  planId: number,
  job: { completedOn: string; planVisit: boolean },
): Promise<void> {
  const plan = await tx.orm.public.ServicePlan.where({ id: planId }).first();
  if (!plan) return;

  if (plan.laborWarrantyMonths !== null) {
    const until = addMonths(job.completedOn, plan.laborWarrantyMonths);
    const labor = await tx.orm.public.Warranty.where({ projectId, kind: 'labor' }).all();
    const covered = labor.some((w) => w.lifetime || (w.expiresOn !== null && w.expiresOn >= until));
    const shorter = labor.find((w) => !w.lifetime);
    if (!covered && shorter) {
      await tx.orm.public.Warranty.where({ id: shorter.id }).update({
        expiresOn: until,
        note: [shorter.note, `Extended by ${plan.name}`].filter(Boolean).join('. '),
      });
    } else if (!covered) {
      const count = await tx.orm.public.Warranty.where({ projectId }).all();
      await tx.orm.public.Warranty.create({
        projectId,
        componentId: null,
        position: count.length,
        kind: 'labor',
        expiresOn: until,
        lifetime: false,
        note: `${plan.name} member benefit`,
      });
    }
  }

  if (job.planVisit) {
    const tasks = await tx.orm.public.MaintenanceTask.where({ servicePlanId: planId }).all();
    for (const task of tasks) {
      if (task.lastDoneOn === null || task.lastDoneOn < job.completedOn) {
        await tx.orm.public.MaintenanceTask.where({ id: task.id }).update({
          lastDoneOn: job.completedOn,
        });
      }
    }
  }
}

/** Formats cents for a warning: 2835 → "$28.35". */
const dollars = (cents: number) =>
  (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/**
 * A warning when a member's invoice doesn't show the plan's discount: the discount lines
 * should come to the plan's percentage of the items (within a dollar or 1%).
 */
export function discountWarning(
  plan: { name: string; discountPercent: number | null } | null,
  lines: readonly { kind: string; amountCents: number }[],
): string[] {
  if (!plan?.discountPercent || lines.length === 0) return [];
  const items = lines.filter((l) => l.kind === 'item').reduce((sum, l) => sum + l.amountCents, 0);
  const discount = -lines
    .filter((l) => l.kind === 'discount')
    .reduce((sum, l) => sum + l.amountCents, 0);
  const expected = Math.round((items * plan.discountPercent) / 100);
  if (expected === 0) return [];
  if (discount === 0) {
    return [
      `No member discount on the invoice: ${plan.name} members get ${plan.discountPercent}% off (${dollars(expected)} here).`,
    ];
  }
  if (Math.abs(discount - expected) > Math.max(100, expected / 100)) {
    return [
      `The discount is ${dollars(discount)}, but ${plan.name}'s ${plan.discountPercent}% comes to ${dollars(expected)}.`,
    ];
  }
  return [];
}
