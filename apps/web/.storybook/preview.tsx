import type { Decorator, Preview } from '@storybook/react-vite';
import { InRouter } from './in-router';
import '../src/index.css';

const withRouter: Decorator = (Story) => <InRouter Story={Story} />;

const preview: Preview = {
  decorators: [withRouter],
  parameters: {
    layout: 'padded',
    controls: { expanded: true },
    // Fail stories on accessibility violations in the a11y panel.
    a11y: { test: 'error' },
  },
};

export default preview;
