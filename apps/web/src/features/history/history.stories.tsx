import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { sampleProjects } from '@/test/sample-data';
import { historyYears } from './history';
import { HistoryTimeline, YearRail } from './history-timeline';

const owedProject = {
  ...sampleProjects[2]!,
  id: 9,
  title: 'Gutter cleaning',
  completedOn: '2026-11-28',
  costCents: 6800,
  amountPaidCents: 0,
  vendor: { id: 5, name: 'Brightline Gutters' },
};
const years = historyYears([...sampleProjects, owedProject], {});

const meta = {
  title: 'History/HistoryTimeline',
  component: HistoryTimeline,
  args: { homeId: 1, years },
} satisfies Meta<typeof HistoryTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every job is one line; big jobs get a bigger dot. Unpaid ones say so. */
export const ByYear: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: '2026' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: '2025' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: /Furnace replaced/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(canvas.getByRole('button', { name: /Gutter cleaning.*\$68 owed/ })).toBeVisible();
    await expect(canvas.queryByRole('link', { name: /Open job/ })).toBeNull();
  },
};

/** Clicking a line opens its card, with the details and a link to the job; clicking again closes it. */
export const Expanded: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const furnace = canvas.getByRole('button', { name: /Furnace replaced/ });
    await userEvent.click(furnace);
    await expect(furnace).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText('Warranty: 10-year parts')).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Open job: Furnace replaced/ })).toHaveAttribute(
      'href',
      '/homes/1/projects/1',
    );
    await userEvent.click(furnace);
    await expect(furnace).toHaveAttribute('aria-expanded', 'false');
  },
};

export const Years: Story = {
  render: () => <YearRail years={years} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('link', { name: /2025 1 job/ })).toHaveAttribute(
      'href',
      '#year-2025',
    );
  },
};
