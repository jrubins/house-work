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
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { initials } from '@/lib/format';

interface AppShellProps {
  home: Home;
  homes: readonly Home[];
  members: readonly Member[];
  user: SessionUser;
  onSignOut: () => void;
  /** Things that need the user now (the badge on the Now tab). */
  needsYouCount?: number;
  children: ReactNode;
}

const AVATAR_COLORS = ['bg-avatar-1', 'bg-avatar-2', 'bg-avatar-3', 'bg-avatar-4'];

const TABS = [
  { to: '/homes/$homeId', label: 'Now', icon: Sparkles, exact: true },
  { to: '/homes/$homeId/house', label: 'House', icon: House, exact: false },
  { to: '/homes/$homeId/history', label: 'History', icon: History, exact: false },
] as const;

const MORE = [
  { to: '/homes/$homeId/rooms', label: 'Rooms', icon: DoorOpen },
  { to: '/homes/$homeId/components', label: 'Components', icon: Boxes },
  { to: '/homes/$homeId/checklist', label: 'Checklist', icon: ClipboardCheck },
  { to: '/homes/$homeId/vendors', label: 'Vendors', icon: Wrench },
  { to: '/homes/$homeId/plans', label: 'Plans', icon: ShieldCheck },
  { to: '/homes/$homeId/rental', label: 'Rental', icon: KeyRound },
  { to: '/homes/$homeId/documents', label: 'Documents', icon: FolderOpen },
  { to: '/homes/$homeId/household', label: 'Household', icon: Users },
] as const;

/**
 * The signed-in layout for one home: a top bar with the three main tabs (Now, House, History)
 * and everything else under More. On phones the tabs move to a bar along the bottom.
 */
