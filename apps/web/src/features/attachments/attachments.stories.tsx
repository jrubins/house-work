import type { Attachment } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AttachmentForm } from './attachment-form';
import { AttachmentList } from './attachment-list';

const drive = (id: string) => `https://drive.google.com/file/d/${id}/view`;
const attachments: Attachment[] = [
  { id: 1, kind: 'quote', name: 'Quote', url: drive('q1'), note: 'Accepted Nov 2' },
  { id: 2, kind: 'invoice', name: 'Deposit invoice #4470', url: drive('i1'), note: null },
  { id: 3, kind: 'invoice', name: 'Final invoice #4471', url: drive('i2'), note: null },
  { id: 4, kind: 'photo', name: 'Data plate', url: drive('p1'), note: null },
];

const meta = {
  title: 'Attachments/AttachmentList',
  component: AttachmentList,
  args: { attachments },
} satisfies Meta<typeof AttachmentList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Files: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Final invoice #4471' })).toHaveAttribute(
      'href',
      drive('i2'),
    );
    await expect(canvas.getByText('Quote · Accepted Nov 2')).toBeVisible();
  },
};

export const Removable: Story = {
  args: { onDelete: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Remove Data plate' }));
    await expect(args.onDelete).toHaveBeenCalledWith(attachments[3]);
  },
};

export const AttachForm: Story = {
  render: () => <AttachmentForm onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Name'), 'Invoice');
    await userEvent.type(canvas.getByLabelText('Link'), 'http://example.com/invoice.pdf');
    await userEvent.click(canvas.getByRole('button', { name: 'Attach' }));
    await expect(await canvas.findByText('Paste a full link starting with https://')).toBeVisible();
  },
};
