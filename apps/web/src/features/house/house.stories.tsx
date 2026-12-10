import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { sampleComponents, sampleRooms } from '@/test/sample-data';
import { houseRooms } from './house';
import { RoomRail, ThingCard } from './house-rooms';

const rooms = houseRooms(
  sampleRooms,
  sampleComponents,
  [
    {
      id: 1,
      title: 'Flush the tank',
      intervalMonths: 12,
      lastDoneOn: '2026-01-15',
      dueOn: '2027-01-15',
      notes: null,
      component: { id: 4, name: 'Water heater' },
    },
  ],
  '2026-12-10',
);
const basement = rooms[0]!;

const meta = {
  title: 'House/RoomRail',
  component: RoomRail,
  args: { homeId: 1, rooms, current: basement.key },
} satisfies Meta<typeof RoomRail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The picked room is marked current; a dot flags rooms with something wearing out. */
export const Rooms: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('link', { name: /Basement.*needs attention.*2/ }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(canvas.getByRole('link', { name: /No room.*1/ })).toBeVisible();
    // Rooms are grouped by floor, bottom floor first; rooms with no floor go under Other.
    const floors = canvas.getAllByRole('group').map((g) => g.firstElementChild?.textContent);
    await expect(floors).toEqual(['Lower level', 'Main floor', 'Upstairs', 'Other']);
    await expect(
      within(canvas.getByRole('group', { name: 'Upstairs' })).getByRole('link', {
        name: /Hall bathroom/,
      }),
    ).toBeVisible();
  },
};

/** A home whose rooms have no floors: one plain list. */
export const NoFloors: Story = {
  args: { rooms: rooms.map((room) => ({ ...room, floor: null })) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText('Other')).toBeNull();
    await expect(canvas.getByRole('link', { name: /Kitchen/ })).toBeVisible();
  },
};

/** Past most of its life: the ring turns orange and the card says so. */
export const WearingOut: Story = {
  render: () => <ThingCard homeId={1} thing={basement.things[1]!} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: /years of about 12 years/ })).toBeVisible();
    await expect(canvas.getByText('Wearing out')).toBeVisible();
    await expect(canvas.getByText('Flush the tank, Jan 15, 2027')).toBeVisible();
  },
};

export const NewWithAGap: Story = {
  render: () => <ThingCard homeId={1} thing={basement.things[0]!} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No model no.')).toBeVisible();
  },
};

export const AgeUnknown: Story = {
  render: () => <ThingCard homeId={1} thing={rooms[3]!.things[0]!} />,
};
