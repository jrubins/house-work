import { createFileRoute } from '@tanstack/react-router';
import { todosQueryOptions } from '@/features/todos/queries';
import { TodosPage } from '@/pages/todos-page';

export const Route = createFileRoute('/homes/$homeId/todos')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(todosQueryOptions(params.homeId)),
  component: TodosPage,
});
