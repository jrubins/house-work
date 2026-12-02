import type { Plan } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { sampleComponents } from '@/test/sample-data';
import { PlanCard } from './plan-card';
import { PlanForm } from './plan-form';

const comfortClub: Plan = {
  id: 1,
  name: 'Comfort Club',
  kind: 'maintenance',
  vendor: { id: 2, name: 'Graystone Mechanical' },
  startedOn: '2025-07-15',
  termMonths: 12,
  autoRenew: true,
  status: 'active',
  endedOn: null,
  priceCents: 18900,
  billing: 'yearly',
  includedVisits: 2,
  visitLabel: 'tune-up',
  discountPercent: 15,
  laborWarrantyMonths: 24,
  priorityService: true,
  waivedTripFee: true,
  notes: null,
  components: sampleComponents.slice(0, 2).map(({ id, name }) => ({ id, name })),
  termStartsOn: '2026-07-15',
  renewsOn: '2027-07-15',
  visitsUsed: 1,
  paidCents: 37800,
};

const meta = {
  title: 'Plans/PlanCard',
  component: PlanCard,
  args: { homeId: 1, plan: comfortClub },
} satisfies Meta<typeof PlanCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Membership: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const benefits = canvas.getByRole('list', { name: 'Comfort Club benefits' });
    await expect(within(benefits).getByText('2 tune-ups a term (1 used)')).toBeVisible();
    await expect(within(benefits).getByText('15% member discount')).toBeVisible();
    await expect(canvas.getByText('$189 a year')).toBeVisible();
    await expect(canvas.getByText('Jul 15, 2027')).toBeVisible();
  },
};

export const Cancelled: Story = {
  args: {
    plan: {
      ...comfortClub,
      name: 'Home Shield',
      kind: 'home_warranty',
      status: 'cancelled',
      endedOn: '2026-03-01',
      renewsOn: null,
      includedVisits: null,
      discountPercent: null,
      components: [],
    },
  },
};

export const EditForm: Story = {
  render: () => (
    <PlanForm
      plan={comfortClub}
      vendors={[
        {
          id: 2,
          name: 'Graystone Mechanical',
          phone: null,
          email: null,
          website: null,
          notes: null,
          contacts: [],
        },
      ]}
      components={sampleComponents}
      onSubmit={fn(async () => {})}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Member discount (%)')).toHaveValue('15');
    await userEvent.clear(canvas.getByLabelText('Plan name'));
    await userEvent.click(canvas.getByRole('button', { name: 'Save plan' }));
    await expect(await canvas.findByText('Name the plan')).toBeVisible();
  },
};
