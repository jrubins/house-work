import { ChecklistSchema, ComponentDetailSchema, ComponentInputSchema } from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const checklistQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'checklist'],
    queryFn: () => apiRequest(`/homes/${homeId}/checklist`, ChecklistSchema),
  });

/** Marks an item as not in the home (has false), or clears that answer (null). */
export function useSetChecklistAnswer(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ key, has }: { key: string; has: false | null }) =>
      apiRequest(`/homes/${homeId}/checklist/${key}`, ChecklistSchema, {
        method: 'PUT',
        body: JSON.stringify({ has }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}

/** Adds a checklist item as a component in a room, with the item's typical life. */
export function useAddChecklistComponent(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (item: {
      key: string;
      name: string;
      category: string;
      lifeYears: number | null;
      roomId: number | null;
    }) =>
      apiRequest(`/homes/${homeId}/components`, ComponentDetailSchema, {
        method: 'POST',
        body: JSON.stringify(
          ComponentInputSchema.parse({
            name: item.name,
            category: item.category,
            roomId: item.roomId,
            catalogKey: item.key,
            expectedLifeYears: item.lifeYears,
          }),
        ),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
  });
}
