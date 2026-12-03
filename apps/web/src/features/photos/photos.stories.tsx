import type { ComponentPhoto } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PhotoForm } from './photo-form';
import { PhotoList } from './photo-list';

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;
const photos: ComponentPhoto[] = [
  { id: 2, kind: 'nameplate', url: drive('n'), caption: 'Rating label', takenOn: '2026-11-30' },
  { id: 1, kind: 'overview', url: drive('o'), caption: null, takenOn: null },
  { id: 3, kind: 'issue', url: drive('i'), caption: 'Rust at the drain valve', takenOn: null },
];

const meta = {
  title: 'Photos/PhotoList',
  component: PhotoList,
  args: { photos },
} satisfies Meta<typeof PhotoList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NameplateFirst: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const links = canvas.getAllByRole('link');
    await expect(links[0]).toHaveAccessibleName('Rating label');
    await expect(links[0]).toHaveAttribute('href', drive('n'));
    await expect(canvas.getByText('Nameplate · taken Nov 30, 2026')).toBeVisible();
  },
};

export const Removable: Story = {
  args: { onDelete: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove photo: Rust at the drain valve' }),
    );
    await expect(args.onDelete).toHaveBeenCalledWith(photos[2]);
  },
};

export const AddForm: Story = {
  render: () => <PhotoForm onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add photo' }));
    await expect(await canvas.findByText('Paste the photo’s link')).toBeVisible();
  },
};
