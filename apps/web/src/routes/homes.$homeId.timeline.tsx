import { createFileRoute } from '@tanstack/react-router';
import { projectsQueryOptions } from '@/features/projects/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { TimelineSearchSchema } from '@/features/projects/timeline';
import { TimelinePage } from '@/pages/timeline-page';

export const Route = createFileRoute('/homes/$homeId/timeline')({
  validateSearch: TimelineSearchSchema,
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(projectsQueryOptions(homeId)),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
    ]),
  component: TimelinePage,
});
