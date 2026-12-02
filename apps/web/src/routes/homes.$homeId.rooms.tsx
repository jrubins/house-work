import { createFileRoute } from '@tanstack/react-router';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { RoomsPage } from '@/pages/rooms-page';

export const Route = createFileRoute('/homes/$homeId/rooms')({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(roomsQueryOptions(params.homeId)),
  component: RoomsPage,
});
