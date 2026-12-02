import { createFileRoute } from '@tanstack/react-router';
import { projectsQueryOptions } from '@/features/projects/queries';
import { todosQueryOptions } from '@/features/todos/queries';
import { TodosPage } from '@/pages/todos-page';

export const Route = createFileRoute('/homes/$homeId/todos')({
  // The projects are the choices for matching a payment to a job.
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(todosQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(projectsQueryOptions(params.homeId)),
    ]),
  component: TodosPage,
});
