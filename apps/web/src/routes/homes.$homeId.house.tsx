import { createFileRoute } from '@tanstack/react-router';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { HouseSearchSchema } from '@/features/house/house';
import { maintenanceQueryOptions } from '@/features/maintenance/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { HousePage } from '@/pages/house-page';

export const Route = createFileRoute('/homes/$homeId/house')({
  validateSearch: HouseSearchSchema,
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(componentsQueryOptions(homeId)),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
      queryClient.ensureQueryData(maintenanceQueryOptions(homeId)),
    ]),
  component: HousePage,
});
