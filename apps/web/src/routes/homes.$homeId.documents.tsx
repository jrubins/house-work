import { createFileRoute } from '@tanstack/react-router';
import { documentsQueryOptions } from '@/features/documents/queries';
import { DocumentsPage } from '@/pages/documents-page';

export const Route = createFileRoute('/homes/$homeId/documents')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(documentsQueryOptions(params.homeId)),
  component: DocumentsPage,
});
