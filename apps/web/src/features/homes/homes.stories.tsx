import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleHome, sampleMembers } from '@/test/sample-data';
import { CreateHomeForm } from './create-home-form';
import { HomeSettingsForm } from './home-settings-form';
import { InvitePanel } from './invite-panel';
import { MemberList } from './member-list';

const meta = {
  title: 'Household/CreateHomeForm',
  component: CreateHomeForm,
  args: { defaultDisplayName: 'Jo Rivera', onSubmit: fn(async () => {}) },
} satisfies Meta<typeof CreateHomeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The year is typed as text and arrives as a number; empty optional fields become null. */
export const CreatesAHome: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Home name'), '12 Linden Lane');
    await userEvent.type(canvas.getByLabelText('Year built'), '1978');
    await userEvent.click(canvas.getByRole('button', { name: 'Create home' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith({
        name: '12 Linden Lane',
        address: null,
        yearBuilt: 1978,
        displayName: 'Jo Rivera',
      }),
    );
  },
};

export const ValidationErrors: Story = {
  args: { defaultDisplayName: '' },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Year built'), 'soon');
    await userEvent.click(canvas.getByRole('button', { name: 'Create home' }));
    await expect(await canvas.findByText('Give the home a name')).toBeVisible();
    await expect(canvas.getByText('Enter a number')).toBeVisible();
    await expect(canvas.getByText('Enter your name')).toBeVisible();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const Members: Story = {
  render: () => (
    <MemberList members={sampleMembers} canManage onChangeRole={fn()} onRemove={fn()} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('combobox', { name: 'Access for Alex' })).toHaveValue('editor');
    await expect(canvas.getByRole('button', { name: 'Leave' })).toBeVisible();
  },
};

export const MembersReadOnly: Story = {
  render: () => (
    <MemberList members={sampleMembers} canManage={false} onChangeRole={fn()} onRemove={fn()} />
  ),
};

/** Creating an invite shows its link once, ready to copy. */
export const Invites: Story = {
  render: () => (
    <InvitePanel
      invites={[
        {
          id: 1,
          role: 'viewer',
          label: 'Pat',
          createdAt: '2026-11-28T12:00:00.000Z',
          expiresAt: '2026-12-12T12:00:00.000Z',
          status: 'pending',
        },
      ]}
      onCreate={(input) =>
        Promise.resolve({
          invite: {
            id: 2,
            role: input.role,
            label: input.label,
            createdAt: '2026-12-02T12:00:00.000Z',
            expiresAt: '2026-12-16T12:00:00.000Z',
            status: 'pending',
          },
          url: 'https://house.example/invite/abc123def456ghi789jkl012',
        })
      }
      onRevoke={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Who it’s for (optional)'), 'Sam');
    await userEvent.click(canvas.getByRole('button', { name: 'Create invite link' }));
    await expect(await canvas.findByLabelText('Invite link')).toHaveValue(
      'https://house.example/invite/abc123def456ghi789jkl012',
    );
    await expect(canvas.getByRole('button', { name: 'Revoke' })).toBeVisible();
  },
};

export const HomeSettings: Story = {
  render: () => <HomeSettingsForm home={sampleHome} onSubmit={fn(async () => {})} />,
};
