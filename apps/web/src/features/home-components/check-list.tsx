import type { ComponentCheck, ComponentCheckInput } from '@app/shared';
import { CircleCheck, CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/format';

interface CheckListProps {
  checks: readonly ComponentCheck[];
  today: string;
  /** Leave out for read-only. */
  onAdd?: (text: string) => Promise<unknown>;
  onResolve?: (check: ComponentCheck, input: ComponentCheckInput) => Promise<unknown>;
  onDelete?: (check: ComponentCheck) => void;
}

/** One open check, with a box to record what was found. */
function OpenCheck({
  check,
  today,
  onResolve,
  onDelete,
}: { check: ComponentCheck } & Pick<CheckListProps, 'today' | 'onResolve' | 'onDelete'>) {
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<unknown>(null);
  return (
    <li className="flex flex-col gap-2 py-2.5">
      <p className="flex items-start gap-2 text-sm">
        <CircleHelp aria-hidden className="text-muted-foreground mt-0.5 size-4 shrink-0" />
        <span className="flex-1">{check.text}</span>
      </p>
      {onResolve ? (
        <form
          className="flex flex-wrap items-center gap-2 pl-6"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            onResolve(check, {
              text: check.text,
              doneOn: today,
              answer: answer.trim() || null,
            }).catch(setError);
          }}
        >
          <Input
            aria-label={`What you found: ${check.text}`}
            placeholder="What you found"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            className="h-8 max-w-sm flex-1"
          />
          <Button type="submit" size="sm" variant="outline" aria-label={`Checked: ${check.text}`}>
            Checked
          </Button>
          {onDelete ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label={`Remove: ${check.text}`}
              onClick={() => onDelete(check)}
            >
              Remove
            </Button>
          ) : null}
          <FormError error={error} />
        </form>
      ) : null}
    </li>
  );
}

/** Things to look into on a component next time, and what was found for those done. */
export function CheckList({ checks, today, onAdd, onResolve, onDelete }: CheckListProps) {
  const [text, setText] = useState('');
  const [error, setError] = useState<unknown>(null);
  const open = checks.filter((c) => c.doneOn === null);
  const done = checks.filter((c) => c.doneOn !== null);
  return (
    <div className="flex flex-col gap-3">
      {checks.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          Nothing to check. Note open questions here (“test the GFCI”) to find them again on the
          next walkthrough.
        </p>
      ) : null}
      {open.length > 0 ? (
        <ul aria-label="To check" className="divide-y">
          {open.map((check) => (
            <OpenCheck
              key={check.id}
              check={check}
              today={today}
              onResolve={onResolve}
              onDelete={onDelete}
            />
          ))}
        </ul>
      ) : null}
      {done.length > 0 ? (
        <ul aria-label="Checked" className="flex flex-col gap-1.5">
          {done.map((check) => (
            <li key={check.id} className="flex items-start gap-2 text-sm">
              <CircleCheck aria-hidden className="text-primary mt-0.5 size-4 shrink-0" />
              <span>
                <span className="text-muted-foreground">
                  {check.text}
                  {check.answer ? ':' : ''}
                </span>
                {check.answer ? ` ${check.answer}` : ''}
                <span className="text-muted-foreground text-xs">
                  {' '}
                  · {formatDate(check.doneOn ?? today)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {onAdd ? (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            setError(null);
            onAdd(text.trim())
              .then(() => setText(''))
              .catch(setError);
          }}
        >
          <Input
            aria-label="Something to check"
            placeholder="e.g. Do the cross handles do anything?"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-8 max-w-md flex-1"
          />
          <Button type="submit" size="sm" variant="outline">
            Add
          </Button>
          <FormError error={error} />
        </form>
      ) : null}
    </div>
  );
}
