import type { ProjectSummary } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { filterProjects, groupProjects, TimelineSearchSchema } from './timeline';

const project = (over: Partial<ProjectSummary>): ProjectSummary => ({
  id: 1,
  title: 'Work',
  category: 'plumbing',
  completedOn: '2026-01-01',
  dateApproximate: false,
  invoiceDate: null,
  costCents: 0,
  paymentCount: 0,
  paidOffOn: null,
  servicePlan: null,
  planVisit: false,
  homeUse: null,
  taxTreatment: null,
  hasInvoice: false,
  attachmentCount: 0,
  costEstimated: false,
  amountPaidCents: null,
  paymentMethod: null,
  invoiceNumber: null,
  invoiceUrl: null,
  noInvoice: false,
  warranty: null,
  room: null,
  vendor: null,
  components: [],
  ...over,
});

const kitchen = { id: 1, name: 'Kitchen' };
const basement = { id: 2, name: 'Basement' };
const projects = [
  project({
    id: 1,
    completedOn: '2026-11-14',
    category: 'hvac',
    room: basement,
    costCents: 685000,
  }),
  project({ id: 2, completedOn: '2026-09-03', room: kitchen, costCents: 114000 }),
  project({
    id: 3,
    completedOn: '2025-10-08',
    category: 'finishes',
    room: kitchen,
    costCents: 1160000,
  }),
  project({ id: 4, completedOn: '2024-04-02', category: 'electrical', costCents: null }),
];

describe('groupProjects', () => {
  it('groups by year, newest first, with totals', () => {
    expect(
      groupProjects(projects, 'year').map((g) => [
        g.label,
        g.totalCents,
        g.projects.map((p) => p.id),
      ]),
    ).toEqual([
      ['2026', 799000, [1, 2]],
      ['2025', 1160000, [3]],
      ['2024', 0, [4]],
    ]);
  });

  it('groups by room, most spent first and "No room" last', () => {
    expect(groupProjects(projects, 'room').map((g) => g.label)).toEqual([
      'Kitchen',
      'Basement',
      'No room',
    ]);
  });

  it('groups by category with readable labels', () => {
    expect(groupProjects(projects, 'category').map((g) => g.label)).toEqual([
      'Finishes',
      'Heating & cooling',
      'Plumbing',
      'Electrical',
    ]);
  });
});

describe('filterProjects', () => {
  it('filters by category and room together', () => {
    expect(filterProjects(projects, { room: kitchen.id }).map((p) => p.id)).toEqual([2, 3]);
    expect(
      filterProjects(projects, { room: kitchen.id, category: 'finishes' }).map((p) => p.id),
    ).toEqual([3]);
  });
});

describe('TimelineSearchSchema', () => {
  it('ignores values that make no sense in a shared link', () => {
    expect(TimelineSearchSchema.parse({ view: 'sideways', category: 'nope', room: 'x' })).toEqual({
      view: undefined,
      category: undefined,
      room: undefined,
    });
    expect(TimelineSearchSchema.parse({ view: 'room', room: '2' })).toEqual({
      view: 'room',
      room: 2,
    });
  });
});
