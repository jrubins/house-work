import { AttachmentSchema, type AddAttachmentsInput } from '@app/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

// Attachments change a job's invoice status and the to-do list: each refreshes the home.

export function useAddAttachments(homeId: number, projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AddAttachmentsInput) =>
      apiRequest(`/homes/${homeId}/projects/${projectId}/attachments`, AttachmentSchema.array(), {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

export function useDeleteAttachment(homeId: number, projectId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/homes/${homeId}/projects/${projectId}/attachments/${id}`, null, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
