import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { PageHeader } from '@/components/page-header';
import { useCurrentHome } from '@/features/homes/current-home';
import { ProjectFormContainer } from '@/features/projects/project-form-container';
import { projectQueryOptions, useUpdateProject } from '@/features/projects/queries';

const route = getRouteApi('/homes/$homeId/projects/$projectId/edit');

export function EditProjectPage() {
  const home = useCurrentHome();
  const { projectId } = route.useParams();
  const { data: project } = useSuspenseQuery(projectQueryOptions(home.id, projectId));
  const updateProject = useUpdateProject(home.id);
  const navigate = useNavigate();
  const toProject = () =>
    navigate({ to: '/homes/$homeId/projects/$projectId', params: { homeId: home.id, projectId } });

  return (
    <>
      <PageHeader title={`Edit “${project.title}”`} />
      <ProjectFormContainer
        homeId={home.id}
        project={project}
        onSubmit={async (values) => {
          await updateProject.mutateAsync({ id: projectId, input: values });
          await toProject();
        }}
        onCancel={() => void toProject()}
      />
    </>
  );
}
