import { HomeDocumentSchema, type AddDocumentsInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const documentsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'documents'],
    queryFn: () => apiRequest(`/homes/${homeId}/documents`, HomeDocumentSchema.array()),
  });

// Documents feed the to-do list (expiring ones): each mutation refreshes the home.

export function useAddDocuments(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddDocumentsInput) =>
      apiRequest(`/homes/${homeId}/documents`, HomeDocumentSchema.array(), {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteDocument(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/documents/${id}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
