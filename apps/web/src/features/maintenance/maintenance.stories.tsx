import type { MaintenanceTask } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { MaintenanceForm } from './maintenance-form';
import { MaintenanceList } from './maintenance-list';

const tasks: MaintenanceTask[] = [
  {
    id: 1,
    title: 'Replace humidifier water panel',
    intervalMonths: 12,
    lastDoneOn: null,
    dueOn: null,
    notes: null,
    component: { id: 1, name: 'Furnace' },
  },
  {
    id: 2,
    title: 'Service the backup sump pump',
    intervalMonths: 6,
    lastDoneOn: '2026-05-17',
    dueOn: '2026-11-17',
    notes: null,
    component: { id: 3, name: 'Backup sump pump' },
  },
  {
    id: 3,
    title: 'Clean the dryer vent',
    intervalMonths: 24,
    lastDoneOn: '2025-12-20',
    dueOn: '2027-12-20',
    notes: null,
    component: null,
  },
];

const meta = {
  title: 'Maintenance/MaintenanceList',
  component: MaintenanceList,
  args: { homeId: 1, tasks, today: '2026-12-02', showComponent: true, onDone: fn() },
} satisfies Meta<typeof MaintenanceList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Never done and overdue tasks stand out; Done records it for today. */
export const Due: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Never done')).toBeVisible();
    await expect(canvas.getByText('Was due Nov 17, 2026')).toBeVisible();
    await expect(canvas.getByText('Every 2 years', { exact: false })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Done: Clean the dryer vent' }));
    await expect(args.onDone).toHaveBeenCalledWith(tasks[2]);
  },
};

export const ReadOnly: Story = { args: { onDone: undefined } };

export const AddForm: Story = {
  render: () => (
    <MaintenanceForm componentId={3} onSubmit={fn(() => Promise.resolve())} onCancel={fn()} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.clear(canvas.getByLabelText('Every (months)'));
    await userEvent.click(canvas.getByRole('button', { name: 'Add maintenance' }));
    await expect(await canvas.findByText('Say what needs doing')).toBeVisible();
    await waitFor(() => expect(canvas.getByText('How often, in months')).toBeVisible());
  },
};
