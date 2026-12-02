import {
  CreatedInviteSchema,
  HomeSchema,
  InvitePreviewSchema,
  InviteSchema,
  MemberSchema,
  type AcceptInvite,
  type CreateHome,
  type CreateInvite,
  type Role,
  type UpdateHome,
} from '@app/shared';
import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';

const json = (body: unknown) => JSON.stringify(body);

export const homesQueryOptions = queryOptions({
  queryKey: ['homes'],
  queryFn: () => apiRequest('/homes', HomeSchema.array()),
});

export const homeQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId],
    queryFn: () => apiRequest(`/homes/${homeId}`, HomeSchema),
  });

export const membersQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'members'],
    queryFn: () => apiRequest(`/homes/${homeId}/members`, MemberSchema.array()),
  });

export const invitesQueryOptions = (homeId: number) =>
  queryOptions({
    queryKey: ['homes', homeId, 'invites'],
    queryFn: () => apiRequest(`/homes/${homeId}/invites`, InviteSchema.array()),
  });

export const invitePreviewQueryOptions = (token: string) =>
  queryOptions({
    queryKey: ['invite', token],
    queryFn: () => apiRequest(`/invites/${token}`, InvitePreviewSchema),
    retry: false,
  });

export function useCreateHome() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateHome) =>
      apiRequest('/homes', HomeSchema, { method: 'POST', body: json(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes'] }),
  });
}

export function useUpdateHome(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateHome) =>
      apiRequest(`/homes/${homeId}`, HomeSchema, { method: 'PUT', body: json(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes'] }),
  });
}

export function useUpdateMember(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: number; role: Role }) =>
      apiRequest(`/homes/${homeId}/members/${memberId}`, MemberSchema, {
        method: 'PUT',
        body: json({ role }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes'] }),
  });
}

export function useRemoveMember(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId }: { memberId: number; isYou: boolean }) =>
      apiRequest(`/homes/${homeId}/members/${memberId}`, null, { method: 'DELETE' }),
    onSuccess: (_result, { isYou }) =>
      isYou
        ? // Leaving: the home's pages would now 404, so drop them instead of refetching.
          queryClient
            .invalidateQueries({ queryKey: ['homes'], exact: true })
            .then(() => queryClient.removeQueries({ queryKey: ['homes', homeId] }))
        : queryClient.invalidateQueries({ queryKey: ['homes', homeId, 'members'] }),
  });
}

export function useCreateInvite(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateInvite) =>
      apiRequest(`/homes/${homeId}/invites`, CreatedInviteSchema, {
        method: 'POST',
        body: json(input),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId, 'invites'] }),
  });
}

export function useRevokeInvite(homeId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (inviteId: number) =>
      apiRequest(`/homes/${homeId}/invites/${inviteId}`, null, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes', homeId, 'invites'] }),
  });
}

export function useAcceptInvite(token: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AcceptInvite) =>
      apiRequest(`/invites/${token}/accept`, HomeSchema, { method: 'POST', body: json(input) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['homes'] }),
  });
}
