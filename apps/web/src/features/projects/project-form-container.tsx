import type { ProjectDetail, ProjectInput } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { componentsQueryOptions, useCreateComponent } from '@/features/home-components/queries';
import { roomsQueryOptions, useCreateRoom } from '@/features/rooms/queries';
import { useCreateVendor, vendorsQueryOptions } from '@/features/vendors/queries';
import { ProjectForm } from './project-form';

interface ProjectFormContainerProps {
  homeId: number;
  project?: ProjectDetail;
  onSubmit: (values: ProjectInput) => Promise<unknown>;
  onCancel: () => void;
}

/** The project form with this home's rooms, vendors and components, and quick-add for each. */
export function ProjectFormContainer({
  homeId,
  project,
  onSubmit,
  onCancel,
}: ProjectFormContainerProps) {
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(homeId));
  const { data: vendors } = useSuspenseQuery(vendorsQueryOptions(homeId));
  const { data: components } = useSuspenseQuery(componentsQueryOptions(homeId));
  const createRoom = useCreateRoom(homeId);
  const createVendor = useCreateVendor(homeId);
  const createComponent = useCreateComponent(homeId);

  return (
    <ProjectForm
      project={project}
      rooms={rooms}
      vendors={vendors}
      components={components}
      onSubmit={onSubmit}
      onCancel={onCancel}
      onCreateRoom={(name) => createRoom.mutateAsync({ name, floor: null })}
      onCreateVendor={(name) =>
        createVendor.mutateAsync({
          name,
          phone: null,
          email: null,
          website: null,
          notes: null,
          contacts: [],
        })
      }
      onCreateComponent={(input) =>
        createComponent.mutateAsync({
          ...input,
          location: null,
          catalogKey: null,
          make: null,
          model: null,
          serialNumber: null,
          manufacturedOn: null,
          installedOn: null,
          expectedLifeYears: null,
          warrantyExpiresOn: null,
          notes: null,
        })
      }
    />
  );
}