export function AppShell({
  home,
  homes,
  members,
  user,
  onSignOut,
  needsYouCount = 0,
  children,
}: AppShellProps) {
  const homeId = home.id;
  const canEdit = home.role !== 'viewer';
  const badge =
    needsYouCount > 0 ? (
      <span className="bg-highlight text-highlight-foreground rounded-full px-1.5 text-[11px] leading-5 font-bold">
        {needsYouCount}
        <span className="sr-only"> need you</span>
      </span>
    ) : null;

  return (
    <div className="flex min-h-svh flex-col">
      <header className="bg-card sticky top-0 z-20 border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-8">
          <Link to="/" aria-label="House Work home" className="text-primary shrink-0">
            <House aria-hidden className="size-6" />
          </Link>
          <HomeSwitcher home={home} homes={homes} />

          <nav aria-label="Main" className="mx-auto hidden items-center gap-1 md:flex">
            {TABS.map(({ to, label, exact }) => (
              <Link
                key={to}
                to={to}
                params={{ homeId }}
                activeOptions={{ exact, includeSearch: false }}
                className="text-muted-foreground hover:bg-muted [&.active]:bg-accent [&.active]:text-accent-foreground flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold"
              >
                {label}
                {label === 'Now' ? badge : null}
              </Link>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-0">
            {canEdit ? (
              <Link
                to="/homes/$homeId/projects/new"
                params={{ homeId }}
                className="bg-primary text-primary-foreground hidden h-10 items-center gap-1.5 rounded-full px-4 text-sm font-bold hover:brightness-110 sm:flex"
              >
                <Plus aria-hidden className="size-4" />
                Log a job
              </Link>
            ) : null}
            <Dropdown
              align="right"
              label={
                <>
                  <Menu aria-hidden className="size-4" />
                  More
                </>
              }
              summaryClassName="hover:bg-muted flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold"
            >
              {(close) => (
                <>
                  <nav aria-label="More pages" className="grid grid-cols-2 gap-0.5 p-1.5">
                    {MORE.map(({ to, label, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        params={{ homeId }}
                        onClick={close}
                        className="hover:bg-muted [&.active]:bg-accent [&.active]:text-accent-foreground flex h-10 items-center gap-2.5 rounded-xl px-3 text-sm [&.active]:font-semibold"
                      >
                        <Icon aria-hidden className="text-muted-foreground size-4" />
                        {label}
                      </Link>
                    ))}
                  </nav>
                  <div className="flex items-center justify-between gap-2 border-t px-4 py-3">
                    <ul aria-label="Household members" className="flex -space-x-1.5">
                      {members.slice(0, 5).map((member, index) => (
                        <li
                          key={member.id}
                          title={member.displayName}
                          className={cn(
                            'ring-card flex size-7 items-center justify-center rounded-full text-[11px] font-bold ring-2',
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
                        onClick={close}
                        className="text-link flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold hover:underline"
                      >
                        <UserPlus aria-hidden className="size-3.5" />
                        Invite
                      </Link>
                    ) : null}
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-xs">
                    <span
                      className="text-muted-foreground truncate"
                      title={user.email ?? user.name ?? user.id}
                    >
                      {user.email ?? user.name ?? user.id}
                    </span>
                    <button
                      type="button"
                      onClick={onSignOut}
                      className="hover:bg-muted flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 font-semibold"
                    >
                      <LogOut aria-hidden className="size-3.5" />
                      Sign out
                    </button>
                  </div>
                </>
              )}
            </Dropdown>
          </div>
        </div>
      </header>

      <main className="min-w-0 flex-1 pb-24 md:pb-0">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8">
          {children}
        </div>
      </main>

      <nav
        aria-label="Tabs"
        className="bg-card fixed inset-x-0 bottom-0 z-20 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map(({ to, label, icon: Icon, exact }) => (
          <Link
            key={to}
            to={to}
            params={{ homeId }}
            activeOptions={{ exact, includeSearch: false }}
            className="text-muted-foreground [&.active]:text-primary flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold"
          >
            <span className="flex items-center gap-1">
              <Icon aria-hidden className="size-5" />
              {label === 'Now' ? badge : null}
            </span>
            {label}
          </Link>
        ))}
        {canEdit ? (
          <Link
            to="/homes/$homeId/projects/new"
            params={{ homeId }}
            className="text-primary flex h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-semibold"
          >
            <Plus aria-hidden className="size-5" />
            Log a job
          </Link>
        ) : null}
      </nav>
    </div>
  );
}

/** A disclosure that drops a panel below its button and closes on a click outside it. */
function Dropdown({
  label,
  summaryClassName,
  align,
  children,
}: {
  label: ReactNode;
  summaryClassName: string;
  align: 'left' | 'right';
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <details
      ref={ref}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="relative"
    >
      <summary
        className={cn(
          'cursor-pointer list-none [&::-webkit-details-marker]:hidden',
          summaryClassName,
        )}
      >
        {label}
      </summary>
      <div
        className={cn(
          'bg-card absolute top-full z-30 mt-2 w-72 overflow-hidden rounded-2xl border shadow-lg',
          align === 'right' ? 'right-0' : 'left-0',
        )}
      >
        {children(() => setOpen(false))}
      </div>
    </details>
  );
}

/** The current home, with the user's other homes and "Add a home" in a drop-down. */
function HomeSwitcher({ home, homes }: { home: Home; homes: readonly Home[] }) {
  const others = homes.filter((h) => h.id !== home.id);
  return (
    <Dropdown
      align="left"
      label={
        <>
          <span className="max-w-40 truncate sm:max-w-56">{home.name}</span>
          <ChevronDown aria-hidden className="text-muted-foreground size-4 shrink-0" />
          <span className="sr-only">Switch home</span>
        </>
      }
      summaryClassName="hover:bg-muted font-heading flex h-10 min-w-0 items-center gap-1.5 rounded-full px-2.5 text-base font-bold"
    >
      {(close) => (
        <div className="flex flex-col gap-0.5 p-1.5">
          {others.map((other) => (
            <Link
              key={other.id}
              to="/homes/$homeId"
              params={{ homeId: other.id }}
              onClick={close}
              className="hover:bg-muted rounded-xl px-3 py-2 text-sm"
            >
              {other.name}
            </Link>
          ))}
          <Link
            to="/homes/new"
            onClick={close}
            className="hover:bg-muted flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm"
          >
            <Plus aria-hidden className="size-3.5" />
            Add a home
          </Link>
        </div>
      )}
    </Dropdown>
  );
}
