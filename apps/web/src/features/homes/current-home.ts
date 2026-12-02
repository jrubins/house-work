import type { Role } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi } from '@tanstack/react-router';
import { homeQueryOptions } from './queries';

const homeRoute = getRouteApi('/homes/$homeId');

/** The home in the URL. Only for components under /homes/$homeId. */
export function useHomeId(): number {
  return homeRoute.useParams().homeId;
}

/** The home in the URL, with the user's role in it (loaded by the route). */
export function useCurrentHome() {
  return useSuspenseQuery(homeQueryOptions(useHomeId())).data;
}

/** Editors and owners change records; viewers only read. */
export const canEdit = (role: Role) => role !== 'viewer';
export const isOwner = (role: Role) => role === 'owner';
