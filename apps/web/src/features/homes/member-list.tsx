import { ROLE_LABELS, ROLES, type Member, type Role } from '@app/shared';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { formatDate, initials } from '@/lib/format';

interface MemberListProps {
  members: readonly Member[];
  /** Owners can change roles and remove people. */
  canManage: boolean;
  onChangeRole: (member: Member, role: Role) => void;
  onRemove: (member: Member) => void;
  busy?: boolean;
}

/** Everyone in the household, with their access. */
export function MemberList({ members, canManage, onChangeRole, onRemove, busy }: MemberListProps) {
  return (
    <ul className="divide-y">
      {members.map((member) => (
        <li key={member.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
          <span
            aria-hidden
            className="bg-accent text-accent-foreground flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-bold"
          >
            {initials(member.displayName)}
          </span>
          <span className="flex min-w-40 flex-1 flex-col">
            <span className="font-medium">
              {member.displayName}
              {member.isYou ? (
                <span className="text-muted-foreground font-normal"> (you)</span>
              ) : null}
            </span>
            <span className="text-muted-foreground text-xs">
              Joined {formatDate(member.joinedAt.slice(0, 10))}
            </span>
          </span>
          {canManage ? (
            <>
              <NativeSelect
                aria-label={`Access for ${member.displayName}`}
                className="w-36"
                value={member.role}
                disabled={busy}
                onChange={(event) => {
                  const role = ROLES.find((r) => r === event.target.value);
                  if (role) onChangeRole(member, role);
                }}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </NativeSelect>
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => onRemove(member)}
                className="text-destructive"
              >
                {member.isYou ? 'Leave' : 'Remove'}
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground text-sm">{ROLE_LABELS[member.role]}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
