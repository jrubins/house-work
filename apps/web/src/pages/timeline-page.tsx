import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { projectsQueryOptions } from '@/features/projects/queries';
import { filterProjects, groupProjects } from '@/features/projects/timeline';
import { TimelineControls } from '@/features/projects/timeline-controls';
import { TimelineList } from '@/features/projects/timeline-list';
import { roomsQueryOptions } from '@/features/rooms/queries';

const route = getRouteApi('/homes/$homeId/timeline');

export function TimelinePage() {
  const home = useCurrentHome();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { data: projects } = useSuspenseQuery(projectsQueryOptions(home.id));
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const shown = filterProjects(projects, search);
  const groups = groupProjects(shown, search.view ?? 'year');

  const logWork = canEdit(home.role) ? (
    <Button asChild>
      <Link to="/homes/$homeId/projects/new" params={{ homeId: home.id }}>
        <Plus aria-hidden />
        Log work
      </Link>
    </Button>
  ) : null;

  return (
    <>
      <PageHeader
        title="Timeline"
        description="Every repair, replacement and upgrade, newest first."
        actions={logWork}
      />
      {projects.length === 0 ? (
        <EmptyState action={logWork}>
          No work logged yet. Start with the most recent job.
        </EmptyState>
      ) : (
        <>
          <TimelineControls
            search={search}
            projects={projects}
            rooms={rooms}
            onChange={(next) => void navigate({ search: next, replace: true })}
          />
          {groups.length === 0 ? (
            <EmptyState>Nothing matches these filters.</EmptyState>
          ) : (
            <TimelineList homeId={home.id} groups={groups} />
          )}
        </>
      )}
    </>
  );
}
