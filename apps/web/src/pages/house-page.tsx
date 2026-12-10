import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ComponentForm } from '@/features/home-components/component-form';
import { componentsQueryOptions, useCreateComponent } from '@/features/home-components/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { houseRooms, pickRoom } from '@/features/house/house';
import { RoomRail, ThingCard } from '@/features/house/house-rooms';
import { maintenanceQueryOptions } from '@/features/maintenance/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { todayIso } from '@/lib/format';

const route = getRouteApi('/homes/$homeId/house');

/** The things in the house that wear out, a room at a time, with how worn each one is. */
export function HousePage() {
  const home = useCurrentHome();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const { data: components } = useSuspenseQuery(componentsQueryOptions(home.id));
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const { data: maintenance } = useSuspenseQuery(maintenanceQueryOptions(home.id));
  const createComponent = useCreateComponent(home.id);
  const editor = canEdit(home.role);

  const house = houseRooms(rooms, components, maintenance, todayIso());
  const room = pickRoom(house, search.room);
  const wearing = house.flatMap((r) => r.things).filter((t) => t.lifespan?.stage === 'worn').length;
  const setAdding = (add: boolean) =>
    void navigate({ search: (prev) => ({ ...prev, add: add || undefined }) });

  return (
    <>
      <PageHeader
        title="The house"
        description={`${components.length} ${components.length === 1 ? 'thing' : 'things'} tracked${wearing > 0 ? ` · ${wearing} wearing out` : ''}`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/homes/$homeId/rooms" params={{ homeId: home.id }}>
                Manage rooms
              </Link>
            </Button>
            {editor && !search.add ? (
              <Button onClick={() => setAdding(true)}>
                <Plus aria-hidden />
                Add a thing
              </Button>
            ) : null}
          </>
        }
      />
      {editor && search.add ? (
        <Panel title="Add a thing to track">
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
          Nothing tracked yet. Add the big ones first: water heater, furnace, roof, AC.
        </EmptyState>
      ) : room ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <RoomRail homeId={home.id} rooms={house} current={room.key} />
          </div>
          <section aria-labelledby="room-heading" className="flex flex-col gap-4">
            <h2 id="room-heading" className="font-heading text-2xl font-bold">
              {room.name}
            </h2>
            {room.things.length === 0 ? (
              <EmptyState>Nothing tracked in this room yet.</EmptyState>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {room.things.map((thing) => (
                  <ThingCard key={thing.component.id} homeId={home.id} thing={thing} />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}
    </>
  );
}
