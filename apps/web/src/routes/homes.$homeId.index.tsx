import { createFileRoute } from '@tanstack/react-router';
import { projectsQueryOptions } from '@/features/projects/queries';
import { todosQueryOptions } from '@/features/todos/queries';
import { NowPage } from '@/pages/now-page';

export const Route = createFileRoute('/homes/$homeId/')({
  // The projects are the choices for matching a payment to a job.
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(todosQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(projectsQueryOptions(params.homeId)),
    ]),
  component: NowPage,
});
