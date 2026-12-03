import type { ChecklistItem } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { sampleRooms } from '@/test/sample-data';
import { ChecklistRow } from './checklist-row';

const furnace: ChecklistItem = {
  key: 'furnace',
  name: 'Furnace',
  category: 'hvac',
  lifeYears: 20,
  common: true,
  status: 'have',
  components: [
    { id: 1, name: 'Furnace – 2nd floor', room: null },
    { id: 2, name: 'Furnace (Basement)', room: { id: 3, name: 'Basement' } },
  ],
};
const sumpPump: ChecklistItem = {
  ...furnace,
  key: 'sump_pump',
  name: 'Sump pump',
  category: 'plumbing',
  lifeYears: 10,
  status: 'unanswered',
  components: [],
};
const boiler: ChecklistItem = { ...sumpPump, key: 'boiler', name: 'Boiler', status: 'missing' };

const meta = {
  title: 'Checklist/ChecklistRow',
  component: ChecklistRow,
  args: { homeId: 1, item: furnace, rooms: sampleRooms },
  decorators: [(Story) => <ul>{Story()}</ul>],
} satisfies Meta<typeof ChecklistRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const HaveSeveral: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Furnace (Basement)' })).toBeVisible();
  },
};

export const Unanswered: Story = {
  args: { item: sumpPump, onHave: fn(async () => {}), onMissing: fn(), onClear: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Typically lasts 10 years')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Have it: Sump pump' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }));
    await expect(args.onHave).toHaveBeenCalledWith(null);
  },
};

export const NotInHome: Story = {
  args: { item: boiler, onClear: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not in this home')).toBeVisible();
  },
};
