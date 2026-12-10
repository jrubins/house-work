import { useNavigate } from '@tanstack/react-router';
import { PageHeader } from '@/components/page-header';
import { useCurrentHome } from '@/features/homes/current-home';
import { ProjectFormContainer } from '@/features/projects/project-form-container';
import { useCreateProject } from '@/features/projects/queries';

export function NewProjectPage() {
  const home = useCurrentHome();
  const createProject = useCreateProject(home.id);
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Log a job" description="Record a repair, replacement or upgrade." />
      <ProjectFormContainer
        homeId={home.id}
        onSubmit={async (values) => {
          const project = await createProject.mutateAsync(values);
          await navigate({
            to: '/homes/$homeId/projects/$projectId',
            params: { homeId: home.id, projectId: project.id },
          });
        }}
        onCancel={() =>
          void navigate({ to: '/homes/$homeId/history', params: { homeId: home.id } })
        }
      />
    </>
  );
}
