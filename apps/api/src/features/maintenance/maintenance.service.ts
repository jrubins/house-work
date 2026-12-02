import type { Db } from '@app/db';
import {
  addMonths,
  type MaintenanceDone,
  type MaintenanceInput,
  type MaintenanceTask,
} from '@app/shared';
import { invalidReference, notFound } from '../../lib/http-error.ts';
import type { RequireAccess } from '../homes/access.ts';

type TaskRow = {
  id: number;
  title: string;
  intervalMonths: number;
  lastDoneOn: string | null;
  notes: string | null;
  component: { id: number; name: string } | null;
};

const toTask = (row: TaskRow): MaintenanceTask => ({
  id: row.id,
  title: row.title,
  intervalMonths: row.intervalMonths,
  lastDoneOn: row.lastDoneOn,
  dueOn: row.lastDoneOn ? addMonths(row.lastDoneOn, row.intervalMonths) : null,
  notes: row.notes,
  component: row.component,
});

/** Never-done tasks first, then by due date, then by id. */
const byDue = (a: MaintenanceTask, b: MaintenanceTask) =>
  Number(a.dueOn !== null) - Number(b.dueOn !== null) ||
  (a.dueOn ?? '').localeCompare(b.dueOn ?? '') ||
  a.id - b.id;

/** Recurring upkeep: what needs doing, how often, and when it's next due. */
export function createMaintenanceService(db: Db, requireAccess: RequireAccess) {
  const tasksOf = (homeId: number) =>
    db.orm.public.MaintenanceTask.where({ homeId }).include('component', (component) =>
      component.select('id', 'name'),
    );

  async function load(homeId: number, id: number): Promise<MaintenanceTask> {
    const row = await tasksOf(homeId).where({ id }).first();
    if (!row) throw notFound(`Maintenance task ${id} not found`);
    return toTask(row);
  }

  async function checkComponent(homeId: number, componentId: number | null): Promise<void> {
    if (componentId === null) return;
    const component = await db.orm.public.Component.where({ homeId, id: componentId }).first();
    if (!component) throw invalidReference(`Component ${componentId} not found in this home`);
  }

  const fields = (input: MaintenanceInput) => ({
    title: input.title,
    // The schema refuses a missing interval.
    intervalMonths: input.intervalMonths ?? 12,
    lastDoneOn: input.lastDoneOn,
    notes: input.notes,
    componentId: input.componentId,
  });

  const service = {
    async list(userId: string, homeId: number): Promise<MaintenanceTask[]> {
      await requireAccess(userId, homeId, 'view');
      const rows = await tasksOf(homeId).limit(1000).all();
      return rows.map(toTask).toSorted(byDue);
    },

    /** Tasks never done, overdue, or due within `withinDays` of `today`. */
    async due(
      userId: string,
      homeId: number,
      today = new Date().toISOString().slice(0, 10),
      withinDays = 30,
    ): Promise<MaintenanceTask[]> {
      const horizon = new Date(Date.parse(`${today}T00:00:00Z`) + withinDays * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const tasks = await service.list(userId, homeId);
      return tasks.filter((task) => task.dueOn === null || task.dueOn <= horizon);
    },

    async create(
      userId: string,
      homeId: number,
      input: MaintenanceInput,
    ): Promise<MaintenanceTask> {
      await requireAccess(userId, homeId, 'edit');
      await checkComponent(homeId, input.componentId);
      const row = await db.orm.public.MaintenanceTask.create({ homeId, ...fields(input) });
      return load(homeId, row.id);
    },

    async update(
      userId: string,
      homeId: number,
      id: number,
      input: MaintenanceInput,
    ): Promise<MaintenanceTask> {
      await requireAccess(userId, homeId, 'edit');
      await checkComponent(homeId, input.componentId);
      const row = await db.orm.public.MaintenanceTask.where({ homeId, id }).update(fields(input));
      if (!row) throw notFound(`Maintenance task ${id} not found`);
      return load(homeId, id);
    },

    /** Records that it was done (today unless a date is given), so it's next due one interval on. */
    async markDone(
      userId: string,
      homeId: number,
      id: number,
      input: MaintenanceDone,
      today = new Date().toISOString().slice(0, 10),
    ): Promise<MaintenanceTask> {
      await requireAccess(userId, homeId, 'edit');
      const row = await db.orm.public.MaintenanceTask.where({ homeId, id }).update({
        lastDoneOn: input.doneOn ?? today,
      });
      if (!row) throw notFound(`Maintenance task ${id} not found`);
      return load(homeId, id);
    },

    async remove(userId: string, homeId: number, id: number): Promise<void> {
      await requireAccess(userId, homeId, 'edit');
      const deleted = await db.orm.public.MaintenanceTask.where({ homeId, id }).delete();
      if (!deleted) throw notFound(`Maintenance task ${id} not found`);
    },
  };
  return service;
}

export type MaintenanceService = ReturnType<typeof createMaintenanceService>;
