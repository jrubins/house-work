import { Link, useNavigate } from '@tanstack/react-router';
import { House } from 'lucide-react';
import { CreateHomeForm } from '@/features/homes/create-home-form';
import { useCreateHome } from '@/features/homes/queries';
import { useSession } from '@/lib/session';

/** First run (or adding another home): set up a home to start logging work. */
export function WelcomePage() {
  const { user, signOut } = useSession();
  const createHome = useCreateHome();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-card flex h-16 items-center justify-between border-b px-4">
        <Link to="/" className="flex items-center gap-2">
          <House aria-hidden className="text-primary size-6" />
          <span className="font-heading text-base font-bold">House Work</span>
        </Link>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground text-sm font-semibold"
          onClick={() => void signOut()}
        >
          Sign out
        </button>
      </header>
      <main className="mx-auto flex w-full max-w-xl flex-col gap-6 px-4 py-10">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold">Set up your home</h1>
          <p className="text-muted-foreground">
            Keep track of every repair, replacement and upgrade: what was done, when, by whom and
            what it cost. You can invite the rest of your household next.
          </p>
        </div>
        <div className="bg-card rounded-xl border p-5">
          <CreateHomeForm
            defaultDisplayName={user?.name && user.name !== user.id ? user.name : ''}
            onSubmit={async (values) => {
              const home = await createHome.mutateAsync(values);
              await navigate({ to: '/homes/$homeId', params: { homeId: home.id } });
            }}
          />
        </div>
      </main>
    </div>
  );
}
