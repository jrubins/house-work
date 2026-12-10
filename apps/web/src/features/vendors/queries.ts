import { VendorSummarySchema, VendorSchema, type VendorInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const vendorsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'vendors'],
    queryFn: () => apiRequest(`/homes/${homeId}/vendors`, VendorSummarySchema.array()),
  });

export function useCreateVendor(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: VendorInput) =>
      apiRequest(`/homes/${homeId}/vendors`, VendorSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    // Records feed every page of the home (Now, House, History, rooms): refresh them all.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateVendor(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: VendorInput }) =>
      apiRequest(`/homes/${homeId}/vendors/${id}`, VendorSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteVendor(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/vendors/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
