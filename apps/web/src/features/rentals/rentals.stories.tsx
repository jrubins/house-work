import type { Lease, RentalYearSummary, TenantRequest } from '@app/shared';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { LeaseCard } from './lease-card';
import { LeaseForm } from './lease-form';
import { RequestList } from './request-list';
import { TaxSummary } from './tax-summary';

const lease: Lease = {
  id: 2,
  startsOn: '2025-09-01',
  endsOn: '2026-08-31',
  movedOutOn: null,
  rentCents: 320000,
  depositCents: 320000,
  broker: { id: 7, name: 'Harbor Realty' },
  brokerFeeCents: 320000,
  notes: null,
  tenants: [
    { id: 1, name: 'Sam Okafor', email: 'sam@example.com', phone: null },
    { id: 2, name: 'Ana Lee', email: null, phone: '(555) 010-2211' },
  ],
  status: 'current',
  receivedCents: 960000,
  openRequests: 1,
};

const requests: TenantRequest[] = [
  {
    id: 1,
    lease: { id: 2, startsOn: '2025-09-01', tenantNames: ['Sam Okafor', 'Ana Lee'] },
    requestedOn: '2026-11-20',
    kind: 'repair',
    title: 'Dishwasher leaks',
    details: null,
    status: 'new',
    resolution: null,
    resolvedOn: null,
    project: null,
  },
  {
    id: 2,
    lease: { id: 2, startsOn: '2025-09-01', tenantNames: ['Sam Okafor', 'Ana Lee'] },
    requestedOn: '2026-03-02',
    kind: 'upgrade',
    title: 'Smart thermostat',
    details: null,
    status: 'declined',
    resolution: 'Not worth it before the HVAC is replaced',
    resolvedOn: '2026-03-05',
    project: null,
  },
];

const summary: RentalYearSummary = {
  year: 2026,
  rentalDays: 365,
  incomeCents: 3847500,
  incomeByKind: [
    { kind: 'rent', cents: 3840000 },
    { kind: 'late_fee', cents: 7500 },
  ],
  depositsCents: 0,
  expenses: [
    { category: 'repairs', cents: 64000 },
    { category: 'insurance', cents: 110000 },
  ],
  expensesCents: 174000,
  improvements: [{ id: 4, title: 'New roof', completedOn: '2026-06-01', costCents: 1200000 }],
  unclassified: [{ id: 5, title: 'Gutter repair', completedOn: '2026-10-02', costCents: 9000 }],
};

const meta = {
  title: 'Rentals/LeaseCard',
  component: LeaseCard,
  args: { lease },
} satisfies Meta<typeof LeaseCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CurrentLease: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Sam Okafor, Ana Lee' })).toBeVisible();
    await expect(canvas.getByText('$3,200 a month')).toBeVisible();
    await expect(canvas.getByText('Harbor Realty · $3,200')).toBeVisible();
    await expect(canvas.getByText('1 open request')).toBeVisible();
  },
};

export const Requests: Story = {
  render: () => <RequestList homeId={1} requests={requests} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not worth it before the HVAC is replaced')).toBeVisible();
    await expect(canvas.getByText('Declined')).toBeVisible();
  },
};

export const TaxYear: Story = {
  render: () => <TaxSummary homeId={1} summary={summary} onClassify={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Improvements (capitalized, not expensed)')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Gutter repair was a repair' }));
  },
};

export const AddLease: Story = {
  render: () => (
    <LeaseForm
      vendors={[
        {
          id: 7,
          name: 'Harbor Realty',
          phone: null,
          email: null,
          website: null,
          notes: null,
          contacts: [],
        },
      ]}
      onSubmit={fn(async () => {})}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add lease' }));
    await expect(await canvas.findByText('Enter the tenant’s name')).toBeVisible();
  },
};
