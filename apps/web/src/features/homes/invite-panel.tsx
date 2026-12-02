import {
  CreateInviteSchema,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
  ROLES,
  type CreatedInvite,
  type CreateInvite,
  type CreateInviteForm,
  type Invite,
} from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { FormError, SelectField, TextField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/format';

interface InvitePanelProps {
  invites: readonly Invite[];
  onCreate: (input: CreateInvite) => Promise<CreatedInvite>;
  onRevoke: (invite: Invite) => void;
}

/**
 * Invites someone with a link to share (by text, email, however): the link is shown once,
 * then the pending invite is listed until it is used, revoked or expires.
 */
export function InvitePanel({ invites, onCreate, onRevoke }: InvitePanelProps) {
  const [created, setCreated] = useState<CreatedInvite | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: CreateInviteForm = { role: 'editor', label: '' };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: CreateInviteSchema },
    onSubmit: async ({ value, formApi }) => {
      setSubmitError(null);
      try {
        setCreated(await onCreate(CreateInviteSchema.parse(value)));
        formApi.reset();
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  return (
    <div className="flex flex-col gap-5">
      <form
        noValidate
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.Field name="label">
          {(field) => (
            <TextField
              field={field}
              id="invite-label"
              label="Who it’s for (optional)"
              placeholder="e.g. Sam"
              className="min-w-48 flex-[2]"
            />
          )}
        </form.Field>
        <form.Field name="role">
          {(field) => (
            <SelectField field={field} id="invite-role" label="Access" className="min-w-36 flex-1">
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </SelectField>
          )}
        </form.Field>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Creating…' : 'Create invite link'}
            </Button>
          )}
        </form.Subscribe>
      </form>
      <FormError error={submitError} />

      {created ? <NewInviteLink created={created} /> : null}

      <ul className="text-muted-foreground grid gap-2 text-xs sm:grid-cols-3">
        {ROLES.map((role) => (
          <li key={role} className="bg-muted rounded-md px-3 py-2">
            <strong className="text-foreground">{ROLE_LABELS[role]}</strong> ·{' '}
            {ROLE_DESCRIPTIONS[role]}
          </li>
        ))}
      </ul>

      {invites.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Pending invites</h3>
          <ul className="divide-y rounded-md border">
            {invites.map((invite) => (
              <li key={invite.id} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                <span className="flex-1">
                  <span className="font-medium">{invite.label ?? 'Invite link'}</span>
                  <span className="text-muted-foreground">
                    {' · '}
                    {ROLE_LABELS[invite.role]} ·{' '}
                    {invite.status === 'expired'
                      ? 'expired'
                      : `expires ${formatDate(invite.expiresAt.slice(0, 10))}`}
                  </span>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive"
                  onClick={() => onRevoke(invite)}
                >
                  {invite.status === 'expired' ? 'Remove' : 'Revoke'}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** The new link, shown once, with a copy button. */
function NewInviteLink({ created }: { created: CreatedInvite }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="bg-accent flex flex-col gap-2 rounded-lg p-4" role="status">
      <p className="text-accent-foreground text-sm font-semibold">
        Invite link for {created.invite.label ?? 'a new member'} ({ROLE_LABELS[created.invite.role]}
        )
      </p>
      <p className="text-muted-foreground text-xs">
        Send it to them however you like. It works once and expires on{' '}
        {formatDate(created.invite.expiresAt.slice(0, 10))}. You won’t see it again here.
      </p>
      <div className="flex gap-2">
        <Input
          readOnly
          aria-label="Invite link"
          value={created.url}
          onFocus={(e) => e.target.select()}
        />
        <Button
          variant="outline"
          onClick={() => {
            void navigator.clipboard.writeText(created.url).then(() => setCopied(true));
          }}
        >
          {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  );
}
