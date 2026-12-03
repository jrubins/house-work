import type { Home, Member, SessionUser } from '@app/shared';
import { Link } from '@tanstack/react-router';
import { cn } from 'cn';
import {
  Boxes,
  ChevronDown,
  ClipboardCheck,
  DoorOpen,
  FolderOpen,
  History,
  House,
  KeyRound,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { initials } from '@/lib/format';

interface AppShellProps {
  home: Home;
  homes: readonly Home[];
  members: readonly Member[];
  user: SessionUser;
  onSignOut: () => void;
  /** Records still missing a model number or an invoice (the To do page). */
  todoCount?: number;
  children: ReactNode;
}

const AVATAR_COLORS = ['bg-avatar-1', 'bg-avatar-2', 'bg-avatar-3', 'bg-avatar-4'];

/**
 * The signed-in layout for one home: a compact navy sidebar on wide screens, a slim top bar
 * with a menu button on phones.
 */
export function AppShell({
  home,
  homes,
  members,
  user,
  onSignOut,
  todoCount = 0,
  children,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const homeId = home.id;
  const canEdit = home.role !== 'viewer';

  const nav = [
    { to: '/homes/$homeId', label: 'Overview', icon: LayoutDashboard, exact: true },
    { to: '/homes/$homeId/todos', label: 'To do', icon: ListTodo },
    { to: '/homes/$homeId/timeline', label: 'Timeline', icon: History },
    { to: '/homes/$homeId/rooms', label: 'Rooms', icon: DoorOpen },
    { to: '/homes/$homeId/components', label: 'Components', icon: Boxes },
    { to: '/homes/$homeId/checklist', label: 'Checklist', icon: ClipboardCheck },
    { to: '/homes/$homeId/vendors', label: 'Vendors', icon: Wrench },
    { to: '/homes/$homeId/plans', label: 'Plans', icon: ShieldCheck },
    { to: '/homes/$homeId/rental', label: 'Rental', icon: KeyRound },
    { to: '/homes/$homeId/documents', label: 'Documents', icon: FolderOpen },
    { to: '/homes/$homeId/household', label: 'Household', icon: Users },
  ] as const;

  return (
    <div className="flex min-h-svh flex-col lg:flex-row">
      <aside
        aria-label="Sidebar"
        className="bg-sidebar text-sidebar-foreground flex shrink-0 flex-col lg:sticky lg:top-0 lg:h-svh lg:w-60"
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 lg:pt-5">
          <Link to="/" className="flex items-center gap-2 text-white">
            <House aria-hidden className="text-sidebar-primary size-5" />
            <span className="font-heading text-base font-bold">House Work</span>
          </Link>
          <button
            type="button"
            className="hover:bg-sidebar-accent rounded-md p-2 lg:hidden"
            aria-expanded={menuOpen}
            aria-controls="app-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? (
              <X aria-hidden className="size-5" />
            ) : (
              <Menu aria-hidden className="size-5" />
            )}
          </button>
        </div>

        <div
          id="app-menu"
          className={cn(
            'flex-1 flex-col gap-4 overflow-y-auto px-3 pb-4',
            menuOpen ? 'flex' : 'hidden lg:flex',
          )}
        >
          <HomeSwitcher home={home} homes={homes} />

          {canEdit ? (
            <Link
              to="/homes/$homeId/projects/new"
              params={{ homeId }}
              onClick={() => setMenuOpen(false)}
              className="bg-sidebar-primary text-sidebar-primary-foreground flex h-9 items-center justify-center gap-1.5 rounded-md text-sm font-bold hover:brightness-105"
            >
              <Plus aria-hidden className="size-4" />
              Log work
            </Link>
          ) : null}

          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {nav.map(({ to, label, icon: Icon, ...rest }) => (
              <Link
                key={to}
                to={to}
                params={{ homeId }}
                activeOptions={{ exact: 'exact' in rest }}
                onClick={() => setMenuOpen(false)}
                className="hover:bg-sidebar-accent/60 [&.active]:bg-sidebar-accent group flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm hover:text-white [&.active]:font-semibold [&.active]:text-white"
              >
                <Icon aria-hidden className="group-[.active]:text-sidebar-primary size-4" />
                {label}
                {to === '/homes/$homeId/todos' && todoCount > 0 ? (
                  <span className="bg-sidebar-primary text-sidebar-primary-foreground ml-auto rounded-full px-1.5 text-[11px] leading-5 font-bold">
                    {todoCount}
                    <span className="sr-only"> left</span>
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>

          <div className="border-sidebar-border mt-auto flex flex-col gap-3 border-t pt-3">
            <div className="flex items-center justify-between gap-2 px-1">
              <ul aria-label="Household members" className="flex -space-x-1.5">
                {members.slice(0, 5).map((member, index) => (
                  <li
                    key={member.id}
                    title={member.displayName}
                    className={cn(
                      'ring-sidebar text-foreground flex size-7 items-center justify-center rounded-full text-[11px] font-bold ring-2',
                      AVATAR_COLORS[index % AVATAR_COLORS.length],
                    )}
                  >
                    <span aria-hidden>{initials(member.displayName)}</span>
                    <span className="sr-only">{member.displayName}</span>
                  </li>
                ))}
              </ul>
              {home.role === 'owner' ? (
                <Link
                  to="/homes/$homeId/household"
                  params={{ homeId }}
                  onClick={() => setMenuOpen(false)}
                  className="text-sidebar-primary flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold hover:underline"
                >
                  <UserPlus aria-hidden className="size-3.5" />
                  Invite
                </Link>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-2 px-1 text-xs">
              <span
                className="text-sidebar-muted truncate"
                title={user.email ?? user.name ?? user.id}
              >
                {user.email ?? user.name ?? user.id}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="hover:bg-sidebar-accent flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 hover:text-white"
              >
                <LogOut aria-hidden className="size-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </div>
      </main>
    </div>
  );
}

/** The current home, with the user's other homes and "Add a home" behind a disclosure. */
function HomeSwitcher({ home, homes }: { home: Home; homes: readonly Home[] }) {
  const others = homes.filter((h) => h.id !== home.id);
  return (
    <details className="group border-sidebar-border bg-sidebar-accent/40 rounded-lg border">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-2.5 py-2 [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-semibold text-white">{home.name}</span>
          <span className="text-sidebar-muted truncate text-xs">
            {home.address ?? (home.yearBuilt ? `Built ${home.yearBuilt}` : 'Your home')}
          </span>
        </span>
        <ChevronDown aria-hidden className="text-sidebar-muted size-4 group-open:rotate-180" />
        <span className="sr-only">Switch home</span>
      </summary>
      <div className="border-sidebar-border flex flex-col gap-0.5 border-t p-1.5">
        {others.map((other) => (
          <Link
            key={other.id}
            to="/homes/$homeId"
            params={{ homeId: other.id }}
            className="hover:bg-sidebar-accent rounded-md px-2 py-1.5 text-sm hover:text-white"
          >
            {other.name}
          </Link>
        ))}
        <Link
          to="/homes/new"
          className="hover:bg-sidebar-accent flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm hover:text-white"
        >
          <Plus aria-hidden className="size-3.5" />
          Add a home
        </Link>
      </div>
    </details>
  );
}
