import { IdSchema, isPanel } from '@app/shared';
import { createFileRoute } from '@tanstack/react-router';
import { panelDirectoryQueryOptions } from '@/features/circuits/queries';
import { componentQueryOptions, componentsQueryOptions } from '@/features/home-components/queries';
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
      // A panel's page shows its breakers, which can power any of the home's components.
      queryClient
        .ensureQueryData(componentQueryOptions(homeId, componentId))
        .then((component) =>
          isPanel(component)
            ? Promise.all([
                queryClient.ensureQueryData(panelDirectoryQueryOptions(homeId, componentId)),
                queryClient.ensureQueryData(componentsQueryOptions(homeId)),
              ])
            : null,
        ),
      queryClient.ensureQueryData(roomsQueryOptions(homeId)),
      queryClient.ensureQueryData(componentsQueryOptions(homeId)),
      queryClient.ensureQueryData(maintenanceQueryOptions(homeId)),
    ]),
  component: ComponentPage,
});
