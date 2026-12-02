import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { componentsQueryOptions } from '@/features/home-components/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { PlanCard } from '@/features/plans/plan-card';
import { PlanForm } from '@/features/plans/plan-form';
import {
  plansQueryOptions,
  useCreatePlan,
  useDeletePlan,
  useUpdatePlan,
} from '@/features/plans/queries';
import { vendorsQueryOptions } from '@/features/vendors/queries';

export function PlansPage() {
  const home = useCurrentHome();
  const { data: plans } = useSuspenseQuery(plansQueryOptions(home.id));
  const { data: vendors } = useSuspenseQuery(vendorsQueryOptions(home.id));
  const { data: components } = useSuspenseQuery(componentsQueryOptions(home.id));
  const createPlan = useCreatePlan(home.id);
  const updatePlan = useUpdatePlan(home.id);
  const deletePlan = useDeletePlan(home.id);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const editable = canEdit(home.role);

  return (
    <>
      <PageHeader
        title="Service plans"
        description="Memberships, service contracts and home warranties: what they cost, what they include and what they cover."
        actions={
          editable && !adding ? <Button onClick={() => setAdding(true)}>Add plan</Button> : null
        }
      />
      {adding ? (
        <Panel title="Add a plan">
          <PlanForm
            vendors={vendors}
            components={components}
            onSubmit={async (input) => {
              await createPlan.mutateAsync(input);
              setAdding(false);
            }}
            onCancel={() => setAdding(false)}
          />
        </Panel>
      ) : null}
      {plans.length === 0 && !adding ? (
        <EmptyState>
          No plans yet. Add a maintenance membership, home warranty or service contract to track its
          visits, discount and renewal.
        </EmptyState>
      ) : null}
      <div className="flex flex-col gap-4">
        {plans.map((plan) =>
          editingId === plan.id ? (
            <Panel key={plan.id} title={`Edit ${plan.name}`}>
              <PlanForm
                plan={plan}
                vendors={vendors}
                components={components}
                onSubmit={async (input) => {
                  await updatePlan.mutateAsync({ id: plan.id, input });
                  setEditingId(null);
                }}
                onCancel={() => setEditingId(null)}
              />
              <Button
                variant="link"
                size="sm"
                className="text-destructive h-auto self-start p-0"
                onClick={() => {
                  if (!window.confirm(`Delete ${plan.name}? Its jobs and payments stay.`)) return;
                  deletePlan.mutate(plan.id);
                  setEditingId(null);
                }}
              >
                Delete plan
              </Button>
            </Panel>
          ) : (
            <PlanCard
              key={plan.id}
              homeId={home.id}
              plan={plan}
              actions={
                editable ? (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Edit ${plan.name}`}
                    onClick={() => setEditingId(plan.id)}
                  >
                    Edit
                  </Button>
                ) : null
              }
            />
          ),
        )}
      </div>
    </>
  );
}
