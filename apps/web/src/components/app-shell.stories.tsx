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
    children: <Panel title="Page content">The page renders here.</Panel>,
  },
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Owners see Log work and Invite; sign-out is at the bottom of the sidebar. */
export const Owner: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('link', { name: 'Log work' })[0]).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Invite' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Sign out' }));
    await expect(args.onSignOut).toHaveBeenCalled();
  },
};

/** Viewers can't change anything: no Log work, no Invite. */
export const Viewer: Story = {
  args: { home: { ...sampleHome, role: 'viewer' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('link', { name: 'Log work' })).toBeNull();
    await expect(canvas.queryByRole('link', { name: 'Invite' })).toBeNull();
  },
};

/** On a phone the sidebar becomes a top bar with a menu button. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const menu = canvas.getByRole('button', { name: 'Open menu' });
    await userEvent.click(menu);
    await expect(canvas.getByRole('button', { name: 'Close menu' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  },
};
