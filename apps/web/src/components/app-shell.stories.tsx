import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Panel } from '@/components/page-header';
import { sampleHome, sampleMembers } from '@/test/sample-data';
import { AppShell } from './app-shell';

const meta = {
  title: 'Layout/AppShell',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
  args: {
    home: sampleHome,
    homes: [sampleHome, { ...sampleHome, id: 2, name: 'The lake house', address: null }],
    members: sampleMembers,
    user: { id: 'user_01', email: 'jo@example.com', name: 'Jo Rivera' },
    onSignOut: fn(),
    needsYouCount: 3,
    children: <Panel title="Page content">The page renders here.</Panel>,
  },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Three tabs, with how many things need you on Now; the rest of the pages are under More. */
export const Owner: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const main = canvas.getByRole('navigation', { name: 'Main' });
    await expect(within(main).getByRole('link', { name: /Now.*3 need you/ })).toBeVisible();
    await expect(within(main).getByRole('link', { name: 'History' })).toBeVisible();
    await expect(canvas.getAllByRole('link', { name: 'Log a job' })[0]).toBeVisible();

    await userEvent.click(canvas.getByText('More'));
    const more = canvas.getByRole('navigation', { name: 'More pages' });
    await expect(within(more).getByRole('link', { name: 'Documents' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Invite' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out' }));
    await expect(args.onSignOut).toHaveBeenCalled();
  },
};

/** Viewers can't change anything: no Log a job, no Invite. */
export const Viewer: Story = {
  args: { home: { ...sampleHome, role: 'viewer' }, needsYouCount: 0 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('More'));
    await expect(canvas.queryByRole('link', { name: 'Log a job' })).toBeNull();
    await expect(canvas.queryByRole('link', { name: 'Invite' })).toBeNull();
  },
};

/** The home's name opens a list of the user's other homes. */
export const SwitchHome: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Switch home'));
    await expect(canvas.getByRole('link', { name: 'The lake house' })).toBeVisible();
  },
};

/** On a phone the tabs move to a bar along the bottom. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tabs = canvas.getByRole('navigation', { name: 'Tabs' });
    await expect(within(tabs).getByRole('link', { name: 'House' })).toBeVisible();
    await expect(within(tabs).getByRole('link', { name: 'Log a job' })).toBeVisible();
  },
};
