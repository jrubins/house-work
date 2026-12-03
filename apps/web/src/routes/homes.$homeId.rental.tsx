import { createFileRoute } from '@tanstack/react-router';
import { projectsQueryOptions } from '@/features/projects/queries';
import {
  leasesQueryOptions,
  periodsQueryOptions,
  rentalSummaryQueryOptions,
  requestsQueryOptions,
} from '@/features/rentals/queries';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { RentalPage } from '@/pages/rental-page';

export const Route = createFileRoute('/homes/$homeId/rental')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(periodsQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(leasesQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(requestsQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(vendorsQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(projectsQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(
        rentalSummaryQueryOptions(params.homeId, new Date().getFullYear()),
      ),
    ]),
  component: RentalPage,
});
