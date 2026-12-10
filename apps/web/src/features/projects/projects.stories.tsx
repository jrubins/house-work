import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleComponents, sampleProject, sampleRooms } from '@/test/sample-data';
import { ProjectForm } from './project-form';
import { QuickAdd } from './quick-add';

const vendors = [
  {
    id: 1,
    name: 'Northside Heating & Air',
    phone: null,
    email: null,
    website: null,
    notes: null,
    contacts: [],
  },
  {
    id: 2,
    name: 'Brightline Plumbing',
    phone: null,
    email: null,
    website: null,
    notes: null,
    contacts: [],
  },
];

const meta = {
  title: 'Projects/ProjectForm',
  component: ProjectForm,
  args: {
    rooms: sampleRooms,
    vendors,
    components: sampleComponents,
    onSubmit: fn(async () => {}),
    onCancel: fn(),
    onCreateRoom: fn((name: string) => Promise.resolve({ id: 99, name, floor: null })),
    onCreateVendor: fn((name: string) =>
      Promise.resolve({
        id: 99,
        name,
        phone: null,
        email: null,
        website: null,
        notes: null,
        contacts: [],
      }),
    ),
    onCreateComponent: fn(async () => sampleComponents[0] ?? Promise.reject(new Error('none'))),
  },
} satisfies Meta<typeof ProjectForm>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Logging work: money typed as dollars arrives as cents, references as ids. */
export const LogWork: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Title'), 'Water heater replaced');
    await userEvent.selectOptions(canvas.getByLabelText('Room'), 'Basement');
    await userEvent.type(canvas.getByLabelText('Total cost'), '2,350');
    await userEvent.click(canvas.getByRole('button', { name: 'Add a component' }));
    await userEvent.selectOptions(canvas.getByLabelText('Component 1'), 'Water heater (Basement)');
    await userEvent.click(canvas.getByRole('button', { name: 'Save to history' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Water heater replaced',
          roomId: 1,
          costCents: 235000,
          components: [{ componentId: 4, action: 'replaced' }],
        }),
      ),
    );
  },
};

export const EditWork: Story = {
  args: { project: sampleProject },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Total cost')).toHaveValue('6,850.00');
    await expect(canvas.getByText(/Line items add up to/)).toHaveTextContent('$5,730');
  },
};

export const ValidationErrors: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Total cost'), 'twelve');
    await userEvent.click(canvas.getByRole('button', { name: 'Save to history' }));
    await expect(await canvas.findByText('Say what was done')).toBeVisible();
    await expect(canvas.getByText('Enter an amount like 1,250.00')).toBeVisible();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const QuickAddOption: Story = {
  render: () => <QuickAdd noun="vendor" onAdd={fn(async () => {})} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'New vendor' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Add' }));
    await expect(canvas.getByText('Enter a name for the vendor')).toBeVisible();
    await userEvent.type(canvas.getByLabelText('New vendor name'), 'Volt Brothers{Enter}');
    await expect(await canvas.findByRole('button', { name: 'New vendor' })).toBeVisible();
  },
};
