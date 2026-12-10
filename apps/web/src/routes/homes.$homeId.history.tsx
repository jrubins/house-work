import { createFileRoute } from '@tanstack/react-router';
import { HistorySearchSchema } from '@/features/history/history';
import { projectsQueryOptions } from '@/features/projects/queries';
import { summaryQueryOptions } from '@/features/summary/queries';
import { HistoryPage } from '@/pages/history-page';

export const Route = createFileRoute('/homes/$homeId/history')({
  validateSearch: HistorySearchSchema,
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(projectsQueryOptions(homeId)),
      queryClient.ensureQueryData(summaryQueryOptions(homeId)),
    ]),
  component: HistoryPage,
});
