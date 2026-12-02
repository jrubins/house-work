import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { FormError } from '@/components/form-field';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { isOwner, useCurrentHome } from '@/features/homes/current-home';
import { HomeSettingsForm } from '@/features/homes/home-settings-form';
import { InvitePanel } from '@/features/homes/invite-panel';
import { MemberList } from '@/features/homes/member-list';
import {
  invitesQueryOptions,
  membersQueryOptions,
  useCreateInvite,
  useRemoveMember,
  useRevokeInvite,
  useUpdateHome,
  useUpdateMember,
} from '@/features/homes/queries';

export function HouseholdPage() {
  const home = useCurrentHome();
  const owner = isOwner(home.role);
  const { data: members } = useSuspenseQuery(membersQueryOptions(home.id));
  const invites = useQuery({ ...invitesQueryOptions(home.id), enabled: owner });
  const updateMember = useUpdateMember(home.id);
  const removeMember = useRemoveMember(home.id);
  const createInvite = useCreateInvite(home.id);
  const revokeInvite = useRevokeInvite(home.id);
  const updateHome = useUpdateHome(home.id);
  const navigate = useNavigate();
  const [error, setError] = useState<unknown>(null);
  const me = members.find((m) => m.isYou);

  const run = (action: Promise<unknown>) => {
    setError(null);
    action.catch(setError);
  };

  return (
    <>
      <PageHeader
        title="Household"
        description={`Everyone here can see all of ${home.name}’s records. Owners can invite people and change access.`}
      />
      <FormError error={error} />

      <Panel title="Members">
        <MemberList
          members={members}
          canManage={owner}
          busy={updateMember.isPending || removeMember.isPending}
          onChangeRole={(member, role) =>
            run(updateMember.mutateAsync({ memberId: member.id, role }))
          }
          onRemove={(member) => {
            const leaving = member.isYou;
            const question = leaving
              ? `Leave ${home.name}? You’ll lose access to its records.`
              : `Remove ${member.displayName} from ${home.name}?`;
            if (!window.confirm(question)) return;
            run(
              removeMember.mutateAsync({ memberId: member.id, isYou: member.isYou }).then(() => {
                if (leaving) return navigate({ to: '/' });
              }),
            );
          }}
        />
        {!owner && me ? (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive self-start"
            onClick={() => {
              if (!window.confirm(`Leave ${home.name}? You’ll lose access to its records.`)) return;
              run(
                removeMember
                  .mutateAsync({ memberId: me.id, isYou: true })
                  .then(() => navigate({ to: '/' })),
              );
            }}
          >
            Leave this home
          </Button>
        ) : null}
      </Panel>

      {owner ? (
        <Panel title="Invite someone">
          <InvitePanel
            invites={invites.data ?? []}
            onCreate={(input) => createInvite.mutateAsync(input)}
            onRevoke={(invite) => run(revokeInvite.mutateAsync(invite.id))}
          />
        </Panel>
      ) : null}

      {owner ? (
        <Panel title="Home details">
          <HomeSettingsForm home={home} onSubmit={(values) => updateHome.mutateAsync(values)} />
        </Panel>
      ) : null}
    </>
  );
}
