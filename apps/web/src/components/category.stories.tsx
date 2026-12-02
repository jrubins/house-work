import { CATEGORIES } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { CategoryLabel } from './category';

const meta = {
  title: 'Display/CategoryLabel',
  component: CategoryLabel,
  args: { category: 'plumbing' },
} satisfies Meta<typeof CategoryLabel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every category: a coloured dot beside its name, always in the text colour. */
export const AllCategories: Story = {
  render: () => (
    <ul className="flex flex-col gap-2 text-sm">
      {CATEGORIES.map((category) => (
        <li key={category}>
          <CategoryLabel category={category} />
        </li>
      ))}
    </ul>
  ),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('Heating & cooling')).toBeVisible();
  },
};
