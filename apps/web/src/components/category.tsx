import { CATEGORY_LABELS, type Category } from '@app/shared';
import { cn } from 'cn';

import { categoryColor } from '@/lib/categories';

export function CategoryDot({ category, className }: { category: Category; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-2.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: categoryColor(category) }}
    />
  );
}

/** A coloured dot and the category's name (in the text colour, never the category's). */
export function CategoryLabel({ category, className }: { category: Category; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-medium', className)}>
      <CategoryDot category={category} />
      {CATEGORY_LABELS[category]}
    </span>
  );
}
