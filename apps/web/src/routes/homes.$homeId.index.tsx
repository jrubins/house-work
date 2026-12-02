import { createFileRoute } from '@tanstack/react-router';
import { summaryQueryOptions } from '@/features/summary/queries';
import { OverviewPage } from '@/pages/overview-page';

export const Route = createFileRoute('/homes/$homeId/')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(summaryQueryOptions(params.homeId)),
  component: OverviewPage,
});
