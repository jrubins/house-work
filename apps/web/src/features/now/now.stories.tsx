import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { QuickActions } from './quick-actions';
import { TellClaude } from './tell-claude';

const meta = {
  title: 'Now/QuickActions',
  component: QuickActions,
  args: { homeId: 1, owed: { count: 2, cents: 11400 } },
} satisfies Meta<typeof QuickActions>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each tile is a link to one everyday task; the payment tile says what is owed. */
export const WithMoneyOwed: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: /Log a job/ })).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: /Record a payment \$114 owed on 2 jobs/ }),
    ).toBeVisible();
    await expect(canvas.getByRole('link', { name: /Add a thing to track/ })).toBeVisible();
    await expect(canvas.getByRole('link', { name: /File a document/ })).toBeVisible();
  },
};

export const NothingOwed: Story = {
  args: { owed: { count: 0, cents: 0 } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('link', { name: /Add it on the job it paid for/ }),
    ).toBeVisible();
  },
};

/** The connection steps stay folded away until asked for. */
export const ClaudeBanner: Story = {
  render: () => <TellClaude mcpUrl="https://api.example.com/mcp" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: /Tell Claude/ })).toBeVisible();
    await expect(canvas.getByText('https://api.example.com/mcp')).not.toBeVisible();
    await userEvent.click(canvas.getByText('How to connect'));
    await expect(canvas.getByText('https://api.example.com/mcp')).toBeVisible();
  },
};

export const ClaudeBannerWithoutUrl: Story = {
  render: () => <TellClaude mcpUrl={undefined} />,
};
