import type { Category } from '@app/shared';

const slug = (category: Category) => category.replace('_', '-');

/** The category's colour, for dots, bars and chart marks (theme tokens --cat-*). */
export const categoryColor = (category: Category) => `var(--cat-${slug(category)})`;
