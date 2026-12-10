import { countTodoGroup } from '@app/shared';
import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/app-shell';
import { useCurrentHome, useHomeId } from '@/features/homes/current-home';
import { homesQueryOptions, membersQueryOptions } from '@/features/homes/queries';
import { todosQueryOptions } from '@/features/todos/queries';
import { useSession } from '@/lib/session';

/** Everything inside one home: the top bar, the tabs and the page. */
export function HomeLayout() {
  const homeId = useHomeId();
  const home = useCurrentHome();
  const { data: homes } = useSuspenseQuery(homesQueryOptions);
  const { data: members } = useSuspenseQuery(membersQueryOptions(homeId));
  // The count loads after the page; it isn't worth delaying every page for.
  const { data: todos } = useQuery(todosQueryOptions(homeId));
  const { user, signOut } = useSession();
  if (!user) return null;

  return (
    <AppShell
      home={home}
      homes={homes}
      members={members}
      user={user}
      onSignOut={() => void signOut()}
      needsYouCount={todos ? countTodoGroup(todos, 'needsYou') : 0}
    >
      <Outlet />
    </AppShell>
  );
}
