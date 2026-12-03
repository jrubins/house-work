import { ComponentDetailSchema, type AddComponentPhotosInput } from '@app/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

// Photos change the component page and the to-do list: each mutation refreshes the home.

export function useAddComponentPhotos(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddComponentPhotosInput) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/photos`, ComponentDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteComponentPhoto(homeId: number, componentId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (photoId: number) =>
      apiRequest(`/homes/${homeId}/components/${componentId}/photos/${photoId}`, null, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
