import { HomeSummarySchema } from '@app/shared';
import { queryOptions } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const summaryQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'summary'],
    queryFn: () => apiRequest(`/homes/${homeId}/summary`, HomeSummarySchema),
  });
