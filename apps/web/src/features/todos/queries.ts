import {
  ComponentDetailSchema,
  ProjectDetailSchema,
  TodosSchema,
  type ComponentModelInput,
  type ProjectInvoiceInput,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const todosQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'todos'],
    queryFn: () => apiRequest(`/homes/${homeId}/todos`, TodosSchema),
  });

export function useSetComponentModel(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ComponentModelInput }) =>
      apiRequest(`/homes/${homeId}/components/${id}/model`, ComponentDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useSetProjectInvoice(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ProjectInvoiceInput }) =>
      apiRequest(`/homes/${homeId}/projects/${id}/invoice`, ProjectDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
