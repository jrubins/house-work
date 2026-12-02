import { AcceptInviteSchema, ROLE_LABELS, type AcceptInviteForm } from '@app/shared';
import { useForm } from '@tanstack/react-form';
import { useQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { House } from 'lucide-react';
import { useState } from 'react';
import { FormError, TextField } from '@/components/form-field';
import { LoadingScreen } from '@/components/loading-screen';
import { Button } from '@/components/ui/button';
import { invitePreviewQueryOptions, useAcceptInvite } from '@/features/homes/queries';
import { useSession } from '@/lib/session';

const route = getRouteApi('/invite/$token');

const STATUS_MESSAGES = {
  accepted: 'This invite has already been used.',
  revoked: 'This invite was cancelled.',
  expired: 'This invite has expired.',
} as const;

/** Someone opened an invite link: show what they're joining and let them accept. */
export function InvitePage() {
  const { token } = route.useParams();
  const preview = useQuery(invitePreviewQueryOptions(token));
  const accept = useAcceptInvite(token);
  const navigate = useNavigate();
  const { user } = useSession();
  const [submitError, setSubmitError] = useState<unknown>(null);
  const defaultValues: AcceptInviteForm = {
    displayName: user?.name && user.name !== user.id ? user.name : '',
  };
  const form = useForm({
    defaultValues,
    validators: { onSubmit: AcceptInviteSchema },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      try {
        const home = await accept.mutateAsync(AcceptInviteSchema.parse(value));
        await navigate({ to: '/homes/$homeId', params: { homeId: home.id } });
      } catch (error) {
        setSubmitError(error);
      }
    },
  });

  let body;
  if (preview.isPending) {
    body = <LoadingScreen inline />;
  } else if (preview.isError) {
    body = (
      <>
        <h1 className="text-2xl font-semibold">This invite link isn’t valid</h1>
        <p className="text-muted-foreground">
          Check that you copied the whole link, or ask for a new one.
        </p>
      </>
    );
  } else if (preview.data.memberOfHomeId !== null) {
    body = (
      <>
        <h1 className="text-2xl font-semibold">You’re already in {preview.data.homeName}</h1>
        <Button asChild className="self-start">
          <Link to="/homes/$homeId" params={{ homeId: preview.data.memberOfHomeId }}>
            Open {preview.data.homeName}
          </Link>
        </Button>
      </>
    );
  } else if (preview.data.status !== 'pending') {
    body = (
      <>
        <h1 className="text-2xl font-semibold">{STATUS_MESSAGES[preview.data.status]}</h1>
        <p className="text-muted-foreground">
          Ask {preview.data.invitedBy ?? 'the owner'} for a new link.
        </p>
      </>
    );
  } else {
    body = (
      <>
        <h1 className="text-2xl font-semibold">Join {preview.data.homeName}</h1>
        <p className="text-muted-foreground">
          {preview.data.invitedBy ?? 'Someone'} invited you to their household’s home records with{' '}
          <strong className="text-foreground">
            {ROLE_LABELS[preview.data.role].toLowerCase()}
          </strong>{' '}
          access.
        </p>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.Field name="displayName">
            {(field) => (
              <TextField
                field={field}
                id="join-name"
                label="Your name"
                hint="How you appear to the rest of the household."
                autoComplete="name"
              />
            )}
          </form.Field>
          <FormError error={submitError} />
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <Button type="submit" disabled={isSubmitting} className="self-start">
                {isSubmitting ? 'Joining…' : `Join ${preview.data.homeName}`}
              </Button>
            )}
          </form.Subscribe>
        </form>
      </>
    );
  }

  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-sidebar flex items-center px-4 py-3">
        <Link to="/" className="flex items-center gap-2 text-white">
          <House aria-hidden className="text-sidebar-primary size-5" />
          <span className="font-heading text-base font-bold">House Work</span>
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-10">
        <div className="bg-card flex flex-col gap-4 rounded-xl border p-6">{body}</div>
      </main>
    </div>
  );
}
