import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { sampleVendor } from '@/test/sample-data';
import { VendorCard } from './vendor-card';
import { VendorForm } from './vendor-form';

const meta = {
  title: 'Vendors/VendorCard',
  component: VendorCard,
  args: { vendor: sampleVendor, onEdit: fn() },
} satisfies Meta<typeof VendorCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithContactDetails: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: '(555) 014-2290' })).toHaveAttribute(
      'href',
      'tel:(555) 014-2290',
    );
  },
};

export const NotUsedYet: Story = {
  args: {
    vendor: { ...sampleVendor, projectCount: 0, totalCents: 0, lastUsedOn: null, notes: null },
  },
};

export const InvalidEmail: Story = {
  render: () => <VendorForm onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Name'), 'Volt Brothers');
    await userEvent.type(canvas.getByLabelText('Email'), 'nope');
    await userEvent.click(canvas.getByRole('button', { name: 'Add vendor' }));
    await expect(await canvas.findByText('Enter a valid email address')).toBeVisible();
  },
};
