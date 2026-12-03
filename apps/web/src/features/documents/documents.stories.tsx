import type { HomeDocument } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { DocumentForm } from './document-form';
import { DocumentList } from './document-list';

const documents: HomeDocument[] = [
  {
    id: 1,
    kind: 'insurance',
    name: 'Landlord policy 2026',
    url: 'https://drive.google.com/file/d/a/view',
    expiresOn: '2027-03-01',
    note: 'Policy LP-44120',
    leaseId: null,
  },
  {
    id: 2,
    kind: 'insurance',
    name: 'Landlord policy 2025',
    url: 'https://drive.google.com/file/d/b/view',
    expiresOn: '2026-03-01',
    note: null,
    leaseId: null,
  },
  {
    id: 3,
    kind: 'lease',
    name: 'Signed lease, Okafor and Lee',
    url: 'https://drive.google.com/file/d/c/view',
    expiresOn: null,
    note: null,
    leaseId: 2,
  },
];

const meta = {
  title: 'Documents/DocumentList',
  component: DocumentList,
  args: { documents, today: '2026-12-03' },
} satisfies Meta<typeof DocumentList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Paperwork: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Expired Mar 1, 2026')).toBeVisible();
    await expect(canvas.getByText('Expires Mar 1, 2027')).toBeVisible();
  },
};

export const AddForm: Story = {
  render: () => <DocumentForm onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add document' }));
    await expect(await canvas.findByText('Name the document')).toBeVisible();
  },
};
