import type { ComponentCheck } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { CheckList } from './check-list';
import { ConditionBadge } from './condition-badge';

const checks: ComponentCheck[] = [
  { id: 1, text: 'Test the GFCI', doneOn: null, answer: null },
  { id: 2, text: 'Read the manufacture date', doneOn: '2026-11-30', answer: 'March 2019' },
];

const meta = {
  title: 'Components/CheckList',
  component: CheckList,
  args: { checks, today: '2026-12-03' },
} satisfies Meta<typeof CheckList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('list', { name: 'To check' })).toHaveTextContent('Test the GFCI');
    await expect(canvas.getByRole('list', { name: 'Checked' })).toHaveTextContent(
      'Read the manufacture date: March 2019 · Nov 30, 2026',
    );
    await expect(canvas.queryByRole('button', { name: /Checked/ })).toBeNull();
  },
};

export const Editable: Story = {
  args: { onAdd: fn(async () => {}), onResolve: fn(async () => {}), onDelete: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(
      canvas.getByLabelText('What you found: Test the GFCI'),
      'Trips and resets',
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Checked: Test the GFCI' }));
    await expect(args.onResolve).toHaveBeenCalledWith(checks[0], {
      text: 'Test the GFCI',
      doneOn: '2026-12-03',
      answer: 'Trips and resets',
    });
    await userEvent.type(canvas.getByLabelText('Something to check'), 'Do the cross handles work?');
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }));
    await expect(args.onAdd).toHaveBeenCalledWith('Do the cross handles work?');
  },
};

export const Empty: Story = { args: { checks: [] } };

export const Conditions: Story = {
  render: () => (
    <div className="flex gap-2">
      <ConditionBadge condition="needs_repair" />
      <ConditionBadge condition="not_working" />
      <ConditionBadge condition="working" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not working')).toBeVisible();
    await expect(canvas.queryByText('Working')).toBeNull();
  },
};
