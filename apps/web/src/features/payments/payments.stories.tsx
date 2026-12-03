import type { Payment } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { sampleProjects } from '@/test/sample-data';
import { MatchPayment } from './match-payment';
import { PaymentForm } from './payment-form';
import { PaymentList } from './payment-list';

const vendor = sampleProjects[0]?.vendor ?? { id: 1, name: 'Northside Heating & Air' };
const installment = (id: number, paidOn: string, amountCents: number, reference: string) => ({
  id,
  paidOn,
  amountCents,
  method: 'zelle' as const,
  methodDetail: null,
  account: 'Joint …7586',
  reference,
  note: null,
  project: { id: 1, title: 'Heat pump, 2nd floor' },
  servicePlan: null,
  leaseId: null,
  expenseCategory: null,
  vendor,
});

const payments: Payment[] = [
  installment(1, '2025-12-15', 500000, 'Z-88121'),
  installment(2, '2026-02-10', 260000, 'Z-90417'),
  {
    ...installment(3, '2026-04-02', 271185, '4410'),
    method: 'check',
    methodDetail: '1042',
    account: 'Personal checking …2761',
    note: 'Final payment after the inspection',
  },
];

const meta = {
  title: 'Payments/PaymentList',
  component: PaymentList,
  args: { payments },
} satisfies Meta<typeof PaymentList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Installments: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByText(/Zelle · Joint …7586/)).toHaveLength(2);
    await expect(canvas.getByText(/Check \(1042\)/)).toBeVisible();
  },
};

export const Deletable: Story = {
  args: { onDelete: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Delete payment of $5,000 on Dec 15, 2025' }),
    );
    await expect(args.onDelete).toHaveBeenCalledWith(payments[0]);
  },
};

export const Unmatched: Story = {
  args: {
    payments: [{ ...installment(4, '2026-05-01', 45000, 'Z-91002'), project: null }],
    showVendor: true,
  },
  render: (args) => (
    <PaymentList
      {...args}
      actions={(payment) => (
        <MatchPayment payment={payment} projects={sampleProjects} onMatch={fn(async () => {})} />
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const match = canvas.getByRole('button', { name: 'Match' });
    await expect(match).toBeDisabled();
    await userEvent.selectOptions(
      canvas.getByLabelText('Job for the $450 payment on May 1, 2026'),
      String(sampleProjects[1]?.id),
    );
    await expect(match).toBeEnabled();
  },
};

export const AddForm: Story = {
  render: () => (
    <PaymentForm projectId={1} today="2026-12-02" onSubmit={fn(async () => {})} onCancel={fn()} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save payment' }));
    await expect(await canvas.findByText('Enter an amount like 1,250.00')).toBeVisible();
  },
};
