import { createFileRoute } from '@tanstack/react-router';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { ComponentsPage } from '@/pages/components-page';

export const Route = createFileRoute('/homes/$homeId/components/')({
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(componentsQueryOptions(homeId)),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
    ]),
  component: ComponentsPage,
});
