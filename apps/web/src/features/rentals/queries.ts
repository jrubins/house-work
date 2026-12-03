import {
  HomePeriodSchema,
  LeaseDetailSchema,
  LeaseSchema,
  ProjectDetailSchema,
  RentalYearSummarySchema,
  TenantRequestSchema,
  type AddRentPaymentsInput,
  type HomePeriodsInput,
  type LeaseInput,
  type TaxTreatmentInput,
  type TenantRequestInput,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

export const periodsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'periods'],
    queryFn: () => apiRequest(`/homes/${homeId}/periods`, HomePeriodSchema.array()),
  });

export const leasesQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'leases'],
    queryFn: () => apiRequest(`/homes/${homeId}/leases`, LeaseSchema.array()),
  });

export const leaseQueryOptions = (homeId: number, leaseId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'leases', leaseId],
    queryFn: () => apiRequest(`/homes/${homeId}/leases/${leaseId}`, LeaseDetailSchema),
  });

export const requestsQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'requests'],
    queryFn: () => apiRequest(`/homes/${homeId}/requests`, TenantRequestSchema.array()),
  });

export const rentalSummaryQueryOptions = (homeId: number, year: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'rental-summary', year],
    queryFn: () =>
      apiRequest(`/homes/${homeId}/rental-summary?year=${year}`, RentalYearSummarySchema),
  });

// Rental changes touch the home's list, jobs and to-dos: each mutation refreshes the home.
// The home list ('homes') holds each home's current use, so it's refreshed too.

function useRefresh(homeId: number) {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['homes', homeId] }),
      queryClient.invalidateQueries({ queryKey: ['homes'], exact: true }),
    ]);
}

export function useSetPeriods(homeId: number) {
  const refresh = useRefresh(homeId);
  return useMutation({
    mutationFn: (input: HomePeriodsInput) =>
      apiRequest(`/homes/${homeId}/periods`, HomePeriodSchema.array(), {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: refresh,
  });
}

export function useSaveLease(homeId: number) {
  const refresh = useRefresh(homeId);
  return useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: LeaseInput }) =>
      apiRequest(
        id === null ? `/homes/${homeId}/leases` : `/homes/${homeId}/leases/${id}`,
        LeaseDetailSchema,
        { method: id === null ? 'POST' : 'PUT', body: JSON.stringify(input) },
      ),
    onSuccess: refresh,
  });
}

export function useAddRent(homeId: number) {
  const refresh = useRefresh(homeId);
  return useMutation({
    mutationFn: ({ leaseId, input }: { leaseId: number; input: AddRentPaymentsInput }) =>
      apiRequest(`/homes/${homeId}/leases/${leaseId}/rent`, LeaseDetailSchema, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: refresh,
  });
}

export function useSaveRequest(homeId: number) {
  const refresh = useRefresh(homeId);
  return useMutation({
    mutationFn: ({ id, input }: { id: number | null; input: TenantRequestInput }) =>
      apiRequest(
        id === null ? `/homes/${homeId}/requests` : `/homes/${homeId}/requests/${id}`,
        TenantRequestSchema,
        { method: id === null ? 'POST' : 'PUT', body: JSON.stringify(input) },
      ),
    onSuccess: refresh,
  });
}

export function useSetTaxTreatment(homeId: number) {
  const refresh = useRefresh(homeId);
  return useMutation({
    mutationFn: ({ projectId, input }: { projectId: number; input: TaxTreatmentInput }) =>
      apiRequest(`/homes/${homeId}/projects/${projectId}/tax-treatment`, ProjectDetailSchema, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    onSuccess: refresh,
  });
}
