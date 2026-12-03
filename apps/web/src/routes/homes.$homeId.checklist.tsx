import { createFileRoute } from '@tanstack/react-router';
import { checklistQueryOptions } from '@/features/checklist/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { ChecklistPage } from '@/pages/checklist-page';

export const Route = createFileRoute('/homes/$homeId/checklist')({
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(checklistQueryOptions(params.homeId)),
      context.queryClient.ensureQueryData(roomsQueryOptions(params.homeId)),
    ]),
  component: ChecklistPage,
});
