import { RoomSummarySchema, RoomSchema, type RoomInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const roomsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'rooms'],
    queryFn: () => apiRequest(`/homes/${homeId}/rooms`, RoomSummarySchema.array()),
  });

export function useCreateRoom(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RoomInput) =>
      apiRequest(`/homes/${homeId}/rooms`, RoomSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    // Records feed every page of the home (Now, House, History, rooms): refresh them all.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateRoom(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: RoomInput }) =>
      apiRequest(`/homes/${homeId}/rooms/${id}`, RoomSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteRoom(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/rooms/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
