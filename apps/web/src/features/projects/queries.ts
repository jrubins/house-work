import { ProjectSummarySchema, ProjectDetailSchema, type ProjectInput } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const projectsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'projects'],
    queryFn: () => apiRequest(`/homes/${homeId}/projects`, ProjectSummarySchema.array()),
  });

export const projectQueryOptions = (homeId: number, projectId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'projects', projectId],
    queryFn: () => apiRequest(`/homes/${homeId}/projects/${projectId}`, ProjectDetailSchema),
  });

export function useCreateProject(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectInput) =>
      apiRequest(`/homes/${homeId}/projects`, ProjectDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    // Records feed every page of the home (Now, House, History, rooms): refresh them all.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useUpdateProject(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: ProjectInput }) =>
      apiRequest(`/homes/${homeId}/projects/${id}`, ProjectDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteProject(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/projects/${id}`, null, { method: 'DELETE' }),
    // The page showing the deleted record is still mounted: mark everything stale without
    // refetching now (that page would get a 404); pages refetch as they are opened.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['homes', homeId], refetchType: 'none' }),
  });
}
