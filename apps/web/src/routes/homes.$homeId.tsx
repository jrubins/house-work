import { HomeParamsSchema } from '@app/shared';
import { createFileRoute } from '@tanstack/react-router';
import { homeQueryOptions, homesQueryOptions, membersQueryOptions } from '@/features/homes/queries';
import { HomeLayout } from '@/pages/home-layout';

export const Route = createFileRoute('/homes/$homeId')({
  params: {
    parse: (raw) => HomeParamsSchema.parse(raw),
    stringify: ({ homeId }) => ({ homeId: String(homeId) }),
  },
  loader: ({ context: { queryClient }, params: { homeId } }) =>
    Promise.all([
      queryClient.ensureQueryData(homeQueryOptions(homeId)),
      queryClient.ensureQueryData(homesQueryOptions),
      queryClient.ensureQueryData(membersQueryOptions(homeId)),
    ]),
  component: HomeLayout,
});
