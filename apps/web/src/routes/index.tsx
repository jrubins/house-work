import { createFileRoute, redirect } from '@tanstack/react-router';
import { homesQueryOptions } from '@/features/homes/queries';
import { WelcomePage } from '@/pages/welcome-page';

export const Route = createFileRoute('/')({
  // Straight to the first home; someone with no home yet sets one up.
  loader: async ({ context }) => {
    const homes = await context.queryClient.ensureQueryData(homesQueryOptions);
    const first = homes[0];
    if (first) redirect({ to: '/homes/$homeId', params: { homeId: first.id }, throw: true });
  },
  component: WelcomePage,
});
