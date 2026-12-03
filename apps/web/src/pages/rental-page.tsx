import { HOME_USE_LABELS } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { NativeSelect } from '@/components/ui/native-select';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { projectsQueryOptions } from '@/features/projects/queries';
import { LeaseCard } from '@/features/rentals/lease-card';
import { LeaseForm } from '@/features/rentals/lease-form';
import { PeriodsForm } from '@/features/rentals/periods-form';
import {
  leasesQueryOptions,
  periodsQueryOptions,
  rentalSummaryQueryOptions,
  requestsQueryOptions,
  useAddRent,
  useSaveLease,
  useSaveRequest,
  useSetPeriods,
  useSetTaxTreatment,
} from '@/features/rentals/queries';
import { RentForm } from '@/features/rentals/rent-form';
import { RequestForm } from '@/features/rentals/request-form';
import { RequestList } from '@/features/rentals/request-list';
import { TaxSummary } from '@/features/rentals/tax-summary';
import { vendorsQueryOptions } from '@/features/vendors/queries';
import { formatDate, todayIso } from '@/lib/format';

/** Which lease form or rent form is open: one at a time. */
type LeaseEditing = { leaseId: number | 'new'; form: 'lease' | 'rent' } | null;

export function RentalPage() {
  const home = useCurrentHome();
  const editable = canEdit(home.role);
  const today = todayIso();
  const { data: periods } = useSuspenseQuery(periodsQueryOptions(home.id));
  const { data: leases } = useSuspenseQuery(leasesQueryOptions(home.id));
  const { data: requests } = useSuspenseQuery(requestsQueryOptions(home.id));
  const { data: vendors } = useSuspenseQuery(vendorsQueryOptions(home.id));
  const { data: projects } = useSuspenseQuery(projectsQueryOptions(home.id));
  const setPeriods = useSetPeriods(home.id);
  const saveLease = useSaveLease(home.id);
  const addRent = useAddRent(home.id);
  const saveRequest = useSaveRequest(home.id);
  const setTaxTreatment = useSetTaxTreatment(home.id);

  const [editingPeriods, setEditingPeriods] = useState(false);
  const [leaseEditing, setLeaseEditing] = useState<LeaseEditing>(null);
  const [requestEditing, setRequestEditing] = useState<number | 'new' | null>(null);
  // After a save, close that form only: the list refreshes first, and another form may have
  // been opened in the meantime.
  const closeLease = (leaseId: number | 'new', form: 'lease' | 'rent') =>
    setLeaseEditing((open) => (open?.leaseId === leaseId && open.form === form ? null : open));

  const thisYear = Number(today.slice(0, 4));
  const firstRental = periods.find((p) => p.use === 'rental');
  const firstYear = firstRental ? Number(firstRental.startedOn.slice(0, 4)) : thisYear;
  const years = Array.from({ length: thisYear - firstYear + 1 }, (_, i) => thisYear - i);
  const [year, setYear] = useState(thisYear);
  const { data: summary } = useSuspenseQuery(rentalSummaryQueryOptions(home.id, year));

  return (
    <>
      <PageHeader
        title="Rental"
        description="When you lived here and when it was rented, each set of tenants, what they asked for, and the year’s numbers for taxes."
      />

      <Panel
        title="How it’s been used"
        action={
          editable && !editingPeriods ? (
            <Button variant="outline" size="sm" onClick={() => setEditingPeriods(true)}>
              Edit
            </Button>
          ) : null
        }
      >
        {editingPeriods ? (
          <PeriodsForm
            periods={periods}
            onSubmit={async (input) => {
              await setPeriods.mutateAsync(input);
              setEditingPeriods(false);
            }}
            onCancel={() => setEditingPeriods(false)}
          />
        ) : periods.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Not recorded. Add when you lived here and when it was rented out, so jobs are marked as
            done while rented.
          </p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm">
            {periods.map((period) => (
              <li key={period.id}>
                <span className="font-medium">{HOME_USE_LABELS[period.use]}</span>{' '}
                <span className="text-muted-foreground">
                  {formatDate(period.startedOn)} –{' '}
                  {period.endedOn ? formatDate(period.endedOn) : 'now'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Leases"
        action={
          editable && leaseEditing?.leaseId !== 'new' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setLeaseEditing({ leaseId: 'new', form: 'lease' })}
            >
              Add lease
            </Button>
          ) : null
        }
      >
        {leaseEditing?.leaseId === 'new' ? (
          <LeaseForm
            vendors={vendors}
            onSubmit={async (input) => {
              await saveLease.mutateAsync({ id: null, input });
              closeLease('new', 'lease');
            }}
            onCancel={() => setLeaseEditing(null)}
          />
        ) : null}
        {leases.length === 0 && leaseEditing === null ? (
          <p className="text-muted-foreground text-sm">No leases yet.</p>
        ) : null}
        <div className="flex flex-col gap-4">
          {leases.map((lease) => {
            const names = lease.tenants.map((t) => t.name).join(', ');
            const open = leaseEditing?.leaseId === lease.id ? leaseEditing.form : null;
            return open === 'lease' ? (
              <LeaseForm
                key={lease.id}
                lease={lease}
                vendors={vendors}
                onSubmit={async (input) => {
                  await saveLease.mutateAsync({ id: lease.id, input });
                  closeLease(lease.id, 'lease');
                }}
                onCancel={() => setLeaseEditing(null)}
              />
            ) : (
              <LeaseCard
                key={lease.id}
                lease={lease}
                actions={
                  editable ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Record rent from ${names}`}
                        onClick={() => setLeaseEditing({ leaseId: lease.id, form: 'rent' })}
                      >
                        Record rent
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        aria-label={`Edit lease: ${names}`}
                        onClick={() => setLeaseEditing({ leaseId: lease.id, form: 'lease' })}
                      >
                        Edit
                      </Button>
                    </>
                  ) : null
                }
              >
                {open === 'rent' ? (
                  <RentForm
                    today={today}
                    rentCents={lease.rentCents}
                    onSubmit={async (payment) => {
                      await addRent.mutateAsync({
                        leaseId: lease.id,
                        input: { payments: [payment] },
                      });
                      closeLease(lease.id, 'rent');
                    }}
                    onCancel={() => setLeaseEditing(null)}
                  />
                ) : null}
              </LeaseCard>
            );
          })}
        </div>
      </Panel>

      <Panel
        title="Tenant requests"
        action={
          editable && requestEditing !== 'new' ? (
            <Button variant="outline" size="sm" onClick={() => setRequestEditing('new')}>
              Log request
            </Button>
          ) : null
        }
      >
        {requestEditing === 'new' ? (
          <RequestForm
            leases={leases}
            projects={projects}
            today={today}
            onSubmit={async (input) => {
              await saveRequest.mutateAsync({ id: null, input });
              setRequestEditing((open) => (open === 'new' ? null : open));
            }}
            onCancel={() => setRequestEditing(null)}
          />
        ) : null}
        {requests.length === 0 && requestEditing === null ? (
          <p className="text-muted-foreground text-sm">No requests logged.</p>
        ) : null}
        {requests.map((request) =>
          requestEditing === request.id ? (
            <RequestForm
              key={request.id}
              request={request}
              leases={leases}
              projects={projects}
              today={today}
              onSubmit={async (input) => {
                await saveRequest.mutateAsync({ id: request.id, input });
                setRequestEditing((open) => (open === request.id ? null : open));
              }}
              onCancel={() => setRequestEditing(null)}
            />
          ) : null,
        )}
        <RequestList
          homeId={home.id}
          requests={requests.filter((r) => r.id !== requestEditing)}
          actions={
            editable
              ? (request) => (
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Update ${request.title}`}
                    onClick={() => setRequestEditing(request.id)}
                  >
                    Update
                  </Button>
                )
              : undefined
          }
        />
      </Panel>

      <Panel
        title="Taxes"
        action={
          <div className="flex items-center gap-2">
            <label htmlFor="tax-year" className="text-sm">
              Year
            </label>
            <NativeSelect
              id="tax-year"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </NativeSelect>
          </div>
        }
      >
        <TaxSummary
          homeId={home.id}
          summary={summary}
          onClassify={
            editable
              ? (projectId, taxTreatment) =>
                  setTaxTreatment.mutate({ projectId, input: { taxTreatment } })
              : undefined
          }
        />
      </Panel>
    </>
  );
}
