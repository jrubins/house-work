import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/ui/button';
import { CategoryLabel } from './category';
import { EmptyState, PageHeader, Panel } from './page-header';

const meta = {
  title: 'Layout/PageHeader',
  component: PageHeader,
  args: {
    title: 'Water heater',
    description: 'Plumbing · Basement',
    eyebrow: <CategoryLabel category="plumbing" className="text-sm" />,
    actions: <Button>Log work</Button>,
  },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithActions: Story = {};

export const PanelsAndEmptyState: Story = {
  render: (args) => (
    <div className="flex flex-col gap-6">
      <PageHeader {...args} />
      <Panel title="History">Each project that touched this component.</Panel>
      <EmptyState action={<Button>Log work</Button>}>No work logged yet.</EmptyState>
    </div>
  ),
};
