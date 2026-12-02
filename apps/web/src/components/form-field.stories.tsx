import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Input } from '@/components/ui/input';
import { FormError, FormField } from './form-field';

const meta = {
  title: 'Forms/FormField',
  component: FormField,
  args: {
    id: 'example',
    label: 'Total cost',
    hint: 'Dollars and cents, e.g. 1,250.00',
    children: (control) => <Input {...control} defaultValue="1,250.00" />,
  },
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithHint: Story = {};

/** The error is announced with the field (aria-describedby) and marks it invalid. */
export const WithError: Story = {
  args: { error: 'Enter an amount like 1,250.00' },
  play: async ({ canvasElement }) => {
    const input = within(canvasElement).getByLabelText('Total cost');
    await expect(input).toHaveAttribute('aria-invalid', 'true');
    await expect(input).toHaveAccessibleDescription(
      'Dollars and cents, e.g. 1,250.00 Enter an amount like 1,250.00',
    );
  },
};

export const FormLevelError: Story = {
  render: () => <FormError error={new Error('There’s already a room called “Kitchen”')} />,
};
