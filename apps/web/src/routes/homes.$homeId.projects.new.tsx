import { createFileRoute } from '@tanstack/react-router';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { NewProjectPage } from '@/pages/new-project-page';

export const Route = createFileRoute('/homes/$homeId/projects/new')({
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
      queryClient.ensureQueryData(vendorsQueryOptions(homeId)),
      queryClient.ensureQueryData(componentsQueryOptions(homeId)),
    ]),
  component: NewProjectPage,
});
