import { MaintenanceTaskSchema, type MaintenanceDone, type MaintenanceInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const maintenanceQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'maintenance'],
    queryFn: () => apiRequest(`/homes/${homeId}/maintenance`, MaintenanceTaskSchema.array()),
  });

export function useCreateMaintenance(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MaintenanceInput) =>
      apiRequest(`/homes/${homeId}/maintenance`, MaintenanceTaskSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useMarkMaintenanceDone(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: MaintenanceDone }) =>
      apiRequest(`/homes/${homeId}/maintenance/${id}/done`, MaintenanceTaskSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteMaintenance(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/maintenance/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
