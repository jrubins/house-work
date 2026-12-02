import { createFileRoute } from '@tanstack/react-router';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { plansQueryOptions } from '@/features/plans/queries';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { PlansPage } from '@/pages/plans-page';

export const Route = createFileRoute('/homes/$homeId/plans')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(plansQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(vendorsQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(componentsQueryOptions(params.homeId)),
    ]),
  component: PlansPage,
});
