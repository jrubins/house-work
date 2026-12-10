import type { ProjectSummary } from '@app/shared';
import { describe, expect, it } from 'vitest';
import { HistorySearchSchema, historyYears, isMilestone, isOwed, paymentNote } from './history';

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

const gutters = project({
  id: 1,
  title: 'Gutter cleaning',
  completedOn: '2026-11-28',
  costCents: 6800,
  amountPaidCents: 0,
  vendor: { id: 1, name: 'Brightline Gutters' },
});
const furnace = project({
  id: 2,
  title: 'Furnace replaced',
  completedOn: '2026-11-14',
  costCents: 685000,
  amountPaidCents: 685000,
  paidOffOn: '2026-11-20',
  components: [{ id: 1, name: 'Furnace', action: 'replaced' }],
});
const anode = project({
  id: 3,
  title: 'Anode rod',
  completedOn: '2025-02-11',
  costCents: 28500,
  paymentMethod: 'card',
  components: [{ id: 2, name: 'Water heater', action: 'repaired' }],
});
const all = [anode, gutters, furnace];

describe('isOwed', () => {
  it('needs an amount paid below the total; no amount means paid in full', () => {
    expect(isOwed(gutters)).toBe(true);
    expect(isOwed(furnace)).toBe(false);
    expect(isOwed(anode)).toBe(false);
  });
});

describe('isMilestone', () => {
  it('marks expensive jobs and ones that replaced or added a thing', () => {
    expect(isMilestone(furnace)).toBe(true);
    expect(isMilestone(project({ costCents: 100_000 }))).toBe(true);
    expect(isMilestone(anode)).toBe(false);
    expect(isMilestone(gutters)).toBe(false);
  });
});

describe('paymentNote', () => {
  it('says what is owed, when it was paid off, or how it was paid', () => {
    expect(paymentNote(gutters)).toBe('$68 owed');
    expect(paymentNote(furnace)).toBe('Paid Nov 20');
    expect(paymentNote(anode)).toBe('Paid · Card');
    expect(paymentNote(project({}))).toBe('');
  });
});

describe('historyYears', () => {
  it('groups jobs by year, newest first, with totals', () => {
    const years = historyYears(all, {});
    expect(years.map((y) => [y.year, y.count, y.spentCents])).toEqual([
      [2026, 2, 691800],
      [2025, 1, 28500],
    ]);
    expect(years[0]?.projects.map((p) => p.id)).toEqual([gutters.id, furnace.id]);
  });

  it('shows only owed jobs, and drops years left empty', () => {
    const years = historyYears(all, { show: 'owed' });
    expect(years.map((y) => y.year)).toEqual([2026]);
    expect(years[0]?.projects).toEqual([gutters]);
    expect(years[0]?.count).toBe(2);
  });

  it('matches every word of the search against title, vendor, room and things', () => {
    expect(historyYears(all, { q: 'brightline gutter' })[0]?.projects).toEqual([gutters]);
    expect(historyYears(all, { q: 'water heater' })[0]?.projects).toEqual([anode]);
    expect(historyYears(all, { q: 'nothing like this' })).toEqual([]);
  });
});

describe('HistorySearchSchema', () => {
  it('drops values it does not know', () => {
    expect(HistorySearchSchema.parse({ show: 'sideways', q: '  pump ' })).toEqual({
      show: undefined,
      q: 'pump',
    });
  });
});
