import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { sampleCircuits } from '@/test/sample-data';
import { CircuitForm } from './circuit-form';
import { PanelGrid } from './panel-grid';

const meta = {
  title: 'Circuits/PanelGrid',
  component: PanelGrid,
  args: { homeId: 1, circuits: sampleCircuits },
} satisfies Meta<typeof PanelGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Odd slots on the left, even on the right; empty slots show where there's room. */
export const LaidOutLikeThePanel: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Dryer', { selector: 'span' })).toBeVisible();
    await expect(canvas.getByText('30 A · 240 V')).toBeVisible();
    await expect(canvas.getByText('20 A · GFCI')).toBeVisible();
    await expect(canvas.getByText('5 · empty')).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Feeds Garage subpanel' })).toBeVisible();
    await expect(canvas.getByText(/Tested Nov 28/)).toBeVisible();
  },
};

export const Editable: Story = {
  args: { onEdit: fn(), onMarkTested: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Mark tested: breaker 6B' }));
    await expect(args.onMarkTested).toHaveBeenCalledWith(sampleCircuits[3]);
    await userEvent.click(canvas.getByRole('button', { name: 'Edit breaker 1/3' }));
    await expect(args.onEdit).toHaveBeenCalledWith(sampleCircuits[0]);
    // A tested breaker has nothing left to mark.
    await expect(canvas.queryByRole('button', { name: 'Mark tested: breaker 1/3' })).toBeNull();
  },
};

export const AddForm: Story = {
  render: () => (
    <CircuitForm
      rooms={[
        { id: 3, name: 'Kitchen' },
        { id: 5, name: 'Laundry' },
      ]}
      components={[{ id: 12, name: 'Dryer' }]}
      onSubmit={fn(async () => {})}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add breaker' }));
    await expect(await canvas.findByText('Say what it powers')).toBeVisible();
    await expect(canvas.getByText('Enter the slot number')).toBeVisible();
  },
};
