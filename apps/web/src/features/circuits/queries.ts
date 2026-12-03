import {
  CircuitSchema,
  PanelDirectorySchema,
  type AddCircuitsInput,
  type CircuitInput,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const panelDirectoryQueryOptions = (homeId: number, panelId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'panels', panelId],
    queryFn: () =>
      apiRequest(`/homes/${homeId}/components/${panelId}/circuits`, PanelDirectorySchema),
  });

// Breakers show on panels, components, rooms and the to-do list: each change refreshes the home.

export function useAddCircuits(homeId: number, panelId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddCircuitsInput) =>
      apiRequest(`/homes/${homeId}/components/${panelId}/circuits`, PanelDirectorySchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateCircuit(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: CircuitInput }) =>
      apiRequest(`/homes/${homeId}/circuits/${id}`, CircuitSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteCircuit(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/circuits/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
