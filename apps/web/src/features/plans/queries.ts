import { PlanDetailSchema, PlanSchema, type PlanInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const plansQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'plans'],
    queryFn: () => apiRequest(`/homes/${homeId}/plans`, PlanSchema.array()),
  });

// Plans change maintenance, components' coverage and to-dos: each mutation refreshes the home.

export function useCreatePlan(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlanInput) =>
      apiRequest(`/homes/${homeId}/plans`, PlanDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdatePlan(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: PlanInput }) =>
      apiRequest(`/homes/${homeId}/plans/${id}`, PlanDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeletePlan(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/plans/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
