import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { sampleComponent, sampleComponents, sampleRooms } from '@/test/sample-data';
import { ComponentForm } from './component-form';
import { ComponentList } from './component-list';
import { LifespanBar } from './lifespan-bar';
import { PreviousUnits } from './previous-units';
import { ReplaceUnitForm } from './replace-unit-form';

const meta = {
  title: 'Components/ComponentList',
  component: ComponentList,
  args: { homeId: 1, components: sampleComponents, today: '2026-12-02' },
} satisfies Meta<typeof ComponentList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each component's age against its expected life, as a labelled meter. */
export const List: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('meter', { name: 'Water heater age' })).toHaveAttribute(
      'aria-valuenow',
      '98',
    );
    await expect(canvas.getByText('Add install date and life')).toBeVisible();
  },
};

export const Lifespans: Story = {
  render: () => (
    <div className="flex w-64 flex-col gap-3">
      <LifespanBar percentUsed={20} label="New furnace age" />
      <LifespanBar percentUsed={65} label="AC age" />
      <LifespanBar percentUsed={97} label="Water heater age" />
    </div>
  ),
};

export const EditForm: Story = {
  render: () => (
    <ComponentForm
      component={sampleComponent}
      rooms={sampleRooms}
      onSubmit={fn(async () => {})}
      onCancel={fn()}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Expected life (years)')).toHaveValue('12');
  },
};

export const AddForm: Story = {
  render: () => <ComponentForm rooms={sampleRooms} onSubmit={fn(async () => {})} onCancel={fn()} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByLabelText('Expected life (years)'), '0');
    await userEvent.click(canvas.getByRole('button', { name: 'Add component' }));
    await expect(await canvas.findByText('Give the component a name')).toBeVisible();
    await waitFor(() => expect(canvas.getByText('At least 1')).toBeVisible());
  },
};

export const PreviousUnitList: Story = {
  render: () => <PreviousUnits units={sampleComponent.previousUnits} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('A.O. Smith GCV-40')).toBeVisible();
    await expect(canvas.getByText('Jun 1, 2004 – Mar 12, 2015')).toBeVisible();
  },
};

export const ReplaceForm: Story = {
  render: () => (
    <ReplaceUnitForm today="2026-12-02" onSubmit={fn(async () => {})} onCancel={fn()} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText('Replaced on')).toHaveValue('2026-12-02');
    await userEvent.clear(canvas.getByLabelText('Replaced on'));
    await userEvent.click(canvas.getByRole('button', { name: 'Save new unit' }));
    await expect(await canvas.findByText('Use a date like 2024-05-31')).toBeVisible();
  },
};
