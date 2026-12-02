import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleComponents, sampleProjects } from '@/test/sample-data';
import { ComponentModelRow } from './component-model-row';
import { ProjectInvoiceRow } from './project-invoice-row';

const roof = sampleComponents.find((c) => c.name === 'Roof') ?? sampleComponents[0];
const faucetJob = sampleProjects.find((p) => p.invoiceUrl === null && !p.noInvoice);
if (!roof || !faucetJob) throw new Error('sample data is missing a to-do');

const meta = {
  title: 'To do/ComponentModelRow',
  component: ComponentModelRow,
  decorators: [
    (Story) => (
      <ul>
        <Story />
      </ul>
    ),
  ],
  args: { homeId: 1, component: roof, onSave: fn(() => Promise.resolve()) },
} satisfies Meta<typeof ComponentModelRow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Typing the model number saves just that. */
export const AddModelNumber: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Model number for Roof'), ' Timberline HDZ ');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(args.onSave).toHaveBeenCalledWith({ model: 'Timberline HDZ' }));
  },
};

export const ModelRequired: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(await canvas.findByText('Enter the model number')).toBeVisible();
    await expect(args.onSave).not.toHaveBeenCalled();
  },
};

/** A job with no invoice on record: paste its Drive link, or say there isn't one. */
export const InvoiceLink: Story = {
  render: () => (
    <ProjectInvoiceRow homeId={1} project={faucetJob} onSave={fn(() => Promise.resolve())} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(`Invoice link for ${faucetJob.title}`);
    await userEvent.type(input, 'drive.google.com/file/d/1');
    await userEvent.click(canvas.getByRole('button', { name: 'Save link' }));
    await expect(await canvas.findByText('Paste a full link starting with https://')).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: `No invoice for ${faucetJob.title}` }),
    ).toBeVisible();
  },
};
