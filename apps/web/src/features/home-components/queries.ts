import {
  ComponentCheckSchema,
  type ComponentCheckInput,
  type ComponentRoomNotesInput,
  ComponentSchema,
  ComponentDetailSchema,
  type ComponentInput,
  type ComponentReplaceInput,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const componentsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'components'],
    queryFn: () => apiRequest(`/homes/${homeId}/components`, ComponentSchema.array()),
  });

export const componentQueryOptions = (homeId: number, componentId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'components', componentId],
    queryFn: () => apiRequest(`/homes/${homeId}/components/${componentId}`, ComponentDetailSchema),
  });

export function useCreateComponent(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComponentInput) =>
      apiRequest(`/homes/${homeId}/components`, ComponentDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    // Records feed every page of the home (Now, House, History, rooms): refresh them all.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateComponent(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ComponentInput }) =>
      apiRequest(`/homes/${homeId}/components/${id}`, ComponentDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteComponent(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/components/${id}`, null, { method: 'DELETE' }),
    // The page showing the deleted record is still mounted: mark everything stale without
    // refetching now (that page would get a 404); pages refetch as they are opened.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['homes', homeId], refetchType: 'none' }),
  });
}

export function useReplaceComponentUnit(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ComponentReplaceInput }) =>
      apiRequest(`/homes/${homeId}/components/${id}/replace`, ComponentDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

// Checks show on the component, the components list and the to-do list: refresh the home.

export function useAddComponentChecks(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (texts: string[]) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/checks`, ComponentDetailSchema, {
        method: 'POST',
        body: JSON.stringify({ checks: texts.map((text) => ({ text })) }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateComponentCheck(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ComponentCheckInput }) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/checks/${id}`, ComponentCheckSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteComponentCheck(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/checks/${id}`, null, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useSetComponentRoomNotes(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComponentRoomNotesInput) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/rooms`, ComponentDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
