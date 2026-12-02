import { IdSchema } from '@app/shared';
import { createFileRoute } from '@tanstack/react-router';
import { projectQueryOptions } from '@/features/projects/queries';
import { ProjectPage } from '@/pages/project-page';

export const Route = createFileRoute('/homes/$homeId/projects/$projectId/')({
  params: {
    parse: (raw) => ({ projectId: IdSchema.parse(raw.projectId) }),
    stringify: ({ projectId }) => ({ projectId: String(projectId) }),
  },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(projectQueryOptions(params.homeId, params.projectId)),
  component: ProjectPage,
});
