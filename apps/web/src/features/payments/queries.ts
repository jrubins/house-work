import {
  AddPaymentsResultSchema,
  PaymentSchema,
  type AddPaymentsInput,
  type PaymentInput,
} from '@app/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

// Payments change projects' totals and the to-do list: each mutation refreshes the home.

export function useAddPayments(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddPaymentsInput) =>
      apiRequest(`/homes/${homeId}/payments`, AddPaymentsResultSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdatePayment(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: PaymentInput }) =>
      apiRequest(`/homes/${homeId}/payments/${id}`, PaymentSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeletePayment(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/payments/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
