import { CATEGORIES, CATEGORY_LABELS } from '@app/shared';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { PageHeader, Panel } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { ChecklistRow } from '@/features/checklist/checklist-row';
import {
  checklistQueryOptions,
  useAddChecklistComponent,
  useSetChecklistAnswer,
} from '@/features/checklist/queries';
import { canEdit, useCurrentHome } from '@/features/homes/current-home';
import { roomsQueryOptions } from '@/features/rooms/queries';

export function ChecklistPage() {
  const home = useCurrentHome();
  const { data: checklist } = useSuspenseQuery(checklistQueryOptions(home.id));
  const { data: rooms } = useSuspenseQuery(roomsQueryOptions(home.id));
  const setAnswer = useSetChecklistAnswer(home.id);
  const addComponent = useAddChecklistComponent(home.id);
  const editable = canEdit(home.role);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const percent = Math.round((checklist.answered / checklist.total) * 100);

  return (
    <>
      <PageHeader
        title="Home checklist"
        description="Things most houses have. Say which this one has and where, so the record covers the whole house, not just what’s had work."
        actions={
          <Button variant="outline" onClick={() => setOnlyOpen((v) => !v)}>
            {onlyOpen ? 'Show everything' : 'Show only unanswered'}
          </Button>
        }
      />
      <div className="flex flex-col gap-1.5">
        <p className="text-sm">
          <span className="font-semibold">
            {checklist.answered} of {checklist.total}
          </span>{' '}
          answered
        </p>
        <div
          role="progressbar"
          aria-label="Checklist answered"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="bg-muted h-2 overflow-hidden rounded-full"
        >
          <div className="bg-primary h-full" style={{ width: `${percent}%` }} />
        </div>
      </div>

      {CATEGORIES.map((category) => {
        const items = checklist.items.filter(
          (i) => i.category === category && (!onlyOpen || i.status === 'unanswered'),
        );
        if (items.length === 0) return null;
        return (
          <Panel key={category} title={CATEGORY_LABELS[category]}>
            <ul className="divide-y">
              {items.map((item) => (
                <ChecklistRow
                  key={item.key}
                  homeId={home.id}
                  item={item}
                  rooms={rooms}
                  onHave={
                    editable ? (roomId) => addComponent.mutateAsync({ ...item, roomId }) : undefined
                  }
                  onMissing={
                    editable ? () => setAnswer.mutate({ key: item.key, has: false }) : undefined
                  }
                  onClear={
                    editable ? () => setAnswer.mutate({ key: item.key, has: null }) : undefined
                  }
                />
              ))}
            </ul>
          </Panel>
        );
      })}
    </>
  );
}
