import { IdSchema } from '@app/shared';
import { createFileRoute } from '@tanstack/react-router';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { projectQueryOptions } from '@/features/projects/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { EditProjectPage } from '@/pages/edit-project-page';

export const Route = createFileRoute('/homes/$homeId/projects/$projectId/edit')({
  params: {
    parse: (raw) => ({ projectId: IdSchema.parse(raw.projectId) }),
    stringify: ({ projectId }) => ({ projectId: String(projectId) }),
  },
  loader: ({ context: { queryClient }, params: { homeId, projectId } }) =>
    Promise.all([
      queryClient.ensureQueryData(projectQueryOptions(homeId, projectId)),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
      queryClient.ensureQueryData(vendorsQueryOptions(homeId)),
      queryClient.ensureQueryData(componentsQueryOptions(homeId)),
    ]),
  component: EditProjectPage,
});
