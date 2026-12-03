import { COMPONENT_ACTION_LABELS } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { getRouteApi, Link, useNavigate } from '@tanstack/react-router';
import { cn } from 'cn';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { CategoryLabel } from '@/components/category';
import { FormError } from '@/components/form-field';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ComponentForm } from '@/features/home-components/component-form';
import { formatAge, lifespan } from '@/features/home-components/lifespan';
import { LifespanBar } from '@/features/home-components/lifespan-bar';
import { PreviousUnits } from '@/features/home-components/previous-units';
import {
  componentQueryOptions,
  useDeleteComponent,
  useReplaceComponentUnit,
  useUpdateComponent,
} from '@/features/home-components/queries';
import { ReplaceUnitForm } from '@/features/home-components/replace-unit-form';
import { unitName } from '@/features/home-components/units';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { MaintenanceForm } from '@/features/maintenance/maintenance-form';
import { MaintenanceList } from '@/features/maintenance/maintenance-list';
import {
  maintenanceQueryOptions,
  useCreateMaintenance,
  useDeleteMaintenance,
  useMarkMaintenanceDone,
} from '@/features/maintenance/queries';
import { PhotoForm } from '@/features/photos/photo-form';
import { PhotoList } from '@/features/photos/photo-list';
import { useAddComponentPhotos, useDeleteComponentPhoto } from '@/features/photos/queries';
import { roomsQueryOptions } from '@/features/rooms/queries';
import { formatDate, formatMoney, todayIso } from '@/lib/format';

const route = getRouteApi('/homes/$homeId/components/$componentId');

