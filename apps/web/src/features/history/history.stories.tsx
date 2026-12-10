import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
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

/** Big jobs and replacements get cards; the rest are single lines. Unpaid ones say so. */
export const ByYear: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: '2026' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: '2025' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Furnace replaced/ })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Gutter cleaning.*\$68 owed/ })).toBeVisible();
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
