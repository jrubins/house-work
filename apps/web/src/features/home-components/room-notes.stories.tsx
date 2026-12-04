import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { RoomNotes } from './room-notes';

const rooms = [
  { id: 1, name: 'Bedroom' },
  { id: 2, name: 'Hallway' },
];

const meta = {
  title: 'Components/RoomNotes',
  component: RoomNotes,
  args: {
    rooms,
    notes: [
      { room: rooms[0] ?? { id: 1, name: 'Bedroom' }, note: '2 double-hung, one painted shut' },
    ],
  },
} satisfies Meta<typeof RoomNotes>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('2 double-hung, one painted shut')).toBeVisible();
    await expect(canvas.queryByRole('button')).toBeNull();
  },
};

export const Editable: Story = {
  args: { onSave: fn(async () => {}) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.selectOptions(canvas.getByLabelText('Room'), 'Hallway');
    await userEvent.type(canvas.getByLabelText('Note for the room'), '1 fixed pane');
    await userEvent.click(canvas.getByRole('button', { name: 'Save note' }));
    await expect(args.onSave).toHaveBeenCalledWith({
      rooms: [{ roomId: 2, note: '1 fixed pane' }],
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Remove note for Bedroom' }));
    await expect(args.onSave).toHaveBeenCalledWith({ rooms: [{ roomId: 1, note: null }] });
  },
};

export const Empty: Story = { args: { notes: [] } };
