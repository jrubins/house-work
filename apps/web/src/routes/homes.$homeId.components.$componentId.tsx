import { IdSchema } from '@app/shared';
import { createFileRoute } from '@tanstack/react-router';
import { componentQueryOptions } from '@/features/home-components/queries';
import { maintenanceQueryOptions } from '@/features/maintenance/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { ComponentPage } from '@/pages/component-page';

export const Route = createFileRoute('/homes/$homeId/components/$componentId')({
  params: {
    parse: (raw) => ({ componentId: IdSchema.parse(raw.componentId) }),
    stringify: ({ componentId }) => ({ componentId: String(componentId) }),
  },
  loader: ({ context: { queryClient }, params: { homeId, componentId } }) =>
    Promise.all([
      queryClient.ensureQueryData(componentQueryOptions(homeId, componentId)),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
      queryClient.ensureQueryData(maintenanceQueryOptions(homeId)),
    ]),
  component: ComponentPage,
});
