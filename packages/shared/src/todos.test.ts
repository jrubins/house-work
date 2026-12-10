import { describe, expect, it } from 'vitest';
import {
  countTodoGroup,
  countTodos,
  FILL_IN_LATER_CHECKS,
  NEEDS_YOU_CHECKS,
  pickTodoGroup,
  TodosSchema,
  type Todos,
} from './todos.ts';

// An empty result for every check, built from the schema; the helpers only read lengths.
const empty = (): Todos =>
  Object.fromEntries(Object.keys(TodosSchema.shape).map((key) => [key, []])) as unknown as Todos;

describe('to-do groups', () => {
  it('puts every check in exactly one group', () => {
    const grouped = [...NEEDS_YOU_CHECKS, ...FILL_IN_LATER_CHECKS];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual(Object.keys(TodosSchema.shape).sort());
  });

  it('counts and picks one group at a time', () => {
    const todos = empty();
    const owed = { project: { id: 1 }, balanceCents: 6800 };
    const doc = { id: 2 };
    // Only the lengths matter to these helpers.
    Object.assign(todos, { projectsWithBalance: [owed], projectsWithoutInvoice: [doc, doc] });

    expect(countTodoGroup(todos, 'needsYou')).toBe(1);
    expect(countTodoGroup(todos, 'fillInLater')).toBe(2);
    expect(countTodos(todos)).toBe(3);
    expect(pickTodoGroup(todos, 'needsYou')).toMatchObject({
      projectsWithBalance: [owed],
      projectsWithoutInvoice: [],
    });
    expect(pickTodoGroup(todos, 'fillInLater')).toMatchObject({
      projectsWithBalance: [],
      projectsWithoutInvoice: [doc, doc],
    });
  });
});
