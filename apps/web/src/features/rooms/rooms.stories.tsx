import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleRoomSummaries } from '@/test/sample-data';
import { RoomCard } from './room-card';
import { RoomForm } from './room-form';

const meta = {
  title: 'Rooms/RoomCard',
  component: RoomCard,
  args: { homeId: 1, room: sampleRoomSummaries[0] ?? sampleRoomSummaries[1], onEdit: fn() },
} satisfies Meta<typeof RoomCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Spending is split by category in the bar, which also reads out as text. */
export const WithWork: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('img', { name: /Finishes \$11,600, Plumbing \$1,140/ }),
    ).toBeVisible();
    await expect(canvas.getByText('2 casement, over the sink')).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Kitchen from the doorway' })).toBeVisible();
  },
};

export const NothingYet: Story = {
  args: { room: sampleRoomSummaries[1] },
};

export const AddRoom: Story = {
  render: () => <RoomForm onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add room' }));
    await expect(await canvas.findByText('Give the room a name')).toBeVisible();
    await userEvent.type(canvas.getByLabelText('Room name'), 'Garage');
    await userEvent.click(canvas.getByRole('button', { name: 'Add room' }));
    await waitFor(() => expect(canvas.queryByText('Give the room a name')).toBeNull());
  },
};
