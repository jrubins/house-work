import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { sampleSummary } from '@/test/sample-data';
import { SpendByYearChart } from './spend-by-year-chart';
import { StatTiles } from './stat-tiles';

const meta = {
  title: 'Overview/SpendByYearChart',
  component: SpendByYearChart,
  args: { data: sampleSummary.spendByYear },
} satisfies Meta<typeof SpendByYearChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Quiet years show as zero bars; a hidden table gives screen readers the numbers. */
export const ByYear: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('img', { name: 'Money spent per year' })).toBeVisible();
    await expect(canvas.getByRole('rowheader', { name: '2020' })).toBeInTheDocument();
  },
};

export const NoSpending: Story = { args: { data: [] } };

export const Tiles: Story = {
  render: () => <StatTiles summary={sampleSummary} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('$43,520')).toBeVisible();
  },
};