export function ComponentPage() {
  const home = useCurrentHome();
  const { componentId } = route.useParams();
  const { data: component } = useSuspenseQuery(componentQueryOptions(home.id, componentId));
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const updateComponent = useUpdateComponent(home.id);
  const deleteComponent = useDeleteComponent(home.id);
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [addingPhoto, setAddingPhoto] = useState(false);
  const addPhotos = useAddComponentPhotos(home.id, componentId);
  const deletePhoto = useDeleteComponentPhoto(home.id, componentId);
  const [replacing, setReplacing] = useState(false);
  const replaceUnit = useReplaceComponentUnit(home.id);
  const [addingMaintenance, setAddingMaintenance] = useState(false);
  const { data: maintenance } = useSuspenseQuery(maintenanceQueryOptions(home.id));
  const ownMaintenance = maintenance.filter((task) => task.component?.id === component.id);
  const createMaintenance = useCreateMaintenance(home.id);
  const markDone = useMarkMaintenanceDone(home.id);
  const deleteMaintenance = useDeleteMaintenance(home.id);
  const [error, setError] = useState<unknown>(null);
  const life = lifespan(component.installedOn, component.expectedLifeYears, todayIso());
  const editable = canEdit(home.role);

  const details = [
    ['Location', component.location],
    ['Make', component.make],
    ['Model', component.model],
    ['Serial number', component.serialNumber],
    ['Manufactured', component.manufacturedOn ? formatDate(component.manufacturedOn) : null],
    ['Installed', component.installedOn ? formatDate(component.installedOn) : null],
    ['Expected life', component.expectedLifeYears ? `${component.expectedLifeYears} years` : null],
    ['Warranty ends', component.warrantyExpiresOn ? formatDate(component.warrantyExpiresOn) : null],
  ] as const;

  return (
    <>
      <PageHeader
        eyebrow={
          <p className="text-muted-foreground flex flex-wrap items-center gap-2 text-sm">
            <Link
              to="/homes/$homeId/components"
              params={{ homeId: home.id }}
              className="hover:underline"
            >
              Components
            </Link>
            <span aria-hidden>/</span>
            <CategoryLabel category={component.category} />
            {component.room ? <span>· {component.room.name}</span> : null}
          </p>
        }
        title={component.name}
        actions={
          editable && !editing ? (
            <>
              <Button variant="outline" onClick={() => setEditing(true)}>
                Edit details
              </Button>
              <Button asChild>
                <Link to="/homes/$homeId/projects/new" params={{ homeId: home.id }}>
                  Log work
                </Link>
              </Button>
            </>
          ) : null
        }
      />
      <FormError error={error} />

      {editing ? (
        <Panel title="Edit details">
          <ComponentForm
            component={component}
            rooms={rooms}
            onSubmit={async (values) => {
              await updateComponent.mutateAsync({ id: component.id, input: values });
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
          <Button
            variant="link"
            size="sm"
            className="text-destructive h-auto self-start p-0"
            onClick={() => {
              if (!window.confirm(`Delete ${component.name}? Projects that mention it stay.`))
                return;
              deleteComponent
                .mutateAsync(component.id)
                .then(() =>
                  navigate({ to: '/homes/$homeId/components', params: { homeId: home.id } }),
                )
                .catch(setError);
            }}
          >
            Delete component
          </Button>
        </Panel>
      ) : (
        <Panel
          title="Currently installed"
          action={
            editable && !replacing ? (
              <Button variant="outline" size="sm" onClick={() => setReplacing(true)}>
                Replace unit
              </Button>
            ) : null
          }
        >
          {replacing ? (
            <ReplaceUnitForm
              today={todayIso()}
              onSubmit={async (values) => {
                await replaceUnit.mutateAsync({ id: component.id, input: values });
                setReplacing(false);
              }}
              onCancel={() => setReplacing(false)}
            />
          ) : null}
          <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          {life ? (
            <div className="flex flex-col gap-1.5">
              <p className="flex justify-between text-sm">
                <span
                  className={cn('font-semibold', life.stage === 'worn' && 'text-worn-foreground')}
                >
                  {formatAge(life.ageYears)} old
                  {life.stage === 'worn' ? ' · near the end of its expected life' : ''}
                </span>
                <span className="text-muted-foreground">{life.percentUsed}% of expected life</span>
              </p>
              <LifespanBar percentUsed={life.percentUsed} label={`${component.name} age`} />
            </div>
          ) : null}
          {component.notes ? (
            <p className="text-sm whitespace-pre-line">{component.notes}</p>
          ) : null}
          {component.servicePlans.map((plan) => (
            <p key={plan.id} className="text-sm">
              <ShieldCheck
                aria-hidden
                className="text-primary mr-1.5 inline size-4 align-text-bottom"
              />
              Covered by{' '}
              <Link
                to="/homes/$homeId/plans"
                params={{ homeId: home.id }}
                className="text-link underline underline-offset-2"
              >
                {plan.name}
              </Link>
              {plan.vendorName ? ` (${plan.vendorName})` : ''}
              {plan.renewsOn
                ? ` ${plan.autoRenew ? '· renews' : 'until'} ${formatDate(plan.renewsOn)}`
                : ''}
            </p>
          ))}
        </Panel>
      )}

      <Panel
        title="Photos"
        action={
          editable && !addingPhoto ? (
            <Button variant="outline" size="sm" onClick={() => setAddingPhoto(true)}>
              Add photo
            </Button>
          ) : null
        }
      >
        {addingPhoto ? (
          <PhotoForm
            onSubmit={async (photo) => {
              await addPhotos.mutateAsync({ photos: [photo], nameplate: null });
              setAddingPhoto(false);
            }}
            onCancel={() => setAddingPhoto(false)}
          />
        ) : null}
        {component.photos.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No photos yet. A photo of the nameplate (the rating label) keeps the model and serial
            number at hand; share it with Claude to fill them in.
          </p>
        ) : (
          <PhotoList
            photos={component.photos}
            onDelete={
              editable
                ? (photo) => {
                    if (window.confirm('Remove this photo?')) deletePhoto.mutate(photo.id);
                  }
                : undefined
            }
          />
        )}
      </Panel>

      <Panel
        title="Maintenance"
        action={
          editable && !addingMaintenance ? (
            <Button variant="outline" size="sm" onClick={() => setAddingMaintenance(true)}>
              Add maintenance
            </Button>
          ) : null
        }
      >
        {addingMaintenance ? (
          <MaintenanceForm
            componentId={component.id}
            onSubmit={async (values) => {
              await createMaintenance.mutateAsync(values);
              setAddingMaintenance(false);
            }}
            onCancel={() => setAddingMaintenance(false)}
          />
        ) : null}
        {ownMaintenance.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Nothing scheduled. Add recurring upkeep like “flush the tank every 12 months”.
          </p>
        ) : (
          <MaintenanceList
            homeId={home.id}
            tasks={ownMaintenance}
            today={todayIso()}
            onDone={
              editable
                ? (task) => markDone.mutate({ id: task.id, input: { doneOn: null } })
                : undefined
            }
            onDelete={
              editable
                ? (task) => {
                    if (window.confirm(`Delete “${task.title}”?`))
                      deleteMaintenance.mutate(task.id);
                  }
                : undefined
            }
          />
        )}
      </Panel>

      {component.previousUnits.length > 0 ? (
        <Panel title="Previous units">
          <PreviousUnits units={component.previousUnits} />
        </Panel>
      ) : null}

      <Panel title="History">
        {component.history.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No work logged yet. When you log work, add this component to it.
          </p>
        ) : (
          <ol className="flex flex-col">
            {component.history.map((work, index) => (
              <li key={work.projectId} className="grid grid-cols-[1rem_minmax(0,1fr)] gap-3">
                <div className="flex flex-col items-center">
                  <span
                    aria-hidden
                    className={cn(
                      'mt-1 size-3 shrink-0 rounded-full',
                      work.action === 'replaced' || work.action === 'installed'
                        ? 'bg-primary'
                        : 'bg-muted-foreground',
                    )}
                  />
                  {index < component.history.length - 1 ? (
                    <span aria-hidden className="bg-border w-0.5 flex-1" />
                  ) : null}
                </div>
                <div className="flex flex-col gap-0.5 pb-5">
                  <div className="flex flex-wrap justify-between gap-x-4">
                    <Link
                      to="/homes/$homeId/projects/$projectId"
                      params={{ homeId: home.id, projectId: work.projectId }}
                      className="font-semibold hover:underline"
                    >
                      {COMPONENT_ACTION_LABELS[work.action]}: {work.title}
                    </Link>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(work.costCents)}
                    </span>
                  </div>
                  <p className="text-muted-foreground text-sm">
                    {formatDate(work.completedOn)}
                    {work.vendorName ? ` · ${work.vendorName}` : ''}
                    {work.invoiceNumber ? ` · Invoice ${work.invoiceNumber}` : ''}
                  </p>
                  {work.unitId !== null ? (
                    <p className="text-muted-foreground text-xs">
                      On the previous unit:{' '}
                      {unitName(
                        component.previousUnits.find((unit) => unit.id === work.unitId) ?? {
                          make: null,
                          model: null,
                        },
                      )}
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}
