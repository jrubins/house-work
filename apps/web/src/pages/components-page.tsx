import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ComponentForm } from '@/features/home-components/component-form';
import { ComponentList } from '@/features/home-components/component-list';
import { componentsQueryOptions, useCreateComponent } from '@/features/home-components/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { todayIso } from '@/lib/format';

export function ComponentsPage() {
  const home = useCurrentHome();
  const { data: components } = useSuspenseQuery(componentsQueryOptions(home.id));
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const createComponent = useCreateComponent(home.id);
  const navigate = useNavigate();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeader
        title="Components"
        description="The parts of the house that wear out and get replaced, with what’s there now."
        actions={
          canEdit(home.role) && !adding ? (
            <Button onClick={() => setAdding(true)}>
              <Plus aria-hidden />
              Add a component
            </Button>
          ) : null
        }
      />
      {adding ? (
        <Panel title="Add a component">
          <ComponentForm
            rooms={rooms}
            onSubmit={async (values) => {
              const created = await createComponent.mutateAsync(values);
              await navigate({
                to: '/homes/$homeId/components/$componentId',
                params: { homeId: home.id, componentId: created.id },
              });
            }}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      ) : null}
      {components.length === 0 ? (
        <EmptyState>
          No components yet. Add the big ones first: water heater, furnace, roof, AC.
        </EmptyState>
      ) : (
        <ComponentList homeId={home.id} components={components} today={todayIso()} />
      )}
    </>
  );
}
