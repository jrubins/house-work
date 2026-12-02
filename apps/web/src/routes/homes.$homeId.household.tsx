import { createFileRoute } from '@tanstack/react-router';
import { membersQueryOptions } from '@/features/homes/queries';
import { HouseholdPage } from '@/pages/household-page';

export const Route = createFileRoute('/homes/$homeId/household')({
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    queryClient.ensureQueryData(membersQueryOptions(homeId)),
  // Owners also see pending invites; the page loads them (others aren't allowed to).
  component: HouseholdPage,
});
