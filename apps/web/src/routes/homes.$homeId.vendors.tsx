import { createFileRoute } from '@tanstack/react-router';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { VendorsPage } from '@/pages/vendors-page';

export const Route = createFileRoute('/homes/$homeId/vendors')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(vendorsQueryOptions(params.homeId)),
  component: VendorsPage,
});
